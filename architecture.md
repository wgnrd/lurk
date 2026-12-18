# StreamWatch — Self-Hosted Privacy-Focused Twitch Frontend
## Architecture & Implementation Spec

> **Note:** This is the original spec, written before the app was built (under
> its working title StreamWatch), and
> kept for history. It is out of date in places: video now plays as a
> fragmented-MP4 stream (streamlink piped through ffmpeg) in a plain `<video>`
> element, not with hls.js; there are optional local accounts via PocketBase,
> not "no accounts"; and docker-compose runs two services (the app and
> PocketBase), not a single container. See [README.md](README.md) for how the
> app works now.
 
---
 
## Overview
 
A self-hosted web app that lets you watch any Twitch stream with full chat and stream info, without any Twitch tracking or account requirement. Built to run as a single Docker container.
 
**Core principle:** Zero required configuration for self-hosters. No Twitch API keys, no OAuth, no accounts.
 
---
 
## Tech Stack
 
| Layer | Choice | Reason |
|---|---|---|
| Backend | Python 3.12 + FastAPI | streamlink is Python-native; subprocess management is trivial |
| Frontend | SvelteKit (static build) | Served by FastAPI; familiar stack |
| Video | hls.js | Plays the streamlink HLS proxy in-browser |
| Styling | Tailwind CSS | Utility-first, no build complexity |
| Container | Docker + docker-compose | Single container, zero external deps |
 
---
 
## Architecture
 
```
┌─────────────────────────────────────────────────┐
│                    Browser                       │
│                                                  │
│  ┌─────────────┐  ┌──────────┐  ┌────────────┐ │
│  │  <video>    │  │  Chat    │  │  Stream    │ │
│  │  (hls.js)   │  │  pane    │  │  metadata  │ │
│  └──────┬──────┘  └────┬─────┘  └─────┬──────┘ │
│         │              │               │         │
└─────────┼──────────────┼───────────────┼─────────┘
          │              │               │
          ▼              ▼               ▼
   GET /stream/    wss://irc-ws.    GET /meta/
   {channel}       chat.twitch.tv   {channel}
   (proxied HLS)   (browser direct) (backend)
          │                               │
          ▼                               ▼
┌─────────────────────┐      ┌────────────────────────┐
│   FastAPI Backend   │      │   Twitch GQL API       │
│                     │      │   gql.twitch.tv/gql    │
│  streamlink         │      │   (no auth required)   │
│  subprocess         │      └────────────────────────┘
│  (--stdout pipe)    │
└─────────────────────┘
```
 
**Note on chat:** The browser connects directly to `wss://irc-ws.chat.twitch.tv:443` using anonymous read-only credentials (`NICK justinfan<random_digits>`). No backend relay needed.
 
---
 
## Project Structure
 
```
streamwatch/
├── backend/
│   ├── main.py               # FastAPI app entry point
│   ├── routes/
│   │   ├── stream.py         # /stream/{channel} — HLS proxy
│   │   └── meta.py           # /meta/{channel} — stream metadata
│   ├── services/
│   │   ├── streamlink.py     # subprocess management
│   │   └── twitch_gql.py     # GQL query helpers
│   └── requirements.txt
│
├── frontend/                 # SvelteKit app
│   ├── src/
│   │   ├── routes/
│   │   │   └── +page.svelte  # Main page (channel input → player view)
│   │   ├── lib/
│   │   │   ├── Player.svelte     # hls.js video player
│   │   │   ├── Chat.svelte       # IRC WebSocket chat
│   │   │   ├── StreamInfo.svelte # Title, game, viewer count
│   │   │   └── chat.ts           # IRC protocol logic
│   │   └── app.html
│   ├── package.json
│   ├── svelte.config.js      # adapter-static
│   └── vite.config.ts
│
├── docker-compose.yml
├── Dockerfile
└── README.md
```
 
---
 
## Backend Implementation
 
### 1. Stream Proxy — `routes/stream.py`
 
Runs `streamlink` as a subprocess with `--stdout` to pipe the best-quality HLS stream, then streams the response to the browser.
 
```python
# GET /stream/{channel}
# Returns: StreamingResponse (video/mp2t or proxied HLS)
```
 
**streamlink command:**
```bash
streamlink --stdout https://twitch.tv/{channel} best
```
 
**Key details:**
- Use `asyncio.create_subprocess_exec` (non-blocking)
- `StreamingResponse` with `media_type="video/mp2t"` for raw transport stream
- Kill subprocess on client disconnect (important — no orphan processes)
- One subprocess per active request; track active streams in a dict keyed by channel name
- If a second request comes in for the same channel, reuse the existing subprocess or restart it
### 2. Metadata — `routes/meta.py`
 
Queries Twitch's internal GQL endpoint. No auth, no client registration.
 
```python
# GET /meta/{channel}
# Returns: { title, game, viewers, thumbnail_url, is_live }
```
 
**GQL request:**
```python
url = "https://gql.twitch.tv/gql"
headers = {
    "Client-ID": "kimne78kx3ncx6brgo4mv6wki5h1ko",  # Twitch's own web client ID
    "Content-Type": "application/json",
}
payload = [
    {
        "operationName": "StreamMetadata",
        "variables": {"channelLogin": channel},
        "query": """
            query StreamMetadata($channelLogin: String!) {
                user(login: $channelLogin) {
                    stream {
                        title
                        viewersCount
                        game { name }
                    }
                    profileImageURL(width: 70)
                }
            }
        """
    }
]
```
 
