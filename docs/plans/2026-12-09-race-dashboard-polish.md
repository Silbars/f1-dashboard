# Race Dashboard Polish — implementation handoff

> **For implementer:** Use TDD per vertical slice: write a failing regression test, record the meaningful RED assertion, implement the smallest change, record GREEN, then commit that slice. See the sibling `2026-12-09-race-dashboard-polish-design.md` for approved direction and upstream citations.

**Goal:** Make the core F1 screens fast to read and operate, especially on mobile, and fix the blocked photos and Jolpica refresh requests.

**Architecture:** Keep the existing SPA, query cache, Express and Socket.io surfaces. Change logic at the existing image policy, upstream request, and component boundaries; preserve existing persisted data and routes. Reuse accessible native HTML controls and shared states.

**Tech stack:** Node 26, TypeScript, React 19, Vite, React Router, Tailwind 4, TanStack Query, Vitest, Express, Helmet, MongoDB, Socket.io.

**Workspace:** Local branch `feat/race-dashboard-polish`, `/Users/silbars/.hermes/worktrees/f1-dashboard-polish`; original checkout is read-only. Base is `49c4a24`. Worktree has isolated npm dependencies copied from the original lockfile install if a fresh installation is unavailable. Do not touch real `.env`, deployment, remote, profiles, or production MongoDB. Do not commit generated assets, test recordings, or local config. Use test fixtures or in-memory Mongo. Baseline: 153 server + 38 client tests and typecheck passed in original checkout before changes.

## 1. Restore browser access to headshots

- Files: `server/src/app.ts`, `server/test/health.test.ts`.
- RED: parse the `img-src` directive from the real Supertest response; require exactly the existing sources plus `https://media.formula1.com`. Assert `connect-src`, worker and child directives still pass existing tests. Do not add `https:` or `*` to `img-src`.
- GREEN: add only the verified image host to Helmet `imgSrc`. Keep images coming directly from the host. Missing URLs and network failures continue showing a driver code; extending upstream photo coverage is a separately reported follow-up, not part of this fix.
- Verify `npm test -w server -- test/health.test.ts`; commit `fix(server): allow F1 headshots in image policy`.

## 2. Identify the app in Jolpica requests

- Files: `server/src/services/jolpica.ts`, `server/src/services/queue.ts`, new `server/test/jolpica.test.ts`; existing `server/test/queue.test.ts`, `server/test/cache.test.ts`, `server/test/f1data.test.ts` should remain green.
- RED: stub the HTTP transport with valid Jolpica fixtures and inspect `new Headers(init.headers)`. A representative Jolpica call must include `Accept: application/json` and exact `User-Agent: Silbars-F1-Dashboard/1.0 (+https://github.com/Silbars/f1-dashboard)`. Another test verifies that generic `fetchJson` / OpenF1 do not receive this Jolpica-specific identity by default. Exercise pagination if possible using stub data and stop before making real upstream calls in the tests.
- GREEN: pass optional per-call headers into `fetchJson`, merge with existing header defaults, then pass the identifying header at the common Jolpica `page()` call so every endpoint and page uses it. Preserve abort timeout, cache fallback, queue limits and retry semantics. Do not retry 403 or spoof another app. Local direct probe with this identity returned HTTP 200 for round 23; absent deployment this does not prove Render is fixed.
- Verify `npm test -w server -- test/jolpica.test.ts test/queue.test.ts test/cache.test.ts test/f1data.test.ts`; commit `fix(server): identify dashboard requests to Jolpica`.

## 3. Make the home screen useful before scrolling

- Files: `client/src/pages/HomePage.tsx`, `client/src/components/Countdown.tsx` only if needed; `server/src/controllers/home.ts`, `server/src/services/home.ts`, shared Home type, and `server/test/home.test.ts` only if extending the Home DTO. New tests near `client/test/homePage.test.tsx` or fixture-driven browser checks.
- RED: render a race-weekend fixture and assert the GP is the focal heading with round, session, local date/time and an explicit schedule CTA; no moving slogan/marquee. Render an end-of-season fixture and assert the most recent known race/winner and a visible route to the replay picker. Test missing winner/no available events without inventing values. If `HomeData` lacks the last result, use existing cached endpoints in a secondary, non-blocking read or add one small optional field without making the existing Home payload depend on a new upstream call succeeding.
- GREEN: make the race module the first content section; put current championship leaders and favourites below. Keep signed-in favourites and empty/loading states. Use real data; do not hardcode calendar or positions. Avoid “every replay” copy when coverage is recent weekends only.
- Verify race-week and off-season at 390 and 1440 px; test keyboard navigation; commit `feat(home): lead with race weekend information`.

## 4. Keep replay controls and map usable together

