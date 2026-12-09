# Poysha backend

## Local setup

1. Install the backend dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set your PostgreSQL credentials and a private `JWT_SECRET`.
3. Create the database named in `DB_NAME`.
4. Run `npm run migrate` to apply the database migrations.
5. Start the API with `npm run dev`.

The API listens on port `5001` by default. `FRONTEND_URL` must be the frontend's HTTP or HTTPS origin; the API uses it for credentialed CORS.

Drizzle replays the SQL files and journal in `drizzle/`. Migration generation uses the latest schema snapshot. The snapshots preceding migration `0017` are available in Git history for work on older migrations.

The frontend defaults to `http://localhost:5001` for API requests. For another API host, set `NEXT_PUBLIC_API_URL` in the frontend's `.env.local` file.

Auth attempt limits are shared across API instances using PostgreSQL. If Express runs behind a reverse proxy, set `TRUSTED_PROXY_CIDRS` to the exact proxy IPs or networks you operate and ensure the edge overwrites client forwarding headers. Leave it empty for direct traffic.

Remote PostgreSQL hosts require certificate and hostname verification. Set `DB_TLS_CA_FILE=system` to use the runtime's trusted roots for a public CA, or set it to an absolute path for a CA bundle. Use the hostname from the database certificate in `DB_HOST`. Local Unix sockets and loopback hosts can use `DB_TLS_MODE=disable`. For the hosted setup, see the [Poysha deployment guide](../DEPLOYMENT.md).

## Creator endpoints

- `GET /api/auth/username-availability?user=...` returns whether a public username is available. Registration checks availability again when creating the account.
- `POST /api/auth/register` — create a creator account and profile using `fullName`, `email`, `username`, and `password`. Returns an HTTP-only session cookie.
- `POST /api/auth/login` — log in and receive the HTTP-only session cookie.
- `POST /api/auth/logout` — revoke the current creator session and clear its cookie.
- `GET /api/auth/me` — get the authenticated account and creator profile.
- `GET /api/creator/profile` — get the authenticated creator's profile.
- `PATCH /api/creator/profile` — update the authenticated creator's full name, username, bio, about, or profile photo.
- `GET /api/creator/earnings` — get the authenticated creator's earnings summary in BDT.
- `GET /api/creator/analytics` — get Chokh pageviews and traffic breakdowns for the signed-in creator's public profile.

Earnings are stored as ledger records in `creator_earnings` with `pending`, `available`, or `paid` status. This API exposes a read-only summary; records should be created or updated only by trusted server-side payment or revenue-processing code, not by creator clients.

## Account and data boundaries

- `users.id` identifies an account. `creator_profiles.id` identifies its creator profile and is the ID referenced by earnings and checkouts. A username is a public URL segment and can change.
- Protected requests resolve the current account and role from PostgreSQL. The session cookie identifies the account.
- `admin`, `login`, and `register` are reserved by both the API and database. If a legacy database already has one of these usernames, reassign it with the creator before applying migration `0004`.
- Migration `0013` reserves `join` for signup. Check for an existing owner with `SELECT id FROM creator_profiles WHERE lower(username) = 'join';` before deploying the route. If a row exists, coordinate the username change with the creator before applying the migration.
- PostgreSQL blocks deletion of a creator profile with earnings records. Simulated checkouts live in `mock_payments` and use separate status and timestamp fields. Older checkouts have an estimated creation time based on their original expiry. Settlement or cancellation times are recorded for new transitions.

## Owner console

Apply migrations with `npm run migrate` from `backend`. Set `ADMIN_TOTP_KEY` in the backend environment to 32 random bytes encoded as base64url. Keep this value stable and private. It decrypts the authenticator enrollment stored in PostgreSQL. This command generates a new key for a fresh installation.

```bash
node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url") + "\n")'
```

From a private terminal in `backend`, run `npm run admin:provision -- owner@example.com` with an email that is separate from your creator account. Enter a dedicated password and add the displayed setup key to your authenticator app as a time-based account. Open `/admin` on the frontend and sign in with the six-digit code. The console allows one 30-minute owner session at a time; sign-out revokes it.

The owner console provides site-wide and per-creator Chokh traffic, creator search, recent financial records, and suspension history. Creator activity starts recording from this release. Suspension takes the public profile offline and blocks creator sign-in, protected creator actions, and mock checkout creation or completion while active. Restore access from the same creator detail screen. Suspensions and restorations require a reason and are logged.

## Payment ledger and reconciliation

Open **Admin → Finance → Payment ledger** to inspect BDT payment intents, confirmed support, and reconciliation findings. Pending payments are flagged after 30 minutes. A payment can still be confirmed later once the provider verifies capture. Use the reference filter to find a confirmed reference or one recorded in a finding. The ledger starts empty and keeps historic recorded earnings and test payments in their existing reports.

