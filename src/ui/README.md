# Shared mobile UI

Design source: `docs/design/DESIGN.md` (tokens, Be Vietnam Pro, ledger numerals) + the `ui-taste` skill.
Everything is exported from `@/ui`. Components read colours through `useTokens()` and never hard-code hex.

## Theme (`@/theme/tokens`, `@/theme/theme`)

| Export | What |
|---|---|
| `useTokens()` | Colour tokens for the active scheme (controls v3 adds `field controlBorder fieldBorder controlBorderHover primaryHover primaryActive primarySoft shadowXs focusAlpha`; `glow(color, tokens)` = focus/error shadow): `background card surfaceRaised muted foreground mutedForeground border input primary primaryForeground ring deal dealMuted success warning destructive destructiveForeground scrim statusPending/Processing/Completed/Failed/Refunded` |
| `withAlpha(token, 0.1)` | 10% tints (selected rows, status chips) |
| `radius` | `sm 6` badges/checkboxes/menu items · `md 10` buttons/inputs/menus · `lg 16` cards/sheets/images · `full` pills/avatars (`tokens.radius` is deprecated = 10) |
| `type` | `display h1 h2 h3 body small caption` text styles (Be Vietnam Pro on display/titles/caption, platform font on body). Don't add `fontWeight` to a Be Vietnam Pro style |
| `fontFamily` | `display` (700) · `title` (600) · `money` (600) · `medium` (500) · `mono` |
| `space`, `touchTarget` (48), `motion`, `elevation(level, scheme)` | spacing scale, min target, durations, shadow (none in dark) |
| `useReducedMotion()` (`@/lib/motion`) | true when the OS reduce-motion setting is on |

`deal`/`dealMuted` are for price/discount UI in shopping only.

## Components

| Component | Props |
|---|---|
| `Money` | **The signature: every amount.** `amount` (decimal string), `currency`, `size` (type token, default `body`; `display` for balance/checkout total), `direction` (`in` → `+` success, `out` → `−`), `tone` (`default muted success deal`), `strike`, `style` (number style; mark follows its size/colour). Renders `1.250.000 ₫` |
| `AppText` | `variant` (type token), `tone` (`default muted primary success warning destructive deal`) |
| `Screen` | `children`, `topBar` (a `BrandBar`: rendered first, paints the top inset so the `top` edge is dropped; then `OfflineBanner`, then content), `refreshing`, `onRefresh`, `scroll` (default true), `style`, `edges` (safe-area edges, default all). With a `BottomBar` inside, pass `edges={['top', 'left', 'right']}`, or keep the bar a sibling of `Screen`, so the bottom inset is applied once. Renders `OfflineBanner` first (driven by `useOnline()`), so screens must not add their own |
| `BrandBar` | `onHome` (default `router.navigate('/')`), `right` (default: bell with unread badge, signed-in only). Solid `primary` bar, 44 pt + safe-area inset: inverted `BrandMark` (`tone="onPrimary"`) + name, a "Demo" pill when `isDemoBackend()` (API on :4010). **Tab roots only**: `<Screen topBar={<BrandBar />}>`; never on pushed screens |
| `AppHeader` | `title`, `subtitle`, `onBack` (handler, or `true` = back / Home), `right` (`IconButton`s), **`large`** (h1, no divider: tab roots Home/Wallet/Cart/Me, plus My orders). Pushed screens use the compact default (back + h3 + divider) |
| `IconButton` | `icon`, `accessibilityLabel`, `onPress`, `badge`, `color`, `style`, `variant` (`ghost` default · `secondary soft primary destructive`). Square 48 pt, radius md, scales on press. Header/toolbar actions |
| `PressableScale` | `Pressable` props + `scaleTo` (0.97), `haptic`, `containerStyle` (wrapper, e.g. `flex: 1`). Press feedback for tiles/cards; no scale with reduce motion |
| `SectionHeader` | `title`, `actionLabel`, `onAction` ("See all" link, 48 pt) |
| `Button` | `title`, `onPress`, `variant` (`primary secondary soft ghost destructive link`), `icon`, `loading`, `disabled`, `size` (`md` 48 pt · `sm` 40 pt + hit slop). Pressed = darker fill + scale 0.98 (primary also a light haptic); disabled 50%. Destructive only inside a confirm sheet. Keyboard focus (web) = glow |
| `TextField` / `Textarea` / `SelectField` | `label`, `error`, `hint`, `leading`, `trailing`, plus `TextInputProps` (`SelectField`: `value`, `placeholder`, `onPress`, `open`). One field chrome (`FieldFrame`): `field` fill, `fieldBorder`; focus = `ring` border + 4 px glow; error = `destructive` border + same glow; never a second border. Read-only/disabled = `muted` |
| `SegmentedControl` (alias `SegmentedTabs`) | `items` `{key,label,count?}`, `selected`, `onChange`, `label`. `muted` track, one `field` pill that slides (Reanimated, 200 ms, `(.2,0,0,1)`; instant on first layout and with reduce motion) |
| `Checkbox` / `Radio` / `Switch` | `checked`+`onChange` / `selected`+`onSelect` / `value`+`onValueChange`, `label`, `disabled`; 18 pt / 18 pt / 36×20 visual in a 48 pt row |
| `MenuPanel`, `MenuItem`, `MenuDivider`, `PickerSheet` | Menu panel radius md, 48 pt items (`selected` check, `checked` multi, `destructive` last). `PickerSheet` = options in a `BottomSheet`, follows the app theme |
| `CatalogImage` | `uri`, `size` (fixed square) or `fill` (square at parent width), `rounded` (lg), `accessibilityLabel`. Muted plate; data-SVG, bitmap or ImageOff placeholder |
| `BottomBar` | `action` `{ title, onPress, disabled, loading, icon }`, `amount` + `label` ("Total") + `caption`, or `children` for a custom left side; `secondaryAction`; `onHeight`. Absolute, card surface, hairline top, bottom = max(safe-area, 12) |
| `PasswordToggle` | `visible`, `onToggle`, for `TextField trailing` |
| `OtpInput` | `value`, `onChange`, `onComplete`, `length`, `error`, `disabled`, `autoFocus`; ref `.focus()` |
| `StatusBadge` | `status`, `tone`, `icon` (Lucide name), `label`; icon + label |
| `Card` | Units you act on (product, address, payment method). Border only, radius lg |
| `ListItem` / `ListRow` | `title`, `subtitle`, `leading`, `trailing`, `onPress`, `chevron`, `divider`, `inset` (16 pt side padding inside `ListGroup`), `dividerInset` (start the divider under the text), `destructive`. Full-bleed lists |
| `ListGroup` | `label`, `children`: edge-to-edge settings block (cancels the screen padding); rows use `inset` |
| `IconTile` | `icon`, `tone` (`primary muted destructive success`), `size` (40): round tinted icon for row leading/shortcut tiles |
| `Divider`, `Skeleton` (`width`/`height`, or `aspectRatio` for a real square on web; `rounded` radius key; pulses in sync, static with reduce motion), `EmptyState`, `ErrorState` (see Brand and artwork) | |
| `BottomSheet` | `visible`, `title`, `onClose`; elevation 2, fades when reduce motion is on |
| `Toast` | `visible`, `message`, `icon`, `actionLabel`, `onAction`, `onDismiss`. Slides up + fades in (180 ms) |
| `OfflineBanner`, `QuantityStepper`, `Icon` (`name`: typed Lucide name) | |

