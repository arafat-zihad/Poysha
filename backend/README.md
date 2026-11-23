# Poysha backend

## Local setup

1. Install the backend dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set your PostgreSQL credentials and a private `JWT_SECRET`.
3. Create the database named in `DB_NAME`.
4. Run `npm run migrate` to apply the database migrations.
5. Start the API with `npm run dev`.

The API listens on port `5001` by default. `FRONTEND_URL` must be the frontend's HTTP or HTTPS origin; the API uses it for credentialed CORS.

The frontend defaults to `http://localhost:5000` for API requests. For another API host, set `NEXT_PUBLIC_API_URL` in the frontend's `.env.local` file.

## Creator endpoints

- `POST /api/auth/register` — create a creator account and profile.
- `POST /api/auth/login` — log in and receive the HTTP-only session cookie.
- `POST /api/auth/logout` — clear the session cookie.
- `GET /api/auth/me` — get the authenticated account and creator profile.
- `GET /api/creator/profile` — get the authenticated creator's profile.
- `PATCH /api/creator/profile` — update the authenticated creator's username, bio, or profile-photo URL.
- `GET /api/creator/earnings` — get the authenticated creator's earnings summary in BDT.
- `GET /api/creator/analytics` — get Chokh pageviews and traffic breakdowns for the signed-in creator's public profile.

Earnings are stored as ledger records in `creator_earnings` with `pending`, `available`, or `paid` status. This API exposes a read-only summary; records should be created or updated only by trusted server-side payment or revenue-processing code, not by creator clients.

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