The future gateway adapter should use `src/services/support-payments.js` from trusted server code:

1. Persist a checkout intent with `createPaymentIntent` before sending the supporter to the gateway. Reuse the same intent UUID as the merchant order ID on retries. Use the returned immutable payment terms to initiate the provider request.
2. Authenticate provider notifications and validate capture against the merchant account, order ID, amount, and currency on the server. Pass only independently verified captured-payment details to `recordVerifiedCapture`.
3. Treat an exact replay as already recorded. Send review results to Finance for investigation. Eligible captures create one pending creator earnings entry for the full captured amount in the same PostgreSQL transaction. Bank settlement, payouts, and refunds are separate integration work.

The hosted sandbox uses `ENABLE_MOCK_CHECKOUT=true` to include completed checkout records in the normal creator earnings and withdrawal flow. Configure `SHURJOPAY_SANDBOX_USERNAME`, `SHURJOPAY_SANDBOX_PASSWORD`, and `SHURJOPAY_SANDBOX_PREFIX` to accept new checkouts. This flow uses the sandbox gateway and never settles funds. Keep the flag disabled on deployments that handle live funds.

## Withdrawal fees

New withdrawals reserve the full requested amount and record a 2.5% fee on that amount, rounded to the nearest paisa. The owner sends the displayed payout amount and enters the transfer reference where required. The overview counts fees from paid withdrawals by their approval date in Bangladesh time, including withdrawals funded through mock checkout.

Migration `0014` preserves existing ledger and withdrawal amounts. It identifies historical support fees by matching verified credits to the previous net calculation and retains the previous simulated credits. It records the historical allocation of previously charged credits for older payouts. Requests created with that allocation keep their original fee and payout amounts.

Deploy this as a coordinated cutover. Pause API instances and any payment workers running the old code, back up the database, apply the migration, then start the updated backend and frontend together.

## System health and recovery

Open **Admin → System health** to see the latest API, PostgreSQL, and Chokh reporting checks and prior failure times. The backend samples every 30 seconds by default. Set `HEALTH_MONITOR_MODE=on-demand` to sample only when the owner console requests a health report, which lets Neon sleep during inactivity. Chokh is checked with the configured site and read-only reporting credentials. Detailed health and recovery reports require owner sign-in. The public `GET /api/health/live` endpoint reports API reachability only.

Run these commands from `backend` on the Poysha host with PostgreSQL's native tools on `PATH`:

```bash
npm run backup:create
npm run backup:verify
npm run backup:verify -- <backup-id>
```

The backup records row counts from the same PostgreSQL snapshot as the archive. Verification checks its SHA-256 digest, restores it to a temporary PostgreSQL cluster with a private Unix socket, compares counts for accounts, payments, audit logs and other core tables, including withdrawals for newly created backups, then removes the temporary cluster. Both commands record their outcomes in the owner console.

Before serving traffic from a restored production database, invalidate restored creator and owner sessions. Rotate `JWT_SECRET` across all API instances and clear restored owner-session tokens in the database:

```sql
UPDATE admin_credentials SET session_hash = NULL, session_expires_at = NULL;
```

The default storage location is `~/.poysha/operations`. Set `POYSHA_OPERATIONS_DIR` to change it and use the same private directory for the backend and recovery commands. The directory and archives contain sensitive account and payment data and are restricted to the service account. These commands create local logical backups. They leave scheduling, off-host storage and retention to the deployment. Keep the service's credentials and keys in their own backup location. [PostgreSQL backup and restore documentation](https://www.postgresql.org/docs/current/backup.html)

## Chokh analytics

Create a site for Poysha on your [Chokh instance](https://chokh.dev/quickstart/). Allow your public Poysha hostname, set the Chokh site's reporting timezone to `Asia/Dhaka`, and create a site key with just the `read:stats` scope. Chokh returns the token once when the key is created. See [Chokh's key API](https://chokh.dev/api/#keys).

Set these values in `backend/.env` or the backend deployment environment. The URL and site ID must match the frontend tracker. Production reporting requires an HTTPS Chokh URL.

```dotenv
NEXT_PUBLIC_CHOKH_URL=https://analytics.example.com
NEXT_PUBLIC_CHOKH_SITE_ID=your_site_id
CHOKH_API_KEY=
```

`CHOKH_API_KEY` is Poysha's server-only setting for the Chokh bearer token. Apply the database migration with `npm run migrate` before deploying the backend. The migration uses each existing profile's latest update as a conservative username assignment boundary. Analytics follows the current username from its assignment date, including after a rename.

The report covers seven Dhaka calendar days including today, compared with the seven preceding days. A comparison displays a dash when the earlier period had zero views or was unavailable. Chokh stores and aggregates traffic, while Poysha resolves profile ownership and caches successful reports privately for up to 30 seconds.
