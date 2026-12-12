// Small helpers shared by the host and player pages.

const SHAPES = ["▲", "◆", "●", "■"];

const gameId = location.pathname.split("/").filter(Boolean).pop().toUpperCase();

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
      row.append(el("span", "", `${i + 1}. ${r.name}`), el("span", "", r.score));
      return row;
    })
  );
}
