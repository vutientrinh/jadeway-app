# Jadeway: mobile app

The shopper app of **Jadeway**, a learning project about how a **marketplace with a built-in
e-wallet** works (escrow, ledger, refunds). Built with **Expo SDK 58 + Expo Router**. It runs in
**Expo Go** on a real phone and in the browser (`npm run web`), with no native build needed.
The web storefront, seller portal and back office live in [jadeway-web](https://github.com/vutientrinh/jadeway-web).

## What's in the app

| Tab / flow | Screens |
| --- | --- |
| **Home** | Deals, quick actions (Scan QR, Top up, Send), product grid |
| **Categories / Search** | Category tree (from Home → "See all"), search with sort and filters, shop pages |
| **Product** | Gallery, price and discount, variants, shipping, seller, specs, reviews, sticky buy bar |
| **Cart → Checkout → Pay** | Cart grouped by seller, address and shipping, pay by wallet (OTP if needed), order success |
| **Orders** | My orders, order detail with a tracking timeline |
| **Wallet** | Balance with a hide toggle, daily limit, top up, send money, scan QR, my QR, statement, receipts |
| **Me** | Sign in / register / OTP, profile, addresses, help, notifications |

Money is always a decimal string (big.js), never a float. Payment, checkout and transfer requests
send an `Idempotency-Key`, so a retry never charges twice.

## The API and the mock server

The app talks to a backend over `EXPO_PUBLIC_API_URL` (default `http://<expo host>:4010/api`). Its API types are its own:
`src/lib/api/types.ts` (Money, Page, ProblemDetail) and `src/features/<domain>/types.ts`, written from the backend
contract (`jadeway-backend/docs/plan/`). Nothing is imported from the web.

The **mock server is optional**. It is only needed to run the app against fake data while the backend does not serve
the shopper API yet. It is shared with the web and lives in
[jadeway-web](https://github.com/vutientrinh/jadeway-web) (`tools/mock-server`), so to use it clone jadeway-web next to
this repo. It runs on its own port **4010**, with no conflict with the web dev server (5173, which uses in-browser
MSW) or the backend (8081). Expo's Metro server also defaults to 8081, so start it with `npx expo start --port 8082` when the backend runs. Point the app at the mock or at the backend with
`EXPO_PUBLIC_API_URL`.

```
<workspace>/
  jadeway-app/      ← this app
  jadeway-web/      ← only for the optional mock: tools/mock-server on :4010
```

## Run it

1. (Optional) start the mock API, from this repo: `npm run mock`. This is the same as
   `cd ../jadeway-web/tools/mock-server && npm install && npm run mock`.
2. Install and start the app:
   ```bash
   npm install
   npm run start     # QR code for Expo Go
   npm run web       # or open it in the browser
   ```
3. **On a real phone:** connect the phone and computer to the same Wi-Fi. Create `.env.local` with
   `EXPO_PUBLIC_API_URL=http://<your-PC-LAN-IP>:4010/api` (find the IP with `ipconfig`). Install
   **Expo Go** (it must support SDK 58), scan the QR code, and allow local-network access. If
   Windows Firewall asks, allow Node on private networks.
   Without `.env.local` the app uses the Expo dev server's host, falling back to `localhost`.

Demo login: **`0900000001` / `demo123`**. The OTP is `123456`, and the app offers it as a "Dev code ·
Fill" chip. Reset the mock data with `POST http://localhost:4010/__reset`.

The iOS simulator needs a Mac. On Windows, use a real phone, `npm run web`, or an Android emulator
(Android Studio, then `npm run android`).

## Design

Tokens follow the project brand plan ([`docs/design/DESIGN.md`](../docs/design/DESIGN.md)) and match the web app:

- **Colour:** brand teal as the primary colour, tinted neutrals, and a rose accent used only for
  deals and sale prices. Light and dark themes come from the same tokens. The brand gradient is allowed
  only on the home banner, auth, onboarding and splash.
- **Type:** Be Vietnam Pro for titles and money; the platform font for body text.
- **Money:** every amount goes through the `Money` component (`src/ui`). It uses tabular figures
  and a smaller, muted ₫, and the balance is the largest number on its screen.
- Touch targets are at least 44 pt, icons come from Lucide, and the app follows the system
  reduce-motion setting.

Tokens live only in `src/theme`; screens never use raw colours.

## Brand and artwork

- The product name and tagline live in `src/config/brand.ts`. `app.json` repeats the name (a test
  keeps them in sync); never hard-code it anywhere else.
- App icon, adaptive icon, splash and favicon are in `assets/brand`, built by
  `scripts/build-app-icons.js` (usage in the file header).
- Illustrations (unDraw, recoloured to the theme) are SVGs in `assets/illustrations`. After changing
  one, run `npm run illustrations`. Sources and licences: [`docs/design/assets.md`](../docs/design/assets.md).
- Expo Go shows its own icon and splash; the app's icon and splash appear in a development or store build.

## Project layout

```
app/              Expo Router routes: (auth), (tabs)/{index,wallet,cart,me}, categories,
                  product, shop, search, checkout, pay, order-success, orders, wallet/*, notifications
src/lib/api/      client.ts (requests, refresh, ApiError) and types.ts (Money, Id, Page<T>, ProblemDetail)
src/lib/          auth and session (expo-secure-store), query client, query keys, money and date helpers
src/ui/           shared components: Button, Input, OtpInput, Money, AmountKeypad, Icon, StatusBadge, ...
src/theme/        tokens.ts (light/dark), theme.ts, fonts
src/features/<domain>/   account, orders, requests, returns, shop, wallet:
                         types.ts (API types), api.ts (hooks), logic.ts, screens.tsx, tests
```

Import rules (enforced by `eslint.config.mjs`):

- A feature may import another feature only through its `types.ts` (`import type`). Shared code goes to `src/lib` or `src/ui`.
- `src/ui`, `src/theme` and `src/config` import no feature.
- No import from the web (`@web/*`, `**/jadeway-web/**`); API types live in `types.ts` files.
- `import/no-cycle` is on for `src/features`, `src/lib` and `app`.
- Routes in `app/` may import any feature. Orders and returns are joined there (`app/orders/*`).

Dev-only: the "Simulate bank transfer (dev)" buttons and the `BANKSIM:` QR route show only in `__DEV__` builds.

## Stack

Expo 58 · React Native 0.88 · Expo Router · TypeScript (strict) · TanStack Query · Zod · NativeWind ·
expo-secure-store · Reanimated · expo-camera · Lucide icons · Jest (jest-expo) + React Native Testing Library.

## Quality gate

Run these from this folder before you push:

```bash
npx tsc --noEmit
npx expo lint          # 0 errors, 0 warnings
npx jest               # 35 suites, 209 tests
npx expo export --platform web
```

## Notes

- Registration asks for the password before the OTP, matching `POST /auth/register` and the web
  flow. The account becomes active after phone verification.
- `saveImageToLibrary(uri)` (`src/lib/image-library.ts`) saves a local `file://` image with
  write-only photo permission and returns `{ ok, message }`.
- Chrome device emulation (`npm run web`) draws no status bar or notch, so safe-area insets only show
  on a real device or a simulator.
- `Screen` renders the offline banner at the top of every screen while `onlineManager` reports offline.
