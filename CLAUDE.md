# CLAUDE.md

Bahoot! is a small live quiz game (host screen + phones) built for a demo. Keep it simple.

## Stack and rules
- Server: `main.py` only — FastAPI + built-in WebSockets, run with uvicorn.
- Browser: plain HTML/CSS/JS in `static/` — no frameworks, no build step, no CDN libraries.
- No database: all state lives in the in-memory `games` dict. Deploy as a single instance (Render, see `render.yaml`).
- Games are identified by a 6-character ID in the URL: `/host/<ID>` and `/play/<ID>`.

## How it fits together
- The server pushes a full state snapshot (`host_view` / `player_view`) to every client on each change;
  clients just render the snapshot, which also makes reconnecting trivial.
- Phases: `lobby` → `question` → `reveal` → … → `finished`. Timer is an asyncio task per question.
- Host actions arrive over the WebSocket (`start`, `skip`, `next`), authorized by the host token stored in
  the host's localStorage. Players send `answer`.
- QR codes are generated server-side as SVG (`/api/qr`).

## Conventions
- Question/result screens (`.screen.fit`) must fit one viewport without scrolling — check host sizes
  down to ~1024×576 and phones ~360×640 after layout changes.
- Only use freely licensed pictures in `static/img` and list each in `CREDITS.md`.
- Set user-provided text with `textContent`, never `innerHTML`.

## Run
```
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0
```
