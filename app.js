import { pixelSVG } from "./sprites.js";
// AI Trading Desk: screens, avatars and charts. Data comes from data.js (window.DESK).
const D = window.DESK || { writers: [], candles_h1: [], baseline: {} };
const $ = (s) => document.querySelector(s);
const fmtR = (v) => (v == null ? "–" : (v > 0 ? "+" : "") + v.toFixed(3) + "R");
const cls = (v) => (v == null ? "" : v > 0 ? "pos" : v < 0 ? "neg" : "");
const TONE = { green: "#26a69a", red: "#ef5350", amber: "#d29922", grey: "#5d606b" };
const esc = (s) => String(s ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const ranked = () => [...D.writers].sort((a, b) => (b.check?.avgR ?? -9) - (a.check?.avgR ?? -9));

/* ---------- avatars: pixel critters (sprites.js) ---------- */
function avatar(w, size = 44, big = false) { return pixelSVG(w, big ? size : size, TONE[w.tone] || TONE.grey); }

/* ---------- canvas helpers ---------- */
function fit(cv) {
  const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, r.width * dpr); cv.height = Math.max(1, r.height * dpr);
  const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [g, r.width, r.height];
}
function spark(cv, pts, color) {
  const [g, W, H] = fit(cv);
  if (pts.length < 2) { g.fillStyle = "#787b86"; g.font = "11px sans-serif"; g.fillText("no unseen trades yet", 4, H / 2); return; }
  const ys = pts.map((p) => p[1]), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), sy = (v) => H - 4 - ((v - lo) / (hi - lo || 1)) * (H - 8);
  const sx = (i) => (i / (pts.length - 1)) * W;
  g.strokeStyle = "#2a2e39"; g.beginPath(); g.moveTo(0, sy(0)); g.lineTo(W, sy(0)); g.stroke();
  const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, color + "55"); grad.addColorStop(1, color + "00");
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(sx(i), sy(p[1])) : g.moveTo(sx(i), sy(p[1]))));
  g.strokeStyle = color; g.lineWidth = 1.6; g.stroke();
  g.lineTo(W, sy(0)); g.lineTo(0, sy(0)); g.fillStyle = grad; g.fill();
}
function equity(cv, series) { // series: [{pts:[[t,v]], color, dash}]
  const [g, W, H] = fit(cv), all = series.flatMap((s) => s.pts);
  if (!all.length) return;
  const t0 = Math.min(...all.map((p) => p[0])), t1 = Math.max(...all.map((p) => p[0]));
  const lo = Math.min(0, ...all.map((p) => p[1])), hi = Math.max(0, ...all.map((p) => p[1]));
  const L = 6, R = 52, T = 8, B = 20, sx = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R), sy = (v) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  g.font = "10px sans-serif"; g.fillStyle = "#787b86"; g.strokeStyle = "#1f2430";
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = sy(v); g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.fillText(v.toFixed(0) + "R", W - R + 6, y + 3); }
  g.strokeStyle = "#434651"; g.beginPath(); g.moveTo(L, sy(0)); g.lineTo(W - R, sy(0)); g.stroke();
  for (const s of series) {
    if (s.pts.length < 2) continue;
    g.setLineDash(s.dash ? [4, 3] : []); g.strokeStyle = s.color; g.lineWidth = s.dash ? 1.2 : 1.8; g.beginPath();
    s.pts.forEach((p, i) => (i ? g.lineTo(sx(p[0]), sy(p[1])) : g.moveTo(sx(p[0]), sy(p[1])))); g.stroke();
  }
  g.setLineDash([]);
  const d = (t) => new Date(t * 1000).toISOString().slice(0, 7);
  g.fillText(d(t0), L, H - 5); g.fillText(d(t1), W - R - 40, H - 5);
}

