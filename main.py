"""Bahoot - a tiny live quiz game. All state lives in memory (no database)."""

import asyncio
import io
import secrets
import time
from pathlib import Path

import qrcode
import qrcode.image.svg
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles

QUESTION_SECONDS = 30
GAME_TTL_SECONDS = 4 * 60 * 60  # forget games after 4 hours

UNI = "Photo: © University of Plymouth (plymouth.ac.uk)"

# 10 questions about the University of Plymouth. Pictures live in static/img;
# sources and licences are listed in CREDITS.md.
QUESTIONS = [
    {
        "text": "The university traces its roots to 1862. What kind of school was it then?",
        "options": ["A school of art", "A school of navigation", "A medical school", "A mining school"],
        "correct": 1,
        "image": "q01-history.jpg",
        "credit": UNI,
    },
    {
        "text": "In which year did it officially become a university?",
        "options": ["1962", "1970", "1992", "2002"],
        "correct": 2,
        "image": "q02-library.jpg",
        "credit": "Photo: N Chadwick, CC BY-SA 2.0 (Wikimedia Commons)",
    },
    {
        "text": "What was it called just before it became a university?",
        "options": ["Devon Polytechnic", "Polytechnic South West", "Plymouth Institute of Science", "Tamar College"],
        "correct": 1,
        "image": "q03-business.jpg",
        "credit": "Photo: N Chadwick, CC BY-SA 2.0 (Wikimedia Commons)",
    },
    {
        "text": "Who is the Roland Levinsky Building named after?",
        "options": ["A famous sailor", "Its architect", "A former Vice-Chancellor", "A Plymouth artist"],
        "correct": 2,
        "image": "q04-levinsky.jpg",
        "credit": "Photo: Ebitart, CC BY-SA 4.0 (Wikimedia Commons)",
    },
    {
        "text": "The Babbage Building honours Charles Babbage, a pioneer of what?",
        "options": ["Steam trains", "Computing", "Lighthouses", "Photography"],
        "correct": 1,
        "image": "q05-babbage.jpg",
        "credit": "Photo: Encoded, CC0 (Wikimedia Commons)",
    },
    {
        "text": "In 2004, Plymouth professor Richard Thompson coined which term?",
        "options": ["Microplastics", "Ocean acidification", "Blue carbon", "Ghost nets"],
        "correct": 0,
        "image": "q06-litter.jpg",
        "credit": UNI,
    },
    {
        "text": "What can the COAST Lab in the Marine Building create indoors?",
        "options": ["Earthquakes", "Snowstorms", "Waves, currents and wind", "Lightning"],
        "correct": 2,
        "image": "q07-coast.jpg",
        "credit": UNI,
    },
    {
        "text": "Which royal opened the university's Marine Building in 2012?",
        "options": ["The Duke of Edinburgh", "Queen Elizabeth II", "Prince William", "Princess Anne"],
        "correct": 0,
        "image": "q08-marine.jpg",
        "credit": UNI,
    },
    {
        "text": "The university helped build the Mayflower Autonomous Ship. What made it special?",
        "options": ["Made of recycled plastic", "No crew on board", "Powered by wind only", "Fastest ship ever built"],
        "correct": 1,
        "image": "q09-mayflower.jpg",
        "credit": UNI,
    },
    {
        "text": "The campus is a short walk from which famous seafront?",
        "options": ["Brighton Pier", "Plymouth Hoe", "Blackpool Promenade", "Weymouth Beach"],
        "correct": 1,
        "image": "q10-hoe.jpg",
        "credit": UNI,
    },
]

STATIC = Path(__file__).parent / "static"
AVATARS = ["🎅", "🤶", "🦌", "⛄", "🎄", "🧝", "🐧", "🍪", "🎁", "⭐", "🔔", "🧸"]
ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I confusion

app = FastAPI(title="Bahoot")
app.mount("/static", StaticFiles(directory=STATIC), name="static")


class Player:
    def __init__(self, name: str, avatar: str):
        self.id = secrets.token_urlsafe(8)
        self.name = name
        self.avatar = avatar
        self.score = 0
        self.answer: int | None = None
        self.last_points = 0
        self.socket: WebSocket | None = None


