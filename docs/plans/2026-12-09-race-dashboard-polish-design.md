# Race Dashboard Polish — design

**Scope:** The UI/UX audit recommendations and the two reported production bugs. Base: `feat/driver-standings-redesign` at `49c4a24`. This is a local feature branch; publication, Render changes and production database writes are excluded.

## Direction

Design for a **race monitor**: a fan should immediately see what's next, what happened last, and how to watch a replay. Keep the existing dark identity, Archivo / JetBrains Mono, neutral surfaces, limited accents, and team colours as identifiers. Use motion for real state changes and honour reduced motion.

Approaches considered: a cosmetic-only update is cheap but leaves playback and mobile problems; a full shell rewrite costs more and risks core flows; incremental improvements to the existing React/Vite shell are the best fit. Preserve current read-only-page login policy; improve the return path rather than change product access. Keep the existing data sources and state architecture.

## UI and interaction

- **Home:** compact race-weekend overview with the GP, round/session, local start, countdown and schedule CTA. Use last completed race/winner and replay CTA when no next session exists (truthful fallback if unavailable). Show compact championship leaders; favourites are secondary. Remove the rotating slogan and non-interactive marquee from the main dashboard.
- **Replay:** keep transport directly under the desktop map and persistently reachable on phone. Reuse existing Socket.io controls, timing/clock and keyboard shortcuts. Keep Timing / Race Control / Tyre Strategy in mobile views without unmounting playback or obscuring lower content.
- **Standings & Results:** Drivers/Constructors share navigation. Keep rank, driver, points and gap visible on phones; season trends move to an optional view with explicit round selection. Mobile race results show event and winner first; keep the wider season matrix available separately.
- **Schedule:** surface the next unfinished event, use clear upcoming/details vs completed/results actions, and make the optional map secondary. Keep calendar history and existing URLs.
- **Navigation & feedback:** mobile overlay drawer closes on Escape and restores focus; account access works with collapsed desktop rail; move livery to an Appearance control. Keep 44px targets for primary mobile controls. Preserve requested internal route through login/registration; reject external/unsafe return targets. Consolidate duplicate freshness messaging, preserve rendered data during background refetches, and use layout-matched initial skeletons where touched. Keep genuine Render cold start and slow-data states distinct; infrastructure migration is out of scope.

## Production fixes

- **Driver photos:** live CSP blocked verified working headshots on `https://media.formula1.com`. Add only that host to the image directive; keep a fallback when no URL/error and do not open CSP broadly. Follow up on latest-session-only coverage within a bounded lookup (only if it does not jeopardize upstream budget); placeholders remain legitimate.
- **Jolpica refresh:** Render logged upstream HTTP 403. [Jolpica's published client requirement](https://github.com/jolpica/jolpica-f1/discussions/386) is an honest identifying `User-Agent`; [an upstream 403 report](https://github.com/jolpica/jolpica-f1/issues/419) points to the same requirement. Send `Silbars-F1-Dashboard/1.0 (+https://github.com/Silbars/f1-dashboard)` on Jolpica requests only. Keep `Accept: application/json`, cancellation, rate-limits, pagination, and the existing Mongo stale-cache fallback. No proxies or retry loops for 403. The new header returned round 23 locally; verify after Render deployment separately.

## Verification

Tests-first for each vertical slice. Compare desktop 1440×900 and mobile 390×844 against the audit and exercise keyboard navigation, reduced motion, empty states and stale states. Use real browser geometry plus fixtures for protected layouts/replay without production credentials. Run baseline/full npm tests, typecheck and build. Review spec and code in separate contexts before offering to merge, open a PR, keep, or discard the branch.
