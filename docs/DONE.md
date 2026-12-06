# Mobile app — what is done

> Updated 2026-12-05, from `team/board.md` and the git log. Open work: [`README.md`](README.md).
> Expo SDK 58 + Expo Router, runs in Expo Go and in the browser, against `tools/mock-server` on `:4010`.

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

Money is a decimal string (big.js). Payment, checkout and transfer requests send an `Idempotency-Key`.
Tests: 131 green (22 suites) and `tsc` clean, run 2026-12-05. Lint and web export were clean at the last Lead gate.
Not yet tested on a real device or a dev build.