class Game:
    def __init__(self, game_id: str):
        self.id = game_id
        self.host_token = secrets.token_urlsafe(16)
        self.created = time.time()
        self.players: dict[str, Player] = {}
        self.host_sockets: set[WebSocket] = set()
        self.phase = "lobby"  # lobby -> question -> reveal -> ... -> finished
        self.q = -1
        self.deadline = 0.0
        self.timer: asyncio.Task | None = None


games: dict[str, Game] = {}


# ---------- views sent to clients ----------

def leaderboard(g: Game) -> list[dict]:
    ranked = sorted(g.players.values(), key=lambda p: -p.score)
    return [{"name": p.name, "avatar": p.avatar, "score": p.score} for p in ranked]


def rank_of(g: Game, p: Player) -> int:
    ranked = sorted(g.players.values(), key=lambda x: -x.score)
    return ranked.index(p) + 1


def question_fields(g: Game) -> dict:
    q = QUESTIONS[g.q]
    return {
        "index": g.q,
        "text": q["text"],
        "options": q["options"],
        "image": f"/static/img/{q['image']}",
        "credit": q["credit"],
        "duration": QUESTION_SECONDS,
        "remaining": max(0.0, g.deadline - time.time()),
    }


def host_view(g: Game) -> dict:
    v = {
        "type": "state",
        "phase": g.phase,
        "total": len(QUESTIONS),
        "images": [f"/static/img/{q['image']}" for q in QUESTIONS],
        "players": [{"name": p.name, "avatar": p.avatar} for p in g.players.values()],
    }
    if g.phase in ("question", "reveal"):
        v.update(question_fields(g))
        v["answered"] = sum(p.answer is not None for p in g.players.values())
    if g.phase == "reveal":
        v["correct"] = QUESTIONS[g.q]["correct"]
        v["counts"] = [
            sum(p.answer == i for p in g.players.values())
            for i in range(len(QUESTIONS[g.q]["options"]))
        ]
        v["leaderboard"] = leaderboard(g)[:5]
    if g.phase == "finished":
        v["leaderboard"] = leaderboard(g)
    return v


def player_view(g: Game, p: Player) -> dict:
    v = {
        "type": "state",
        "phase": g.phase,
        "total": len(QUESTIONS),
        "pid": p.id,
        "name": p.name,
        "avatar": p.avatar,
        "score": p.score,
    }
    if g.phase in ("question", "reveal"):
        v.update(question_fields(g))
        v["answer"] = p.answer
    if g.phase == "reveal":
        q = QUESTIONS[g.q]
        v["was_correct"] = p.answer == q["correct"]
        v["points"] = p.last_points
        v["correct_text"] = q["options"][q["correct"]]
    if g.phase in ("reveal", "finished"):
        v["rank"] = rank_of(g, p)
        v["players_count"] = len(g.players)
    return v


async def safe_send(ws: WebSocket, data: dict) -> None:
    try:
        await ws.send_json(data)
    except Exception:
        pass


async def broadcast(g: Game) -> None:
    hv = host_view(g)
    for ws in list(g.host_sockets):
        await safe_send(ws, hv)
    for p in g.players.values():
        if p.socket:
            await safe_send(p.socket, player_view(g, p))


# ---------- game flow ----------

async def start_question(g: Game, index: int) -> None:
    g.q = index
    g.phase = "question"
    g.deadline = time.time() + QUESTION_SECONDS
    for p in g.players.values():
        p.answer = None
        p.last_points = 0
    g.timer = asyncio.create_task(question_timeout(g, index))
    await broadcast(g)


async def question_timeout(g: Game, index: int) -> None:
    await asyncio.sleep(QUESTION_SECONDS)
    if g.phase == "question" and g.q == index:
        await reveal(g)


async def reveal(g: Game) -> None:
    g.phase = "reveal"
    for p in g.players.values():
        p.score += p.last_points
    await broadcast(g)


