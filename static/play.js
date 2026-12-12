const pidKey = "player:" + gameId;
let socket = null;
let joined = false;   // true once the server has accepted us
let stopped = false;  // true after a fatal error, no reconnects

document.getElementById("join-pin").textContent = "Game PIN " + gameId;

// Avatar picker (list comes from the server, a random one is preselected)
let avatar = "";
fetch("/api/avatars").then((r) => r.json()).then((list) => {
  avatar = list[Math.floor(Math.random() * list.length)];
  const box = document.getElementById("avatars");
  box.replaceChildren(...list.map((a) => {
    const b = el("button", "avatar" + (a === avatar ? " selected" : ""), a);
    b.type = "button";
    b.onclick = () => {
      avatar = a;
      box.querySelectorAll(".avatar").forEach((x) => x.classList.toggle("selected", x === b));
    };
    return b;
  }));
});

document.getElementById("join-form").onsubmit = (e) => {
  e.preventDefault();
  const name = document.getElementById("name").value.trim();
  if (name) connect({ name, avatar });
};

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function answer(i) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ action: "answer", option: i }));
    show("answered");
  }
}

function render(s) {
  joined = true;
  sessionStorage.setItem(pidKey, s.pid);
  document.getElementById("me").textContent = `${s.avatar} ${s.name}`;
  document.getElementById("my-avatar").textContent = s.avatar;
  document.getElementById("my-score").textContent = s.score + " pts";

  if (s.phase === "lobby") {
    show("waiting");
  } else if (s.phase === "question") {
    if (s.answer !== null) { show("answered"); return; }
    show("question");
    document.getElementById("q-progress").textContent = `Question ${s.index + 1} of ${s.total}`;
    document.getElementById("q-text").textContent = s.text;
    const img = document.getElementById("q-img");
    img.closest(".q-figure").classList.toggle("hidden", !s.image);
    if (s.image && img.getAttribute("src") !== s.image) img.src = s.image;
    const grid = document.getElementById("answers");
    if (grid.dataset.index !== String(s.index)) {
      grid.dataset.index = s.index;
      grid.replaceChildren(
        ...s.options.map((text, i) => {
          const b = el("button", `c${i}`);
          b.append(el("span", "shape", SHAPES[i]), el("span", "", text));
          b.onclick = () => answer(i);
          return b;
        })
      );
      startCountdown(document.getElementById("timer"), s.remaining);
    }
  } else if (s.phase === "reveal") {
    stopCountdown();
    show("reveal");
    const result = document.getElementById("result");
    result.textContent = s.was_correct ? "🎉 Correct!" : s.answer === null ? "⏰ Time's up!" : "❌ Wrong";
    result.className = "result " + (s.was_correct ? "good" : "bad");
    document.getElementById("result-detail").textContent = s.was_correct
      ? `+${s.points} points`
      : `The answer was: ${s.correct_text}`;
    document.getElementById("result-rank").textContent = `You're in ${ordinal(s.rank)} place`;
  } else if (s.phase === "finished") {
    show("finished");
    document.getElementById("final-rank").textContent = `${MEDALS[s.rank - 1] || "🎄"} ${ordinal(s.rank)} of ${s.players_count}`;
    document.getElementById("final-score").textContent = `${s.score} points`;
  }
}

function connect(params) {
  if (socket) socket.close();
  const ws = new WebSocket(wsUrl(params));
  socket = ws;
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.type !== "error") return render(msg);

    sessionStorage.removeItem(pidKey);
    if (!joined && !msg.message.includes("started") && !msg.message.includes("not found")) {
      // e.g. name taken: let them try again
      const box = document.getElementById("join-error");
      box.textContent = msg.message;
      box.classList.remove("hidden");
      show("join");
    } else {
      document.getElementById("error-msg").textContent = msg.message;
      show("error-screen");
    }
    stopped = true;
  };
  ws.onclose = () => {
    if (ws !== socket) return; // replaced by a newer connection
    // Phones drop connections when the screen locks; quietly reconnect.
    const pid = sessionStorage.getItem(pidKey);
    if (!stopped && pid) setTimeout(() => connect({ pid }), 1000);
  };
  stopped = false;
}

// Rejoin automatically after a page refresh.
const savedPid = sessionStorage.getItem(pidKey);
if (savedPid) connect({ pid: savedPid });
