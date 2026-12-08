# Poysha

Poysha is a creator support platform built for Bangladesh. It gives artists, writers, educators, and other independent creators a page their audience can visit from a social bio, video description, or newsletter. [Visit Poysha.bd](https://poysha.bd)

## How Poysha works

- **Public creator pages.** Claim a username, add a photo and bio, and share `poysha.bd/<username>`. Anyone can open the page without an account.
- **Creator dashboard.** Update your profile, see how many times your page was viewed, measure which shared links bring visitors, and review earnings and withdrawal history.
- **Owner console.** Manage creator accounts and registration, review the audit log, and monitor service health and backup verification. Owner sign-in requires two-factor authentication.

## Local development

Requires Node.js 24 and PostgreSQL.

1. In `backend/`, configure `.env` and create the database, then run `npm ci`, `npm run migrate`, and `npm run dev`. [Backend setup](backend/README.md#local-setup)
2. In `frontend/`, run `npm ci` and `npm run dev`, then open `http://localhost:3000`. [Frontend setup](frontend/README.md#getting-started)

The web app uses Next.js, Tailwind CSS, and shadcn/ui. The Express API uses Drizzle with PostgreSQL, and Chokh supplies traffic analytics. [Deployment guide for Vercel, Render, and Neon](DEPLOYMENT.md)
