const token = localStorage.getItem("host:" + gameId) || "";
const joinUrl = `${location.origin}/play/${gameId}`;

document.getElementById("join-url").textContent = joinUrl;
document.getElementById("pin").textContent = gameId;
document.getElementById("qr").src = "/api/qr?url=" + encodeURIComponent(joinUrl);

let socket = null;
let fatal = false;

function send(action) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ action }));
}

document.getElementById("start").onclick = () => send("start");
document.getElementById("next").onclick = () => send("next");
document.getElementById("skip").onclick = () => send("skip");

function optionTiles(container, options, correct, counts) {
  container.replaceChildren(
    ...options.map((text, i) => {
      const tile = el("div", `option c${i}`);
      tile.append(el("span", "shape", SHAPES[i]), el("span", "", text));
      if (counts) {
        tile.classList.add(i === correct ? "right" : "dim");
        tile.append(el("span", "count", counts[i]));
      }
      return tile;
    })
  );
}

function render(s) {
  const progress = document.getElementById("progress");
  progress.textContent = s.phase === "question" || s.phase === "reveal"
    ? `Question ${s.index + 1} of ${s.total}` : `PIN ${gameId}`;

  if (s.phase === "lobby") {
    show("lobby");
    document.getElementById("player-count").textContent = s.players.length;
    document.getElementById("players").replaceChildren(...s.players.map((n) => el("span", "chip", n)));
    document.getElementById("start").disabled = s.players.length === 0;
  } else if (s.phase === "question") {
    show("question");
    document.getElementById("q-text").textContent = s.text;
    document.getElementById("answered").textContent = s.answered;
    document.getElementById("total-players").textContent = s.players.length;
    optionTiles(document.getElementById("q-options"), s.options);
    startCountdown(document.getElementById("timer"), s.remaining);
  } else if (s.phase === "reveal") {
    stopCountdown();
    show("reveal");
    document.getElementById("r-text").textContent = s.text;
    optionTiles(document.getElementById("r-options"), s.options, s.correct, s.counts);
    renderLeaderboard(document.getElementById("r-leaderboard"), s.leaderboard);
    document.getElementById("next").textContent = s.index + 1 < s.total ? "Next question" : "Show results";
  } else if (s.phase === "finished") {
    show("finished");
    renderLeaderboard(document.getElementById("f-leaderboard"), s.leaderboard);
  }
}

function connect() {
  socket = new WebSocket(wsUrl({ role: "host", token }));
  socket.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type === "error") {
      fatal = true;
      document.getElementById("error-msg").textContent = msg.message;
      show("error-screen");
    } else {
      render(msg);
    }
  };
  socket.onclose = () => { if (!fatal) setTimeout(connect, 1000); };
}

connect();
