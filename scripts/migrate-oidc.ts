import { getConfig } from '../app/server/config.server';
import { migrateOidc, readOidcMigrationFile } from '../app/server/oidc-migration.server';

let pool: typeof import('../app/server/db.server')['pool'] | undefined;
try {
  const args = process.argv.slice(2);
  if (args[0] !== '--mapping' || !args[1] || args[1].startsWith('--')
    || (args.length !== 2 && !(args.length === 3 && args[2] === '--apply'))) throw new Error();
  const mapping = await readOidcMigrationFile(args[1]);
  getConfig();
  ({ pool } = await import('../app/server/db.server'));
  pool.on('error', () => {
    console.error('OIDC migration failed');
    process.exitCode = 1;
  });
  const result = await migrateOidc(mapping, args[2] === '--apply');
  console.log(JSON.stringify(result));
} catch {
  console.error('OIDC migration failed');
  process.exitCode = 1;
} finally {
  try { await pool?.end(); } catch {
    console.error('OIDC migration cleanup failed');
    process.exitCode = 1;
  }
}