/* ---------- candle chart with trade markers, pan + zoom ---------- */
function candleChart(cv, info, candles, trades, color) {
  let n = candles.length, view = { a: Math.max(0, n - 240), b: n }, drag = null, mouse = null;
  const tIdx = (t) => { let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; candles[m][0] < t ? (lo = m + 1) : (hi = m); } return lo; };
  const marks = trades.map((t) => ({ i: tIdx(t[0]), j: tIdx(t[1]), side: t[2], entry: t[3], exit: t[4], r: t[5], why: t[6] }));
  function draw() {
    const [g, W, H] = fit(cv), R = 64, B = 22, a = Math.max(0, Math.floor(view.a)), b = Math.min(n, Math.ceil(view.b));
    const vis = candles.slice(a, b); if (!vis.length) return;
    let lo = Math.min(...vis.map((c) => c[3])), hi = Math.max(...vis.map((c) => c[2])); const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
    const cw = (W - R) / (view.b - view.a), sx = (i) => (i - view.a + 0.5) * cw, sy = (v) => ((hi - v) / (hi - lo)) * (H - B);
    g.fillStyle = "#131722"; g.fillRect(0, 0, W, H);
    g.font = "10px sans-serif"; g.strokeStyle = "#1c2030"; g.fillStyle = "#787b86";
    for (let k = 0; k <= 6; k++) { const v = lo + ((hi - lo) * k) / 6, y = sy(v); g.beginPath(); g.moveTo(0, y); g.lineTo(W - R, y); g.stroke(); g.fillText(v.toFixed(1), W - R + 6, y + 3); }
    const step = Math.max(1, Math.round(90 / cw));
    for (let i = a; i < b; i += step) { const x = sx(i); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H - B); g.stroke(); g.fillText(new Date(candles[i][0] * 1000).toISOString().slice(5, 10), x - 14, H - 7); }
    for (let i = a; i < b; i++) {
      const [, o, h, l, c] = candles[i], x = sx(i), up = c >= o; g.strokeStyle = g.fillStyle = up ? "#26a69a" : "#ef5350";
      g.beginPath(); g.moveTo(x, sy(h)); g.lineTo(x, sy(l)); g.stroke();
      const bw = Math.max(1, cw * 0.7); g.fillRect(x - bw / 2, Math.min(sy(o), sy(c)), bw, Math.max(1, Math.abs(sy(o) - sy(c))));
    }
    for (const m of marks) {
      if (m.j < a || m.i > b) continue;
      const x1 = sx(m.i), x2 = sx(m.j), y1 = sy(m.entry), y2 = sy(m.exit), win = m.r > 0;
      g.strokeStyle = win ? "#26a69a" : "#ef5350"; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
      g.fillStyle = m.side > 0 ? "#2962ff" : "#f2b632"; g.beginPath();
      if (m.side > 0) { g.moveTo(x1, y1 + 2); g.lineTo(x1 - 5, y1 + 10); g.lineTo(x1 + 5, y1 + 10); } else { g.moveTo(x1, y1 - 2); g.lineTo(x1 - 5, y1 - 10); g.lineTo(x1 + 5, y1 - 10); }
      g.fill(); g.fillStyle = win ? "#26a69a" : "#ef5350"; g.beginPath(); g.arc(x2, y2, 3, 0, 7); g.fill();
    }
    g.fillStyle = "#f2b632"; const last = candles[b - 1]; g.fillRect(W - R, sy(last[4]) - 8, R, 16); g.fillStyle = "#000"; g.fillText(last[4].toFixed(2), W - R + 6, sy(last[4]) + 3);
    if (mouse && mouse.x < W - R) {
      const i = Math.min(b - 1, Math.max(a, Math.floor(view.a + mouse.x / cw))), c = candles[i];
      g.strokeStyle = "#787b86"; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(sx(i), 0); g.lineTo(sx(i), H - B); g.moveTo(0, mouse.y); g.lineTo(W - R, mouse.y); g.stroke(); g.setLineDash([]);
      const near = marks.filter((m) => m.i <= i && m.j >= i);
      info.innerHTML = `<b>${new Date(c[0] * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC</b> O ${c[1]} H ${c[2]} L ${c[3]} C <b>${c[4]}</b>` +
        near.map((m) => ` · <span class="${m.r > 0 ? "pos" : "neg"}">${m.side > 0 ? "BUY" : "SELL"} ${m.entry} → ${m.exit} (${m.r > 0 ? "+" : ""}${m.r}R, ${m.why})</span>`).join("");
    }
  }
  cv.onwheel = (e) => { e.preventDefault(); const span = view.b - view.a, f = e.deltaY > 0 ? 1.15 : 0.87, r = cv.getBoundingClientRect(), p = (e.clientX - r.left) / (r.width - 64), mid = view.a + span * p;
    const ns = Math.min(n, Math.max(30, span * f)); view.a = Math.max(0, mid - ns * p); view.b = Math.min(n, view.a + ns); draw(); };
  cv.onmousedown = (e) => (drag = { x: e.clientX, a: view.a, b: view.b });
  window.onmouseup = () => (drag = null);
  cv.onmousemove = (e) => { const r = cv.getBoundingClientRect(); mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (drag) { const per = (r.width - 64) / (drag.b - drag.a), d = (e.clientX - drag.x) / per, span = drag.b - drag.a;
      view.a = Math.min(n - span, Math.max(0, drag.a - d)); view.b = view.a + span; } draw(); };
  cv.onmouseleave = () => { mouse = null; draw(); };
  draw(); return draw;
}

