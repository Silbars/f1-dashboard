# F1 Dashboard

An unofficial Formula 1 fan dashboard: the season's schedule, results, standings, drivers and teams in one place, a **race replay track map** with every car moving around the circuit, and accounts to follow a favourite driver and team. Every page is open to everyone; an account is optional. Built as an end-term project.

- **Live site:** https://f1.seturia.dev
- **Repository:** https://github.com/Silbars/f1-dashboard

> The live site is self-hosted behind a Cloudflare Tunnel.

## Problem statement

Following a Formula 1 season means jumping between sites for the calendar, results, standings and driver pages, and there is no free way to rewatch where every car was during a race you missed. The data does exist in two open APIs (Jolpica for results and standings, OpenF1 for car positions), but they are rate-limited, occasionally down, and not designed to be called directly from a browser.

## Target users

- **F1 fans who follow the season.** They want the next session's countdown, the latest results and the championship tables in one fast place, and a favourite driver and team that personalise the home page.
- **Fans who missed a race or want to study one.** They want to replay a recent Race or Sprint with every car moving on a track map and a live leaderboard, and to compare two drivers across a season.

## Solution

The server sits between the browser and the two APIs. It queues and caches every upstream request in MongoDB (serving the last saved copy when an API is down), and a weekly job stores the newest race weekends as compressed minute-by-minute position data so a replay never waits on OpenF1. The React app then offers the schedule, results, standings, driver and team pages, a Head-to-Head comparison, and the race replay, which streams car positions over Socket.io from a per-viewer playback clock that the server controls. Every page is public; an optional account (an email and password) adds a favourite driver and team.

## Features

