import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { chmod, mkdtemp, open, rm, symlink, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Pool } from 'pg';
import { migrateOidc, parseOidcMigration, readOidcMigrationFile, type OidcMigrationManifest } from '../app/server/oidc-migration.server';

const manifest = (): OidcMigrationManifest => ({
  sourceIssuer: 'https://old.example.test/', targetIssuer: 'https://new.example.test/',
  accounts: ['a', 'b'].map(id => ({ personId: id, email: `${id}@example.test`, sourceSubject: `old-${id}`, targetSubject: `new-${id}` })),
});
const rejected = { message: 'OIDC migration rejected' };

test('parser accepts explicit mappings and rejects unsafe or ambiguous input without identity details', () => {
  assert.deepEqual(parseOidcMigration(manifest()), manifest());
  for (const sourceIssuer of ['https:old.example.test', 'http://old.example.test', 'https://user:secret@old.example.test', 'https://old.example.test/?', 'https://old.example.test/#', 'invalid', ' https://old.example.test/']) {
    assert.throws(() => parseOidcMigration({ ...manifest(), sourceIssuer }), rejected);
  }
  assert.throws(() => parseOidcMigration({ ...manifest(), targetIssuer: 'https://old.example.test' }), rejected);
  assert.throws(() => parseOidcMigration({ ...manifest(), accounts: [] }), rejected);
  assert.throws(() => parseOidcMigration({ ...manifest(), extra: true }), rejected);
  for (const key of ['personId', 'email', 'sourceSubject', 'targetSubject'] as const) {
    const value = manifest();
    value.accounts[1][key] = value.accounts[0][key];
    assert.throws(() => parseOidcMigration(value), rejected);
  }
  for (const patch of [{ personId: '' }, { email: 'bad' }, { sourceSubject: 'x'.repeat(1025) }, { targetSubject: 'x\n' }]) {
    const value = manifest();
    Object.assign(value.accounts[0], patch);
    assert.throws(() => parseOidcMigration(value), rejected);
  }
});

