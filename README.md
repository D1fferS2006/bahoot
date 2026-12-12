# Bahoot!

A tiny Kahoot-style live quiz for demos: 10 questions about the University of Plymouth, 30 seconds each,
with a Christmas theme.
FastAPI + WebSockets on the server, plain HTML/CSS/JS in the browser, no build step.
No database: all game state lives in memory, so a restart ends all games.

## Features

- The host screen shows a QR code; players scan it, pick an emoji avatar and a nickname, and join from their phone.
- 30-second timer per question; it ends early once everyone has answered.
- Results after each question, a top-5 leaderboard and a final podium.
- Christmas theme: falling snow, festive colours, and *Jingle Bells* (public domain) synthesized in the
  browser with the Web Audio API on the host screen (no audio files). Toggle it with the music button.
- Question and result screens fit on one screen without scrolling, from phones to projectors.
- Players who lose connection (e.g. a phone screen locks) rejoin automatically.

## Run locally

```bash
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --host 0.0.0.0
```

Open http://localhost:8000 and click **Host a new game**.
Phones on the same Wi-Fi can join via your computer's LAN IP (open the host page using that IP so the QR code points to it).

## How it works

- `/` — create a game; you get redirected to `/host/<GAME_ID>`.
- `/host/<GAME_ID>` — big screen: QR code + join URL, player list, Start button, questions, results.
- `/play/<GAME_ID>` — players enter a nickname and answer on their phone.
- `/ws/<GAME_ID>` — the WebSocket both pages use.

Host controls: click **Start / Skip / Next**, or use Enter, Space, → or Page Down
(so a presentation clicker works).

Scoring: 500 points for a correct answer + up to 500 more for answering fast.
The question ends when the 30 seconds run out or everyone has answered.

Edit `QUESTIONS` in `main.py` to change the quiz. Each question can have an optional `image`
(a file in `static/img`) and `credit` line shown under it; picture sources and licences are in `CREDITS.md`.

## Deploy to Render

1. Push this folder to a GitHub repo.
2. In Render: **New → Blueprint**, pick the repo (it reads `render.yaml`),
   or **New → Web Service** with:
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
3. Keep it at **one instance**: state is in memory, so all players must hit the same process.

Free Render services sleep when idle — open the site a minute before the demo to wake it up.