- Files: `client/src/pages/ReplayPage.tsx`, optional extracted `client/src/features/replay/PlaybackControls.tsx`, relevant tests under `client/test/`.
- RED: fixture-driven rendering or browser test should fail when initial viewport cannot reach Play/Pause and seek; verify ±10 seconds clamps, speed selection, keyboard shortcut behavior without intercepting keys in native controls, and panel switching preserves playback selection. Verify small viewport can still reach last panel content (safe area and reserve space if fixed).
- GREEN: move transport directly under map on desktop and keep it persistently reachable on mobile. Include play/pause, seek, skip, speed and clock; preserve canvas/sockets, selected driver, buffering fallback, race-control notices, strategy, and typed inputs. Mobile Timing / Race Control / Tyre Strategy are accessible tabs or clearly labelled toggles; desktop retains timing tower by the map. Do not pretend fixture playback is a real deployed socket smoke test.
- Verify at 390×844 and 1440×900 with reduced-motion and keyboard checks; run existing replay/strategy tests; commit `feat(replay): keep transport in reach`.

## 5. Make standings and results readable on a phone

- Files: `client/src/pages/StandingsPage.tsx`, `client/src/pages/DriverStandings.tsx`, `client/src/components/SeasonCharts.tsx`, `client/src/pages/SeasonResultsPage.tsx`, and feature tests under `client/test/`.
- RED: phone viewport sees standings rank, driver, points and gap without horizontal scrolling; switching Drivers/Constructors preserves season and canonical URLs. Trends are opt-in and have a touch/keyboard round selector synchronized with the chart; its own scroll is fine. Mobile results initially show event and winner without side-scrolling; the season matrix is still available on demand. Validate contrast/labels without relying on colour alone.
- GREEN: lead with the table; put the chart in a Trends view; use a compact event/winner list at narrow widths and preserve expanded desktop results and matrix interactions. Don’t remove existing metadata or analytics; place secondary fields in an expandable view as needed. Handle long names, tied points, missing positions/results.
- Verify season selector, toggles and mobile widths; run `npm test -w client -- test/progress.test.ts` plus new checks; commit `feat(results): prioritize mobile championship and race results`.

## 6. Clarify the schedule and navigation

- Schedule files: `client/src/pages/SchedulePage.tsx` and its tests. RED: upcoming round has schedule/session details rather than a misleading link to results; a finished round links to Results; next unfinished round is easy to find; map not required for calendar. GREEN: lift the next round card and schedule CTAs; make optional Mapbox world map a secondary view; preserve historical rounds and deep links. Test year-end and absent date/details. Commit `feat(schedule): make next weekend easy to find`.
- Shell files: `client/src/components/Layout.tsx`, `client/src/components/RequireAuth.tsx`, `client/src/pages/LoginPage.tsx`, `client/src/pages/RegisterPage.tsx`, optional `client/src/lib/returnTo.ts` and new tests. RED: on mobile main content’s top position must not change with drawer state; Escape closes and returns focus, navigation dismisses it; keyboard and main activation work at desktop; account remains reachable collapsed. Add regression tests for an internal return path with query/hash, direct login defaults, rejection of scheme/external/protocol-relative/backslash targets, and register/login handoff. GREEN: prefer a native modal/drawer with focus handling rather than hand-rolled global event changes; preserve app’s access rules, keep account visible collapsed, and place livery under Appearance. Preserve current routes; move Standings subnavigation to the page without making URLs disappear. Commit `feat(nav): improve mobile drawer and preserve login destination`.

## 7. Make loading and freshness feedback consistent

- Files: `client/src/components/States.tsx`, `client/src/components/SeasonCharts.tsx`, touched pages as needed, tests under `client/test/`. RED: standings with both responses stale show one warning; chart-only stale still visible once; fresh state has none; failed background refresh leaves existing content visible; cold/loading skeleton reserves the expected section space. If introducing a new timestamp, it must be real and named accurately; otherwise prefer existing round metadata where available.
- GREEN: let the owning view display one status and keep section-level states without duplicate warnings. Distinguish “still loading” from saved data and a failed refresh; don’t call every slow query a Render wake-up. Do not delete `X-Data-Stale`, remove stale fallback, or imply a stale dataset is fresh. Verify `npm test -w client` and commit `feat(ui): consolidate freshness and loading feedback`.

## Verification, handoff and post-deploy checks

- Record RED/GREEN and commands by task. Use real component behavior or HTTP assertions (not tests that only match a source-code string); fixture-driven browser geometry is appropriate for layout. Prefer existing test patterns; adding a heavy dependency only for screenshots is not required. Give explicit blockers for anything not exercised.
- Run `npm test`, `npm run typecheck`, `npm run build`, `git diff --check 49c4a24..HEAD`, `git status --short`, `git log --oneline 49c4a24..HEAD`. Use local Chromium screenshots if available, including a 390 px mobile viewport. Preserve existing replay, rendered stats, unsupported/empty states, and browser back/forward.
- Review spec then code quality in independent contexts; do not mark done on a self-report. No push, merge, PR, deployment, production authentication, or Mongo clearing. On a later authorized deploy, check the exact Render CSP directive, `X-Data-Stale` on `/api/home`, and compare standings `afterRound` to current Jolpica. If a 403 persists, supply sanitized response content type / `cf-ray`, timestamp and client identity to Jolpica without logging any tokens.
- Report exact branch/worktree, commit IDs, tests and remaining limits. If this run cannot implement the full plan, complete and verify the two production fixes first and report exactly which steps remain.