test('private manifest files reject unsafe modes, symlinks, nonregular files and excessive size with redacted CLI errors', async t => {
  const directory = await mkdtemp(join(process.env.JCODE_SCRATCH_DIR ?? tmpdir(), 'goalie-oidc-files-'));
  const path = join(directory, 'private-identity-manifest.json');
  const cliFailure = (args: string[]) => {
    const result = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/migrate-oidc.ts', ...args], { env: {}, encoding: 'utf8', timeout: 5_000 });
    assert.equal(result.error, undefined);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'OIDC migration failed\n');
  };
  try {
    await writeFile(path, JSON.stringify(manifest()), { mode: 0o600 });
    for (const mode of [0o600, 0o400]) {
      await chmod(path, mode);
      assert.deepEqual(await readOidcMigrationFile(path), manifest());
    }
    for (const mode of [0o644, 0o640, 0o604, 0o660]) {
      await chmod(path, mode);
      await assert.rejects(readOidcMigrationFile(path), rejected);
      cliFailure(['--mapping', path]);
    }
    await chmod(path, 0o600);
    const actualUid = process.getuid!();
    const uidMock = t.mock.method(process, 'getuid', () => actualUid + 1, {});
    try { await assert.rejects(readOidcMigrationFile(path), rejected); } finally { uidMock.mock.restore(); }
    const link = join(directory, 'symlink.json');
    await symlink(path, link);
    await assert.rejects(readOidcMigrationFile(link), rejected);
    cliFailure(['--mapping', link]);
    await assert.rejects(readOidcMigrationFile(directory), rejected);
    cliFailure(['--mapping', directory]);
    const fifo = join(directory, 'pipe.json');
    assert.equal(spawnSync('mkfifo', ['-m', '600', fifo]).status, 0);
    await assert.rejects(readOidcMigrationFile(fifo), rejected);
    cliFailure(['--mapping', fifo]);
    const oversized = join(directory, 'oversized.json');
    const file = await open(oversized, 'wx', 0o600);
    try { await file.truncate(32_000_001); } finally { await file.close(); }
    await assert.rejects(readOidcMigrationFile(oversized), rejected);
    cliFailure(['--mapping', oversized]);
    for (const contents of ['', '{"sensitive-email@example.test":', JSON.stringify({ ...manifest(), accounts: [{ email: 'sensitive-email@example.test' }] })]) {
      await writeFile(path, contents);
      await assert.rejects(readOidcMigrationFile(path), rejected);
      cliFailure(['--mapping', path]);
    }
    for (const args of [[], ['--apply'], ['--mapping'], ['--mapping', '--apply'], ['--mapping', path, '--unknown'], ['--mapping', path, '--apply', '--apply'], ['--apply', '--mapping', path]]) cliFailure(args);
    cliFailure(['--mapping', join(directory, 'missing-private-file.json')]);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('isolated migration preserves business records, rejects conflicts atomically and supports guarded rollback', { skip: !process.env.WORK_TEST_DATABASE_URL }, async () => {
  const originalEnv = { ...process.env };
  const url = new URL(process.env.WORK_TEST_DATABASE_URL!);
  const schema = `oidc_migration_test_${randomUUID().replaceAll('-', '')}`;
  const control = new Pool({ connectionString: url.toString() });
  let pool: Pool | undefined;
  try {
    await control.query(`CREATE SCHEMA ${schema}`);
    url.searchParams.set('options', `-c search_path=${schema}`);
    process.env.DATABASE_URL = url.toString();
    process.env.NODE_ENV = 'test';
    delete process.env.DB_CA_FILE;
    const db = await import('../app/server/db.server');
    pool = db.pool;
    await db.migrate();
    await pool.query("INSERT INTO people(id,name,email,role) VALUES ('a','A','a@example.test','admin'),('b','B','b@example.test','editor'),('c','C','c@example.test','viewer')");
    await pool.query("INSERT INTO oidc_subject_bindings(id,person_id,issuer,subject) VALUES ('binding-a','a',$1,'old-a'),('binding-b','b',$1,'old-b')", [manifest().sourceIssuer]);
    await pool.query("INSERT INTO simple_workstreams(id,title,lead_id) VALUES ('stream','Synthetic','a')");
    await pool.query("INSERT INTO simple_items(id,title,workstream_id,status,assignee_id) VALUES ('item','Synthetic','stream','doing','b')");
    const seedAuth = async () => {
      await pool!.query("INSERT INTO sessions(id_hash,person_id,csrf_hash,expires_at) VALUES ('session-a','a','csrf',now()+interval '1 hour'),('session-c','c','csrf',now()+interval '1 hour')");
      for (const [id, issuer] of [['old', manifest().sourceIssuer], ['new', manifest().targetIssuer], ['other', 'https://other.example.test/']]) {
        await pool!.query("INSERT INTO pending_auth(state_hash,nonce,code_verifier,issuer,expires_at) VALUES ($1,'nonce','verifier',$2,now()+interval '1 hour')", [id, issuer]);
      }
    };
    await seedAuth();
    const snapshot = async () => {
      const result: Record<string, unknown> = {};
      for (const table of ['people', 'oidc_subject_bindings', 'sessions', 'pending_auth', 'simple_workstreams', 'simple_items']) {
        result[table] = (await pool!.query(`SELECT * FROM ${table} ORDER BY 1`)).rows;
      }
      return result;
    };
    const before = await snapshot();
    assert.deepEqual(await migrateOidc(manifest()), { outcome: 'dry-run', accounts: 2, sessions: 1, pendingLogins: 2 });
    assert.deepEqual(await snapshot(), before);
    for (const patch of [{ email: 'wrong@example.test' }, { personId: 'missing' }, { sourceSubject: 'wrong' }]) {
      const value = manifest();
      Object.assign(value.accounts[0], patch);
      await assert.rejects(migrateOidc(value, true), rejected);
      assert.deepEqual(await snapshot(), before);
    }
    await assert.rejects(migrateOidc({ ...manifest(), accounts: manifest().accounts.slice(0, 1) }, true), rejected);
    const duplicate = manifest();
    duplicate.accounts[1].targetSubject = duplicate.accounts[0].targetSubject;
    await assert.rejects(migrateOidc(duplicate, true), rejected);
    assert.deepEqual(await snapshot(), before);
    await pool.query("INSERT INTO oidc_subject_bindings(id,person_id,issuer,subject) VALUES ('binding-c','c',$1,'new-a')", [manifest().targetIssuer]);
    const conflict = await snapshot();
    await assert.rejects(migrateOidc(manifest(), true), rejected);
    assert.deepEqual(await snapshot(), conflict);
    await pool.query("DELETE FROM oidc_subject_bindings WHERE id = 'binding-c'");
    await pool.query("UPDATE oidc_subject_bindings SET issuer = $1, subject = 'new-b' WHERE person_id = 'b'", [manifest().targetIssuer]);
    const mixed = await snapshot();
    await assert.rejects(migrateOidc(manifest(), true), rejected);
    assert.deepEqual(await snapshot(), mixed);
    await pool.query("UPDATE oidc_subject_bindings SET issuer = $1, subject = 'old-b' WHERE person_id = 'b'", [manifest().sourceIssuer]);
    // Force a failure after one binding UPDATE to prove transaction rollback, not just preflight rejection.
    await pool.query("CREATE FUNCTION reject_second() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.person_id = 'b' THEN RAISE EXCEPTION 'synthetic'; END IF; RETURN NEW; END $$");
    await pool.query('CREATE TRIGGER reject_second BEFORE UPDATE ON oidc_subject_bindings FOR EACH ROW EXECUTE FUNCTION reject_second()');
    await assert.rejects(migrateOidc(manifest(), true), rejected);
    assert.deepEqual(await snapshot(), before);
    await pool.query('DROP TRIGGER reject_second ON oidc_subject_bindings');
    assert.equal((await migrateOidc(manifest(), true)).outcome, 'applied');
    const after = await snapshot();
    for (const table of ['people', 'simple_workstreams', 'simple_items']) assert.deepEqual(after[table], before[table]);
    const bindings = (await pool.query('SELECT id,person_id,issuer,subject FROM oidc_subject_bindings ORDER BY id')).rows;
    assert.deepEqual(bindings, manifest().accounts.map(account => ({ id: `binding-${account.personId}`, person_id: account.personId, issuer: manifest().targetIssuer, subject: account.targetSubject })));
    assert.deepEqual((await pool.query('SELECT id_hash FROM sessions')).rows, [{ id_hash: 'session-c' }]);
    assert.deepEqual((await pool.query('SELECT state_hash FROM pending_auth')).rows, [{ state_hash: 'other' }]);
    await assert.rejects(migrateOidc(manifest(), true), rejected);
    assert.deepEqual(await snapshot(), after);
    const reverse = manifest();
    [reverse.sourceIssuer, reverse.targetIssuer] = [reverse.targetIssuer, reverse.sourceIssuer];
    reverse.accounts = reverse.accounts.map(account => ({ ...account, sourceSubject: account.targetSubject, targetSubject: account.sourceSubject }));
    await pool.query("INSERT INTO sessions(id_hash,person_id,csrf_hash,expires_at) VALUES ('new-session','b','csrf',now()+interval '1 hour')");
    await migrateOidc(reverse, true);
    assert.deepEqual((await snapshot()).oidc_subject_bindings, before.oidc_subject_bindings);
    assert.deepEqual((await pool.query('SELECT id_hash FROM sessions')).rows, [{ id_hash: 'session-c' }]);
  } finally {
    await pool?.end();
    try { await control.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`); } finally { await control.end(); }
    process.env = originalEnv;
  }
});
