This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

For a public deployment, run `npm run build` followed by `npm start`, or use your hosting platform’s production build. Development mode includes a browser overlay with diagnostic details.

## Chokh Analytics

Create a site in your [Chokh instance](https://chokh.dev/quickstart/) and set these variables in `frontend/.env.local` or in the frontend deployment environment before building. The integration requires Node.js 22 or later.

```dotenv
NEXT_PUBLIC_CHOKH_URL=https://analytics.example.com
NEXT_PUBLIC_CHOKH_SITE_ID=your_site_id
```

Restart the development server or rebuild the deployment, visit a creator's public page, and check for a pageview in Chokh. Both variables are required to load the tracker. Pageviews go through `/_pa/collect`. The in-app Analytics tab uses the [backend's read-only Chokh integration](../backend/README.md#chokh-analytics).

Use the HTTPS URL of the Chokh instance you operate or trust. The frontend loads its analytics script through a first-party rewrite and caps collection request bodies at 64 KiB with a five-second read deadline.

For production on Vercel, set the server-only `CHOKH_PROXY_SECRET` in the frontend and set the same secret plus `REAL_IP_HEADER=X-Chokh-Forwarded-For` in Chokh. For other hosting, configure the collection route's address reader for the header that your own edge overwrites before enabling signed forwarding. Without forwarding, Chokh can attribute geography and cookieless visitor deduplication to the proxy. See [Chokh's Next.js guide](https://chokh.dev/nextjs/) and [first-party tracking guide](https://chokh.dev/first-party/).

The tracker runs from the site's root layout. The owner console at `/admin` has a separate root layout. To retain only public creator traffic, exclude `/`, `/login`, `/join`, `/register`, and `/dashboard/*` in the Chokh site's path settings. Creator reports always filter to that creator's public path.

You can start editing the home page by modifying `app/(site)/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
