# Poysha

Poysha is a creator support platform. Creators claim a username, manage their profile, and share a public page.

## Repository layout

| Path | Contents |
| --- | --- |
| `frontend/app/` | Next.js routes, layouts, and route handlers |
| `frontend/src/components/` | Poysha UI grouped by feature |
| `frontend/components/ui/` | Shared shadcn UI components |
| `frontend/src/lib/` | Frontend API clients and shared logic |
| `backend/src/` | Express routes, controllers, services, and database schema |
| `backend/drizzle/` | PostgreSQL migrations and Drizzle metadata |
| `backend/scripts/` | Owner provisioning and database recovery commands |

## Run and deploy

Use Node.js 24. Start with the [backend setup](backend/README.md#local-setup), then run the [frontend](frontend/README.md#getting-started). See the [deployment guide](DEPLOYMENT.md) for Vercel, Render, and Neon.