## Brand and artwork (TASK-029)

| Export | Props / rules |
|---|---|
| `brand` (`@/config/brand`) | `name`, `shortName`, `tagline`. Use it in every title and share text; never type the product name |
| `BrandMark`, `Wordmark` | Logo mark (`size`) and mark + name lockup |
| `BrandGradient` | `style`, `children`; stops = `tokens.brandGradient`, text on it = `primaryForeground`. Only hero, auth, onboarding, splash |
| `Illustration` | `name` (`IllustrationName`, 15 scenes, same names as web), `height` (160). Decorative: always add a text title. Never on lists, tables, forms or the wallet card |
| `EmptyState` | `title`, `description`, one `action`, `illustration`. Without `illustration`, these icons pick a scene: `ShoppingCart Package PackageSearch SearchX Bell BellOff ReceiptText Heart MapPin WifiOff`. Other icons keep the tinted tile; `illustration={null}` forces the tile |
| `ErrorState` | `message`, `retry`; inline by default. `illustration="error-generic"` or `"offline"` when the error is the whole screen |
| `CampaignStrip` | `query={useCampaigns()}` (`@/lib/campaigns`); home banner strip, edge to edge inside a 16 pt screen |

## Motion (TASK-030)

Tokens in `@/theme/tokens`: `motion.fast 120` (press, toggles, exits) · `base 200` (menus, toasts, tab content, list items) · `slow 320` (sheets, count-ups) · `hero 700` (success moments only; 600–900 in DESIGN.md §5). `spring` for the sheet and the badge bump; `standardEasing` / `exitEasing` come from `@/ui`. Nothing else may exceed `slow`, except the skeleton loop. Reduce motion = a 120 ms cross-fade, no movement, count-ups show the final value.

| API | Use it for |
| --- | --- |
| `Entering index enabled? distance? duration?` | A list item's first appearance: fade + 8 pt rise, `index × 30 ms` later (first 8 items). Mount only, so scrolling never replays it. `enabled={false}` = no animation (cached data). `distance={0}` = fade only |
| `Money countUp` / `countUp="first"` | Balances and totals: counts to the new value in 320 ms (`"first"` also counts up on mount). Exact at both ends; the spoken label is always the final amount. `useCountUp(value)` for custom text |
| `Bump trigger` | One spring scale (1.25 → 1) each time `trigger` changes; the cart tab icon uses it on add to cart |
| `BottomSheet` | Springs up with a fading scrim (exit 200 ms); cross-fade with reduce motion |
| `Toast` | 200 ms slide + fade in, 120 ms fade out |
| `Skeleton` | Soft highlight sweep (one shared clock); static with reduce motion |
| Tabs | `animation: 'fade'` (200 ms) between tab screens |
| `BottomBar safeArea={false}` | On tab screens (Cart), where the tab bar already clears the home indicator |

## Tests

`jest.setup.tsx` mocks `lucide-react-native` globally: every icon renders `<View testID="icon-<Name>" />`. Don't add a local `jest.mock('@/ui/icon')`.


## Controls preview

`/dev/controls` (dev builds only; redirects home in production) lists every control in every state, with a theme toggle. Controls live in `controls.tsx`; Jest replaces Reanimated for them through `@/ui/reanimated` (see `jest.setup.tsx`).
