# Shared ZITADEL authentication

Goalie can use a shared ZITADEL issuer without changing its login implementation. Each application needs its own OIDC client. Goalie still stores its own people, roles, work ownership and sessions. Moving the issuer does not move authorization into ZITADEL.

Dex remains the isolated development provider. Do not replace the local setup or relax the HTTPS, verified-email or one-identity-per-person checks for a shared provider.

## Register Goalie

Use a confidential Web application with authorization-code flow, client authentication `client_secret_post`, and the exact redirect URI `<APP_URL>/auth/callback`. Goalie sends PKCE S256, state and nonce and requests `openid profile email`.

Enable **User Info inside ID Token** (`idTokenUserinfoAssertion` in the ZITADEL API). Goalie requires `sub`, `email` and `email_verified: true` in the verified ID token. A successful discovery request or an available UserInfo endpoint does not prove these claims will be present.

Store `OIDC_ISSUER`, `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET` in the actual deployment's private configuration. Use the exact issuer returned by discovery. Leave the app URL, database, inference configuration and deployed build unchanged unless a separate change requires them. Restart the app after an approved configuration cutover, not after registering a provider client.

## Run the shared service independently

Keep the provider database, encryption master key, generated credentials, login-cookie signing secret and service definitions outside Goalie's checkout and release directories. Pin the API, Login UI and PostgreSQL images. Back up the provider database and master key together and test restoration privately. Do not expose database or internal API ports beyond the intended network.

ZITADEL Login V2 is a separate service. Route `/ui/v2/login` and its subpaths to Login V2, preserving that prefix. Route discovery, OAuth, JWKS, console and API requests to the API service. Terminate HTTPS at the intended trusted proxy and configure the matching external domain, port and secure scheme. Exercise gRPC and gRPC-web as well as HTTP when qualifying console access.

Bootstrap with a short-lived administrator service-account token. Give Login V2 only its separate `IAM_LOGIN_CLIENT` token, never the bootstrap `IAM_OWNER` token. Use a random Login UI session-cookie signing secret of at least 32 characters. Keep all token files private, track their expiration and rotate them before expiry. Establish an approved human administrator before retiring bootstrap access. Application admin status alone is not approval to grant provider-wide administration.

For a closed shared service, disable self-registration through the instance login policy while preserving the other effective settings. Organization overrides can stop inheriting future instance security changes, so prefer inherited policy unless a different organization policy is deliberate. Do not disable MFA, verified-email enforcement or other protections to make a migration pass.

Configure and test SMTP before relying on invitations, verification mail or password recovery. Existing verified accounts with supported password hashes can be imported without a password reset, but that does not qualify future recovery mail. Preserve the source's verification evidence and hash format. Do not invent users or mark unverified emails verified.

## Move existing Goalie accounts

A new issuer usually gives each person a new subject. Email equality is not authorization to link it. Preserve the existing Goalie person IDs and roles through the explicit [operator identity migration](oidc-migration.md), not by deleting people or weakening binding uniqueness.

Before live cutover:

1. Record the running app's real configuration and preserved build, not an assumed development environment file. Keep Dex and its original client available for rollback.
2. Take a consistent private database backup. Restore it to a separate database and run the current schema migration checks explicitly. Do not seed a copy of real data.
3. Import only the approved existing provider accounts. Independently verify each target subject, email verification state, login name and account state. Save the explicit forward and reverse Goalie mappings privately.
4. Give a separate-origin preview its own client and callback. Use the existing build, cloned database and reviewed mapping. Rehearse dry-run, forward transfer and reverse transfer on the clone. Compare business records, roles and IDs before and after. Disable background or on-demand external side effects in this preview.
5. Complete a genuine existing-account sign-in through the preview, inspect existing work and permissions, and check logout and fresh login. Provider API probes, fabricated application sessions and synthetic login fixtures cannot replace this acceptance. Stop before live cutover if credentials or human login are unavailable.

For live cutover, drain all app instances, apply the reviewed mapping, switch only the intended issuer/client configuration and restart the same build. Verify readiness and fresh authenticated access. On failure, stop the app, apply the reviewed reverse mapping, restore the old configuration and restart. Do not restore a whole old business database over newer work merely to reverse an identity change. The migration intentionally invalidates affected Goalie sessions and pending logins, so users sign in again even after rollback.

## Acceptance boundaries

- Readiness: Goalie `/health`, provider discovery and Login V2 health succeed through their real HTTPS routes.
- Identity: a real login returns to Goalie with verified claims and binds to the same person ID and local role.
- Access: existing work, ownership, inbox and approval attribution remain intact. Confirm a viewer cannot perform privileged writes.
- Shared sign-in: a second independently registered application reuses provider authentication. Registering two clients alone is not proof of cross-app SSO.
- Administration: an authorized human can open the real provider console and read the intended organization. Public gRPC health alone is not console acceptance.
- Logout: Goalie currently ends its own session only. It does not globally log out other applications or immediately revoke already-issued Goalie sessions when a provider account changes.

Keep the cutover pending when real login or console acceptance is blocked. Record the observed checks and the missing step rather than calling provider-only health checks a completed migration.

## Provider references

The topology and API settings in this guide were checked against ZITADEL v4.19.5. This does not replace the real-login acceptance above. Review upstream changes before changing that pin:

- [Version-pinned official compose topology](https://github.com/zitadel/zitadel/blob/v4.19.5/deploy/compose/docker-compose.yml)
- [First-instance bootstrap settings](https://github.com/zitadel/zitadel/blob/v4.19.5/cmd/setup/steps.yaml)
- [Application API](https://github.com/zitadel/zitadel/blob/v4.19.5/proto/zitadel/application/v2/application_service.proto)
- [User import API](https://github.com/zitadel/zitadel/blob/v4.19.5/proto/zitadel/user/v2/user_service.proto)
- [Imported password hash format](https://github.com/zitadel/zitadel/blob/v4.19.5/proto/zitadel/user/v2/password.proto)
