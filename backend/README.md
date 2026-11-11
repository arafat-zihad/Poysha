# Poysha backend

## Local setup

1. Install the backend dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set your PostgreSQL credentials and a private `JWT_SECRET`.
3. Create the database named in `DB_NAME`.
4. Run `npm run migrate` to apply the database migrations.
5. Start the API with `npm run dev`.

The API listens on port `5000` by default. `FRONTEND_URL` must be the frontend's HTTP or HTTPS origin; the API uses it for credentialed CORS.

The frontend defaults to `http://localhost:5000` for API requests. For another API host, set `NEXT_PUBLIC_API_URL` in the frontend's `.env.local` file.

## Creator endpoints

- `POST /api/auth/register` — create a creator account and profile.
- `POST /api/auth/login` — log in and receive the HTTP-only session cookie.
- `POST /api/auth/logout` — clear the session cookie.
- `GET /api/auth/me` — get the authenticated account and creator profile.
- `GET /api/creator/profile` — get the authenticated creator's profile.
- `PATCH /api/creator/profile` — update the authenticated creator's username, bio, or profile-photo URL.
- `GET /api/creator/earnings` — get the authenticated creator's earnings summary in BDT.

Earnings are stored as ledger records in `creator_earnings` with `pending`, `available`, or `paid` status. This API exposes a read-only summary; records should be created or updated only by trusted server-side payment or revenue-processing code, not by creator clients.
