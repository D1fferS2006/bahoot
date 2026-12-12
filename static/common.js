// Small helpers shared by the host and player pages.

const SHAPES = ["🎄", "⭐", "🔔", "🎁"];
const MEDALS = ["🥇", "🥈", "🥉"];

const gameId = (location.pathname.split("/").filter(Boolean).pop() || "").toUpperCase();

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("hidden", s.id !== id));
}

function wsUrl(params) {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const qs = new URLSearchParams(params).toString();
  return `${proto}://${location.host}/ws/${gameId}?${qs}`;
}

// Counts down locally from the server's "remaining" seconds.
let countdownTimer = null;
function startCountdown(node, remaining) {
  clearInterval(countdownTimer);
  const endAt = Date.now() + remaining * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    node.textContent = left;
    node.classList.toggle("low", left <= 5);
    if (left <= 0) clearInterval(countdownTimer);
  };
  tick();
  countdownTimer = setInterval(tick, 250);
}
function stopCountdown() { clearInterval(countdownTimer); }

function renderLeaderboard(container, rows) {
  container.replaceChildren(
    ...rows.map((r, i) => {
      const row = el("div", "row" + (i === 0 ? " first" : ""));
      const place = MEDALS[i] || `${i + 1}.`;
      row.append(el("span", "", `${place} ${r.avatar} ${r.name}`), el("span", "", r.score));
      return row;
    })
  );
}

// Falling snow, purely decorative.
(function letItSnow() {
  const count = window.innerWidth < 600 ? 20 : 40;
  const layer = el("div", "snow");
  for (let i = 0; i < count; i++) {
    const flake = el("span", "flake", Math.random() < 0.5 ? "❄" : "•");
    flake.style.left = Math.random() * 100 + "vw";
    flake.style.fontSize = 0.6 + Math.random() * 1.2 + "rem";
    flake.style.animationDuration = 6 + Math.random() * 10 + "s";
    flake.style.animationDelay = -Math.random() * 16 + "s";
    flake.style.opacity = 0.4 + Math.random() * 0.6;
    layer.append(flake);
  }
  document.body.prepend(layer);
})();
