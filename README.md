# streamwatch

A self-hosted, privacy-focused Twitch frontend. Watch any live stream with chat
and stream info — no Twitch account, no API keys, no tracking.

Optional local accounts add follows, labels, multiview, per-user settings and
live notifications for followed channels.

> streamwatch is an independent project and is not affiliated with, endorsed
> by or sponsored by Twitch Interactive, Inc.

![A channel playing with chat beside it](docs/screenshots/channel.png)

| Followed channels, grouped by label | Multiview |
|---|---|
| ![Live followed channels grouped by label](docs/screenshots/overview.png) | ![Four streams playing at once](docs/screenshots/multiview.png) |

| Start page | Settings | Mobile |
|---|---|---|
| ![Start page with the channel input](docs/screenshots/landing.png) | ![Per-user settings and the admin section](docs/screenshots/settings.png) | ![Channel view on a phone](docs/screenshots/mobile.png) |

<sub>Screenshots from a demo instance watching public 24/7 channels. The chat messages are sample data, not real users.</sub>

## Self-hosting

Requires Docker with the Compose plugin. Get the latest release, either by
downloading the source archive from
[Releases](https://github.com/wgnrd/Streamwatch/releases) and unpacking it, or
with git:

```bash
git clone --branch v0.1.0 https://github.com/wgnrd/Streamwatch.git
cd Streamwatch
docker compose up -d --build
# → open http://localhost:8081
```

**On a server**, the browser talks to PocketBase directly, so tell the build
where it is. Otherwise accounts won't work, though watching will:

```bash
VITE_PB_URL=http://your-server:8090 docker compose up -d --build
```

To update, fetch the new release (`git fetch --tags && git checkout <tag>`)
and run `docker compose up -d --build` again. Accounts live in the `pb_data`
volume and are kept.

(`docker-compose.yml` maps host port 8081 to the app, and 8090 to PocketBase,
which stores the optional accounts — change the left side of a `ports:`
mapping if that port is already taken on your machine. If you serve
PocketBase from another address, set `VITE_PB_URL` when building.)

That's it — zero configuration. Watching needs no account and nothing to set
up: streamwatch talks to Twitch's public, unauthenticated web APIs directly.

### Accounts and sign-up

- The **first account** created on a new instance becomes its **admin**.
  Upgrading an existing instance makes the oldest account the admin.
- Admins get an **Admin** section in Settings: turn **Open sign-up** off to
  stop new registrations (existing accounts keep working), and promote or
  demote other users. An instance always keeps at least one admin.
- With sign-up closed, an admin can still add accounts in the PocketBase
  dashboard at `http://localhost:8090/_/` (as a PocketBase superuser).

To stop:

```bash
docker compose down
```

### Exposing it beyond your LAN

The backend has no authentication and allows requests from any origin. Anyone
who can reach port 8081 can open `/stream/{channel}`, and each request starts
its own streamlink + ffmpeg process, so a public instance becomes an open
stream relay that uses your CPU and bandwidth. The compose file also publishes
PocketBase on 8090, including its dashboard at `/_/`.

Keep it on your LAN or a VPN (e.g. Tailscale or WireGuard), or put it behind a
reverse proxy that adds TLS and authentication (basic auth or an SSO proxy).
Don't publish 8090 unless you need to: if only the proxy talks to PocketBase,
bind it to localhost (`"127.0.0.1:8090:8090"`). The browser calls PocketBase
directly, so if you proxy it, set `VITE_PB_URL` to the proxied URL.

## How it works

```mermaid
flowchart LR
    subgraph browser["Browser"]
        ui["SvelteKit app"]
    end

    subgraph host["Your Docker host"]
        api["FastAPI backend<br/>serves the app,<br/>/stream, /qualities, /meta"]
        sl["streamlink → ffmpeg<br/>remux to fragmented MP4"]
        pb[("PocketBase<br/>optional accounts")]
    end

    subgraph twitch["Twitch (public endpoints)"]
        hls["Video (HLS)"]
        gql["GQL API"]
        irc["Chat IRC"]
    end

    emotes["7TV · BTTV · FFZ<br/>opt-in emotes"]

    ui -- "video and stream info" --> api
    api --> sl --> hls
    api -- "cached 30 s" --> gql
    ui -- "anonymous WebSocket" --> irc
    ui -- "follows, labels, settings" --> pb
    ui -. "only if enabled" .-> emotes
```

- **Video**: the backend runs [streamlink](https://streamlink.github.io/) piped
  through `ffmpeg` (stream copy, no re-encode) at `/stream/{channel}`.
  streamlink alone outputs raw concatenated TS segments, which have small
  timestamp discontinuities at segment boundaries that browsers reject as
  decode errors; the ffmpeg remux to fragmented MP4 normalizes those into a
  clean stream the `<video>` element can play directly — no client-side
  player library needed.
- **Chat**: the browser connects directly to Twitch IRC over WebSocket
  (`wss://irc-ws.chat.twitch.tv:443`) using an anonymous read-only login
  (`justinfan<random>`). The backend is never involved in chat.
- **Stream info** (title, game, viewer count, avatar): the backend queries
  Twitch's internal GQL endpoint (the same one twitch.tv itself uses) and
  caches the result for 30 seconds, exposed at `/meta/{channel}`.

## Local development

Requires Python 3.12+, Node 20+, and `streamlink`/`ffmpeg` installed locally.

Backend (run from the project root — `backend/main.py` uses absolute
`backend.*` imports, so it won't resolve if you `cd backend` first):

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8080
```

Frontend (proxies `/stream` and `/meta` to `localhost:8080`, see
`frontend/vite.config.ts`):

```bash
cd frontend
npm install
npm run dev
# → open http://localhost:5173
```

The frontend dev server hot-reloads UI changes; the backend's `--reload`
flag does the same for Python changes. You don't need Docker for this loop —
only `streamlink` and `ffmpeg` on your `PATH`. To work on accounts, also run
PocketBase with `docker compose up -d pocketbase`.

### Tests

```bash
pip install -r backend/requirements-dev.txt
python -m pytest backend          # Twitch is mocked; streamlink and ffmpeg are faked

cd frontend
npm test                          # starts a throwaway PocketBase with the repo's migrations
```

The first `npm test` downloads the pinned PocketBase into
`frontend/node_modules/.cache`. CI runs both suites on every pull request.

## Known limitations

- Read-only chat — no sending messages, no Twitch login.
- Live only — no VOD playback or clip browsing.
- One backend subprocess per stream viewer (no multiplexing) — fine for
  personal/small-scale self-hosting, not for serving many concurrent viewers
  of the same channel.

## License

[GPL-3.0](LICENSE)
