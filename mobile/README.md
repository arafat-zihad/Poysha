# Poysha for iOS and Android

The Expo app uses the existing Poysha creator accounts, public profiles, and Chokh reports. Creators can claim a username or sign in, edit with a private draft, preview the saved or draft profile, share the public link, and see analytics for 7, 30, or 90 days. The account screen links to the full web dashboard.

## Run locally

1. In `backend/`, configure a development database and run `npm ci`, `npm run migrate`, and `npm run dev`. Migration `0018_creator_featured_link` adds the featured link field. Deploy the backend and web changes before distributing the app against that environment.
2. In `mobile/`, run `npm ci`. Set `EXPO_PUBLIC_API_URL` in `.env.local` to the Express API origin. Use your computer's LAN address for a physical phone, or `http://10.0.2.2:5001` for the Android emulator. Use `http://127.0.0.1:5001` for the iOS simulator. Release builds use HTTPS.
3. Run `npm start` and open the project in a matching Expo Go version, or use a local development build with `npx expo run:ios` or `npx expo run:android`.

The default API origin is `https://api.poysha.bd`. Shared links default to `https://poysha.bd`. Set `EXPO_PUBLIC_SITE_URL` for a different public website. Both Expo variables are public configuration.

Run `npm run typecheck`, `npm run lint`, and `npm run bundle` to check the source and export bundles for both platforms. `npm run web` opens a browser layout preview. Creator authentication uses the native API and device secure storage.

## Project layout

- `src/app/` defines sign-in, signup, the creator tabs, profile editing and preview, and tracking-link creation.
- `src/features/` keeps session, profile draft, and sharing logic accessible across screens.
- `src/lib/` contains the API client and platform storage.
- `backend/src/routes/mobile.routes.js` exposes the native API. It shares the creator account and profile code with the web app and uses a distinct bearer session that the backend can revoke on sign-out.