/* ---------- screens ---------- */
function tabs(active) {
  $("#tabs").innerHTML = `<a href="#/" class="${active === "home" ? "on" : ""}">Desk</a>` +
    ranked().map((w) => `<a href="#/w/${w.id}" class="${active === w.id ? "on" : ""}">${avatar(w, 18)}${esc(w.name)}</a>`).join("") +
    `<a href="#/live" class="${active === "live" ? "on" : ""}">🔴 Live</a><a href="#/ideas" class="${active === "ideas" ? "on" : ""}">💡 Ideas</a>`;
  $("#upd").textContent = "Updated " + (D.updated || "–");
}
function kpis() {
  const done = D.writers.filter((w) => w.check), best = ranked()[0], b = D.baseline.check || {};
  return `<div class="kpis">
  <div class="panel kpi"><b>${D.writers.length}</b><span>AI writers on the desk</span></div>
  <div class="panel kpi"><b class="${cls(best?.check?.avgR)}">${best?.check ? fmtR(best.check.avgR) : "–"}</b><span>best on unseen data · ${esc(best?.name || "")}</span></div>
  <div class="panel kpi"><b>${D.writers.filter((w) => w.tone === "green").length} / ${done.length}</b><span>passed every gate</span></div>
  <div class="panel kpi"><b>${done.reduce((s, w) => s + (w.check?.n || 0), 0)}</b><span>unseen trades tested</span></div>
  <div class="panel kpi"><b class="${cls(b.avgR)}">${fmtR(b.avgR)}</b><span>reference: trend-only rule</span></div></div>`;
}
function card(w) {
  const c = w.check || {};
  return `<a class="panel card" href="#/w/${w.id}"><div class="who">${avatar(w)}<div><h3>${esc(w.name)}</h3><small>${esc(w.maker)}</small></div>
  <span class="badge ${w.tone}">${esc(w.status)}</span></div><canvas class="spark" data-id="${w.id}"></canvas>
  <div class="row"><div><b class="${cls(c.avgR)}">${fmtR(c.avgR)}</b><span>avg / trade</span></div><div><b>${c.n ?? "–"}</b><span>trades</span></div>
  <div><b>${c.PF ?? "–"}</b><span>profit factor</span></div><div><b class="${cls(c["usd_at_0.01"])}">${c["usd_at_0.01"] != null ? "$" + c["usd_at_0.01"] : "–"}</b><span>at 0.01 lot</span></div></div></a>`;
}
function board() {
  return `<div class="panel"><table><tr><th>#</th><th>Writer</th><th>Unseen avg R</th><th>Trades</th><th>PF</th><th>Long / Short R</th><th>Green weeks</th><th>Design avg R</th><th>Status</th></tr>` +
    ranked().map((w, i) => { const c = w.check || {}; return `<tr class="click" onclick="location.hash='#/w/${w.id}'"><td>${i + 1}</td>
    <td><span class="who">${avatar(w, 24)} ${esc(w.name)}</span></td><td class="${cls(c.avgR)}">${fmtR(c.avgR)}</td><td>${c.n ?? "–"}</td><td>${c.PF ?? "–"}</td>
    <td>${fmtR(c.long_avgR)} / ${fmtR(c.short_avgR)}</td><td>${c["green_weeks%"] ?? "–"}%</td><td class="${cls(w.design?.avgR)}">${fmtR(w.design?.avgR)}</td>
    <td><span class="badge ${w.tone}">${esc(w.status)}</span></td></tr>`; }).join("") + `</table></div>`;
}
const RULES = `<div class="panel rules"><b>How each AI is judged.</b> It writes strategy code and gets up to 3 revisions using only the
<b>design</b> months (Sep 2025 – Jun 2026). Its best version is then locked and run <b>once</b> on <b>unseen</b> months (Jul – Dec 2026).
To go to the demo account it must, on unseen data: average above 0 and at least 0.10R better than the trend-only rule, profit factor ≥ 1.3,
at least 100 trades, and neither the buy side nor the sell side losing. Costs are the broker's real spread ($0.21–0.28 by hour) plus $0.10 stop slippage,
and if stop and target are touched in the same minute the stop is assumed. 1R = the trade's stop distance.</div>`;

