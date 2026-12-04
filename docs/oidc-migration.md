# Operator OIDC identity migration

This offline operator tool transfers existing Goalie bindings to a reviewed shared ZITADEL issuer. It does not provision users, discover subjects, contact an identity provider, or change application configuration. There is no HTTP route or email-only linking fallback. The one-identity-per-person database constraint and authentication guard remain unchanged.

## Review before execution

Stop all application replicas and login traffic for the entire cutover, including callbacks already in flight. Locks serialize database changes but cannot cancel requests that already read authentication state or an authenticated business request. Keep the application stopped until its issuer/client configuration has been changed through the separately approved deployment process. Do not run against live data without explicit execution approval and a privately stored, tested backup.

Prepare a private mode-0600 or mode-0400 JSON mapping outside version control, independently verifying both subjects with the identity-provider operator. The loader requires a regular non-symlink file owned by the current OS UID, with no group/other permission bits. It opens with `O_NOFOLLOW | O_NONBLOCK`, checks ownership/type/permissions/size using the opened descriptor, reads at most the checked size plus one byte, rechecks metadata for concurrent changes, and always closes the descriptor. Empty or oversized files are rejected before allocation/parsing. Platforms without UID checks or these open flags fail closed. Keep the containing directory private too, and do not edit the mapping while it is being read. These checks do not defend against a malicious process already running as the same UID. Use this shape (synthetic example only):

```json
{
  "sourceIssuer": "https://old.example.test/",
  "targetIssuer": "https://shared.example.test/",
  "accounts": [
    { "personId": "person-a", "email": "a@example.test", "sourceSubject": "old-a", "targetSubject": "shared-a" }
  ]
}
```

Issuer strings must exactly match stored bindings and the intended issuer, including trailing slashes. Both must be distinct HTTPS URLs without credentials, query or fragment. Strings are bounded and reject surrounding whitespace/control characters. Limits: 2,048 issuer characters, 256 person-ID characters, 254 email characters, 1,024 subject characters, 10,000 accounts, 32 MB CLI mapping file. Unknown fields and duplicate people, case-insensitive emails, source subjects or target subjects are rejected. Email is an exact additional check against the stored person, never a lookup for linking.

Every binding for the source issuer must be included. Any existing target-issuer binding, a missing/mismatched source binding, a person bound elsewhere, partial migration, or already-applied manifest rejects the entire operation. Unbound people are not migrated. Existing unrelated-issuer identities are untouched.

## Execute explicitly

Use Node 24.14+ and Bun 1.4.2. Run from the repository root. The standard app configuration is required, including database/TLS and OIDC settings. Load only the intended private environment using a clean inherited environment, not the repository's default `.env`:

```sh
env -i PATH="$PATH" HOME="$HOME" bun --env-file=/private/operator.env scripts/migrate-oidc.ts --mapping /private/reviewed-mapping.json
env -i PATH="$PATH" HOME="$HOME" bun --env-file=/private/operator.env scripts/migrate-oidc.ts --mapping /private/reviewed-mapping.json --apply
```

The first command is a dry-run, with no record writes. Apply must be explicit. Output contains only outcome and account/session/pending-login counts. Session and pending-login counts mean records that would be invalidated in dry-run and records invalidated on apply. Failures are generic with nonzero exit status, never raw SQL errors or identity details. Do not enable query/parameter tracing or shell tracing around private material. The pool is closed on completion.

Both modes take the login path's workspace row lock, then write-excluding locks on people, bindings, sessions and pending states. All checks are performed under these locks within the existing transaction helper. Apply only updates issuer/subject on matching bindings, preserving binding IDs/timestamps, person IDs/roles and business references. It deletes sessions for mapped people and pending login states for both issuers in the same transaction. Pending states have no person ID, so all states for these issuers must be removed. Any failure rolls back everything. Dry-runs can briefly block writers too.

After deployment, require a fresh real login and verify representative roles and existing work references through the normal UI. This tool does not test provider credentials or subject ownership and does not revoke provider-side sessions. It forces fresh application authentication, not necessarily a new password challenge at the provider.

## Guarded rollback

Keep the app stopped. Independently review a reversed manifest: swap sourceIssuer/targetIssuer and each account's sourceSubject/targetSubject, retaining personId/email. Run dry-run, then explicit apply. Restore the old deployment configuration through its approved procedure before reopening traffic. The same completeness/conflict checks apply. New bindings or changed person emails after cutover can intentionally block rollback. Do not delete bindings or weaken constraints to bypass rejection. Rollback does not restore invalidated sessions or pending states.

## Synthetic validation

Run pure parser, private-file and redacted CLI tests without an environment file (Linux/POSIX with `mkfifo` available):

```sh
node --import tsx --test tests/oidc-migration.test.ts
```

For database coverage, set `WORK_TEST_DATABASE_URL` only to a fresh disposable PostgreSQL instance as described in `docs/development.md`. The test creates a random private schema, runs existing migrations explicitly, seeds only synthetic identities/work records, and drops that schema in cleanup. It never falls back to `DATABASE_URL`. Without the test URL, database coverage is explicitly skipped. Use a clean inherited environment when running the test. Coverage includes unchanged dry-run, mismatch/duplicate/incomplete/conflict rejection, mid-update rollback, preserved IDs/roles/work references, repeat rejection, reversed transfer and selective session/pending-state invalidation. No live migration is part of validation.
