// Holt die anonymen Zählwerte direkt von GoatCounter und fasst sie zusammen.
// Gleiche Rechnung wie build() in dashboard/server.py (PC-Dashboard) – Änderungen bitte an beiden Stellen.
export const CODE = "freizeittracker";
export const LAUNCH_DAY = "2026-11-12"; // ab hier zählt die App
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const isoHour = (t) => new Date(t).toISOString().slice(0, 13) + ":00:00Z";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class GCError extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

async function gcGet(token, path, params) {
  const url = `https://${CODE}.goatcounter.com/api/v0/${path}?${new URLSearchParams(params)}`;
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(url, { headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(20000) });
      if (r.ok) return await r.json();
    } catch {
      throw new GCError(0, "GoatCounter ist nicht erreichbar. Bist du online? Manche WLANs (z. B. in der Schule) sperren GoatCounter – dann mobile Daten probieren.");
    }
    if (r.status === 429 && attempt < 2) { await sleep(1200); continue; }
    throw new GCError(r.status, { 401: "Der API-Schlüssel ist ungültig.", 403: "Dem API-Schlüssel fehlt die Berechtigung „Read statistics“.", 429: "GoatCounter bremst gerade. Bitte kurz warten." }[r.status] || `GoatCounter antwortet mit Fehler ${r.status}.`);
  }
}

const nextHour = (now) => isoHour(now + 3600000);

export const checkToken = (token) => gcGet(token, "stats/total", { start: LAUNCH_DAY + "T00:00:00Z", end: nextHour(Date.now()) });

export async function fetchRows(token) {
  const rows = [], seen = [];
  for (let i = 0; i < 20; i++) { // GoatCounter liefert höchstens 100 Pfade pro Abruf – weiterblättern
    const params = [["start", LAUNCH_DAY + "T00:00:00Z"], ["end", nextHour(Date.now())], ["daily", "true"], ["limit", "100"], ...seen.map((id) => ["exclude_paths", id])];
    const res = await gcGet(token, "stats/hits", params);
    const page = res.hits || [];
    rows.push(...page);
    seen.push(...page.map((h) => h.path_id).filter((id) => id != null));
    if (!res.more || !page.length) break;
  }
  return rows;
}

export function summarize(rows, days, now = Date.now()) {
  const path = (h) => h.path || "";
  const series = (pred) => {
    const per = {};
    let total = 0;
    for (const h of rows) {
      if (!pred(h)) continue;
      total += h.count || 0;
      for (const s of h.stats || []) per[s.day] = (per[s.day] || 0) + (s.daily || 0);
    }
    return { total, per };
  };
  const isVisit = (h) => path(h).startsWith("besuch-erfasst");
  let open = series((h) => path(h).startsWith("app-start"));
  const fresh = series((h) => path(h) === "app-start/neu");
  const prof = series((h) => path(h).startsWith("profil-angelegt"));
  const visit = series(isVisit);
  const dev = series((h) => path(h) === "geraet-angemeldet");
  const tix = series((h) => path(h).startsWith("ticket-angelegt/"));
  if (!open.total) open = series((h) => !h.event); // noch keine app-start-Ereignisse: Seitenaufrufe zählen

  const today = iso(now), t0 = Date.parse(today);
  const list = [];
  for (let t = Math.max(Date.parse(LAUNCH_DAY), t0 - (days - 1) * DAY); t <= t0; t += DAY) {
    const k = iso(t);
    list.push({ day: k, opens: open.per[k] || 0, new: fresh.per[k] || 0, profiles: prof.per[k] || 0, visits: visit.per[k] || 0, devices: dev.per[k] || 0, tickets: tix.per[k] || 0 });
  }
  const from7 = iso(t0 - 6 * DAY);
  // Feedback aus der App: Pfad feedback/<art>/<id>, Text im Titel
  const feedback = rows.filter((h) => path(h).startsWith("feedback/")).map((h) => ({
    id: h.path, kind: h.path.split("/")[1], text: (h.title || "").trim(), day: (h.stats || []).find((s) => s.daily)?.day ?? null,
  })).sort((a, b) => (b.day || "").localeCompare(a.day || ""));
  const categories = rows.filter(isVisit).map((h) => [h.path.slice(h.path.indexOf("/") + 1) || "?", h.count || 0]).sort((a, b) => b[1] - a[1]);
  return {
    since: LAUNCH_DAY, days: list, feedback, categories: categories.slice(0, 8),
    opens_total: open.total, opens_today: open.per[today] || 0,
    opens_7d: Object.entries(open.per).reduce((s, [k, v]) => s + (k >= from7 ? v : 0), 0),
    first_time_total: fresh.total, visits_total: visit.total,
    devices_total: dev.total, devices_today: dev.per[today] || 0,
    tickets_total: tix.total, tickets_today: tix.per[today] || 0,
  };
}

// Viele Tage sind am Handy zu schmal zum Antippen: ab ca. 6 Wochen je Kalenderwoche (Mo–So) zusammenfassen
export function forChart(list) {
  if (list.length <= 45) return { weekly: false, list };
  const out = [];
  for (const x of list) {
    if (!out.length || new Date(x.day).getUTCDay() === 1) out.push({ ...x, end: x.day });
    else {
      const w = out[out.length - 1];
      for (const k of ["opens", "new", "profiles", "visits", "devices", "tickets"]) w[k] += x[k];
      w.end = x.day;
    }
  }
  return { weekly: true, list: out };
}

// Beispieldaten im GoatCounter-Format, damit die Vorschau durch dieselbe Rechnung läuft
export function demoRows(now = Date.now()) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t0 = Date.parse(iso(now)), all = [];
  for (let t = Date.parse(LAUNCH_DAY); t <= t0; t += DAY) all.push(iso(t));
  const row = (path, f, title = path) => {
    const stats = all.map((day, i) => ({ day, daily: Math.max(0, Math.round(f(i))) }));
    return { path, title, event: true, count: stats.reduce((s, x) => s + x.daily, 0), stats };
  };
  const once = (path, title, ago) => row(path, (i) => (i === all.length - 1 - ago ? 1 : 0), title);
  return [
    row("app-start/profil", (i) => 6 + i * 0.3 + rnd() * 9), row("app-start/neu", () => rnd() * 5),
    row("geraet-angemeldet", () => rnd() * 2.4), row("ticket-angelegt/1", () => rnd() * 2.6), row("ticket-angelegt/2", () => rnd() * 1.2),
    row("besuch-erfasst/ski", () => rnd() * 3), row("besuch-erfasst/hallenbad", () => rnd() * 1.6), row("besuch-erfasst/museum", () => rnd() * 1.1), row("besuch-erfasst/eislaufen", () => rnd() * 0.8),
    once("feedback/idee/a1", "Wäre cool, wenn man sieht, welche Hallenbäder heute offen haben.", 0),
    once("feedback/preis/b2", "Beim Rangger Köpfl fehlt der Preis für die Tageskarte Jugend.", 1),
    once("feedback/fehler/c3", "Die Karte lädt bei mir manchmal nicht.", 4),
  ];
}
