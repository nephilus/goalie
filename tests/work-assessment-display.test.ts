import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AssessmentChip } from '../app/components/assessment-chip';
import { currentDecisionLabel, decisionAccessibleLabel } from '../app/lib/work-assessment-display';
import type { AssessmentEntry, DecisionLabel } from '../app/shared/work-assessment';

type DecisionAssessment = NonNullable<Parameters<typeof currentDecisionLabel>[1]>;
const itemId = 'assessment-display-item';
const inputKey = 'a'.repeat(64);
const classifications = [
  { decision: 'needed', visible: 'Needs decision', full: 'Decision needed', accessible: 'Needs decision (Decision needed)' },
  { decision: 'not_evidenced', visible: 'Ok', full: 'No outstanding decision evidenced', accessible: 'Ok (No outstanding decision evidenced)' },
  { decision: 'unclear', visible: 'Unclear', full: 'Unclear', accessible: 'Unclear' },
] as const;

function entry(decision: DecisionLabel = 'needed'): AssessmentEntry {
  return {
    itemId,
    currentInputKey: inputKey,
    state: 'current',
    assessment: {
      itemId,
      inputKey,
      sourceRevision: 1,
      version: 'work-assessment-v2',
      asOf: '2026-10-19',
      assessedAt: '2026-10-19T00:00:00.000Z',
      origin: 'model',
      requestedModel: 'assessment-display-fixture',
      resolvedModel: 'assessment-display-fixture',
      labels: { decision },
    },
  };
}

function assessment(value: AssessmentEntry = entry()): DecisionAssessment {
  return {
    entriesByItemId: new Map([[itemId, value]]),
    scopeItemIds: new Set([itemId]),
    pendingIds: new Set(),
    errorsByItemId: new Map(),
    refreshRequiredIds: new Set(),
  };
}

for (const { decision, visible, full, accessible } of classifications) {
  test(`decisionAccessibleLabel includes the visible ${decision} label and its full meaning without redundant wording`, () => {
    const label = decisionAccessibleLabel(decision);
    assert.equal(label, accessible);
    assert(label.includes(visible));
    assert(label.includes(full));
  });
}

for (const { decision } of classifications) {
  test(`currentDecisionLabel returns the fresh in-scope ${decision} classification`, () => {
    assert.equal(currentDecisionLabel(itemId, assessment(entry(decision))), decision);
  });
}

test('currentDecisionLabel excludes absent assessment state, entries and saved results', () => {
  assert.equal(currentDecisionLabel(itemId), null);
  assert.equal(currentDecisionLabel(itemId, { ...assessment(), entriesByItemId: new Map() }), null);
  assert.equal(currentDecisionLabel(itemId, assessment({ ...entry(), assessment: null })), null);
});

test('currentDecisionLabel excludes results outside the current scope', () => {
  assert.equal(currentDecisionLabel(itemId, { ...assessment(), scopeItemIds: new Set() }), null);
});

test('currentDecisionLabel excludes null or mismatched current input keys', () => {
  assert.equal(currentDecisionLabel(itemId, assessment({ ...entry(), currentInputKey: null })), null);
  assert.equal(currentDecisionLabel(itemId, assessment({ ...entry(), currentInputKey: 'b'.repeat(64) })), null);
});

for (const state of ['stale', 'missing', 'not_applicable'] as const) {
  test(`currentDecisionLabel excludes ${state} entries even with matching saved inputs`, () => {
    assert.equal(currentDecisionLabel(itemId, assessment({ ...entry(), state })), null);
  });
}

for (const { decision } of classifications) {
  test(`currentDecisionLabel suppresses ${decision} while pending, failed or refresh-required`, () => {
    const base = assessment(entry(decision));
    assert.equal(currentDecisionLabel(itemId, { ...base, pendingIds: new Set([itemId]) }), null);
    assert.equal(currentDecisionLabel(itemId, { ...base, errorsByItemId: new Map([[itemId, { message: 'Synthetic assessment failure' }]]) }), null);
    assert.equal(currentDecisionLabel(itemId, { ...base, refreshRequiredIds: new Set([itemId]) }), null);
  });
}

function assertSparklesGraphic(html: string) {
  assert.match(html, /<svg\b[^>]*class="[^"]*\blucide-sparkles\b/);
  assert.match(html, /<svg\b[^>]*aria-hidden="true"/);
  assert.match(html, /\bassessment-chip\b/);
  assert.doesNotMatch(html, /<button\b/);
}

for (const { decision, visible, full } of classifications) {
  test(`AssessmentChip renders the shared ${decision} label, full title and decorative Jev graphic`, () => {
    const html = renderToStaticMarkup(createElement(AssessmentChip, { state: 'current', decision }));
    assertSparklesGraphic(html);
    assert.match(html, /\bassessment-current\b/);
    assert(html.includes(`<span>${visible}</span>`));
    assert(html.includes(`title="Goalie: ${full}"`));
  });
}

for (const { state, text } of [
  { state: 'pending', text: 'Updating…' },
  { state: 'failed', text: 'Assessment failed' },
  { state: 'refresh', text: 'Refresh needed' },
] as const) {
  test(`AssessmentChip renders the shared ${state} state without a saved classification`, () => {
    const html = renderToStaticMarkup(createElement(AssessmentChip, { state }));
    assertSparklesGraphic(html);
    assert(html.includes(`assessment-${state}`));
    assert(html.includes(`<span>${text}</span>`));
    assert(html.includes(`title="${text}"`));
    assert(!html.includes('Needs decision'));
    assert(!html.includes('<span>Ok</span>'));
    assert(!html.includes('<span>Unclear</span>'));
  });
}
