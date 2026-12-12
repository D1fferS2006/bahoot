# Bahoot!

A tiny live quiz game for demos: 10 questions about the University of Plymouth, 30 seconds each.
FastAPI + WebSockets on the server, plain HTML/CSS/JS in the browser.
No database: all game state lives in memory, so a restart ends all games.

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

Scoring: 500 points for a correct answer + up to 500 more for answering fast.
The question ends when the 30 seconds run out or everyone has answered.

Edit `QUESTIONS` in `main.py` to change the quiz; pictures live in `static/img` (sources in `CREDITS.md`).

## Deploy to Render

1. Push this folder to a GitHub repo.
2. In Render: **New → Blueprint**, pick the repo (it reads `render.yaml`),
   or **New → Web Service** with:
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
3. Keep it at **one instance**: state is in memory, so all players must hit the same process.

Free Render services sleep when idle — open the site a minute before the demo to wake it up.