- **Home**: a live countdown to the next session, the next race's circuit, season progress (rounds completed out of the total), the latest winner, the top 10 of the drivers' and constructors' standings, and, when logged in, your favourite driver and team with their current position and points.
- **Schedule**: a large map with a numbered pin per circuit, which gives way to the track as a raised white line once you zoom in, a details panel for the chosen race (flag, circuit, dates, every session in your time or the circuit's, winner and pole) and a sideways row of race cards with a "Sprint" tag, a Completed / Next / Upcoming status and the circuit layout. Choosing a race flies the map to its circuit, and a compass dial turns the map: drag it round for any direction, click it for north. A season selector goes back to 1950. Each round links to its results.
- **Results** (`/results`): a season overview with cards for the season's leaders (most wins, poles, podiums, longest win streak and more), a Grand Prix table (winner, pole and sprint winner per round) and a driver matrix of points or positions by round, switchable between combined, Grand Prix and sprint. Each round also has its own page with race, sprint and qualifying results, switchable with tabs, under a podium of the top three with the fastest lap, or the first four on the grid for qualifying.
- **Standings**: drivers' and constructors' championship tables for any season, linking to each driver's or team's page, with charts of points and position by round. Pointing at a round on a chart shows the table as it stood then.
- **Drivers and Teams**: cards laid out like the ones on formula1.com, with its driver photos, number lettering, cars and team logos from 2024 on (earlier seasons use OpenF1 headshots, or the driver's code), and a detail page per driver (round-by-round grid, finish, status and points) and per team (its drivers and best finish per round). Teams are shown in their team colours.
- **Head-to-Head** (`/head-to-head`): every pair of team-mates with their photos, and bars in the team colours showing how often each was ahead of the other in qualifying and in races. Pick a pair, or any two drivers of a season, to compare points (race and sprint), wins, podiums, non-finishes, how often each finished ahead in the race and in qualifying, and a race-by-race table of who was ahead and by how many places. It starts with the top two of the championship.
- **Race replay** (`/replay`): the Race, and the Sprint on sprint weekends, of the 3 most recent Grand Prix weekends. A full-window player with three views. **Race** has every car on a track map drawn from real GPS data, with turn numbers, sectors, the direction of travel and the active aero zones, the running order, the closest battles and race control. **Battle** compares two drivers: the map is coloured by who was quicker in each of 14 sections, beside their live speeds, sector times, mini-sectors and the gap around the lap. **Timing** is the full timing screen. Play, pause, seek and 1×–16× speed; Space plays and pauses, ← and → jump 10 seconds; clicking a driver or a close battle opens the comparison. Nothing on screen gives away what happens later in the race.
- **Team colours**: pick a team in the sidebar to give the app its colours, car and logo. Until you do, it uses your favourite team's, or F1 red.
- **Accounts**: register, log in and log out; pick a favourite driver and team on the profile page; delete the account. Accounts are optional: only the profile page needs one.
- **Resilience**: if the upstream data source fails, the app serves the last saved copy and shows a "Showing saved data" notice instead of an error.

## Tech stack

| Layer    | Tools                                                                         |
| -------- | ----------------------------------------------------------------------------- |
| Language | TypeScript everywhere, run directly by Node 26 on the server (no build step)  |
| Server   | Express 5, Socket.io 4, Mongoose 9 (MongoDB), Zod validation, JWT in an httpOnly cookie, bcrypt, Helmet, express-rate-limit |
| Client   | React 19, Vite, React Router 7, TanStack Query 5, Tailwind CSS 4, Motion, Mapbox GL, Canvas 2D, socket.io-client |
| Tests    | Vitest, Supertest, mongodb-memory-server                                      |
| Ops      | Docker, Cloudflare Tunnel, Render (free web service), MongoDB Atlas, GitHub Actions, gitleaks |

## Architecture

```
Browser (React SPA)
   │  same origin: /api/*, /socket.io and static files
   ▼
Express 5 + Socket.io server ──► MongoDB (Atlas): users, cached F1 data, circuit outlines, stored replays
   │
   ├──► rate-limited queue ──► Jolpica-F1 API   (schedules, results, standings)
   └──► rate-limited queue ──► OpenF1 API       (positions, speeds, laps, race control)

GitHub Actions (Mon + Tue) ──► POST /api/internal/warm ──► stores the newest replays
```

- **npm workspaces**: `shared/` (TypeScript types used by both sides), `server/` and `client/`.
- **Express MVC**: `routes/` declare endpoints and validate params, query and body with Zod; `controllers/` handle requests; `services/` hold the data logic; `models/` are the Mongoose schemas. Errors go through one error handler that returns `{ error: { code, message } }`.
- **Upstream queues**: every upstream request goes through a queue (`server/src/services/queue.ts`) that keeps to the API's limits, merges identical requests in flight and retries `429` responses. Jolpica allows 4 requests per second and 500 per hour; OpenF1 allows 30 per minute, so its queue sends one request every 2.1 seconds. If waiting would take longer than 10 seconds the queue fails fast, so the cache can answer instead.
- **Cache with stale fallback** (`server/src/services/cache.ts`): F1 data and driver photo links are stored in MongoDB and fetched from Jolpica and OpenF1 on request. A copy older than one hour is still served at once and refreshed in the background, so the next request gets the new data; a past season fetched after it ended is never refetched. If the refresh fails, the old copy keeps being served, now with an `X-Data-Stale: true` header, and the client shows the "saved data" notice. If nothing is cached, the API returns `503 UPSTREAM_UNAVAILABLE`.
- **Cloudflare cache** (`server/src/middleware/edgeCache.ts`): the page and public F1 data carry a `Cloudflare-CDN-Cache-Control` header, so Cloudflare can answer without a trip to the server, with a copy it fetched at most about an hour ago. Every other API answer is `no-store`. It takes effect with one Cache Rule on the zone:
  - Expression: `(http.host eq "f1.seturia.dev" and not starts_with(http.request.uri.path, "/socket.io/") and not (http.request.uri.path eq "/api/home" and http.cookie contains "token="))`
  - Eligible for cache. Edge TTL: use the cache-control header if present, bypass cache if not. Browser TTL: respect origin. Always Online must be off, because it turns off serving the old copy during a refresh.
- **Client**: TanStack Query fetches `/api/*` and reads the stale header; the home page's data is requested while its code is still downloading; pages are lazy-loaded behind an error boundary so the nav and footer survive a failed page.
- **Deployment**: one Docker image builds the client and serves it from the Express server, so the API, the socket and the site share an origin (first-party auth cookie, no CORS).

### Race replay

1. **Track outline.** OpenF1 records each car's position (x, y) about four times a second. The server takes one car's fastest clean lap and joins the dots; that outline *is* the circuit, so no track images are needed. The same idea draws the circuit thumbnails on the Schedule: the fastest lap of the newest finished race at each circuit becomes a smooth curve, with more points in corners than on straights, stored once per circuit (`CircuitOutline`). A race whose position feed kept freezing is skipped for the one before; a replay of such a race uses that outline too. The schedule endpoint fetches missing outlines in the background so a page never waits on OpenF1's rate limit, and a circuit with no usable lap is stored empty and not retried.
2. **Storage.** The warm job (`server/src/services/replay/warm.ts`) picks the Race and Sprint sessions of the 3 newest finished weekends, ordered by date. For each one it stores the session's laps (with sector times, mini-sectors and trap speeds), positions, gaps, tyre stints and race-control messages as one gzipped document (`ReplaySession`), then every minute of car positions as a gzipped `[driver, t, x, y, speed]` array (`ReplayChunk`). A race is about 104 minutes and 5 MB. Both carry a `DATA_VERSION`: raise it when the stored format gains something, and the next run fetches older races again. A run that is cut short carries on from the minutes it has. Older weekends are deleted, but only after the new ones are fully stored, so an OpenF1 outage never empties the replay list. Running it twice changes nothing.
3. **Playback.** Each viewer gets their own `ReplayEngine` on the `/replay` Socket.io namespace (`server/src/sockets/`). The server owns the clock: every 250 ms it moves "now" forward by the elapsed time × speed and sends the next 2 seconds × speed of samples ahead of time, the leaderboard when it changes (at most once a second) and any new race-control messages. A missing minute is fetched from OpenF1 on demand, with a "Loading" notice if it takes longer than 300 ms.
4. **Drawing.** The browser keeps the samples in a buffer and, on every animation frame, draws each car where it was at "now", placing it partway between the two samples either side (linear interpolation) so movement is smooth at 60 frames per second. Across a gap of more than 2 seconds the car is held still.
5. **Comparing two drivers.** OpenF1 gives three sector times per lap but not where on the track the timing lines are, so the warm job measures it (`server/src/services/replay/shape.ts`): it finds where the cars were when their sector times ended and takes the middle value. A lap is then turned into 401 times, one for each 1/400 of the way round, pinned to the official sector times. The browser compares two of those (`client/src/lib/battle.ts`). With about four positions a second, 14 sections is as fine as the data can honestly go, and a section closer than 0.05 seconds is shown in grey.
6. **Turns and pit lane.** Turn numbers come from MultiViewer's circuit map, which uses the same coordinates as OpenF1, and the pit lane is the path of the car with the quickest pit stop. The server looks both up when a race is first opened and stores them with it, so the first viewer sees them appear a little after the map.
7. **Active aero zones.** No data feed has them, so `client/src/features/replay/aero.ts` lists them by hand for each race: where they start comes from Formula 1's circuit maps, and where they end from where the race's fastest lap braked. A newly stored race shows none until a line is added for it.
8. **Accessibility.** The canvases have `role="img"` and a label; the Timing view is a real `<table>` and is their text equivalent. All controls are labelled buttons, the speed buttons report `aria-pressed`, and the position slider is a native range input.

| Socket event | Direction | Payload |
| ------------ | --------- | ------- |
| `replay:join` | client → server | `{ sessionKey }` |
| `replay:meta` | server → client | `{ session, drivers, outline, stints, track }` (`track` is `null` until its details are stored) |
| `replay:track` | server → client | `{ corners, pitLane, retired }`, sent once when they have been looked up |
| `replay:play`, `replay:pause` | client → server | – |
| `replay:seek` | client → server | `{ t }` (ms since lights out, clamped to the race) |
| `replay:speed` | client → server | `{ x: 1 \| 2 \| 4 \| 8 \| 16 }` |
| `replay:state` | server → client | `{ playing, speed, t, reset }` on every control change |
| `replay:frames` | server → client | `{ samples: [driver, t, x, y, speed?][] }` |
| `replay:board` | server → client | `{ t, lap, status, rows: [{ n, position, gap, interval, before, compound }] }` (`before`: gap and interval half a minute earlier) |
| `replay:feed` | server → client | `[{ t, category, flag, message }]`: everything race control has said so far, on joining and after a seek |
| `replay:event` | server → client | `{ t, category, flag, message }`: one new message |
| `replay:buffering` | server → client | `{ on }` |
| `replay:error` | server → client | `{ code, message }` (`VALIDATION`, `NOT_FOUND`, `NOT_JOINED`, `INTERNAL`) |

Every client payload is validated with Zod; bad input gets `replay:error` and the socket keeps working. Closing the tab stops that viewer's engine.

### API

| Method | Path                                                      | Auth     |
| ------ | --------------------------------------------------------- | -------- |
| GET    | `/api/health`                                             | –        |
| GET    | `/api/home`                                               | optional |
| GET    | `/api/seasons/:year/schedule` (rounds, with stored circuit outlines) | – |
| GET    | `/api/seasons/:year/overview` (winner, pole, points and qualifying by round) | – |
| GET    | `/api/seasons/:year/races/:round/results?type=race\|sprint\|qualifying` | – |
| GET    | `/api/seasons/:year/standings/drivers\|constructors`      | –        |
| GET    | `/api/seasons/:year/drivers`, `/drivers/:driverId`        | –        |
| GET    | `/api/seasons/:year/teams`, `/teams/:teamId`              | –        |
| GET    | `/api/analytics/:year/head-to-head?a=&b=` (two driver ids) | –       |
| GET    | `/api/replay/sessions` (stored replays, newest first)     | –        |
| GET    | `/api/replay/:sessionKey/timing` (every lap's sector times, mini-sectors and speeds) | – |
| GET    | `/api/replay/:sessionKey/laps/:n/:lap` (when car `n` reached each 1/400 of a lap) | – |
| POST   | `/api/auth/register`, `/api/auth/login` (rate-limited: 20 per 15 min) | – |
| POST   | `/api/auth/logout`                                        | –        |
| GET    | `/api/auth/me`                                            | required |
| PATCH  | `/api/users/me` (display name, favourite driver and team) | required |
| DELETE | `/api/users/me`                                           | required |
| POST   | `/api/internal/warm` (starts the warm job, answers `202`) | `Authorization: Bearer $WARM_TOKEN` |
| GET    | `/api/internal/warm` (status of the last warm run)        | `Authorization: Bearer $WARM_TOKEN` |

The read-only F1 data endpoints above are public by design: they serve open data and hold nothing private. Everything user-specific (`/api/auth/me`, `/api/users/me`) requires the cookie.

## Local setup

Requirements: Node.js 26 or later, npm, and a MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works).

1. Clone and install:

   ```bash
   git clone https://github.com/Silbars/f1-dashboard.git
   ```

   ```bash
   cd f1-dashboard
   ```

   ```bash
   npm ci
   ```

2. Create your environment file. `.env` is git-ignored; never commit it.

   ```bash
   cp .env.example .env
   ```

   Set `MONGODB_URI` to your Atlas connection string, and set `JWT_SECRET` and `WARM_TOKEN` each to the output of:

   ```bash
   openssl rand -hex 32
   ```

   For the map on the Schedule page, also add `VITE_MAPBOX_TOKEN=` with a public [Mapbox](https://www.mapbox.com) token. Without it the page shows the circuit's outline instead.

3. Start the API server (port 3000) and, in a second terminal, the client dev server (port 5173, which proxies `/api` and `/socket.io` to the server):

   ```bash
   npm run dev:server
   ```

   ```bash
   npm run dev:client
   ```

   Open http://localhost:5173.

4. Fill the replays (about 25 minutes, because of OpenF1's rate limit). Until this has run, `/replay` says no replays are stored yet.

   ```bash
   npm run warm -w server
   ```

5. Run the type checker and the tests (the server tests use an in-memory MongoDB and recorded OpenF1 responses, so they need no `.env` and no network):

   ```bash
   npm run typecheck
   ```

   ```bash
   npm test
   ```

**Troubleshooting:** if the server or the warm job exits with `querySrv EBADRESP` (or another `querySrv` error), Node could not resolve the Atlas `mongodb+srv://` address on your network. In Atlas, choose *Connect → Drivers* and copy the standard (legacy) `mongodb://` connection string that lists the three hosts instead.

### Environment variables

The server reads and validates its variables at startup in `server/src/config.ts` and refuses to start if a value is invalid. `VITE_MAPBOX_TOKEN` is only used by the client build.

| Variable      | Required | Default                        | Purpose                                                                 |
| ------------- | -------- | ------------------------------ | ----------------------------------------------------------------------- |
| `MONGODB_URI` | yes (in practice) | `mongodb://localhost:27017/f1` | MongoDB connection string.                                     |
| `JWT_SECRET`  | yes      | –                              | Signs login tokens. At least 32 characters (`openssl rand -hex 32`).    |
| `WARM_TOKEN`  | for the warm endpoint | –                 | Bearer token for `/api/internal/warm`. At least 32 characters. If unset, the endpoint always answers `401`. |
| `VITE_MAPBOX_TOKEN` | no | –                       | Public Mapbox token for the Schedule map. Read by Vite when the client is built, so rebuild after changing it; for Docker, pass it as a build argument. |
| `PORT`        | no       | `3000`                         | HTTP port.                                                              |
| `NODE_ENV`    | no       | `development`                  | `development`, `test` or `production`. In production the server serves the built client, sets secure cookies and trusts the proxy in front of it. |

## Deployment

- **Self-hosted** (https://f1.seturia.dev): the app, its own MongoDB and `cloudflared` run in Docker, and the tunnel makes the site public without opening any router ports. Updating is manual: pull `main` and rebuild the containers.
- **Render blueprint** (`render.yaml`): one free Docker web service with a `/api/health` health check that redeploys on every commit to `main`. `JWT_SECRET` and `WARM_TOKEN` are generated by Render; `MONGODB_URI` and `VITE_MAPBOX_TOKEN` are entered once in the Render dashboard. The free tier sleeps when idle, so the first visit can take up to a minute; the app shows a "Waking up the server…" banner meanwhile. No secrets are stored in the repository.
- **Dockerfile**: a two-stage build. The first stage builds the client with Vite; the second installs only production dependencies, copies the server source and the built client, and runs `node server/src/index.ts` as the unprivileged `node` user.
- **CI** (`.github/workflows/ci.yml`): on every push and pull request, gitleaks scans the full git history for secrets, then `npm ci`, `npm run typecheck` and `npm test` run on Node 26.
- **Weekly replay warm** (`.github/workflows/warm.yml`): every Monday and Tuesday at 06:00 UTC (and on demand), it calls `POST /api/internal/warm`, retrying while Render wakes up, then polls the status once a minute until the job finishes. Polling also keeps the free instance awake for the job. It needs two repository secrets: `APP_URL` (the site's address, no trailing slash) and `WARM_TOKEN`, which must equal the value Render generated.

## Engineering decisions

| Decision                          | Why                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| MERN in TypeScript                | Any stack was allowed, and MERN is the stack from the course. The bottleneck is the upstream APIs' rate limits, not the framework or runtime. |
| Node over Bun                     | The server is a long-running process; Node's garbage collector is more proven there.                                     |
| Vite SPA over Next.js             | A tight deadline, and SEO is not needed.                                                                                  |
| One Render service, same origin   | The auth cookie stays first-party and the socket needs no CORS or proxy setup.                                            |
| Cache in MongoDB, fetch on request | Upstream rate limits, and Render's free tier sleeps, so scheduled jobs on the server would not run reliably.             |
| Serve stale data over an error    | A slightly old standings table is more useful than an error page while the upstream API is down.                          |
| One shared queue per upstream API | Keeps every request inside each API's published limits, even when many pages load at once.                                |
| Replays stored ahead of time      | A full race is about 200 OpenF1 requests (positions and speeds for each minute), which takes 7 minutes at 30 requests per minute. Storing them weekly means a viewer never waits on OpenF1. |
| Weekly warm from GitHub Actions   | Render's free instance sleeps, so the server can't schedule its own jobs; an external cron wakes it and keeps it awake while the job runs. |
| Minute chunks, gzipped JSON       | Positions compress to about a third of their JSON size, and a minute is a natural unit to fetch on demand and to seek into. A whole race is about 5 MB, so 3 weekends fit easily in Atlas's free 512 MB. |
| Server owns the replay clock      | Play, pause, seek and speed have one source of truth, and the server knows exactly which samples to send next. The browser times the clock with its own `performance.now()`, so a wrong computer clock can't shift playback. |
| Interpolate in the browser        | Positions arrive about 4 times a second but the screen draws 60 times a second; blending between samples makes movement smooth without sending more data. |
| Team colours keyed by constructor id | OpenF1 and Jolpica name teams differently ("Red Bull Racing" vs "Red Bull"), so names can't be matched reliably. The colours are a short hand-kept list in `server/src/services/teamColours.ts`; a new team shows a grey fallback until it is added. |
| Self-hosted, with Render as backup | The self-hosted site has no cold starts; the backup keeps the app reachable if it goes offline. Docker runs the same image on both. |
| No Gemini, no Cloudinary          | They were only needed to match the syllabus; the app has no AI features or uploads.                                       |

## Roadmap

- Pit Stops analytics page, and the fastest pit stop on Home.
- Live mode: follow a race while it happens, using the same track map.
- Replays of older weekends (retention is 3 weekends for now).

## Data sources

- **[Jolpica-F1](https://github.com/jolpica/jolpica-f1)**: schedules, results, standings, drivers and teams, through its Ergast-compatible API at `api.jolpi.ca`. Thanks to the Jolpica maintainers for keeping the Ergast data alive.
- **[OpenF1](https://openf1.org)**: car positions and speeds, laps, sector times, gaps, tyre stints, race-control messages and team colours for the race replay, plus driver headshots and circuit outlines for the cards and the schedule, on its free tier. Used non-commercially.
- **[MultiViewer](https://multiviewer.app)**: turn numbers and positions for the replay map, from its unofficial circuit API.
- **[Mapbox](https://www.mapbox.com)**: the map on the Schedule page.
- **[bacinger/f1-circuits](https://github.com/bacinger/f1-circuits)**: surveyed circuit traces, used once to measure where each OpenF1 outline sits on the map (`client/src/lib/trackOnMap.ts`).
- **[flagcdn.com](https://flagcdn.com)**: the country flags on the Schedule, saved as small PNGs in `client/public/flags`.
- **[formula1.com](https://www.formula1.com)**: driver photos, number lettering, car images, team logos and the Formula1 typeface used across the app, loaded from its servers (`client/src/lib/f1Media.ts`). The card background patterns (`client/public/f1`) and round flags (`client/public/flags/round`) are saved copies.

These images, logos and the typeface belong to Formula 1 and the teams; using them needs their permission.

---

Unofficial fan project. Not associated with Formula 1, the FIA or Formula One Management.
