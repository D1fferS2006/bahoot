# Bahoot!

A simple Kahoot-style live quiz, built live on stage in about an hour by someone who isn't
a programmer, using an AI coding agent.

## What this demo was

Bahoot! was built during **"From Kahoot! to Bahoot! – Software Engineers vs Vibe Coders"**,
a talk at a Computer Society event at the University of Plymouth on 12 December 2026.

Kahoot! took 14 years, hundreds of people and billions of dollars to build. The talk asked
how far one non-programmer can get with an AI in one hour:

1. The audience played a real Kahoot! quiz.
2. Ivan Parusov, who isn't a programmer, spoke one prompt into Claude Code (Opus 5.5). The AI
   agent wrote all the code on his laptop and pushed it to GitHub, and Render deployed it.
3. The audience scanned the QR code and played Bahoot! on their phones.
4. Two more spoken prompts added a Christmas theme (avatars, snow, Jingle Bells) and replaced
   the questions with 10 about the University of Plymouth.

## Why

To show what "vibe coding" can and can't do. One person with an AI really can build a working
game in an hour. But a demo is only the tip of the iceberg. Payments, security, scaling,
monitoring, accessibility, support and years of maintenance are what turn a game into a
product like Kahoot!. The talk's conclusion: the AI era needs more engineers, not fewer.

## The prompts

Spoken with speech recognition, which heard "Kahoot" as "a hood" and "Render.com" as
"Blender COM". The AI worked it out anyway.

1. > We are going to build an online game like Kahoot, but a very simple version, just for a demo.
   > It will be deployed to a web server on render.com, connected to my GitHub repo. Keep it simple.
   > Add three simple questions, so we can play during demo. Give 30 seconds to answer each question.
   > When a host creates a new game, a QR code should appear on screen, so other participants can
   > join by URL. Then the host starts the game. Technical details: No database; the full state
   > should live in memory. For the server, we will use Python and FastAPI with its built-in
   > WebSockets; for the browser part, let's use plain HTML, CSS and JavaScript. Games should be
   > identified by a unique ID in the browser URL.
2. > Create a GitHub repo and push it.
3. > Add avatars and emojis for the players, and give the game a Christmas theme with Christmas
   > music. Keep it simple and don't change how the game works, then commit and push.
4. > Replace the questions with 10 new questions about Plymouth University, each with a picture
   > from the university website and the Internet. Every question must fit on one screen without
   > scrolling, commit and push.

After the talk, a few more prompts fixed a layout bug, and the photos taken from the
university website were removed before the repo went public. That's why some questions
have no picture.

*Bahoot! is a demo. It isn't affiliated with Kahoot! or the University of Plymouth.*

## The game

10 questions about the University of Plymouth, 30 seconds each, with a Christmas theme.
FastAPI + WebSockets on the server, plain HTML/CSS/JS in the browser, no build step.
No database: all game state lives in memory, so a restart ends all games.

### Features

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

## License

[MIT](LICENSE). Pictures in `static/img` keep their own licences, listed in [CREDITS.md](CREDITS.md).
