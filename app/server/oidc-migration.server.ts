import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { z } from 'zod';

const failure = () => new Error('OIDC migration rejected');
const bounded = (max: number) => z.string().min(1).max(max).refine(value => value === value.trim() && !/[\u0000-\u001f\u007f]/u.test(value));
const issuer = bounded(2048).refine(value => {
  try {
    const url = new URL(value);
    return /^https:\/\//u.test(value) && url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password
      && !value.includes('?') && !value.includes('#');
  } catch { return false; }
});
const manifestSchema = z.strictObject({
  sourceIssuer: issuer,
  targetIssuer: issuer,
  accounts: z.array(z.strictObject({
    personId: bounded(256),
    email: bounded(254).pipe(z.email()),
    sourceSubject: bounded(1024),
    targetSubject: bounded(1024),
  })).min(1).max(10_000),
}).superRefine((value, ctx) => {
  if (new URL(value.sourceIssuer).toString() === new URL(value.targetIssuer).toString()) {
    ctx.addIssue({ code: 'custom', message: 'Distinct issuers required' });
  }
  for (const key of ['personId', 'email', 'sourceSubject', 'targetSubject'] as const) {
    const values = value.accounts.map(account => key === 'email' ? account[key].toLowerCase() : account[key]);
    if (new Set(values).size !== values.length) ctx.addIssue({ code: 'custom', message: 'Duplicate account' });
  }
});

export type OidcMigrationManifest = z.infer<typeof manifestSchema>;

// Never expose Zod issues, which may contain reviewed identity material.
export function parseOidcMigration(value: unknown): OidcMigrationManifest {
  try { return manifestSchema.parse(value); } catch { throw failure(); }
}

export async function readOidcMigrationFile(path: string): Promise<OidcMigrationManifest> {
  try {
    const uid = process.getuid?.();
    if (uid === undefined || !constants.O_NOFOLLOW || !constants.O_NONBLOCK) throw failure();
    // O_NONBLOCK prevents a substituted FIFO from hanging before fstat can reject it.
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const before = await file.stat();
      if (!before.isFile() || before.uid !== uid || (before.mode & 0o077) !== 0
        || before.size < 1 || before.size > 32_000_000) throw failure();
      // Read at most the checked size plus one, even if the file grows after fstat.
      const buffer = Buffer.alloc(before.size + 1);
      let length = 0;
      while (length < buffer.length) {
        const { bytesRead } = await file.read(buffer, length, buffer.length - length, null);
        if (bytesRead === 0) break;
        length += bytesRead;
      }
      const after = await file.stat();
      if (length !== before.size || after.size !== before.size || after.mode !== before.mode
        || after.uid !== uid || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs) throw failure();
      return parseOidcMigration(JSON.parse(buffer.subarray(0, length).toString('utf8')));
    } finally { await file.close(); }
  } catch { throw failure(); }
}

export async function migrateOidc(value: unknown, apply = false): Promise<{
  outcome: 'dry-run' | 'applied'; accounts: number; sessions: number; pendingLogins: number;
}> {
  try {
    const mapping = parseOidcMigration(value);
    const { withTransaction } = await import('./db.server');
    return await withTransaction(async client => {
      // Match completeLogin's first lock, then block non-cooperating identity/session writers too.
      const workspace = await client.query('SELECT id FROM workspace WHERE id = 1 FOR UPDATE');
      if (workspace.rowCount !== 1) throw failure();
      await client.query('LOCK TABLE people, oidc_subject_bindings, sessions, pending_auth IN SHARE ROW EXCLUSIVE MODE');
      const bindings = await client.query<{ id: string; person_id: string; issuer: string; subject: string; email: string }>(
        'SELECT b.id, b.person_id, b.issuer, b.subject, p.email FROM oidc_subject_bindings b JOIN people p ON p.id = b.person_id WHERE b.issuer = $1 OR b.issuer = $2 OR b.person_id = ANY($3::text[]) FOR UPDATE OF b, p',
        [mapping.sourceIssuer, mapping.targetIssuer, mapping.accounts.map(account => account.personId)],
      );
      if (bindings.rows.length !== mapping.accounts.length || bindings.rows.some(row => row.issuer !== mapping.sourceIssuer)) throw failure();
      const byPerson = new Map(bindings.rows.map(row => [row.person_id, row]));
      for (const account of mapping.accounts) {
        const row = byPerson.get(account.personId);
        if (!row || row.subject !== account.sourceSubject || row.email !== account.email) throw failure();
      }
      const personIds = mapping.accounts.map(account => account.personId);
      const sessions = Number((await client.query<{ count: string }>('SELECT count(*)::text AS count FROM sessions WHERE person_id = ANY($1::text[])', [personIds])).rows[0].count);
      const pendingLogins = Number((await client.query<{ count: string }>('SELECT count(*)::text AS count FROM pending_auth WHERE issuer = $1 OR issuer = $2', [mapping.sourceIssuer, mapping.targetIssuer])).rows[0].count);
      if (apply) {
        for (const account of mapping.accounts) {
          const result = await client.query('UPDATE oidc_subject_bindings SET issuer = $1, subject = $2 WHERE person_id = $3 AND issuer = $4 AND subject = $5', [mapping.targetIssuer, account.targetSubject, account.personId, mapping.sourceIssuer, account.sourceSubject]);
          if (result.rowCount !== 1) throw failure();
        }
        await client.query('DELETE FROM sessions WHERE person_id = ANY($1::text[])', [personIds]);
        // Pending states have no person ID, so both affected issuers must be invalidated.
        await client.query('DELETE FROM pending_auth WHERE issuer = $1 OR issuer = $2', [mapping.sourceIssuer, mapping.targetIssuer]);
      }
      return { outcome: apply ? 'applied' : 'dry-run', accounts: mapping.accounts.length, sessions, pendingLogins };
    });
  } catch { throw failure(); }
}