Use `httpx` (async) to make the request. Cache the result for 30 seconds to avoid hammering GQL on page load.
 
### 3. FastAPI App — `main.py`
 
```python
# Serves:
# - /stream/{channel}  — stream proxy
# - /meta/{channel}    — metadata JSON
# - /*                 — static SvelteKit build (catch-all)
 
app.mount("/", StaticFiles(directory="frontend/build", html=True), name="frontend")
```
 
CORS: allow all origins (it's self-hosted, localhost context).
 
### `requirements.txt`
```
fastapi
uvicorn[standard]
streamlink
httpx
```
 
---
 
## Frontend Implementation
 
### Main Page — `+page.svelte`
 
Two states:
1. **Landing:** single centered input for channel name + "Watch" button
2. **Player:** full-screen layout with video, chat, and stream info
Transition is just a reactive Svelte variable (`let channel = null`). No routing needed.
 
### Player Component — `Player.svelte`
 
```svelte
<script>
  import Hls from 'hls.js';
  // On mount: new Hls(), hls.loadSource(`/stream/${channel}`), hls.attachMedia(video)
  // On destroy: hls.destroy()
</script>
 
<video bind:this={video} autoplay controls />
```
 
hls.js should be installed: `npm install hls.js`
 
### Chat Component — `Chat.svelte`
 
Connects directly to Twitch IRC over WebSocket from the browser. No backend involved.
 
```typescript
// chat.ts
const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
 
ws.onopen = () => {
  ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');  // request metadata tags
  ws.send('NICK justinfan' + Math.floor(Math.random() * 99999)); // anonymous login
  ws.send(`JOIN #${channel}`);
};
 
ws.onmessage = (event) => {
  // Parse PRIVMSG lines:
  // @badge-info=...;color=#FF0000;display-name=Username;... PRIVMSG #channel :message text
  // Extract: display-name, color, message body
  // Push to messages array (cap at 200 to avoid memory growth)
};
```
 
Parse the IRCv3 tags to get:
- `display-name` — username
- `color` — hex color for username
- `badges` — sub/mod/etc. badges (optional, can skip v1)
Message display: auto-scroll to bottom, pause scroll on hover.
 
### Stream Info — `StreamInfo.svelte`
 
```svelte
<script>
  // On mount: fetch(`/meta/${channel}`).then(...)
  // Re-fetch every 60 seconds (setInterval)
</script>
 
<!-- Show: channel avatar, stream title, game name, viewer count -->
```
 
---
 
## Docker Setup
 
### `Dockerfile`
 
Multi-stage build:
 
```dockerfile
# Stage 1: Build SvelteKit frontend
FROM node:20-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build
 
# Stage 2: Python backend + built frontend
FROM python:3.12-slim
WORKDIR /app
 
# Install streamlink deps (ffmpeg for stream processing)
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*
 
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
 
COPY backend/ ./backend/
COPY --from=frontend-build /app/frontend/build ./frontend/build
 
EXPOSE 8080
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8080"]
```
 
### `docker-compose.yml`
 
```yaml
version: '3.8'
services:
  streamwatch:
    build: .
    ports:
      - "8080:8080"
    restart: unless-stopped
```
 
That's the entire self-host story:
```bash
docker compose up -d
# → open http://localhost:8080
```
 
---
 
## UI Layout
 
```
┌──────────────────────────────────────────────────────┐
│  streamwatch          [channel name]  [avatar] [live]│
│  Game · 12,345 viewers                               │
│  Stream title here                                   │
├──────────────────────────────────────┬───────────────┤
│                                      │  Chat         │
│                                      │               │
│           VIDEO PLAYER               │  User: hey    │
│                                      │  User2: gg    │
│                                      │  User3: PogChamp│
│                                      │               │
└──────────────────────────────────────┴───────────────┘
```
 
Responsive: on mobile, chat collapses below the video.
 
---
 
## Edge Cases to Handle
 
| Scenario | Handling |
|---|---|
| Channel offline | `/meta` returns `is_live: false`; show offline message instead of player |
| Invalid channel | GQL returns null user; show "Channel not found" |
| streamlink subprocess crash | Catch exit, return 502 to client; hls.js will retry |
| Multiple clients watching same channel | Restart subprocess or multiplex — simplest: one subprocess per request |
| Stream quality change | streamlink selects `best` automatically |
| Ad breaks (server-side ads) | streamlink handles these; stream may briefly stall |
 
---
 
## What's Explicitly Out of Scope (v1)
 
- Authentication / user accounts
- VOD playback (live only)
- Sending chat messages (read-only)
- Clip browsing
- Following / subscription management
- Multiple streams simultaneously
---
 
## Implementation Order for Claude Code
 
1. Backend skeleton (FastAPI app, routes wired up, no logic yet)
2. `twitch_gql.py` service + `/meta/{channel}` route
3. `streamlink.py` service + `/stream/{channel}` route (test with `curl`)
4. SvelteKit project setup (adapter-static, Tailwind, hls.js)
5. `Player.svelte` (hls.js wired to `/stream/{channel}`)
6. `StreamInfo.svelte` (polling `/meta/{channel}`)
7. `Chat.svelte` (IRC WebSocket)
8. Main page layout + channel input landing screen
9. Dockerfile + docker-compose
10. README with self-host instructions
