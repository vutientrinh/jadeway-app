# Mobile app — what is done

> Updated 2026-12-09, from `team/board.md` and the git log. Open work: [`README.md`](README.md).
> Expo SDK 58 + Expo Router, runs in Expo Go and in the browser, against the shared mock server (`jadeway-web/tools/mock-server`, optional, port `:4010`) or a backend via `EXPO_PUBLIC_API_URL`.

| Area | Delivered |
| --- | --- |
| Foundation (TASK-021) | Expo app, theme, UI kit, API client and auth, tabs, shared mock server; sign in / register / OTP, Me |
| Shopping (TASK-022) | Home, search, categories, product, shop, cart, checkout, pay, order success |
| Orders + wallet (TASK-023) | My orders with tracking timeline, balance, top-up, send money, scan QR, my QR, statement, receipts |
| UI pass (TASK-024, 026, 027) | Brand tokens and `ui-taste` pass, UI kit polish, brand strings, success art |
| Brand (TASK-029) | Logo and imagery on mobile |
| Cleanup (TASK-037) | Categories tab |
| Notifications + offline (TASK-039, 042) | Notifications list, offline banner in `Screen` |
| Top bar (TASK-044) | `BrandBar` in the UI kit, `Screen` top bar, used on the Me tab; wallet strip on the Wallet screen |
| Returns (TASK-040) | Return request and return detail screens (M-21) |
| Controls v3 (TASK-050..053) | Same control tokens as web, radius 6/10/16/full; shared Button, fields with soft focus glow, sliding SegmentedControl, Checkbox/Radio/Switch, menus and picker sheet; `/dev/controls` preview (dev only); auth, Me, shopping, wallet, orders and returns screens moved onto them |
| Motion (TASK-030) | Motion tokens, `Entering` stagger, `Money countUp`, `Bump`, shimmer skeleton, spring sheet, toast exit, tab fade; applied to product grids, order success, wallet balance, statement, top-up success; `BottomBar safeArea` |
| Uploads + video (TASK-060 C) | Return photos upload first (presign → PUT with progress → `{uploadId}`), pick from camera or library, ≤ 5 × 5 MB; product video is the first PDP slide (poster, play, no autoplay); "Received. Completes on <date>" |

Money is a decimal string (big.js). Payment, checkout and transfer requests send an `Idempotency-Key`.
Tests: 151 green (24 suites), `tsc` and lint clean, run 2026-12-09.
Not yet tested on a real device or a dev build.