async def handle_host_action(g: Game, action: str) -> None:
    if action == "start" and g.phase == "lobby" and g.players:
        await start_question(g, 0)
    elif action == "next" and g.phase == "reveal":
        if g.q + 1 < len(QUESTIONS):
            await start_question(g, g.q + 1)
        else:
            g.phase = "finished"
            await broadcast(g)
    elif action == "skip" and g.phase == "question":
        if g.timer:
            g.timer.cancel()
        await reveal(g)


async def handle_answer(g: Game, p: Player, option) -> None:
    if g.phase != "question" or p.answer is not None:
        return
    if not isinstance(option, int) or not 0 <= option < len(QUESTIONS[g.q]["options"]):
        return
    p.answer = option
    if option == QUESTIONS[g.q]["correct"]:
        remaining = max(0.0, g.deadline - time.time())
        # 500 points for being right + up to 500 for being fast
        p.last_points = round(500 + 500 * remaining / QUESTION_SECONDS)
    if all(x.answer is not None for x in g.players.values()):
        if g.timer:
            g.timer.cancel()
        await reveal(g)
    else:
        await broadcast(g)


# ---------- HTTP routes ----------

def cleanup_old_games() -> None:
    now = time.time()
    for gid in [gid for gid, g in games.items() if now - g.created > GAME_TTL_SECONDS]:
        del games[gid]


@app.get("/")
async def index():
    return FileResponse(STATIC / "index.html")


@app.get("/api/avatars")
async def avatars():
    return AVATARS


@app.get("/healthz")
async def healthz():
    return {"ok": True, "games": len(games)}


@app.post("/api/games")
async def create_game():
    cleanup_old_games()
    while True:
        gid = "".join(secrets.choice(ID_ALPHABET) for _ in range(6))
        if gid not in games:
            break
    g = Game(gid)
    games[gid] = g
    return {"id": gid, "host_token": g.host_token}


@app.get("/host/{game_id}")
async def host_page(game_id: str):
    return FileResponse(STATIC / "host.html")


@app.get("/play/{game_id}")
async def play_page(game_id: str):
    return FileResponse(STATIC / "play.html")


@app.get("/api/qr")
async def qr(url: str):
    if len(url) > 500:
        raise HTTPException(400, "URL too long")
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=20, border=2)
    buf = io.BytesIO()
    img.save(buf)
    return Response(buf.getvalue(), media_type="image/svg+xml")


# ---------- WebSocket ----------

async def reject(ws: WebSocket, message: str) -> None:
    await safe_send(ws, {"type": "error", "message": message})
    await ws.close()


@app.websocket("/ws/{game_id}")
async def ws_endpoint(
    ws: WebSocket,
    game_id: str,
    role: str = "player",
    token: str = "",
    pid: str = "",
    name: str = "",
    avatar: str = "",
):
    await ws.accept()
    g = games.get(game_id.upper())
    if not g:
        return await reject(ws, "Game not found. It may have ended or the server restarted.")

    if role == "host":
        if not secrets.compare_digest(token, g.host_token):
            return await reject(ws, "You are not the host of this game.")
        g.host_sockets.add(ws)
        await safe_send(ws, host_view(g))
        try:
            while True:
                msg = await ws.receive_json()
                await handle_host_action(g, msg.get("action", ""))
        except (WebSocketDisconnect, ValueError):
            pass
        finally:
            g.host_sockets.discard(ws)
        return

    # player
    p = g.players.get(pid)
    if not p:
        if g.phase != "lobby":
            return await reject(ws, "This game has already started.")
        name = " ".join(name.split())[:20]
        if not name:
            return await reject(ws, "Please enter a name.")
        if any(x.name.lower() == name.lower() for x in g.players.values()):
            return await reject(ws, "That name is taken, pick another.")
        if avatar not in AVATARS:
            avatar = secrets.choice(AVATARS)
        p = Player(name, avatar)
        g.players[p.id] = p
    p.socket = ws
    await broadcast(g)
    try:
        while True:
            msg = await ws.receive_json()
            if msg.get("action") == "answer":
                await handle_answer(g, p, msg.get("option"))
    except (WebSocketDisconnect, ValueError):
        pass
    finally:
        if p.socket is ws:
            p.socket = None
