// Optional isolated acceptance using real OIDC, app APIs and a deterministic local provider.
// node tests/browser/assessment-presentation-browser.mjs --instance-dir .local/workstream-acceptance-EXAMPLE \
//   --base-url http://127.0.0.1:4336 --playwright-module /absolute/path/to/playwright/index.mjs
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, realpath, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  const flag = process.argv[i], value = process.argv[i + 1];
  assert(['--instance-dir', '--base-url', '--playwright-module'].includes(flag) && !(flag in args) && value && !value.startsWith('--'), 'Explicit instance, origin and external Playwright module required.');
  args[flag] = value;
}
assert.equal(Object.keys(args).length, 3);
const [major, minor] = process.versions.node.split('.').map(Number);
assert(major > 24 || major === 24 && minor >= 14, 'Node 24.14+ required');
const instance = await realpath(resolve(args['--instance-dir']));
const owned = relative(await realpath('.local'), instance);
assert(!isAbsolute(owned) && /^workstream-acceptance-[^/]+$/.test(owned), 'Use a dedicated ignored .local/workstream-acceptance-* instance.');
const base = new URL(args['--base-url']);
assert(base.protocol === 'http:' && base.hostname === '127.0.0.1' && base.port && base.port !== '4320' && base.pathname === '/' && !base.username && !base.password && !base.search && !base.hash, 'Only explicit isolated loopback app origins accepted.');
const env = parseEnv(await readFile(resolve(instance, '.env'), 'utf8'));
assert(env.APP_URL === base.origin, 'Instance app origin must match the explicit test origin.');
function configuredURL(value, label) {
  try { return new URL(value); }
  catch { throw new Error(`${label} must be a valid URL.`); }
}
const database = configuredURL(env.DATABASE_URL, 'Database URL'), issuer = configuredURL(env.OIDC_ISSUER, 'OIDC issuer');
assert(database.hostname === '127.0.0.1' && database.port && database.port !== '54339', 'Do not use the live database.');
assert(issuer.protocol === 'http:' && issuer.hostname === '127.0.0.1' && issuer.port && !issuer.username && !issuer.password);
assert.equal(env.OPENJEV_ENABLED, 'true', 'The isolated deterministic fixture must be configured.');
assert(!env.OPENJEV_API_KEY, 'Only private key files accepted.');
const provider = configuredURL(env.OPENJEV_BASE_URL, 'Fixture origin');
assert(provider.protocol === 'http:' && provider.hostname === '127.0.0.1' && provider.port && provider.origin !== base.origin && provider.pathname === '/' && !provider.username && !provider.password && !provider.search && !provider.hash, 'Only a separate explicit loopback fixture origin accepted.');
assert(env.OPENJEV_API_KEY_FILE, 'Private fixture key file required.');
const keyFile = await realpath(resolve(env.OPENJEV_API_KEY_FILE));
const ownedKey = relative(instance, keyFile);
assert(ownedKey && !ownedKey.startsWith('..') && !isAbsolute(ownedKey), 'Fixture key must belong to the isolated instance.');
assert.equal((await stat(keyFile)).mode & 0o077, 0, 'Fixture key must be private.');
const fixtureKey = await readFile(keyFile, 'utf8');
assert(fixtureKey && fixtureKey.trim() === fixtureKey);
const users = JSON.parse(await readFile(resolve(instance, 'credentials.json'), 'utf8')).users;
assert(users.length >= 3 && users.every(user => user.email.endsWith('@example.test')), 'Only synthetic demo identities allowed.');
const admin = users.find(user => user.role === 'admin');
assert(admin);
const secrets = [env.DATABASE_URL, env.OIDC_CLIENT_SECRET, fixtureKey, ...users.flatMap(user => [user.email, user.password])].filter(Boolean);
function safe(error) {
  let text = String(error?.message ?? error);
  for (const secret of secrets) text = text.replaceAll(secret, '[redacted]').replaceAll(encodeURIComponent(secret), '[redacted]');
  return text;
}
const output = resolve(instance, `assessment-browser-${Date.now()}`);
await mkdir(output, { mode: 0o700 });
const { chromium } = await import(pathToFileURL(resolve(args['--playwright-module'])).href);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [], errors = [];
const samples = [
  { id: 'demo-access', decision: 'needed', text: 'Needs decision', full: 'Decision needed', accessible: 'Needs decision (Decision needed)' },
  { id: 'demo-routing', decision: 'not_evidenced', text: 'Ok', full: 'No outstanding decision evidenced', accessible: 'Ok (No outstanding decision evidenced)' },
  { id: 'demo-launch', decision: 'unclear', text: 'Unclear', full: 'Unclear', accessible: 'Unclear' },
];
let page;
async function check(name, operation) {
  try { await operation(); results.push({ name, pass: true }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, pass: false, error: safe(error) }); throw error; }
}
async function configureFixture() {
  const response = await fetch(new URL('/__fixture/control', provider), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { authorization: `Bearer ${fixtureKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ mode: 'valid', labelsByItemTitle: Object.fromEntries(samples.map(sample => [sample.title, { decision: sample.decision }])) }),
  });
  assert.equal(response.status, 200, 'Authenticated deterministic fixture control failed.');
  assert.equal((await response.json()).mode, 'valid');
}
async function choose(label, value) {
  await page.getByRole('combobox', { name: label, exact: true }).click();
  await page.getByRole('option', { name: value, exact: true }).click();
  if (label === 'Layout') await page.getByRole('combobox', { name: label, exact: true }).filter({ hasText: value }).waitFor();
}
async function navigate(destination) {
  const sidebar = page.locator('.work-sidebar');
  if (await sidebar.isVisible()) await sidebar.getByRole('button', { name: destination, exact: true }).click();
  else {
    await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
    const drawer = page.locator('.mobile-nav-dialog');
    await drawer.getByRole('button', { name: destination, exact: true }).click();
    await drawer.waitFor({ state: 'hidden' });
  }
}
async function setPersonalAI(enabled) {
  const sidebar = page.locator('.work-sidebar');
  const toggle = sidebar.getByRole('switch', { name: /^AI assistance/ });
  if (!await toggle.isVisible()) await sidebar.getByRole('button', { name: 'Settings', exact: true }).click();
  assert(await toggle.isEnabled(), 'Configured local provider should enable personal AI controls.');
  if ((await toggle.getAttribute('aria-checked') === 'true') !== enabled) await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), String(enabled));
}
function workRow(sample) {
  return page.locator('.work-list-surface > .item-accordions > .work-item').filter({ has: page.getByRole('button', { name: `Expand work ${sample.title}`, exact: true }) });
}
function workChip(sample) { return workRow(sample).locator(':scope > .work-item-heading .work-row-context .assessment-chip.assessment-current'); }
function reviewRow(sample) { return page.getByRole('article', { name: `Task: ${sample.title}`, exact: true }); }
function reviewButton(sample) { return reviewRow(sample).getByRole('button', { name: new RegExp(`^View assessment for ${sample.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|:)`) }); }
async function chipEvidence(chip, sample) {
  await chip.waitFor({ timeout: 60000 });
  const evidence = await chip.evaluate(async element => {
    const finite = document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity);
    await Promise.all(finite.map(animation => animation.finished.catch(() => {})));
    const style = getComputedStyle(element), icon = element.querySelector('svg');
    return {
      text: element.textContent, title: element.getAttribute('title'), classes: element.className,
      icon: icon?.outerHTML, decorative: icon?.getAttribute('aria-hidden'),
      style: Object.fromEntries(['display', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'backgroundColor', 'borderColor', 'borderRadius', 'padding'].map(key => [key, style[key]])),
    };
  });
  assert.equal(evidence.text, sample.text);
  assert.equal(evidence.title, `Goalie: ${sample.full}`);
  assert.match(evidence.classes, /\bassessment-current\b/);
  assert.match(evidence.icon ?? '', /\blucide-sparkles\b/);
  assert.equal(evidence.decorative, 'true');
  return evidence;
}
async function review(sample) {
  await navigate('Workstreams');
  const back = page.locator('.ws-back');
  const breadcrumb = page.locator('#page-title').getByRole('button', { name: 'Workstreams', exact: true });
  if (await back.count()) await back.click();
  else if (await breadcrumb.count()) await breadcrumb.click();
  await page.getByRole('button', { name: `Review ${sample.stream}`, exact: true }).click();
  await page.getByRole('button', { name: 'All tasks', exact: true }).click();
  await page.locator('.ws-assessment-note').waitFor({ state: 'hidden', timeout: 60000 });
}
async function capture(name) {
  await page.evaluate(async () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    await new Promise(requestAnimationFrame);
  });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Viewport overflow.');
  await page.screenshot({ path: resolve(output, `${name}.png`), fullPage: true, animations: 'disabled' });
}
async function compareReview(sample, reference, inspect = false) {
  await review(sample);
  const actual = await chipEvidence(reviewRow(sample).locator('.assessment-chip.assessment-current'), sample);
  assert.deepEqual(actual, reference, 'Work and workstream badges should share their graphic, title and computed styling.');
  assert.equal(await page.locator('.ws-assessment-note').count(), 0, 'Healthy workstream should not repeat assessment boilerplate.');
  const button = reviewButton(sample);
  assert.equal(await button.getAttribute('aria-label'), `View assessment for ${sample.title}: ${sample.accessible}`, 'Stream action must include its visible classification and full meaning for speech and screen-reader users.');
  const bounds = await button.boundingBox();
  assert(bounds && bounds.width >= 44 && bounds.height >= 44, 'Assessment action must retain a 44px target.');
  if (inspect) {
    await button.click();
    const updates = page.getByRole('dialog', { name: `Updates for ${sample.title}`, exact: true });
    await updates.waitFor();
    await updates.getByRole('button', { name: 'Close updates', exact: true }).click();
    await updates.waitFor({ state: 'hidden' });
    await page.waitForFunction(title => document.activeElement?.getAttribute('aria-label')?.startsWith(`View assessment for ${title}`), sample.title);
  }
}

try {
  const context = await browser.newContext({ viewport: { width: 1363, height: 1000 } });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(safe(error)));
  await check('Real OIDC login and snapshot confirm an isolated synthetic workspace', async () => {
    await page.goto(`${base.origin}/auth/login`);
    await page.locator('input[name="login"]').fill(admin.email);
    await page.locator('input[name="password"]').fill(admin.password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(`${base.origin}/`);
    await page.waitForLoadState('networkidle');
    const response = await page.request.get(`${base.origin}/api/work`);
    assert.equal(response.status(), 200);
    const snapshot = (await response.json()).data;
    assert.equal(snapshot.demo, true);
    assert(snapshot.people.length > 0 && snapshot.people.every(person => person.email.endsWith('@example.test')));
    for (const sample of samples) {
      const item = snapshot.items.find(item => item.id === sample.id);
      assert(item && !item.parentId && item.status !== 'done', 'All fixture classifications must target active seeded roots.');
      sample.title = item.title;
      sample.stream = snapshot.workstreams.find(stream => stream.id === item.workstreamId)?.title;
      assert(sample.stream);
    }
    await configureFixture();
    await page.locator('#page-title').filter({ hasText: /^All work$/ }).waitFor();
    assert.equal(await page.locator('.assessment-chip').count(), 0, 'Personal AI starts disabled in a fresh browser context.');
  });
  await check('Personal AI, all-work scope and saved-work suggestions activate through real UI', async () => {
    await setPersonalAI(true);
    await page.getByRole('button', { name: 'Choose work for Goalie', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose work for Goalie', exact: true });
    await dialog.getByRole('button', { name: 'Use current view filters', exact: true }).click();
    await dialog.getByRole('button', { name: 'Use My work', exact: true }).waitFor();
    assert.equal(await dialog.getByRole('textbox', { name: 'Search', exact: true }).inputValue(), '');
    assert.equal(await dialog.getByRole('checkbox', { checked: true }).count(), 0);
    await dialog.getByRole('button', { name: 'Save scope', exact: true }).click();
    await dialog.waitFor({ state: 'hidden' });
    const on = page.getByRole('button', { name: 'Turn on Goalie Suggestions', exact: true });
    if (await on.count()) await on.click();
    await page.getByRole('button', { name: 'Turn off Goalie Suggestions', exact: true }).waitFor();
    for (const sample of samples) await chipEvidence(workChip(sample), sample);
  });
  for (const layout of ['Standard', 'Compact']) {
    await check(`${layout} work and stream All tasks share all three current classifications and restore inspect focus`, async () => {
      await navigate('All work');
      await choose('Layout', layout);
      const references = await Promise.all(samples.map(sample => chipEvidence(workChip(sample), sample)));
      await capture(`${layout.toLowerCase()}-desktop-light-work`);
      for (const [index, sample] of samples.entries()) {
        await compareReview(sample, references[index], true);
        if (index === 0) await capture(`${layout.toLowerCase()}-desktop-light-stream`);
      }
      results.push({ name: `${layout} shared badge evidence`, pass: true, classifications: samples.map((sample, index) => ({ decision: sample.decision, ...references[index] })) });
    });
    await check(`${layout} All work assessment badges retain decision-filter semantics`, async () => {
      await navigate('All work');
      for (const sample of samples) {
        const button = workRow(sample).getByRole('button', { name: `Filter by decision: ${sample.accessible}`, exact: true });
        await button.click();
        await page.waitForFunction(label => [...document.querySelectorAll('.work-row-context button')].some(node => node.getAttribute('aria-label') === `Filter by decision: ${label}` && node.getAttribute('aria-pressed') === 'true'), sample.accessible);
        await workRow(sample).waitFor();
        for (const other of samples.filter(other => other !== sample)) {
          const row = workRow(other);
          if (await row.isVisible()) {
            await row.locator(':scope > .work-item-heading .work-row-context').getByText('Context for matching subtask', { exact: true }).waitFor();
            await row.locator('.subtask-list .assessment-chip').getByText(sample.text, { exact: true }).first().waitFor();
          } else await row.waitFor({ state: 'hidden' });
        }
        assert.match(await page.locator('.applied-filters').innerText(), /Decisions/);
        await page.locator('.filter-actions').getByRole('button', { name: 'Clear filters', exact: true }).click();
        for (const restored of samples) await chipEvidence(workChip(restored), restored);
      }
    });
  }
  await check('Compact shared badges stay readable in dark desktop and light/dark 390px layouts', async () => {
    for (const { width, theme } of [{ width: 1363, theme: 'Dark theme' }, { width: 390, theme: 'Light theme' }, { width: 390, theme: 'Dark theme' }]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
      await choose('Color theme', theme);
      await page.waitForFunction(expected => document.documentElement.dataset.theme === expected, theme.startsWith('Dark') ? 'dark' : 'light');
      await navigate('All work');
      const sample = samples[0];
      const reference = await chipEvidence(workChip(sample), sample);
      for (const other of samples.slice(1)) await chipEvidence(workChip(other), other);
      const suffix = `${width}-${theme.split(' ')[0].toLowerCase()}`;
      await capture(`compact-${suffix}-work`);
      await compareReview(sample, reference, true);
      await capture(`compact-${suffix}-stream`);
    }
  });
  await check('Personal AI off removes badges and decision filtering without hiding manual work', async () => {
    await page.setViewportSize({ width: 1363, height: 1000 });
    await navigate('All work');
    const titles = () => page.locator('.work-list-surface > .item-accordions > .work-item > .work-item-heading .work-row-copy strong').allTextContents();
    const allTitles = await titles();
    assert(allTitles.length >= samples.length);
    await workRow(samples[0]).getByRole('button', { name: `Filter by decision: ${samples[0].accessible}`, exact: true }).click();
    await workRow(samples[1]).waitFor({ state: 'hidden' });
    await setPersonalAI(false);
    await page.locator('.assessment-controls').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.assessment-chip').count(), 0);
    assert.equal(await page.locator('[data-filter-category="decisions"]').count(), 0);
    assert.deepEqual(await titles(), allTitles, 'Turning personal AI off must not leave decision-based exclusions active.');
    await review(samples[0]);
    assert.equal(await page.locator('.assessment-chip').count(), 0);
    assert.equal(await page.locator('.ws-assessment-note').count(), 0);
    await reviewRow(samples[0]).getByRole('button', { name: 'Add update', exact: true }).waitFor();
    await capture('compact-ai-off-stream');
  });
  await check('No uncaught browser errors', async () => assert.deepEqual(errors, []));
} catch (error) {
  console.error(safe(error));
  process.exitCode = 1;
  if (page && !page.isClosed() && new URL(page.url()).origin === base.origin) {
    await page.screenshot({ path: resolve(output, 'failure.png'), fullPage: true });
    await writeFile(resolve(output, 'failure.txt'), safe(await page.locator('body').innerText()), { mode: 0o600 });
  }
} finally {
  await writeFile(resolve(output, 'results.json'), JSON.stringify({ results, pageErrors: errors }, null, 2), { mode: 0o600 });
  await browser.close();
  console.log(`Evidence: ${relative(process.cwd(), output)}`);
}
