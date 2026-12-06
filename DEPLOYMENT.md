# Deploy Poysha

Deploy the Next.js frontend to Vercel, the Express API to Render, and PostgreSQL to Neon. Both app services deploy from the same GitHub repository. Use the free provider domains for a preview or connect `poysha.bd` and `api.poysha.bd` through Cloudflare. The examples place all three services in Singapore.

Vercel Hobby is for personal, non-commercial use. Render Free is suitable for previews and sleeps after 15 minutes without inbound traffic. Allow about a minute for the first request after a sleep. Use an appropriate production plan before running a commercial launch or relying on immediate API responses. [Vercel terms](https://vercel.com/legal/terms) · [Render Free limits](https://render.com/docs/free)

## Free preview using provider domains

Push the prepared branch to GitHub before importing it into Vercel or Render.

1. Create a Neon **Free** project and follow [Prepare Neon](#1-prepare-neon) to run the migrations against its direct endpoint. If provisioning an owner, use the final Vercel URL as `FRONTEND_URL` so the invite opens the preview. [Neon Free plan](https://neon.com/docs/introduction/plans)
2. Import the repository into a Vercel Hobby project with **Root Directory** set to `frontend`, **Framework Preset** set to Next.js, and **Node.js Version** set to 24.x. Copy the project's stable Production URL, such as `https://poysha.vercel.app`. The initial deployment can render the landing page while the API is being set up.
3. Create a Render **Web Service** manually from the same repository. Use the settings below, which match the checked-in Blueprint's runtime settings. The Blueprint is configured for the custom-domain setup.

   | Render setting | Value |
   |---|---|
   | Runtime, instance type, region | Node, Free, Singapore |
   | Root directory | `backend` |
   | Build command | `npm ci` |
   | Start command | `npm start` |
   | Health check path | `/api/health/live` |
   | Runtime environment | `NODE_VERSION=24.x`, `NODE_ENV=production`, `HEALTH_MONITOR_MODE=on-demand` |
   | Frontend origin | `FRONTEND_URL=https://poysha.vercel.app` using your exact Production URL |
   | Database environment | Pooled Neon `DB_HOST`, `DB_NAME`, `DB_USER=poysha_runtime`, and its `DB_PASSWORD`, plus `DB_PORT=5432`, `DB_TLS_MODE=verify-full`, `DB_TLS_CA_FILE=system` |
   | Secrets | `JWT_SECRET` and `ADMIN_TOTP_KEY` generated separately as shown below |

4. Check both `/api/health/live` and `/api/platform/status` on the Render URL. Then set the Vercel **Production** variable `API_PROXY_TARGET` to the Render origin, for example `https://poysha-api.onrender.com`, and redeploy. Leave `NEXT_PUBLIC_API_URL` unset for this setup. The frontend forwards browser API requests through its own origin, so creator and owner cookies work on the stable Vercel domain.
5. Open the stable Vercel URL and test creator signup, sign-in, profile edits, the public profile in a private window, and sign-out. If you provisioned an owner, test setup and MFA there too. Use the exact configured Vercel hostname for authentication. [Vercel external rewrites](https://vercel.com/docs/routing/rewrites#rewrites-to-external-origins)

Check the trusted ingress configuration before opening registrations. With the default empty `TRUSTED_PROXY_CIDRS`, requests behind Render's proxy can share an authentication rate limit. Set this variable only to verified proxy IPs or CIDRs, and verify client IP handling for both the Render service URL and the Vercel rewrite. [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks) · [Express proxy settings](https://expressjs.com/en/guide/behind-proxies.html)

## 1. Prepare Neon

1. Create a project in AWS Asia Pacific (Singapore). For a new installation, use an empty branch. For a cutover with existing data, verify a backup and preserve the existing `ADMIN_TOTP_KEY` before migrating.
2. In Neon's **Connect** dialog, select the target branch, database, and database owner role. Copy the **direct** hostname and the matching database name, user, password, and port `5432` for migrations, owner provisioning, and PostgreSQL backups.
3. Use Node.js 24 and run `npm ci` from `backend`. In the same private terminal, set `DB_HOST` to the direct hostname and set `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_TLS_MODE=verify-full`, and `DB_TLS_CA_FILE=system`. The `system` value uses Node's trusted roots and keeps hostname verification enabled. A private CA can be supplied as an absolute PEM bundle path instead. If you use native PostgreSQL tools with `system`, use a current libpq that supports `sslrootcert=system` or provide a CA bundle path.
4. Run `npm run migrate` against the direct Neon endpoint. Use the checked-in migrations for initialization and future releases. Migration `0006_platform_controls` inserts the required platform controls row, which a schema-only push omits.
5. [Set up the Render database role](#set-up-the-render-database-role) after the migrations succeed. To invite the first Poysha owner, use the direct connection, set `FRONTEND_URL` to the frontend's final HTTPS origin and `ADMIN_TOTP_KEY` to the same value you will use on Render, and run `npm run admin:provision -- owner@example.com` with your actual owner email. Complete the invite through the frontend after deploying.

For a fresh installation, generate `JWT_SECRET` and `ADMIN_TOTP_KEY` separately. Run this command once for each value and store the results in a password manager. Keep the TOTP key with your recovery material because it decrypts the owner enrollment in PostgreSQL. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) · [Neon TLS](https://neon.com/docs/connect/connect-securely)

```sh
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'
```

### Set up the Render database role

Rehearse this on a Neon test branch before configuring Render. In a private `psql` session on the direct endpoint as the database owner, create the login once with a temporary, randomly generated password. Reset the password from the Neon Console after creation and save the new value for Render. Neon creates elevated roles by default through the Console's **Add role** action. [Neon role creation and password handling](https://neon.com/docs/manage/roles#manage-roles-with-sql)

```sql
CREATE ROLE poysha_runtime LOGIN PASSWORD '<temporary-random-password>';
```

From the same `psql` session, run `\i scripts/neon-runtime-grants.sql` if you started it from `backend`. The script grants the current application's table and sequence permissions without putting credentials in the repository. When a later migration adds a table or sequence that the API uses, update and apply the grants before deploying that API version. [Runtime grants](backend/scripts/neon-runtime-grants.sql)

In Neon's **Connect** dialog, select `poysha_runtime` and enable **Connection pooling**. Connect as that role and check the results below before saving its credentials in Render. The role check should show `poysha_runtime` with both permissions false. The second query should return one row with `id = 1`.

```sql
SELECT current_user,
       pg_has_role(current_user, 'neon_superuser', 'MEMBER') AS neon_admin,
       has_schema_privilege(current_user, 'public', 'CREATE') AS can_create_in_public;

SELECT id, registrations_open, maintenance
FROM public.platform_controls
WHERE id = 1;
```

Test creator signup, a profile save, and owner setup and sign-in on the test branch. The API pool waits up to 10 seconds in production to establish a connection or check one out. Set `DB_CONNECTION_TIMEOUT_MS` on Render if you need a different timeout.

## Custom domains on poysha.bd

After preparing Neon, use the remaining steps to deploy with the existing custom-domain configuration.

## 2. Deploy Express to Render

1. Push the deployment preparation to GitHub. In Render, create a **Blueprint** from the repository and branch you intend to deploy. The root `render.yaml` defines one Node web service rooted in `backend`, with `npm ci`, `npm start`, and the `/api/health/live` health check. It uses the Free instance type. If you already have a Render API service, apply those settings to that service to avoid creating a duplicate.
2. Fill the prompted `DB_HOST`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` with the pooled connection details for `poysha_runtime`. Add `JWT_SECRET` and `ADMIN_TOTP_KEY`. The blueprint supplies `NODE_ENV=production`, `FRONTEND_URL=https://poysha.bd`, verified TLS, and on-demand health checks. Add secrets in Render's environment settings and keep them out of GitHub.
3. When the service is live, check `/api/health/live` and `/api/platform/status` on its `onrender.com` URL. The first checks the running process. The second confirms the API can read the migrated database. Use Render logs to diagnose failures before connecting the frontend.

Use **Admin → System health** to check PostgreSQL and Chokh on demand. Render Free has an ephemeral filesystem, including the owner console's local recovery history. Run `npm run backup:create` and `npm run backup:verify` from a trusted machine with the PostgreSQL tools and store the archives and run records off-host. The owner console on Render will only show recovery records present on that instance. [Render Blueprints](https://render.com/docs/blueprint-spec) · [Poysha recovery commands](backend/README.md#system-health-and-recovery)

## 3. Deploy Next.js to Vercel

1. Import the same repository into Vercel. Choose `frontend` as the **Root Directory**, **Next.js** as the framework, and **Node.js 24.x** as the runtime. The project configuration selects `sin1` for server rendering.
2. Set the Production variable `NEXT_PUBLIC_API_URL=https://api.poysha.bd` before the first production build and leave `API_PROXY_TARGET` unset. Next.js embeds the API URL in the browser bundle. Build a new deployment after changing it. Use the dashboard's generated `vercel.app` URL for initial frontend checks and the custom domain for credentialed browser checks.
3. Add `poysha.bd` in the project's **Domains** tab. If you also add `www.poysha.bd`, configure Vercel to redirect it to the apex so browser requests always originate from the one hostname allowed by Express.

If using Chokh, set the matching `NEXT_PUBLIC_CHOKH_URL` and `NEXT_PUBLIC_CHOKH_SITE_ID` on Vercel and Render. Add `CHOKH_PROXY_SECRET` on Vercel and `CHOKH_API_KEY` on Render. Use a reachable HTTPS Chokh instance and follow the signed forwarding setup in the frontend README. For a deployment without Chokh, leave its variables unset. [Vercel monorepos](https://vercel.com/docs/monorepos) · [Vercel regions](https://vercel.com/docs/functions/configuring-functions/region) · [Chokh setup](frontend/README.md#chokh-analytics)

## 4. Connect the Cloudflare DNS records

Keep the current Cloudflare nameservers. Record the previous targets for `@`, `www`, and `api` before changing any active records. Use the exact values provided by the hosting dashboards. Start with **DNS only** (gray cloud) for these records so Vercel and Render can verify domain ownership and provision HTTPS certificates. Existing Cloudflare edge certificates do not replace the provider certificates.

| Cloudflare record | Destination |
|---|---|
| `@` | The apex record shown in Vercel's Domains tab |
| `api` | CNAME to the API service's exact `onrender.com` hostname |
| `www` | The CNAME shown in Vercel if you added the redirect domain |

Add any ownership TXT records the providers request. Clean up conflicting records only for the names you are moving. Preserve mail records and other subdomains. Verify that both providers show valid certificates before testing sign-in. [Vercel custom domains](https://vercel.com/docs/domains/set-up-custom-domain) · [Render and Cloudflare DNS](https://render.com/docs/configure-cloudflare-dns)

## 5. Verify before inviting creators

- Check that `https://api.poysha.bd/api/health/live` and `https://api.poysha.bd/api/platform/status` return JSON over HTTPS.
- On `https://poysha.bd`, use a test creator to claim a username, sign up, save a profile, and open its public URL in a private window. Check the share preview and sign out. Test owner login with MFA and check the System health panel. The direct HTTPS API uses host-only cookies under `api.poysha.bd` and credentialed CORS for `https://poysha.bd`.
- Confirm Render's trusted ingress configuration before opening registrations. Login and signup rate limits use Express's `req.ip`. If trusted proxy IPs or CIDRs are available for your service, configure `TRUSTED_PROXY_CIDRS` and verify that different clients get separate limits. Verify that a caller-supplied forwarding header cannot change the resolved client address. [Render client IP guidance](https://render.com/articles/how-render-handles-ddos-attacks) · [Express proxy settings](https://expressjs.com/en/guide/behind-proxies.html)
- Repeat the landing, sign-in, and public page checks after Render has spun down. Measure the cold start separately from an already-running API. Monitor Neon compute and storage in its console. [Neon pricing](https://neon.com/pricing)
- For later releases with schema changes, coordinate migration and application rollout before Git-triggered deploys. Verify the migration on a branch or disposable database first, take a backup, and deploy the compatible API and frontend in the required order.
