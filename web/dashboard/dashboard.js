// FreizeitTracker – Dashboard fürs Handy. Liest direkt aus GoatCounter, ohne PC und ohne eigenen Server.
// Gespeichert wird nur auf diesem Gerät: Lese-Schlüssel, Zeitraum, gelesenes Feedback.
import { CODE, checkToken, fetchRows, summarize, forChart, demoRows } from "./data.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("de-AT");
const MON = ["Jän", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const fmtDay = (iso) => { const [, m, d] = iso.split("-").map(Number); return `${d}. ${MON[m - 1]}`; };
const fmtLong = (iso) => `${fmtDay(iso)} ${iso.slice(0, 4)}`;
const CAT = { ski: "Skigebiet", hallenbad: "Hallenbad", freibad: "Freibad", badesee: "Badesee", museum: "Museum", sehenswert: "Sehenswürdigk.", eislaufen: "Eislaufen", bergbahn: "Bergbahn", rodeln: "Rodeln", sauna: "Sauna", sport: "Sport", einkaufen: "Einkaufen", sonstiges: "Sonstiges", nacht: "Nacht" };
const FB_LABEL = { idee: "💡 Idee", fehler: "🐞 Fehler", preis: "💶 Preis falsch", sonstiges: "💬 Sonstiges" };
const PERIODS = [[7, "7 Tage"], [30, "30 Tage"], [90, "90 Tage"], [365, "1 Jahr"]];
const DEMO = new URLSearchParams(location.search).get("demo") === "1";

const mem = {
  get(k) { try { return localStorage.getItem("ftd-" + k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("ftd-" + k, v); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem("ftd-" + k); } catch { /* */ } },
};

let days = PERIODS.some(([n]) => n === +mem.get("days")) ? +mem.get("days") : 30;
let rows = null, updated = "", offline = "", loading = false, shown = {}, chart = null;

const svgIcon = (d, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const I = {
  refresh: svgIcon('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', 19),
  users: svgIcon('<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 9M22 21a7 7 0 0 0-5-6.7"/>'),
  user: svgIcon('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  pin: svgIcon('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
};

const header = (live = "", extra = "") => `<header class="reveal"><img src="../icon-192.png" alt=""><div><h1>FreizeitTracker <span>· Dashboard</span></h1>${live}</div><div class="spacer"></div>${extra}</header>`;

function countUp(id, to) {
  const el = $("#" + id), from = shown[id] ?? 0, t0 = performance.now();
  shown[id] = to;
  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = nf.format(to); return; }
  const tick = (t) => { const p = Math.min(1, Math.max(0, t - t0) / 1200); el.textContent = nf.format(Math.round(from + (to - from) * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

// ------------------------------------------------------------ Einrichtung (API-Schlüssel)
function renderSetup() {
  $("#app").className = "wrap";
  $("#app").innerHTML = header() + `<div class="setup card reveal">
    <h2>Einmal verbinden</h2>
    <p>Das Dashboard liest deine anonymen Zählwerte direkt von GoatCounter. Dafür braucht es einmal einen <b>Lese-Schlüssel</b>. Er bleibt nur auf diesem Handy gespeichert.</p>
    <div class="steps">
      <div class="step"><div><b>Zuerst: Zum Home-Bildschirm</b><span>Teilen-Menü → „Zum Home-Bildschirm“, dann dort öffnen. Am iPhone merkt sich das Symbol den Schlüssel getrennt vom Browser.</span></div></div>
      <div class="step"><div><b>Eigenen Schlüssel erstellen</b><span>Bei GoatCounter „New token“, Name z. B. „Handy“, nur <b>„Read statistics“</b> anhaken.</span></div></div>
      <div class="step"><div><b>Kopieren und hier einfügen</b><span>Den angezeigten langen Code unten einfügen.</span></div></div>
    </div>
    <a class="btn ghost" href="https://${CODE}.goatcounter.com/user/api" target="_blank" rel="noopener noreferrer" style="margin:0 0 12px">Schlüssel-Seite öffnen ↗</a>
    <input id="token" type="password" placeholder="API-Schlüssel hier einfügen" aria-label="API-Schlüssel" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="btn primary" id="save">Verbinden</button>
    <div class="err" id="err" role="alert"></div>
    <a class="link" href="?demo=1">Vorschau mit Beispieldaten ansehen</a></div>`;
  const save = $("#save");
  save.onclick = async () => {
    const t = $("#token").value.trim();
    // Nur druckbare ASCII-Zeichen: alles andere kann nicht im Anfrage-Kopf stehen
    if (!/^[\x21-\x7e]{1,200}$/.test(t)) { $("#err").textContent = "Bitte den Schlüssel ohne Leerzeichen einfügen."; return; }
    save.disabled = true; save.textContent = "Prüfe …"; $("#err").textContent = "";
    try {
      await checkToken(t);
      if (!mem.set("token", t)) throw new Error("Dieser Browser erlaubt kein Speichern (privater Modus?).");
      start();
    } catch (e) { save.disabled = false; save.textContent = "Verbinden"; $("#err").textContent = e.message; }
  };
  $("#token").addEventListener("keydown", (e) => { if (e.key === "Enter") save.click(); });
}

// ------------------------------------------------------------ Dashboard
function skeleton() {
  $("#app").innerHTML = header() + `<div class="grid-top"><div class="card skel" style="height:210px"></div><div class="stack"><div class="card skel" style="height:150px"></div><div class="card skel" style="height:150px"></div></div></div>
    <div class="card skel" style="height:290px;margin-top:12px"></div>`;
}

function render() {
  const d = summarize(rows, days), first = !$("#big");
  const catMax = Math.max(1, ...d.categories.map((x) => x[1]));
  chart = forChart(d.days);
  $("#tip").classList.remove("show");
  $("#app").classList.toggle("still", !first);
  $("#app").innerHTML = header(`<div class="live"><span class="dot ${offline ? "off" : ""}"></span><span>${offline ? "Stand" : "Live · aktualisiert"} ${esc(updated)}</span></div>`,
      `<button class="icon-btn" id="refresh" aria-label="Jetzt aktualisieren">${I.refresh}</button>`)
    + (DEMO ? `<div class="banner">Vorschau mit <b>Beispieldaten</b> – das sind nicht deine echten Zahlen. <a href="./" style="color:inherit">Zu den echten Daten</a></div>` : "")
    + (offline ? `<div class="banner" role="status">Aktualisieren hat nicht geklappt: ${esc(offline)}</div>` : "")
    + `<div class="seg reveal">${PERIODS.map(([n, l]) => `<button data-d="${n}" aria-pressed="${days === n}" class="${days === n ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="grid-top">
      <div class="card hero reveal" style="animation-delay:.05s">
        <div class="duo"><div><div class="eyebrow">Freizeittickets angelegt</div><div class="big num" id="big">0</div></div>
          <div><div class="eyebrow">Geräte angemeldet</div><div class="big2 num" id="dev">0</div></div></div>
        <div class="sub">Jedes Ticket zählt einmal, auch mehrere auf einem Handy. Handys mit ausgeschalteter Statistik fehlen.</div>
      </div>
      <div class="stack">
        <div class="card reveal" style="animation-delay:.12s"><div class="mini"><div><div class="k">Heute</div><div class="v num" id="today">0</div><div class="h">App geöffnet</div></div>${ringSvg(d.opens_today, Math.max(1, ...d.days.map((x) => x.opens)))}</div></div>
        <div class="card reveal" style="animation-delay:.18s"><div class="mini"><div><div class="k">Letzte 7 Tage</div><div class="v num" id="week">0</div><div class="h">Ø ${nf.format(Math.round(d.opens_7d / 7 * 10) / 10)} pro Tag</div></div>${sparkSvg(d.days.slice(-7).map((x) => x.opens))}</div></div>
      </div>
    </div>
    <div class="card chart-card reveal" style="animation-delay:.24s">
      <div class="chart-head"><h2>${chart.weekly ? "Pro Woche" : "Pro Tag"}</h2><div class="legend"><span><i style="background:linear-gradient(180deg,#5ee38f,#1fa855)"></i>App geöffnet</span><span><i style="background:var(--blue)"></i>Tickets angelegt</span></div></div>
      <svg id="chart" role="img" aria-label="App geöffnet und Tickets angelegt ${chart.weekly ? "pro Woche" : "pro Tag"}"></svg>
    </div>
    <div class="grid-bottom">
      <div class="card small reveal" style="animation-delay:.3s"><div class="k">${I.users} Link geöffnet</div><div class="v num">${nf.format(d.opens_total)}</div><div class="h">seit ${esc(fmtLong(d.since))} · ${nf.format(d.first_time_total)}× ohne Profil</div></div>
      <div class="card small reveal" style="animation-delay:.36s"><div class="k">${I.user} Heute neu</div><div class="v num">${nf.format(d.tickets_today)}</div><div class="h">Tickets · ${nf.format(d.devices_today)} ${d.devices_today === 1 ? "neues Gerät" : "neue Geräte"}</div></div>
      <div class="card small wide reveal" style="animation-delay:.42s"><div class="k">${I.pin} Erfasste Besuche</div><div class="v num">${nf.format(d.visits_total)}</div>
        <div class="cats">${d.categories.slice(0, 4).map(([c, n]) => `<div class="cat"><span>${esc(CAT[c] || c)}</span><div class="track"><i style="width:${(n / catMax) * 100}%"></i></div><b class="num">${nf.format(n)}</b></div>`).join("") || `<div class="h">Noch keine</div>`}</div></div>
    </div>
    ${feedbackCard(d.feedback)}
    <footer><span>Daten: GoatCounter · aktualisiert sich jede Minute</span>
      <a href="https://${CODE}.goatcounter.com" target="_blank" rel="noopener noreferrer">Ausführliche Statistik ↗</a>
      ${DEMO ? "" : `<button class="link" id="reset">Schlüssel von diesem Handy entfernen</button>`}</footer>`;
  countUp("big", d.tickets_total); countUp("dev", d.devices_total); countUp("today", d.opens_today); countUp("week", d.opens_7d);
  drawChart();
  watchFeedback(d.feedback);
  document.querySelectorAll("[data-d]").forEach((b) => (b.onclick = () => { days = +b.dataset.d; mem.set("days", days); render(); }));
  $("#refresh").onclick = load;
  if ($("#reset")) $("#reset").onclick = () => { if (confirm("Gespeicherten Schlüssel von diesem Handy entfernen?")) forget(); };
}

const seenFeedback = () => { try { return JSON.parse(mem.get("fb-seen")) || []; } catch { return []; } };
function feedbackCard(list) {
  const seen = seenFeedback(), unseen = list.filter((f) => !seen.includes(f.id)).length;
  return `<div class="card fb-card reveal" id="fb" style="animation-delay:.46s"><div class="fb-head"><h2>Feedback aus der App</h2>${unseen ? `<span class="fb-new">${nf.format(unseen)} neu</span>` : ""}</div>
    ${list.map((f) => `<div class="fb-item ${seen.includes(f.id) ? "" : "unseen"}"><div><span class="fb-kind">${esc(FB_LABEL[f.kind] || f.kind)}</span><span class="fb-meta">${f.day ? esc(fmtLong(f.day)) : ""}</span></div>
      <div class="fb-text">${esc(f.text || "(leer)")}</div></div>`).join("") || `<div class="fb-empty">Noch kein Feedback. Nutzer können es in der App ganz unten im Profil schreiben.</div>`}</div>`;
}
// Am Handy steht das Feedback ganz unten: erst als gelesen merken, wenn es wirklich zu sehen war
let fbWatch = null;
function watchFeedback(list) {
  fbWatch?.disconnect();
  if (DEMO || !list.length) return;
  fbWatch = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { mem.set("fb-seen", JSON.stringify(list.map((f) => f.id))); fbWatch.disconnect(); } }, { rootMargin: "0px 0px -80px 0px" });
  fbWatch.observe($("#fb"));
}

function ringSvg(v, max) {
  const r = 30, c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 74 74" style="transform:rotate(-90deg)" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a6f4c5"/><stop offset="1" stop-color="#1fa855"/></linearGradient></defs>
    <circle cx="37" cy="37" r="${r}" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="8"/>
    ${v ? `<circle class="arc" cx="37" cy="37" r="${r}" fill="none" stroke="url(#rg)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, v / max))}"/>` : ""}</svg>`;
}
function sparkSvg(vals) {
  const w = 120, h = 46, max = Math.max(1, ...vals);
  const d = vals.map((v, i) => `${i ? "L" : "M"}${(i * (w / Math.max(1, vals.length - 1))).toFixed(1)},${(h - 4 - (v / max) * (h - 10)).toFixed(1)}`).join(" ");
  return `<svg width="100%" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d36b" stop-opacity=".35"/><stop offset="1" stop-color="#34d36b" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${w},${h} L0,${h} Z" fill="url(#sg)"/><path class="draw" d="${d}" fill="none" stroke="#34d36b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" pathLength="1"/></svg>`;
}

function drawChart() {
  const svg = $("#chart"), { list, weekly } = chart;
  const W = svg.clientWidth, H = 230, pl = 30, pr = 6, pt = 12, pb = 26;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const nice = Math.ceil(Math.max(4, ...list.map((x) => Math.max(x.opens, x.tickets))) / 4) * 4;
  const bw = (W - pl - pr) / list.length, w = Math.max(2, Math.min(44, bw * 0.68));
  const cx = (i) => pl + (i + 0.5) * bw, y = (v) => pt + (1 - v / nice) * (H - pt - pb);
  let g = "", bars = "";
  for (let i = 0; i <= 4; i++) { const v = (nice / 4) * i; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="rgba(255,255,255,.06)"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${nf.format(v)}</text>`; }
  const step = Math.ceil(56 / bw); // höchstens alle 56 px ein Datum, vom neuesten Tag aus gezählt
  list.forEach((x, i) => {
    bars += `<rect class="bar" x="${cx(i) - w / 2}" y="${y(x.opens)}" width="${w}" height="${H - pb - y(x.opens)}" rx="${Math.min(6, w / 2)}" fill="url(#bg)" style="animation-delay:${(i * 0.012).toFixed(3)}s"/>`;
    if ((list.length - 1 - i) % step === 0) g += `<text x="${cx(i)}" y="${H - 7}" text-anchor="middle">${esc(fmtDay(x.day))}</text>`;
  });
  svg.innerHTML = `<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ee38f"/><stop offset="1" stop-color="#14873f"/></linearGradient></defs>
    ${g}${bars}<path class="draw" d="${list.map((x, i) => `${i ? "L" : "M"}${cx(i).toFixed(1)},${y(x.tickets).toFixed(1)}`).join(" ")}" fill="none" stroke="#4aa8ff" stroke-width="2.2" stroke-linejoin="round" pathLength="1"/>
    ${list.map((x, i) => x.tickets ? `<circle cx="${cx(i)}" cy="${y(x.tickets)}" r="2.8" fill="#4aa8ff" stroke="#0f1318" stroke-width="1.5"/>` : "").join("")}`;
  // Antippen oder waagrecht wischen: der nächstgelegene Balken zählt, damit auch schmale und leere Tage gehen
  const pick = (e) => {
    const box = svg.getBoundingClientRect(), i = Math.max(0, Math.min(list.length - 1, Math.floor((e.clientX - box.left - pl) / bw))), x = list[i], tip = $("#tip");
    svg.classList.add("pick");
    svg.querySelectorAll(".bar").forEach((b, n) => b.classList.toggle("on", n === i));
    const line = (l, v) => `<div><span>${l}</span><span>${nf.format(v)}</span></div>`;
    tip.innerHTML = `<b>${esc(weekly && x.end !== x.day ? `${fmtDay(x.day)} – ${fmtLong(x.end)}` : fmtLong(x.day))}</b>${line("App geöffnet", x.opens)}${line("Tickets angelegt", x.tickets)}${line("Neue Geräte", x.devices)}${line("Besuche erfasst", x.visits)}`;
    tip.style.left = Math.max(8, Math.min(innerWidth - 198, box.left + cx(i) - 95)) + "px";
    tip.style.top = Math.max(8, box.top - tip.offsetHeight - 4) + "px";
    tip.classList.add("show");
  };
  svg.onpointerdown = pick;
  svg.onpointermove = pick;
}
function hideTip() { $("#tip").classList.remove("show"); $("#chart")?.classList.remove("pick"); }

function renderError(msg) {
  $("#app").className = "wrap";
  $("#app").innerHTML = header() + `<div class="setup card reveal"><h2>Keine Daten</h2><p>${esc(msg)}</p>
    <button class="btn primary" id="retry">Erneut versuchen</button><button class="btn ghost" id="rekey">Schlüssel neu eingeben</button></div>`;
  $("#retry").onclick = start;
  $("#rekey").onclick = forget;
}

function forget() { mem.del("token"); rows = null; shown = {}; start(); }

async function load() {
  const token = mem.get("token");
  if (loading || (!DEMO && !token)) return;
  loading = true;
  $("#refresh")?.classList.add("spin");
  let fail = null;
  try {
    const fresh = DEMO ? demoRows() : await fetchRows(token);
    if (!DEMO && mem.get("token") !== token) return; // inzwischen entfernt
    rows = fresh; offline = ""; updated = new Date().toLocaleTimeString("de-AT");
  } catch (e) { fail = e; } finally { loading = false; }
  if (!DEMO && mem.get("token") !== token) return;
  if (fail && (!rows || fail.status === 401 || fail.status === 403)) { rows = null; return renderError(fail.message); }
  if (fail) offline = fail.message; // kurz kein Netz: letzte Zahlen stehen lassen
  render();
}

function start() {
  if (!DEMO && !mem.get("token")) return renderSetup();
  skeleton();
  load();
}

// Nur auffrischen, solange die Seite sichtbar ist; beim Zurückkommen sofort
setInterval(() => { if (!document.hidden && rows) load(); }, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && rows) load(); });
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#chart")) hideTip(); });
addEventListener("scroll", hideTip, { passive: true });
let lastW = innerWidth; // Höhe ändert sich am Handy schon beim Ein-/Ausblenden der Adressleiste
addEventListener("resize", () => { if (innerWidth !== lastW) { lastW = innerWidth; if ($("#chart")) { hideTip(); drawChart(); } } });
start();
