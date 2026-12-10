# Mobile app docs

Done: [`DONE.md`](DONE.md). Run it: [`../README.md`](../README.md). Specs: `docs/product/screens-mobile.md`, `docs/design/DESIGN.md`.

## To do

| # | Task | Notes |
| --- | --- | --- |
| 1 | Check on a real phone / dev build | Only run in Expo Go and web export so far; also check the controls v3 glow and sliding pill on Android/iOS |
| 1b | Controls v3 follow-ups | Shared search field (no label), chip/filter pill, Radio/Checkbox with detail + trailing slot, `IconButton` sm (from TASK-052/053 reports) |
| 2 | Staff guard + missing screens (TASK-032) | Keep staff roles out of the shopper app; add the screens the audit found missing |
| 4 | Check motion on a device | TASK-030 is in; reduce motion and a mid Android phone are not tested yet |
| 5 | i18n en + vi (TASK-031) | Waiting for your decisions; see `docs/i18n/` |
| 6 | Missing screens from the audit (TASK-038) | Money-out slice waits for your decision |
| 7 | Later phases | PIN / biometric (M-04, P4), seller-lite app |
| 8 | Join the real backend | Needs backend auth first; then change `EXPO_PUBLIC_API_URL` |

## Working rules

- Per feature: finish, add 3–5 lines to `DONE.md`, tick it here.
- The mock server is optional and shared with the web: `../jadeway-web/tools/mock-server`, own port :4010 (clone jadeway-web next to this repo to use it). See the root `README.md`.