async function home() {
  tabs("home");
  $("#view").innerHTML = `<div class="panel hero"><canvas id="arena"></canvas><div class="cap"><h1>AI <b>Trading Desk</b></h1>
  <p>Free AI models compete to write a gold strategy · height = result on unseen data</p></div><div class="hint">drag to orbit · click a pod to open</div></div>
  ${kpis()}<h2>The writers</h2><div class="grid">${ranked().map(card).join("")}</div><h2>Leaderboard</h2>${board()}<h2>Rules</h2>${RULES}`;
  document.querySelectorAll(".spark").forEach((cv) => { const w = D.writers.find((x) => x.id === cv.dataset.id); spark(cv, w.curve_check, w.color); });
  try { const m = await import("./arena.js"); m.arena($("#arena"), ranked(), (id) => (location.hash = "#/w/" + id)); }
  catch (e) { $("#arena").replaceWith(Object.assign(document.createElement("div"), { className: "empty", textContent: "3D arena needs internet for three.js" })); }
}
function writerPage(id) {
  const w = D.writers.find((x) => x.id === id); if (!w) return home();
  tabs(id); const c = w.check || {}, d = w.design || {};
  $("#view").innerHTML = `<div class="panel" style="padding:14px"><div class="who">${avatar(w, 64, true)}<div><h3 style="font-size:20px">${esc(w.name)}</h3>
  <small>${esc(w.maker)} · locked round ${w.best_round ?? "–"} of ${w.rounds.length}</small></div><span class="badge ${w.tone}">${esc(w.status)}</span></div>
  <div class="kpis" style="margin-bottom:0"><div class="panel kpi"><b class="${cls(c.avgR)}">${fmtR(c.avgR)}</b><span>unseen avg / trade (t ${c.t ?? "–"})</span></div>
  <div class="panel kpi"><b class="${cls(d.avgR)}">${fmtR(d.avgR)}</b><span>design avg / trade</span></div>
  <div class="panel kpi"><b>${c.n ?? "–"} · ${c["win%"] ?? "–"}%</b><span>unseen trades · win rate</span></div>
  <div class="panel kpi"><b>${c.PF ?? "–"}</b><span>profit factor (need 1.3)</span></div>
  <div class="panel kpi"><b>${fmtR(c.long_avgR)} / ${fmtR(c.short_avgR)}</b><span>buys / sells</span></div>
  <div class="panel kpi"><b class="${cls(c["usd_at_0.01"])}">${c["usd_at_0.01"] != null ? "$" + c["usd_at_0.01"] : "–"}</b><span>at 0.01 lot · max DD ${c.maxDD_R ?? "–"}R</span></div></div></div>
  <h2>Its trades on unseen months · XAUUSD H1</h2><div class="panel"><div class="tbar"><b>XAUUSD</b> H1 · ▲ blue = buy, ▼ gold = sell, dot = exit<span class="sp"></span>scroll = zoom · drag = pan</div>
  <div class="tbar" id="ohlc" style="min-height:31px">Hover the chart</div><div class="chartwrap"><canvas id="cc"></canvas></div></div>
  <div class="two"><div><h2>Equity · design months</h2><div class="panel"><div class="eq"><canvas id="e1"></canvas></div>
  <div class="legend"><span><i style="background:${w.color}"></i>${esc(w.name)}</span><span><i style="background:#787b86"></i>trend-only</span></div></div></div>
  <div><h2>Equity · unseen months (run once)</h2><div class="panel"><div class="eq"><canvas id="e2"></canvas></div>
  <div class="legend"><span><i style="background:${w.color}"></i>${esc(w.name)}</span><span><i style="background:#787b86"></i>trend-only</span></div></div></div></div>
  <h2>Revision rounds (design months)</h2><div class="panel"><table><tr><th>Round</th><th>Trades</th><th>avg R</th><th>t</th><th>PF</th><th>Win %</th><th>Max DD R</th></tr>
  ${w.rounds.map((r) => `<tr><td>R${r.round}${r.round === w.best_round ? " 🔒" : ""}</td><td>${r.n ?? 0}</td><td class="${cls(r.avgR)}">${fmtR(r.avgR)}</td><td>${r.t ?? "–"}</td><td>${r.PF ?? "–"}</td><td>${r["win%"] ?? "–"}</td><td>${r.maxDD_R ?? "–"}</td></tr>`).join("") || `<tr><td colspan=7 class="empty">no rounds yet</td></tr>`}</table></div>
  ${(D.ideas || []).some((i) => i.target === w.id) ? `<h2>Trader ideas from helpers</h2>${ideaCards((D.ideas || []).filter((i) => i.target === w.id))}` : ""}
  ${(D.reviews || {})[w.id] && D.reviews[w.id].length ? `<h2>Code reviews by helpers</h2>${reviewList(w.id)}` : ""}
  <div class="two"><div><h2>In its own words</h2><div class="panel"><pre class="txt">${esc(w.idea) || "–"}</pre></div></div>
  <div><h2>The EA logic (Python)</h2><div class="panel"><pre><code>${esc(w.code) || "–"}</code></pre></div></div></div>`;
  const redraw = candleChart($("#cc"), $("#ohlc"), D.candles_h1, w.trades, w.color);
  const eqs = () => { equity($("#e1"), [{ pts: D.baseline.curve_design || [], color: "#787b86", dash: 1 }, { pts: w.curve_design, color: w.color }]);
    equity($("#e2"), [{ pts: D.baseline.curve_check || [], color: "#787b86", dash: 1 }, { pts: w.curve_check, color: w.color }]); };
  eqs(); window.onresize = () => { redraw(); eqs(); };
}
function wr(id) { return D.writers.find((w) => w.id === id) || { id, name: id, color: "#787b86" }; }
function ideaOutcome(i) {
  if (i.decision === "adopt") return i.accepted ? `<span class="badge green">ADDED · champion improved</span>`
    : `<span class="badge red">adopted · failed the test</span>`;
  if (i.decision === "reject") return `<span class="badge grey">leader rejected</span>`;
  return `<span class="badge grey">no answer</span>`;
}
function ideaCards(list) {
  if (!list.length) return `<div class="panel empty" style="padding:14px">No trader ideas yet - the helper round runs after the current learning run.</div>`;
  return `<div class="ideas">${list.slice().reverse().map((i) => { const h = wr(i.helper), t = wr(i.target); return `
  <div class="panel idea"><div class="ihead">${avatar(h, 20)}<b>${esc(h.name)}</b><span class="mut">→ for</span>${avatar(t, 20)}<b>${esc(t.name)}</b>${ideaOutcome(i)}</div>
  <div class="itrader">📖 ${esc(i.trader || "unknown")} · <i>${esc(i.method || "")}</i></div>
  <div class="irow"><span>What</span>${esc(i.change || "–")}</div>
  <div class="irow"><span>Where</span>${esc(i.where || "–")}</div>
  <div class="irow"><span>Why</span>${esc(i.why || "–")}</div>
  <div class="irow"><span>${esc(t.name)} said</span>${esc(i.decision_why || "–")}</div>
  ${i.decision === "adopt" ? `<div class="irow"><span>Test</span>design weaker half ${i.start ?? "–"} → ${i.end ?? "–"}${i.accepted && i.unseen != null ? ` · unseen ${fmtR(i.unseen)}` : ""}</div>` : ""}
  </div>`; }).join("")}</div>`;
}
function reviewList(id) {
  const rs = (D.reviews || {})[id] || [];
  if (!rs.length) return `<div class="panel empty" style="padding:14px">No code reviews yet.</div>`;
  return `<div class="panel"><table><tr><th>Reviewer</th><th>Severity</th><th>Type</th><th>Where</th><th>Why</th></tr>${rs.flatMap((r) =>
    (r.issues.length ? r.issues : [{ severity: "none", type: "-", where: "-", why: "no issues found" }]).map((x) => `<tr><td>${avatar(wr(r.by), 18)} ${esc(wr(r.by).name)}</td>
    <td class="${x.severity === "high" ? "neg" : ""}">${esc(x.severity)}</td><td>${esc(x.type)}</td><td><code>${esc(x.where)}</code></td><td>${esc(x.why)}</td></tr>`)).join("")}</table></div>`;
}
function ideasPage() {
  tabs("ideas"); const I = D.ideas || [];
  const n = (f) => I.filter(f).length;
  $("#view").innerHTML = `<h2>Trader ideas · helpers serving the leaders</h2>
  <div class="kpis"><div class="panel kpi"><b>${I.length}</b><span>ideas proposed</span></div>
  <div class="panel kpi"><b>${n((i) => i.decision === "adopt")}</b><span>adopted by the leader</span></div>
  <div class="panel kpi"><b class="pos">${n((i) => i.accepted)}</b><span>added - passed the test</span></div>
  <div class="panel kpi"><b>${n((i) => i.decision === "reject")}</b><span>rejected by the leader</span></div></div>
  <p class="mut">Helpers propose methods from well-known traders as ADD-ONS for the leaders' weak spots. The leader decides; the backtest has the final word.</p>
  ${ideaCards(I)}`;
}
function livePage() {
  tabs("live"); const L = window.LIVE;
  if (!L) { $("#view").innerHTML = `<h2>Live demo</h2><div class="panel empty" style="padding:14px">The live demo trader has not reported yet. It starts when the market opens.</div>`; return; }
  const card = (id, t) => {
    const w = wr(id), tr = t.trades || [], R = tr.reduce((a, x) => a + (x.r || 0), 0), usd = tr.reduce((a, x) => a + (x.usd || 0), 0);
    const sh = tr.filter((x) => x.shadow_r != null), shR = sh.reduce((a, x) => a + x.shadow_r, 0);
    const wins = tr.filter((x) => (x.r || 0) > 0).length;
    return `<div class="panel" style="padding:12px;margin-bottom:12px"><div class="ihead">${avatar(w, 28)}<b style="font-size:16px">${esc(t.name)}</b>
    <span class="mut">${esc(t.file)} · ${esc(t.sha1)}</span><span class="badge ${t.open.length ? "amber" : t.pending.length ? "grey" : "green"}">${t.open.length ? "IN A TRADE" : t.pending.length ? t.pending.length + " LIMIT(S) WAITING" : "WATCHING"}</span></div>
    <div class="kpis"><div class="panel kpi"><b>${tr.length}</b><span>closed trades (need ~100 to judge)</span></div>
    <div class="panel kpi"><b class="${cls(R)}">${fmtR(R)}</b><span>total R live · win ${tr.length ? Math.round(100 * wins / tr.length) : 0}%</span></div>
    <div class="panel kpi"><b class="${cls(usd)}">$${usd.toFixed(2)}</b><span>at 0.01 lot</span></div>
    <div class="panel kpi"><b class="${cls(shR)}">${fmtR(shR)}</b><span>backtest of the same signals</span></div></div>
    ${t.open.map((o) => `<div class="irow"><span>Open</span>${o.side > 0 ? "BUY" : "SELL"} @ ${o.entry} · SL ${o.sl} · TP ${o.tp} · now <b class="${cls(o.usd)}">$${o.usd}</b></div>`).join("")}
    ${t.pending.map((o) => `<div class="irow"><span>Limit</span>${o.side > 0 ? "BUY" : "SELL"} @ ${o.price} · SL ${o.sl} · TP ${o.tp} · until ${esc((o.expiry || "").slice(11, 16))} UTC</div>`).join("")}
    <table style="margin-top:8px"><tr><th>Closed (UTC)</th><th>Side</th><th>Entry</th><th>Exit</th><th>Live R</th><th>Backtest R</th><th>$</th></tr>
    ${tr.slice().reverse().slice(0, 30).map((x) => `<tr><td>${esc((x.ts || "").slice(5, 16).replace("T", " "))}</td><td>${x.side > 0 ? "▲ buy" : "▼ sell"}</td><td>${x.entry}</td><td>${x.exit}</td>
      <td class="${cls(x.r)}">${fmtR(x.r)}</td><td class="${cls(x.shadow_r)}">${x.shadow_r == null ? "–" : fmtR(x.shadow_r)}</td><td class="${cls(x.usd)}">${x.usd}</td></tr>`).join("") || `<tr><td colspan=7 class="empty">no closed trades yet</td></tr>`}</table></div>`;
  };
  $("#view").innerHTML = `<h2><span class="dot"></span>Live demo · forward test</h2>
  <p class="mut">The two leaders trade the lab DEMO account with their frozen strategies, the exact code that was backtested. "Backtest R" replays the same signal through the backtester, so the gap shows real-world slippage and spread. Gold now: ${Object.values(L.traders)[0]?.price ?? "–"} · updated ${esc(L.updated)}</p>
  ${compare(L)}
  ${Object.entries(L.traders).map(([id, t]) => card(id, t)).join("")}`;
}
function compare(L) {
  const stat = (rs) => { const n = rs.length, R = rs.reduce((a, x) => a + (x || 0), 0), w = rs.filter((x) => x > 0).length;
    return { n, R, avg: n ? R / n : null, win: n ? Math.round(100 * w / n) : null }; };
  const rows = Object.entries(L.traders).map(([id, t]) => [avatar(wr(id), 20) + " " + esc(t.name), "lab demo", stat((t.trades || []).map((x) => x.r))]);
  rows.push([`<span class="badge" style="background:#d97757;margin:0">Claude bot</span>`, "real account · its own call tracker (read-only)", stat((L.claude_bot || []).map((x) => x.r))]);
  return `<h2>Same weeks, side by side (from 14 Dec)</h2><div class="panel"><table><tr><th>Who</th><th>Where</th><th>Trades</th><th>Avg R / trade</th><th>Total R</th><th>Win %</th></tr>
  ${rows.map(([n, w, s]) => `<tr><td>${n}</td><td class="mut">${w}</td><td>${s.n}</td><td class="${cls(s.avg)}">${s.avg == null ? "–" : fmtR(s.avg)}</td><td class="${cls(s.R)}">${fmtR(s.R)}</td><td>${s.win ?? "–"}${s.win == null ? "" : "%"}</td></tr>`).join("")}</table>
  <p class="mut" style="margin:8px 0 0">R = result in units of the trade's own risk, so different lot sizes compare fairly. Too few trades means nothing yet; judge at ~100 each. The Claude bot number comes from its own tracker file, not account fills (no hand-closes).</p></div>`;
}
function route() {
  window.onresize = null; const h = location.hash || "#/";
  if (h.startsWith("#/w/")) return writerPage(h.slice(4));
  if (h === "#/board") { tabs("board"); $("#view").innerHTML = `<h2>Leaderboard · unseen data</h2>${board()}`; return; }
  if (h === "#/ideas") return ideasPage();
  if (h === "#/live") return livePage();
  if (h === "#/rules") { tabs("rules"); $("#view").innerHTML = `<h2>How it is judged</h2>${RULES}`; return; }
  home();
}
window.addEventListener("hashchange", route);
route();
