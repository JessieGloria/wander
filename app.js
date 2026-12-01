/* Wander — trip planner. Trips, overview, itinerary, budget, checklist, sharing. */
(() => {
"use strict";
const CFG = window.WANDER_CONFIG;
const SKEY = "wander.session";
const CKEY = "wander.cache.";

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
const today = () => ymd(new Date());
const diff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const WDs = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtD = s => { const d = parse(s); return `${WDs[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; };
const fmtDM = s => { const d = parse(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const range = (a, b) => {
  if (!a) return "Dates not set";
  if (!b || a === b) return `${fmtDM(a)} ${parse(a).getFullYear()}`;
  const x = parse(a), y = parse(b);
  if (x.getFullYear() !== y.getFullYear()) return `${fmtDM(a)} ${x.getFullYear()} – ${fmtDM(b)} ${y.getFullYear()}`;
  if (x.getMonth() === y.getMonth()) return `${x.getDate()} – ${y.getDate()} ${MON[y.getMonth()]} ${y.getFullYear()}`;
  return `${fmtDM(a)} – ${fmtDM(b)} ${y.getFullYear()}`;
};
const nights = t => (t.start_date && t.end_date) ? diff(t.start_date, t.end_date) : 0;
const tripDays = t => { if (!t.start_date) return []; const n = Math.max(0, nights(t)); return Array.from({ length: n + 1 }, (_, i) => addDays(t.start_date, i)); };
// Plan days start on the day you land: an overnight first flight moves Day 1 to the arrival date.
function planDays(t, flights) {
  const days = tripDays(t); if (!days.length) return days;
  const first = [...(flights || [])].filter(f => f.dep_date).sort((a, b) => (a.dep_date + (a.dep_time || "")).localeCompare(b.dep_date + (b.dep_time || "")))[0];
  if (first && first.arr_date && first.dep_date <= t.start_date && first.arr_date > t.start_date) return days.filter(d => d >= first.arr_date);
  return days;
}
const num = v => { const n = parseFloat(String(v ?? "").replace(/,/g, "")); return isFinite(n) ? n : null; };
const fmtN = (n, dp = 0) => Number(n || 0).toLocaleString("en-MY", { minimumFractionDigits: dp, maximumFractionDigits: dp });
const rm = n => `RM ${fmtN(n, Math.abs(n) < 100 && n % 1 ? 2 : 0)}`;
const fx = (n, t) => `${t.cur_symbol || t.cur_code}${fmtN(n)}`;
const initial = s => (String(s || "?").trim()[0] || "?").toUpperCase();
const FACE = ["#2B2340", "#6C8EBF", "#E9A23B", "#3E8E6E", "#B5446E", "#7A5BB5"];
const faceColor = s => FACE[[...String(s || "")].reduce((a, c) => a + c.charCodeAt(0), 0) % FACE.length];
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

const I = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
  chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
  plane: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z"/></svg>',
  bed: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20V9l9-5 9 5v11"/><path d="M9 20v-6h6v6"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 12v6M9.5 15.5 12 18l2.5-2.5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>',
  navTrip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9H3z"/></svg>',
  navPlan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  navBudget: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M16 13h2M3 10h18"/></svg>',
  navList: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>'
};

/* ---------- themes + illustrations ---------- */
const THEMES = ["#F6C3D0", "#CFE6D8", "#C9D8F0", "#F7DDB0", "#E0D4F5", "#F5CDB8"];
const hexRgb = h => { const x = h.replace("#", ""); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
const rgbHex = a => "#" + a.map(v => pad(Math.max(0, Math.min(255, Math.round(v))).toString(16))).join("");
const mix = (h, to, t) => { const a = hexRgb(h), b = hexRgb(to); return rgbHex(a.map((v, i) => v + (b[i] - v) * t)); };
// Each colour has its own accent (ticks, switches) and dark tone (big numbers), so every theme stays readable.
const ACCENT = { "#F6C3D0": ["#E0738F", "#8E2F55"], "#CFE6D8": ["#4FA37A", "#24694A"], "#C9D8F0": ["#5B84C9", "#2C4F8A"],
  "#F7DDB0": ["#D99A2B", "#8A5A0B"], "#E0D4F5": ["#8C6BC9", "#55388F"], "#F5CDB8": ["#E08A5F", "#9A4522"] };
function themeVars(hex) {
  const h = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex.toUpperCase() : THEMES[0];
  const [acc, deep] = ACCENT[h] || [mix(h, "#5A2A40", .45), mix(h, "#2A1020", .7)];
  return {
    "--theme": h, "--theme-ink": mix(deep, "#140A14", .55), "--theme-mid": mix(deep, "#140A14", .2),
    "--theme-strong": acc, "--theme-strong-ink": deep, "--theme-soft": mix(h, "#FFFFFF", .6), "--berry": deep
  };
}
const styleVars = hex => Object.entries(themeVars(hex)).map(([k, v]) => `${k}:${v}`).join(";");
function applyTheme(hex) { const v = themeVars(hex); for (const k in v) document.documentElement.style.setProperty(k, v[k]); }
function flower(cx, cy, r, fill, mid) {
  const p = [0, 72, 144, 216, 288].map(a => { const t = (a - 90) * Math.PI / 180; return `<circle cx="${(cx + Math.cos(t) * r * .95).toFixed(1)}" cy="${(cy + Math.sin(t) * r * .95).toFixed(1)}" r="${r}"/>`; }).join("");
  return `<g fill="${fill}">${p}</g><circle cx="${cx}" cy="${cy}" r="${(r * .55).toFixed(1)}" fill="${mid}"/>`;
}
const ART = {
  blossom: h => { const s = (ACCENT[String(h).toUpperCase()] || [mix(h, "#9E1F4A", .45)])[0]; return `<svg viewBox="0 0 190 130" aria-hidden="true"><path d="M190 10 C140 20 110 40 92 70 C80 90 60 104 30 112" stroke="#7A4A3A" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M128 32 C130 50 124 62 112 70" stroke="#7A4A3A" stroke-width="3" fill="none" stroke-linecap="round"/>${flower(151, 31, 7, "#FFFFFF", s)}${flower(100, 64, 6, mix(h, "#FFFFFF", .6), s)}${flower(112, 85, 5, "#FFFFFF", s)}${flower(55, 104, 5, mix(h, "#FFFFFF", .6), s)}</svg>`; },
  mountain: h => { const d = mix(h, "#1E3A2C", .45), m = mix(h, "#1E3A2C", .25); return `<svg viewBox="0 0 190 130" aria-hidden="true"><circle cx="150" cy="30" r="14" fill="#fff" opacity=".85"/><path d="M20 130 L80 50 L115 95 L140 70 L190 130Z" fill="${m}"/><path d="M60 130 L110 72 L150 130Z" fill="${d}"/><path d="M80 50 L92 66 L84 64 L76 70 L70 63Z" fill="#fff" opacity=".9"/></svg>`; },
  waves: h => { const d = mix(h, "#123A5C", .4), m = mix(h, "#123A5C", .2); return `<svg viewBox="0 0 190 130" aria-hidden="true"><circle cx="140" cy="38" r="16" fill="#fff" opacity=".85"/><path d="M30 92 q15-12 30 0 t30 0 t30 0 t30 0 t30 0 V130 H30Z" fill="${m}"/><path d="M10 108 q15-12 30 0 t30 0 t30 0 t30 0 t30 0 t30 0 V130 H10Z" fill="${d}"/></svg>`; },
  city: h => { const d = mix(h, "#2B2340", .5), m = mix(h, "#2B2340", .28); return `<svg viewBox="0 0 190 130" aria-hidden="true"><circle cx="60" cy="34" r="12" fill="#fff" opacity=".8"/><rect x="70" y="70" width="22" height="60" rx="3" fill="${m}"/><rect x="96" y="50" width="26" height="80" rx="3" fill="${d}"/><path d="M140 130V28l4-10 4 10v102z" fill="${d}"/><rect x="132" y="56" width="24" height="8" rx="4" fill="${d}"/><rect x="158" y="80" width="26" height="50" rx="3" fill="${m}"/></svg>`; }
};
const art = (t) => (ART[t.art] || ART.blossom)(t.theme || THEMES[0]);

/* ---------- Supabase (auth + REST), no external libraries ---------- */
let session = null;
try { session = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { session = null; }
const saveSession = s => { session = s; try { s ? localStorage.setItem(SKEY, JSON.stringify(s)) : localStorage.removeItem(SKEY); } catch (e) {} };
const keep = (k, v) => { try { localStorage.setItem(CKEY + k, JSON.stringify(v)); } catch (e) {} };
const kept = k => { try { return JSON.parse(localStorage.getItem(CKEY + k) || "null"); } catch (e) { return null; } };

class Offline extends Error {}
async function net(url, opts) {
  try { return await fetch(url, opts); } catch (e) { throw new Offline("No signal"); }
}
function sessionFrom(j) {
  return { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), user_id: j.user?.id, email: j.user?.email };
}
async function authCall(grant, body) {
  const r = await net(`${CFG.url}/auth/v1/token?grant_type=${grant}`, { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Sign in failed");
  saveSession(sessionFrom(j));
}
async function signUp(email, password) {
  const back = location.origin + location.pathname;
  const r = await net(`${CFG.url}/auth/v1/signup?redirect_to=${encodeURIComponent(back)}`, { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || j.message || "Couldn't create account");
  if (j.access_token) { saveSession(sessionFrom(j)); return true; }
  return false; // needs email confirmation
}
async function refresh() { if (!session?.refresh_token) throw new Error("signed out"); await authCall("refresh_token", { refresh_token: session.refresh_token }); }
function signOut() {
  const s = session; saveSession(null);
  try { Object.keys(localStorage).filter(k => k.startsWith(CKEY)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  if (s?.access_token) fetch(`${CFG.url}/auth/v1/logout`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
  location.hash = "#/"; render();
}
async function rest(method, path, body, prefer = "return=representation", retry = true) {
  if (!session) throw new Error("signed out");
  if (session.expires_at - 60 < Date.now() / 1000) { try { await refresh(); } catch (e) { if (e instanceof Offline) throw e; signOut(); throw e; } }
  const r = await net(`${CFG.url}/rest/v1/${path}`, {
    method, headers: { apikey: CFG.key, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json", Prefer: prefer },
    body: body ? JSON.stringify(body) : undefined
  });
  if (r.status === 401 && retry) { try { await refresh(); } catch (e) { signOut(); throw e; } return rest(method, path, body, prefer, false); }
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || `Couldn't save (${r.status})`); }
  return r.status === 204 ? null : r.json();
}
async function rpcAnon(fn, args) {
  const r = await net(`${CFG.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error("Couldn't open this link");
  return r.json();
}
const live = "deleted_at=is.null";
const db = {
  list: (t, q) => rest("GET", `${t}?select=*&${live}${q ? "&" + q : ""}`),
  add: (t, row) => rest("POST", t, row).then(r => r[0]),
  addMany: (t, rows) => rest("POST", t, rows),
  set: (t, id, patch) => rest("PATCH", `${t}?id=eq.${id}`, patch).then(r => r && r[0]),
  hide: (t, id) => rest("PATCH", `${t}?id=eq.${id}`, { deleted_at: new Date().toISOString() }, "return=minimal")
};

/* ---------- state ---------- */
const S = {
  trips: [], members: {}, trip: null, data: null, offline: false,
  viewer: null, tab: "overview", day: null, filter: "all", loading: false
};
const params = new URLSearchParams(location.search);
const viewToken = params.get("view");
const editable = () => !S.viewer && !S.offline;
const isOwner = () => S.trip && session && S.trip.owner_id === session.user_id;

/* ---------- toast ---------- */
let toastT;
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2600); }
const fail = e => toast(e instanceof Offline ? "You're offline. Changes need signal." : (e.message || "Something went wrong"));

/* ---------- loading ---------- */
async function loadTrips() {
  const cached = kept("trips");
  if (cached) { S.trips = cached.trips; S.members = cached.members; }
  try {
    await rest("POST", "rpc/wander_claim_invites", {}).catch(e => { if (e instanceof Offline) throw e; });
    const [trips, mem] = await Promise.all([
      db.list("wander_trips", "order=start_date.asc.nullslast"),
      db.list("wander_members")
    ]);
    S.members = {};
    mem.forEach(m => (S.members[m.trip_id] = S.members[m.trip_id] || []).push(m));
    S.trips = trips; S.offline = false;
    keep("trips", { trips, members: S.members });
  } catch (e) {
    if (e instanceof Offline) S.offline = true; else throw e;
  }
}
async function loadTrip(id) {
  const cached = kept("trip." + id);
  if (cached) { S.trip = cached.trip; S.data = cached.data; }
  try {
    const q = `trip_id=eq.${id}`;
    const [tr, flights, stays, items, budget, checks, members] = await Promise.all([
      rest("GET", `wander_trips?select=*&id=eq.${id}&${live}`),
      db.list("wander_flights", q + "&order=sort.asc,dep_date.asc.nullslast,dep_time.asc.nullslast"),
      db.list("wander_stays", q + "&order=check_in.asc.nullslast"),
      db.list("wander_items", q + "&order=day.asc,time.asc.nullslast,created_at.asc"),
      db.list("wander_budget", q + "&order=sort.asc,created_at.asc"),
      db.list("wander_checks", q + "&order=sort.asc,created_at.asc"),
      db.list("wander_members", q + "&order=created_at.asc")
    ]);
    if (!tr[0]) { S.trip = null; S.data = null; return; }
    S.trip = tr[0]; S.data = { flights, stays, items, budget, checks, members }; S.offline = false;
    keep("trip." + id, { trip: S.trip, data: S.data });
  } catch (e) {
    if (e instanceof Offline) S.offline = true; else throw e;
  }
}
async function loadShared() {
  const cached = kept("view." + viewToken);
  try {
    const j = await rpcAnon("wander_shared", { token: viewToken });
    if (!j) { S.viewer = { gone: true }; return; }
    S.viewer = { token: viewToken };
    S.trip = j.trip; S.data = { flights: j.flights, stays: j.stays, items: j.items, budget: j.budget, checks: j.checks, members: [] };
    keep("view." + viewToken, j); S.offline = false;
  } catch (e) {
    if (e instanceof Offline && cached) {
      S.viewer = { token: viewToken }; S.offline = true;
      S.trip = cached.trip; S.data = { flights: cached.flights, stays: cached.stays, items: cached.items, budget: cached.budget, checks: cached.checks, members: [] };
    } else S.viewer = { gone: true, offline: e instanceof Offline };
  }
}
const cacheTrip = () => { if (S.trip && !S.viewer) keep("trip." + S.trip.id, { trip: S.trip, data: S.data }); };

/* ---------- routing ---------- */
function route() {
  const h = location.hash.replace(/^#\/?/, "").split("/");
  if (h[0] === "trip" && h[1]) return { view: "trip", id: h[1], tab: h[2] || "overview" };
  return { view: "home" };
}
const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
window.addEventListener("hashchange", () => render());

const app = () => $("#app");
let renderSeq = 0;
async function render() {
  const seq = ++renderSeq;
  if (viewToken) {
    if (!S.viewer) { app().innerHTML = skeleton(); await loadShared(); }
    if (seq !== renderSeq) return;
    if (S.viewer.gone) return showGone();
    applyTheme(S.trip.theme);
    const r = route(); S.tab = r.view === "trip" ? r.tab : "overview";
    return drawTrip();
  }
  if (!session) return drawLogin();
  const r = route();
  if (r.view === "home") {
    S.trip = null; S.data = null;
    applyTheme(THEMES[0]);
    if (!S.trips.length && kept("trips") == null) app().innerHTML = skeleton();
    else drawHome();
    try { await loadTrips(); } catch (e) { fail(e); }
    if (seq === renderSeq && route().view === "home") drawHome();
    return;
  }
  S.tab = r.tab;
  if (!S.trip || S.trip.id !== r.id) {
    S.trip = null; S.data = null; S.day = null;
    const c = kept("trip." + r.id);
    if (c) { S.trip = c.trip; S.data = c.data; applyTheme(S.trip.theme); drawTrip(); } else app().innerHTML = skeleton();
    try { await loadTrip(r.id); } catch (e) { fail(e); }
    if (seq !== renderSeq) return;
    if (!S.trip) { toast("Trip not found"); return go("#/"); }
  }
  applyTheme(S.trip.theme);
  drawTrip();
}
const skeleton = () => `<div class="view pad" style="padding-top:60px;display:flex;flex-direction:column;gap:14px"><div class="skel" style="height:36px;width:50%"></div><div class="skel" style="height:200px"></div><div class="skel" style="height:80px"></div><div class="skel" style="height:80px"></div></div>`;
function showGone() {
  applyTheme(THEMES[0]);
  app().innerHTML = `<div class="login"><div class="art-box">${ART.blossom(THEMES[0])}</div><h1>Wander</h1><p>${S.viewer.offline ? "You're offline and this trip hasn't been opened on this phone before." : "This trip link isn't shared any more. Ask the person who sent it for a new one."}</p></div>`;
}

/* ---------- login ---------- */
function drawLogin(mode = "in", msg = "") {
  applyTheme(THEMES[0]);
  const up = mode === "up";
  app().innerHTML = `<div class="login view">
    <div class="art-box">${ART.blossom(THEMES[0])}</div>
    <div><h1>Wander</h1><p>${up ? "Create an account to plan trips with your travel buddies." : "Plan trips, together."}</p></div>
    <form id="lf" novalidate>
      <div class="field"><label for="le">Email</label><input id="le" type="email" autocomplete="email" required></div>
      <div class="field"><label for="lp">Password</label><input id="lp" type="password" autocomplete="${up ? "new-password" : "current-password"}" minlength="6" required></div>
      <div class="${msg.startsWith("✓") ? "note-ok" : "err"}" id="lerr">${esc(msg.replace("✓", ""))}</div>
      <button class="big-btn" type="submit">${up ? "Create account" : "Sign in"}</button>
    </form>
    <button class="link-btn" id="lswap" style="align-self:center;padding:8px 12px">${up ? "I already have an account" : "New here? Create an account"}</button>
  </div>`;
  $("#lswap").onclick = () => drawLogin(up ? "in" : "up");
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const email = $("#le").value.trim(), pw = $("#lp").value;
    const btn = $("#lf button"); const err = $("#lerr");
    if (!email || pw.length < 6) { err.className = "err"; err.textContent = "Enter your email and a password of at least 6 characters."; return; }
    btn.disabled = true; err.textContent = "";
    try {
      if (up) {
        const inNow = await signUp(email, pw);
        if (!inNow) return drawLogin("in", "✓Check your email and tap the link to confirm, then sign in here.");
      } else await authCall("password", { email, password: pw });
      await rest("POST", "rpc/wander_claim_invites", {}).catch(() => {});
      S.trips = []; render();
    } catch (x) { err.className = "err"; err.textContent = x instanceof Offline ? "No signal. Try again when you're online." : x.message; btn.disabled = false; }
  };
}

/* ---------- home ---------- */
function countdown(t) {
  if (!t.start_date) return { n: null, word: "Add dates" };
  const d = diff(today(), t.start_date);
  if (d > 0) return { n: d, word: d === 1 ? "day to go" : "days to go" };
  const end = t.end_date || t.start_date;
  if (diff(today(), end) >= 0) return { n: null, word: `Day ${1 - d} of ${nights(t) + 1}` };
  return { n: null, word: "Trip done" };
}
const isPast = t => t.end_date ? diff(today(), t.end_date) < 0 : false;
function faces(t, border) {
  const ppl = [t.owner_email || "me", ...(S.members[t.id] || []).map(m => m.email)];
  const show = ppl.slice(0, 3).map(e => `<span class="face" style="background:${faceColor(e)}">${esc(initial(e))}</span>`).join("");
  return show + (ppl.length > 3 ? `<span class="face" style="background:#E9A23B;color:#2B2340">+${ppl.length - 3}</span>` : "");
}
function drawHome() {
  const up = S.trips.filter(t => !isPast(t)), past = S.trips.filter(isPast).reverse();
  const card = t => {
    const c = countdown(t), v = themeVars(t.theme);
    return `<a class="trip-card" href="#/trip/${t.id}" style="--c:${v["--theme"]};--ci:${v["--theme-ink"]};--cm:${v["--theme-mid"]}">
      <span class="art">${art(t)}</span>
      <span class="pill">${c.n != null ? `${c.n} ${c.word}` : esc(c.word)}</span>
      <h2>${esc(t.title)}</h2>
      ${t.cities ? `<span class="sub">${esc(t.cities)}</span>` : ""}
      <span class="dates">${esc(range(t.start_date, t.end_date))}${nights(t) ? ` · ${nights(t)} night${nights(t) > 1 ? "s" : ""}` : ""}</span>
      <span class="foot"><span class="faces">${faces(t)}</span><span class="saved">${I.check} Saved offline</span></span>
    </a>`;
  };
  const row = t => { const v = themeVars(t.theme); return `<a class="past-row" href="#/trip/${t.id}"><span class="thumb" style="--c:${v["--theme"]}">${art(t)}</span><span class="txt"><b>${esc(t.title)}</b><span>${esc(range(t.start_date, t.end_date))}${t.cities ? " · " + esc(t.cities) : ""}</span></span>${I.chev}</a>`; };
  app().innerHTML = `<div class="view">
    <div class="topbar"><div><div class="brand">Wander</div><div class="muted" style="font-size:13px">${S.offline ? "Offline · showing your saved trips" : "Where to next?"}</div></div>
      <button class="avatar" id="me" aria-label="Account" style="background:${faceColor(session.email)}">${esc(initial(session.email))}</button></div>
    <div class="pad">
      <div class="section"><span class="eyebrow">Upcoming</span>${up.length ? `<div class="stack" style="gap:14px">${up.map(card).join("")}</div>` : `<div class="empty">No trips yet. Tap New trip to start planning.</div>`}</div>
      ${past.length ? `<div class="section"><span class="eyebrow">Past trips</span><div class="stack">${past.map(row).join("")}</div></div>` : ""}
      <div style="margin-top:26px"><button class="big-btn" id="newTrip">${I.plus} New trip</button></div>
    </div></div>`;
  $("#newTrip").onclick = () => S.offline ? toast("You're offline. Changes need signal.") : tripForm(null);
  $("#me").onclick = () => openSheet({
    title: "Account",
    body: `<div class="card"><div class="person"><span class="face" style="background:${faceColor(session.email)}">${esc(initial(session.email))}</span><div class="grow"><b>${esc(session.email)}</b><span>Signed in</span></div></div></div>
      <p class="hint">Trips you're invited to appear here once you sign in with the email they were sent to.</p>`,
    saveText: "Sign out", onSave: () => { signOut(); return true; }
  });
}

/* ---------- trip screens ---------- */
function nav() {
  const t = S.trip, base = `#/trip/${t.id}`;
  const a = (tab, ic, label) => `<a href="${base}/${tab}" class="${S.tab === tab ? "on" : ""}">${ic}${label}</a>`;
  return `<nav class="nav">${a("overview", I.navTrip, "Trip")}${a("plan", I.navPlan, "Plan")}${a("budget", I.navBudget, "Budget")}${a("list", I.navList, "List")}</nav>
    ${S.viewer ? `<div class="viewer-bar">View only${S.offline ? " · offline" : ""}</div>` : ""}`;
}
function drawTrip() {
  if (!S.trip || !S.data) return;
  if (S.viewer) S.trip = { ...S.trip, id: "v" };
  const tabs = { overview: drawOverview, plan: drawPlan, budget: drawBudget, list: drawList };
  const html = (tabs[S.tab] || drawOverview)();
  app().innerHTML = `<div class="view" id="v">${html}</div>${nav()}`;
  bindTrip();
}
const tagHtml = s => s === "booked" ? `<span class="tag booked">Booked</span>` : s === "pay" ? `<span class="tag pay">Pay at place</span>` : "";
function flightHtml(f) {
  return `<button class="flight" data-flight="${f.id}" style="border:none;background:none;padding:0;text-align:left;width:100%">
    <div class="row1"><b>${esc(f.label || "Flight")}</b><span>${f.dep_date ? fmtD(f.dep_date) : ""}</span></div>
    <div class="route">
      <div class="end"><b>${esc(f.from_code || "—")}</b><span>${esc(f.dep_time || "")}</span></div>
      <div class="line"><i></i>${I.plane}<i></i></div>
      <div class="end r"><b>${esc(f.to_code || "—")}</b><span>${esc(f.arr_time || "")}${f.arr_date && f.dep_date && f.arr_date !== f.dep_date ? ` (+${diff(f.dep_date, f.arr_date)})` : ""}</span></div>
    </div>
    ${(f.from_name || f.to_name) ? `<div class="who">${esc(f.from_name || "")}${f.from_name && f.to_name ? " → " : ""}${esc(f.to_name || "")}</div>` : ""}
    ${(f.flight_no || f.who) ? `<div class="who">${esc([f.who, f.flight_no].filter(Boolean).join(" · "))}</div>` : ""}
  </button>`;
}
function drawOverview() {
  const t = S.trip, d = S.data, c = countdown(t), days = planDays(t, d.flights);
  const cityOf = day => { const st = d.stays.find(s => s.check_in && s.check_out && day >= s.check_in && day < s.check_out); return st?.city || ""; };
  const dayLabel = (day, i) => i === days.length - 1 && days.length > 1 && !cityOf(day) ? "Home" : (cityOf(day) || `Day ${i + 1}`);
  const rem = (t.reminders || "").split("\n").map(s => s.trim()).filter(Boolean);
  return `<div class="hero">
      <span class="art">${art(t)}</span>
      <div class="hero-bar">
        ${S.viewer ? "<span></span>" : `<a class="circle-btn" href="#/" aria-label="Back to trips">${I.back}</a>`}
        <div class="right">
          ${editable() ? `<button class="circle-btn" id="editTrip" aria-label="Edit trip">${I.edit}</button><button class="chip-btn" id="share">${I.share} Share</button>` : ""}
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:2px;position:relative"><h1>${esc(t.title)}</h1>
        <span class="meta">${esc(range(t.start_date, t.end_date))}${t.cities ? " · " + esc(t.cities) : ""}</span></div>
      <div class="count ${c.n == null ? "word" : ""}">${c.n != null ? `<b>${c.n}</b><span>${c.word}</span>` : `<b>${esc(c.word)}</b>`}</div>
      ${S.offline ? `<span class="offline-chip">Offline · view only</span>` : ""}
    </div>
    <div class="pad">
      ${days.length ? `<div class="section"><span class="eyebrow">Your days</span><div class="days">${days.map((day, i) => {
        const dd = parse(day);
        return `<a class="day ${day === today() ? "today" : ""}" href="#/trip/${t.id}/plan" data-day="${i}"><small>${WD[dd.getDay()]}</small><b>${dd.getDate()}</b><span>${esc(dayLabel(day, i))}</span></a>`;
      }).join("")}</div></div>` : ""}
      <div class="section"><div class="section-head"><span class="eyebrow">Flights</span>${editable() ? `<button class="link-btn" id="addFlight">+ Add</button>` : ""}</div>
        ${d.flights.length ? `<div class="card">${d.flights.map(flightHtml).join("")}</div>` : `<div class="empty">No flights yet.</div>`}</div>
      <div class="section"><div class="section-head"><span class="eyebrow">Stays</span>${editable() ? `<button class="link-btn" id="addStay">+ Add</button>` : ""}</div>
        ${d.stays.length ? d.stays.map(s => `<button class="card tap row" data-stay="${s.id}" style="padding:14px 16px;display:flex">
          <span class="ico">${I.bed}</span>
          <span class="grow"><b>${esc(s.name)}</b><span>${esc([s.city, s.check_in && s.check_out ? `${fmtDM(s.check_in)} – ${fmtDM(s.check_out)} · ${diff(s.check_in, s.check_out)} night${diff(s.check_in, s.check_out) === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · "))}</span></span>
          ${tagHtml(s.status)}</button>`).join("") : `<div class="empty">No stays yet.</div>`}</div>
      <div class="section"><div class="section-head"><span class="eyebrow">Reminders</span>${editable() ? `<button class="link-btn" id="editRem">${rem.length ? "Edit" : "+ Add"}</button>` : ""}</div>
        ${rem.length ? `<div class="reminders">${rem.map(r => `<div>${esc(r)}</div>`).join("")}</div>` : `<div class="empty">Nothing to remember yet.</div>`}</div>
    </div>`;
}
const offNote = () => S.offline && !S.viewer ? ` · offline` : "";
const t12 = s => { if (!s) return ""; let [h, m] = s.split(":").map(Number); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return `${h}:${pad(m || 0)} ${ap}`; };
const hourLabel = h => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
const money = (n, cur) => cur === "RM" ? rm(n) : fx(n, S.trip);
const PARTS = [["morning", "Morning"], ["afternoon", "Afternoon"], ["night", "Night"]];
const partOf = (time, fallback = "morning") => { if (!time) return fallback; const h = parseInt(time, 10); return h >= 17 ? "night" : h >= 12 ? "afternoon" : "morning"; };
function drawPlan() {
  const t = S.trip, days = planDays(t, S.data.flights);
  if (!days.length) return `<div class="page-title"><span class="kicker">${esc(t.title)}</span><h1>Plan</h1></div><div class="pad section"><div class="empty">Add your trip dates first (Trip tab → edit) to plan each day.</div></div>`;
  if (S.day == null) { const ti = days.indexOf(today()); S.day = ti >= 0 ? ti : 0; }
  S.day = Math.min(S.day, days.length - 1);
  const day = days[S.day], items = S.data.items.filter(i => i.day === day);
  const sortIt = (a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || String(a.time || "").localeCompare(String(b.time || "")) || String(a.created_at).localeCompare(String(b.created_at));
  const row = it => {
    const meta = [tagHtml(it.status), it.price != null ? `<span class="price">${money(it.price, it.price_cur)}</span>` : "", it.map_url ? `<span class="map" data-map="${esc(it.map_url)}">${I.pin}Map</span>` : ""].join("");
    return `<div class="prow ${it.done ? "done" : ""}">
      <button class="prow-main" data-item="${it.id}"><span class="prow-time">${esc(t12(it.time))}</span>
        <span class="prow-txt"><span class="prow-title">${esc(it.title)}</span>${it.note ? `<span class="prow-note">${esc(it.note)}</span>` : ""}${meta ? `<span class="chips">${meta}</span>` : ""}</span></button>
      <button class="tick" data-done="${it.id}" aria-label="${it.done ? "Mark not done" : "Mark done"}: ${esc(it.title)}" aria-pressed="${!!it.done}">${I.check}</button></div>`;
  };
  const section = ([key, name]) => {
    const list = items.filter(i => (i.part === "evening" ? "night" : i.part) === key).sort(sortIt);
    const adding = editable() && S.adding === key;
    const addRow = !editable() ? "" : adding
      ? `<form class="padd-form" data-addform="${key}"><input class="padd-in" name="title" placeholder="Add to ${name.toLowerCase()}…" aria-label="Add to ${name.toLowerCase()}" enterkeyhint="done" autocomplete="off"><input class="padd-time" name="time" type="time" aria-label="Time (optional)"><button class="padd-ok" type="submit" aria-label="Add">${I.plus}</button><button class="padd-x" type="button" data-addclose aria-label="Stop adding">${I.x}</button></form>`
      : `<button class="padd" data-addpart="${key}">+ Add to ${name.toLowerCase()}</button>`;
    if (!list.length && !editable()) return "";
    return `<div class="section" style="margin-top:18px"><span class="eyebrow">${name}</span><div class="plist">${list.map(row).join("")}${addRow}</div></div>`;
  };
  // Last day: only the parts of the day before the flight home, then the flight itself.
  const home = homeFlight(t, S.data.flights, days, day);
  const PSTART = { morning: 0, afternoon: 12, night: 17 };
  // First day: start with the flight you land on, and skip parts of the day before landing.
  const land = landFlight(t, S.data.flights, days, day);
  const PEND = { morning: 12, afternoon: 17, night: 24 };
  const has = k => items.some(i => (i.part === "evening" ? "night" : i.part) === k);
  const shown = PARTS.filter(([k]) => has(k) || ((!home || PSTART[k] < parseInt(home.dep_time, 10) + (home.dep_time.slice(3) > "00" ? 1 : 0)) && (!land || PEND[k] > parseInt(land.arr_time, 10))));
  const body = (land ? flyLine(land, "Flight in", "land") : "") + shown.map(section).join("") + (home ? flyLine(home, "Flight home", "") : "");
  const dd = parse(day);
  return `<div class="page-title"><span class="kicker">${esc(t.title)} · Day ${S.day + 1}${offNote()}</span><h1>${WDs[dd.getDay()]}, ${dd.getDate()} ${MON[dd.getMonth()]}</h1></div>
    <div class="pad"><div class="pills" id="pills">${days.map((x, i) => `<button data-pick="${i}" class="${i === S.day ? "on" : ""}">Day ${i + 1}</button>`).join("")}</div>
    ${body || `<div class="section"><div class="empty">Nothing planned for this day.</div></div>`}</div>`;
}
// e.g. "Flight in · AK 238" / "BKI 11:55 PM → ICN 6:30 AM (+1 day)"
function flyLine(f, label, cls) {
  const extra = f.dep_date && f.arr_date && f.arr_date > f.dep_date ? ` (+${diff(f.dep_date, f.arr_date)} day)` : "";
  const route = `${esc(f.from_code || "")} ${esc(t12(f.dep_time))} → ${esc(f.to_code || "")} ${esc(t12(f.arr_time))}${extra}`;
  return `<div class="fly-home ${cls}">${I.plane}<span class="fly-txt"><b>${esc(label)}${f.flight_no ? ` · ${esc(f.flight_no)}` : ""}</b><span>${route}</span></span></div>`;
}
function landFlight(t, flights, days, day) {
  if (day !== days[0]) return null;
  return [...(flights || [])].filter(x => x.arr_date === day && x.arr_time).sort((a, b) => a.arr_time.localeCompare(b.arr_time))[0] || null;
}
function homeFlight(t, flights, days, day) {
  if (day !== days[days.length - 1] || days.length < 2) return null;
  const f = [...(flights || [])].filter(x => x.dep_date === day && x.dep_time).sort((a, b) => b.dep_time.localeCompare(a.dep_time))[0];
  return f || null;
}
async function addInline(form) {
  const part = form.dataset.addform, title = form.elements.title.value.trim(), time = form.elements.time.value || null;
  if (!title) { form.elements.title.focus(); return; }
  const days = planDays(S.trip, S.data.flights), day = days[S.day || 0];
  const btn = form.querySelector(".padd-ok"); btn.disabled = true;
  try {
    const row = { title, day, time, part: partOf(time, part), status: "none", price_cur: "FX" };
    const saved = await db.add("wander_items", { ...row, trip_id: S.trip.id });
    S.data.items.push(saved); cacheTrip();
    S.adding = part; drawTrip(); focusAdd();
    if (row.part !== part) toast(`Added to ${PARTS.find(p => p[0] === row.part)[1]} · ${t12(time)}`);
  } catch (e) { btn.disabled = false; fail(e); }
}
const focusAdd = () => { const i = document.querySelector(".padd-in"); if (i) i.focus(); };
function sums(list) {
  const o = { RM: 0, FX: 0, tbc: 0 };
  list.forEach(b => { if (b.amount == null) o.tbc++; else o[b.cur === "RM" ? "RM" : "FX"] += Number(b.amount); });
  return o;
}
function sumText(o, zero = "RM 0") {
  const parts = [];
  if (o.RM) parts.push(rm(Math.round(o.RM * 100) / 100));
  if (o.FX) parts.push(fx(Math.round(o.FX), S.trip));
  return parts.length ? parts.join(" + ") : zero;
}
const roughRM = o => o.RM + o.FX / (Number(S.trip.rate) || 1);
function drawBudget() {
  const t = S.trip, rate = Number(t.rate) || 1, all = S.data.budget;
  const tot = sums(all), paid = sums(all.filter(b => b.paid)), due = sums(all.filter(b => !b.paid));
  const list = all.filter(b => S.filter === "all" || (S.filter === "paid" ? b.paid : !b.paid));
  const pct = roughRM(tot) ? Math.round(roughRM(paid) / roughRM(tot) * 100) : 0;
  const tbc = n => n ? ` · ${n} TBC` : "";
  return `<div class="page-title"><span class="kicker">${esc(t.title)}${offNote()}</span><h1>Budget</h1></div>
    <div class="pad" style="margin-top:14px">
      <div class="sum">
        <div class="sum-head"><span class="eyebrow">Per person</span><button class="rate-btn" id="rate" ${editable() ? "" : "disabled"}>RM 1 = ${esc(t.cur_symbol)}${fmtN(rate, rate < 10 ? 2 : rate % 1 ? 2 : 0)}${editable() ? " · Edit" : ""}</button></div>
        <div><div class="total">${sumText(tot)}</div>${tot.RM && tot.FX ? `<div class="fx">≈ ${rm(Math.round(roughRM(tot)))} altogether</div>` : ""}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="sum-foot"><span>Paid ${sumText(paid)}</span><span>To pay ${sumText(due)}${tbc(due.tbc)}</span></div>
      </div>
      <div class="filters">${[["all", "All"], ["paid", "Paid"], ["due", "To pay"]].map(([k, l]) => `<button data-filter="${k}" class="${S.filter === k ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="stack" style="margin-top:14px;gap:8px">
        ${list.length ? list.map(b => `<button class="card tap brow" data-budget="${b.id}" style="display:flex">
            <span class="grow"><b>${esc(b.name)}</b>${b.note ? `<span>${esc(b.note)}</span>` : ""}</span>
            <span class="amt"><b class="${b.amount == null ? "tbc" : ""}">${b.amount == null ? "Amount TBC" : money(b.amount, b.cur)}</b><span class="tag ${b.paid ? "paid" : "due"}">${b.paid ? "Paid" : "To pay"}</span></span></button>`).join("")
          : `<div class="empty">${all.length ? "Nothing here." : "No costs yet. Add flights, stays, tickets and cash."}</div>`}
      </div>
    </div>
    ${editable() ? `<button class="fab" id="addBudget" aria-label="Add cost">${I.plus}</button>` : ""}`;
}
function groupsOf(checks) { const g = []; checks.forEach(c => { if (!g.includes(c.grp)) g.push(c.grp); }); return g; }
function drawList() {
  const t = S.trip, ch = S.data.checks, done = ch.filter(c => c.done).length;
  const groups = groupsOf(ch);
  return `<div class="page-title" style="flex-direction:row;justify-content:space-between;align-items:flex-end"><div style="display:flex;flex-direction:column;gap:2px"><span class="kicker">${esc(t.title)}${offNote()}</span><h1>Checklist</h1></div>
      <span style="font-size:18px;font-weight:600;color:var(--berry)">${done} / ${ch.length}</span></div>
    <div class="progress"><i style="width:${ch.length ? Math.round(done / ch.length * 100) : 0}%"></i></div>
    <div class="pad">${groups.length ? groups.map(g => `<div class="section" style="margin-top:20px"><span class="eyebrow">${esc(g)}</span><div class="checks">
      ${ch.filter(c => c.grp === g).map(c => `<div class="check ${c.done ? "done" : ""}" data-check="${c.id}">
        <button class="box" data-tick="${c.id}" aria-label="${c.done ? "Untick" : "Tick"} ${esc(c.label)}"><span>${I.check}</span></button>
        <button class="lbl" data-label="${c.id}">${esc(c.label)}</button></div>`).join("")}
      </div></div>`).join("") : `<div class="section"><div class="empty">Your checklist is empty.</div></div>`}</div>
    ${editable() ? `<button class="fab" id="addCheck" aria-label="Add item">${I.plus}</button>` : ""}`;
}

/* ---------- interactions ---------- */
const blockOffline = () => { if (S.viewer) return true; if (S.offline) { toast("You're offline. Changes need signal."); return true; } return false; };
function bindTrip() {
  const v = $("#v"); if (!v) return;
  v.onclick = e => {
    const m = e.target.closest("[data-map]");
    if (m) { e.stopPropagation(); window.open(m.dataset.map, "_blank", "noopener"); return; }
    const pick = e.target.closest("[data-pick]");
    if (pick) { S.day = +pick.dataset.pick; S.adding = null; drawTrip(); const p = $("#pills"); const b = p && p.querySelector(".on"); if (b) b.scrollIntoView({ inline: "center", block: "nearest" }); return; }
    const dayA = e.target.closest("[data-day]");
    if (dayA) { S.day = +dayA.dataset.day; return; }
    const f = e.target.closest("[data-filter]");
    if (f) { S.filter = f.dataset.filter; drawTrip(); return; }
    const dn = e.target.closest("[data-done]");
    if (dn) { if (!blockOffline()) toggleDone(dn.dataset.done); return; }
    const ap = e.target.closest("[data-addpart]");
    if (ap) { if (!blockOffline()) { S.adding = ap.dataset.addpart; drawTrip(); focusAdd(); } return; }
    if (e.target.closest("[data-addclose]")) { S.adding = null; drawTrip(); return; }
    const tick = e.target.closest("[data-tick]");
    if (tick) { if (!blockOffline()) toggleCheck(tick.dataset.tick); return; }
    const map = { flight: flightForm, stay: stayForm, item: itemForm, budget: budgetForm, label: checkForm };
    for (const k in map) {
      const el = e.target.closest(`[data-${k}]`);
      if (el) { if (!blockOffline()) map[k](el.dataset[k]); return; }
    }
  };
  v.onsubmit = e => { const f = e.target.closest("[data-addform]"); if (f) { e.preventDefault(); if (!blockOffline()) addInline(f); } };
  const on = (id, fn) => { const el = $("#" + id); if (el) el.onclick = () => { if (!blockOffline()) fn(); }; };
  on("editTrip", () => tripForm(S.trip));
  on("share", shareSheet);
  on("addFlight", () => flightForm(null));
  on("addStay", () => stayForm(null));
  on("editRem", remindersForm);
  on("addBudget", () => budgetForm(null));
  on("rate", rateForm);
  on("addCheck", () => checkForm(null));
}
async function toggleDone(id) {
  const it = S.data.items.find(x => x.id === id); if (!it) return;
  it.done = !it.done; drawTrip();
  try { await db.set("wander_items", id, { done: it.done }); cacheTrip(); }
  catch (e) { it.done = !it.done; drawTrip(); fail(e); }
}
async function toggleCheck(id) {
  const c = S.data.checks.find(x => x.id === id); if (!c) return;
  c.done = !c.done; drawTrip();
  try { await db.set("wander_checks", id, { done: c.done }); cacheTrip(); }
  catch (e) { c.done = !c.done; drawTrip(); fail(e); }
}
function upsertLocal(key, row) { const a = S.data[key]; const i = a.findIndex(x => x.id === row.id); if (i >= 0) a[i] = row; else a.push(row); }
function removeLocal(key, id) { S.data[key] = S.data[key].filter(x => x.id !== id); }
const sorters = {
  flights: (a, b) => (a.sort - b.sort) || String(a.dep_date || "9").localeCompare(String(b.dep_date || "9")) || String(a.dep_time || "").localeCompare(String(b.dep_time || "")),
  stays: (a, b) => String(a.check_in || "9").localeCompare(String(b.check_in || "9")),
  items: (a, b) => a.day.localeCompare(b.day) || String(a.time || "99").localeCompare(String(b.time || "99")),
  budget: (a, b) => (a.sort - b.sort) || String(a.created_at).localeCompare(String(b.created_at)),
  checks: (a, b) => (a.sort - b.sort) || String(a.created_at).localeCompare(String(b.created_at))
};
async function saveRow(key, table, existing, row) {
  const saved = existing ? await db.set(table, existing.id, row) : await db.add(table, { ...row, trip_id: S.trip.id });
  upsertLocal(key, saved); S.data[key].sort(sorters[key]); cacheTrip(); drawTrip();
}
async function hideRow(key, table, id) { await db.hide(table, id); removeLocal(key, id); cacheTrip(); drawTrip(); }

/* ---------- sheet (full-page form, Save at the bottom) ---------- */
let sheetOpen = null;
function openSheet({ title, body, saveText = "Save", onSave, onDelete, deleteText = "Delete", bind, moreText, onMore }) {
  closeSheet(true);
  const w = document.createElement("div");
  w.className = "sheet-wrap";
  w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="grabber"></div>
    <div class="sheet-top"><h3>${esc(title)}</h3><button class="circle-btn" data-close aria-label="Close">${I.x}</button></div>
    <form class="sheet-body" novalidate>${body}</form>
    <div class="sheet-foot">${onMore ? `<div class="foot-row"><button class="big-btn ghost" data-more>${esc(moreText || "More")}</button><button class="big-btn" data-save>${esc(saveText)}</button></div>` : onSave ? `<button class="big-btn" data-save>${esc(saveText)}</button>` : ""}${onDelete ? `<button class="del-btn" data-del>${esc(deleteText)}</button>` : ""}</div>
  </div>`;
  document.body.appendChild(w);
  sheetOpen = w;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add("open")));
  w.addEventListener("click", e => { if (e.target === w || e.target.closest("[data-close]")) closeSheet(); });
  const form = $("form", w);
  form.onsubmit = e => { e.preventDefault(); $("[data-save]", w)?.click(); };
  const busy = async (btn, fn) => {
    if (btn.disabled) return; btn.disabled = true;
    try { const ok = await fn(form); if (ok !== false) closeSheet(); } catch (e) { fail(e); } finally { btn.disabled = false; }
  };
  const sb = $("[data-save]", w); if (sb) sb.onclick = () => busy(sb, onSave);
  const mb = $("[data-more]", w); if (mb) mb.onclick = () => { const vals = form; onMore(vals); };
  const db_ = $("[data-del]", w);
  if (db_) db_.onclick = () => {
    if (db_.dataset.sure) return busy(db_, onDelete);
    db_.dataset.sure = "1"; db_.textContent = "Tap again to delete";
    setTimeout(() => { if (db_.isConnected) { delete db_.dataset.sure; db_.textContent = deleteText; } }, 3000);
  };
  $$(".seg", w).forEach(seg => seg.addEventListener("click", e => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    $$("button", seg).forEach(x => x.classList.toggle("on", x === b)); seg.dataset.value = b.dataset.v;
  }));
  if (bind) bind(w);
  return w;
}
function closeSheet(instant) {
  const w = sheetOpen; if (!w) return; sheetOpen = null; document.body.style.overflow = "";
  if (instant) { w.remove(); return; }
  w.classList.remove("open"); setTimeout(() => w.remove(), 380);
}
const F = (form, name) => { const el = form.elements[name]; return el ? el.value.trim() : ""; };
const segVal = (form, name) => $(`.seg[data-name="${name}"]`, form)?.dataset.value;
const field = (label, name, val = "", type = "text", extra = "") => `<div class="field"><label for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${type}" value="${esc(val ?? "")}" ${extra}></div>`;
const area = (label, name, val = "", ph = "") => `<div class="field"><label for="f_${name}">${label}</label><textarea id="f_${name}" name="${name}" placeholder="${esc(ph)}">${esc(val ?? "")}</textarea></div>`;
const seg = (label, name, opts, cur) => `<div class="field"><span class="lab">${label}</span><div class="seg" data-name="${name}" data-value="${esc(cur)}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${v === cur ? "on" : ""}">${esc(l)}</button>`).join("")}</div></div>`;
const need = (v, msg) => { if (!v) { toast(msg); return false; } return true; };

/* ---------- forms ---------- */
function tripForm(t) {
  const isNew = !t; t = t || { theme: THEMES[0], art: "blossom", cur_code: "KRW", cur_symbol: "₩", rate: "" };
  let theme = t.theme, artKey = t.art;
  const artsHtml = () => Object.keys(ART).map(k => `<button type="button" data-art="${k}" class="${k === artKey ? "on" : ""}" aria-label="${k}" style="background:${theme}">${ART[k](theme)}</button>`).join("");
  openSheet({
    title: isNew ? "New trip" : "Edit trip",
    body: `${field("Trip name", "title", t.title, "text", 'placeholder="e.g. Korea"')}
      ${field("Cities", "cities", t.cities, "text", 'placeholder="e.g. Seoul · Busan"')}
      <div class="two">${field("First day", "start", t.start_date, "date")}${field("Last day", "end", t.end_date, "date")}</div>
      <div class="field"><span class="lab">Colour</span><div class="swatches" id="sw">${THEMES.map(h => `<button type="button" data-theme="${h}" class="${h === theme ? "on" : ""}" style="background:${h}" aria-label="Colour ${h}"></button>`).join("")}</div></div>
      <div class="field"><span class="lab">Picture</span><div class="arts" id="arts">${artsHtml()}</div></div>
      <div class="two">${field("Currency", "cur", t.cur_code, "text", 'placeholder="KRW" autocapitalize="characters" maxlength="4"')}${field("Symbol", "sym", t.cur_symbol, "text", 'placeholder="₩" maxlength="4"')}</div>
      ${field("Rate: how much for RM 1?", "rate", t.rate, "text", 'inputmode="decimal" placeholder="e.g. 320"')}
      <p class="hint">Amounts you add in this currency are turned into RM with this rate. You can change it any time.</p>`,
    saveText: isNew ? "Create trip" : "Save",
    bind: w => {
      $("#sw", w).onclick = e => { const b = e.target.closest("[data-theme]"); if (!b) return; theme = b.dataset.theme; $$("#sw button", w).forEach(x => x.classList.toggle("on", x === b)); $("#arts", w).innerHTML = artsHtml(); };
      $("#arts", w).onclick = e => { const b = e.target.closest("[data-art]"); if (!b) return; artKey = b.dataset.art; $$("#arts button", w).forEach(x => x.classList.toggle("on", x === b)); };
    },
    onSave: async f => {
      const title = F(f, "title"); if (!need(title, "Give the trip a name")) return false;
      const start = F(f, "start") || null, end = F(f, "end") || start;
      if (start && end && end < start) { toast("The last day is before the first day"); return false; }
      const rate = num(F(f, "rate"));
      const row = { title, cities: F(f, "cities") || null, start_date: start, end_date: end, theme, art: artKey,
        cur_code: (F(f, "cur") || "KRW").toUpperCase(), cur_symbol: F(f, "sym") || F(f, "cur") || "₩", rate: rate && rate > 0 ? rate : 1 };
      if (isNew) {
        const trip = await db.add("wander_trips", row);
        await db.addMany("wander_checks", [
          ["Before you go", "Travel insurance"], ["Before you go", "eSIM / data"], ["Before you go", "Entry or visa forms"],
          ["Packing", "Passport"], ["Packing", "Power adapter"], ["Packing", "Phone charger + power bank"], ["Packing", "Cash"]
        ].map(([grp, label], i) => ({ trip_id: trip.id, grp, label, sort: i }))).catch(() => {});
        S.trips.push(trip); S.trip = null;
        go(`#/trip/${trip.id}`);
      } else {
        S.trip = await db.set("wander_trips", t.id, row); cacheTrip(); applyTheme(S.trip.theme); drawTrip();
      }
    },
    onDelete: !isNew && isOwner() ? async () => { await db.hide("wander_trips", t.id); S.trips = S.trips.filter(x => x.id !== t.id); localStorage.removeItem(CKEY + "trip." + t.id); S.trip = null; go("#/"); } : null,
    deleteText: "Delete trip"
  });
}
function remindersForm() {
  openSheet({
    title: "Reminders",
    body: `${area("One reminder per line", "rem", S.trip.reminders, "Apply K-ETA at least 72 hours before\nTop up T-money at the airport")}`,
    onSave: async f => { S.trip = await db.set("wander_trips", S.trip.id, { reminders: F(f, "rem") || null }); cacheTrip(); drawTrip(); }
  });
}
function rateForm() {
  const t = S.trip;
  openSheet({
    title: "Exchange rate",
    body: `${field(`How much ${t.cur_code} for RM 1?`, "rate", t.rate, "text", 'inputmode="decimal"')}<p class="hint">Check today's rate in your bank or money changer app. Totals update straight away.</p>`,
    onSave: async f => { const r = num(F(f, "rate")); if (!r || r <= 0) { toast("Enter a number"); return false; } S.trip = await db.set("wander_trips", t.id, { rate: r }); cacheTrip(); drawTrip(); }
  });
}
function flightForm(id) {
  const x = id ? S.data.flights.find(f => f.id === id) : { dep_date: S.trip.start_date, arr_date: S.trip.start_date, sort: S.data.flights.length };
  if (!x) return;
  openSheet({
    title: id ? "Edit flight" : "Add flight",
    body: `${field("Label", "label", x.label, "text", 'placeholder="e.g. Outbound · KK"')}
      <div class="two">${field("From (code)", "fc", x.from_code, "text", 'placeholder="BKI" autocapitalize="characters" maxlength="4"')}${field("To (code)", "tc", x.to_code, "text", 'placeholder="ICN" autocapitalize="characters" maxlength="4"')}</div>
      <div class="two">${field("From airport", "fn", x.from_name, "text", 'placeholder="Kota Kinabalu Intl"')}${field("To airport", "tn", x.to_name, "text", 'placeholder="Incheon Intl"')}</div>
      <div class="two">${field("Leaves on", "dd", x.dep_date, "date")}${field("Time", "dt", x.dep_time, "time")}</div>
      <div class="two">${field("Lands on", "ad", x.arr_date, "date")}${field("Time", "at", x.arr_time, "time")}</div>
      <div class="two">${field("Flight no.", "no", x.flight_no, "text", 'placeholder="AK 238" autocapitalize="characters"')}${field("Who", "who", x.who, "text", 'placeholder="Everyone"')}</div>`,
    onSave: async f => {
      const row = { label: F(f, "label") || null, from_code: F(f, "fc").toUpperCase() || null, to_code: F(f, "tc").toUpperCase() || null, from_name: F(f, "fn") || null, to_name: F(f, "tn") || null,
        dep_date: F(f, "dd") || null, dep_time: F(f, "dt") || null, arr_date: F(f, "ad") || F(f, "dd") || null, arr_time: F(f, "at") || null, flight_no: F(f, "no") || null, who: F(f, "who") || null };
      if (!need(row.from_code || row.to_code || row.label, "Add where the flight goes")) return false;
      if (!id) row.sort = x.sort;
      await saveRow("flights", "wander_flights", id && x, row);
    },
    onDelete: id ? () => hideRow("flights", "wander_flights", id) : null
  });
}
function stayForm(id) {
  const x = id ? S.data.stays.find(s => s.id === id) : { status: "booked", check_in: S.trip.start_date, check_out: S.trip.end_date };
  if (!x) return;
  openSheet({
    title: id ? "Edit stay" : "Add stay",
    body: `${field("Name", "name", x.name, "text", 'placeholder="Hotel name"')}${field("City", "city", x.city, "text", 'placeholder="Seoul"')}
      <div class="two">${field("Check in", "ci", x.check_in, "date")}${field("Check out", "co", x.check_out, "date")}</div>
      ${seg("Payment", "status", [["booked", "Booked"], ["pay", "Pay at place"], ["none", "Not yet"]], x.status)}
      ${field("Map link", "map", x.map_url, "url", 'placeholder="Paste a Google / Naver Maps link"')}
      ${area("Notes", "note", x.note, "Address, check-in time, booking number…")}`,
    onSave: async f => {
      const row = { name: F(f, "name"), city: F(f, "city") || null, check_in: F(f, "ci") || null, check_out: F(f, "co") || null, status: segVal(f, "status") || "booked", map_url: F(f, "map") || null, note: F(f, "note") || null };
      if (!need(row.name, "Add the place's name")) return false;
      if (row.check_in && row.check_out && row.check_out < row.check_in) { toast("Check out is before check in"); return false; }
      await saveRow("stays", "wander_stays", id && x, row);
    },
    onDelete: id ? () => hideRow("stays", "wander_stays", id) : null
  });
}
function itemForm(id, preset) {
  const days = planDays(S.trip, S.data.flights);
  const x = id ? S.data.items.find(i => i.id === id) : { day: days[S.day || 0], status: "none", price_cur: "FX", ...(preset || {}) };
  if (!x) return;
  const dayOpts = days.map((d, i) => `<option value="${d}" ${d === x.day ? "selected" : ""}>Day ${i + 1} · ${fmtD(d)}</option>`).join("") + (x.day && !days.includes(x.day) ? `<option value="${x.day}" selected>${fmtD(x.day)}</option>` : "");
  openSheet({
    title: id ? "Edit plan" : "Add to the day",
    body: `${field("What", "title", x.title, "text", 'placeholder="e.g. Gyeongbokgung Palace"')}
      <div class="two"><div class="field"><label for="f_day">Day</label><select id="f_day" name="day">${dayOpts}</select></div>${field("Time", "time", x.time, "time")}</div>
      ${seg("Part of day", "part", PARTS, (x.part === "evening" ? "night" : x.part) || "morning")}
      <p class="hint" style="margin-top:-4px">Time is optional. If you set one, the plan moves to the right part of the day.</p>
      ${area("Notes", "note", x.note, "Tips, how to get there…")}
      ${seg("Booking", "status", [["none", "None"], ["booked", "Booked"], ["pay", "Pay at place"]], x.status)}
      <div class="two">${field("Price", "price", x.price, "text", 'inputmode="decimal" placeholder="Optional"')}<div class="field"><span class="lab">Paid in</span><div class="seg" data-name="cur" data-value="${x.price_cur}"><button type="button" data-v="FX" class="${x.price_cur === "FX" ? "on" : ""}">${esc(S.trip.cur_symbol)}</button><button type="button" data-v="RM" class="${x.price_cur === "RM" ? "on" : ""}">RM</button></div></div></div>
      ${field("Map link", "map", x.map_url, "url", 'placeholder="Paste a Google / Naver Maps link"')}`,
    onSave: async f => {
      const time = F(f, "time") || null;
      const row = { title: F(f, "title"), day: F(f, "day"), time, part: partOf(time, segVal(f, "part") || "morning"), note: F(f, "note") || null,
        status: segVal(f, "status") || "none", price: num(F(f, "price")), price_cur: segVal(f, "cur") || "FX", map_url: F(f, "map") || null };
      if (!need(row.title, "Add what you're doing")) return false;
      await saveRow("items", "wander_items", id && x, row);
      const di = days.indexOf(row.day); if (di >= 0 && di !== S.day) { S.day = di; drawTrip(); }
    },
    onDelete: id ? () => hideRow("items", "wander_items", id) : null,
    bind: w => { const ti = $("#f_time", w); ti.addEventListener("change", () => { if (!ti.value) return; const p = partOf(ti.value); const seg = $('.seg[data-name="part"]', w); seg.dataset.value = p; $$("button", seg).forEach(b => b.classList.toggle("on", b.dataset.v === p)); }); }
  });
}
function budgetForm(id) {
  const x = id ? S.data.budget.find(b => b.id === id) : { cur: "RM", paid: false, sort: S.data.budget.length };
  if (!x) return;
  openSheet({
    title: id ? "Edit cost" : "Add cost",
    body: `${field("What", "name", x.name, "text", 'placeholder="e.g. Flight KK ⇄ Seoul"')}
      <div class="two">${field("Amount per person", "amt", x.amount, "text", 'inputmode="decimal" placeholder="Not sure yet"')}<div class="field"><span class="lab">Paid in</span><div class="seg" data-name="cur" data-value="${x.cur}"><button type="button" data-v="RM" class="${x.cur === "RM" ? "on" : ""}">RM</button><button type="button" data-v="FX" class="${x.cur === "FX" ? "on" : ""}">${esc(S.trip.cur_symbol)}</button></div></div></div>
      <p class="hint" style="margin-top:-4px">No amount yet? Leave it empty and it shows as Amount TBC.</p>
      ${seg("Status", "paid", [["no", "To pay"], ["yes", "Paid"]], x.paid ? "yes" : "no")}
      ${field("Note", "note", x.note, "text", 'placeholder="e.g. AirAsia, 2 nights"')}`,
    onSave: async f => {
      const amount = num(F(f, "amt")), name = F(f, "name");
      if (!need(name, "Add what it's for")) return false;
      const row = { name, amount, cur: segVal(f, "cur") || "RM", paid: segVal(f, "paid") === "yes", note: F(f, "note") || null };
      if (!id) row.sort = x.sort;
      await saveRow("budget", "wander_budget", id && x, row);
    },
    onDelete: id ? () => hideRow("budget", "wander_budget", id) : null
  });
}
function checkForm(id) {
  const groups = groupsOf(S.data.checks);
  const x = id ? S.data.checks.find(c => c.id === id) : { grp: groups[0] || "Before you go", sort: S.data.checks.length };
  if (!x) return;
  const opts = [...new Set([...groups, "Before you go", "Packing"])];
  openSheet({
    title: id ? "Edit item" : "Add item",
    body: `${field("Item", "label", x.label, "text", 'placeholder="e.g. Warm jacket"')}
      <div class="field"><label for="f_grp">List</label><select id="f_grp" name="grp">${opts.map(g => `<option ${g === x.grp ? "selected" : ""}>${esc(g)}</option>`).join("")}<option value="__new">New list…</option></select></div>
      <div class="field" id="newGrp" style="display:none"><label for="f_ng">New list name</label><input id="f_ng" name="ng" type="text" placeholder="e.g. Souvenirs to buy"></div>`,
    bind: w => { const s = $("#f_grp", w); s.onchange = () => { $("#newGrp", w).style.display = s.value === "__new" ? "" : "none"; }; },
    onSave: async f => {
      const label = F(f, "label"); if (!need(label, "Type the item")) return false;
      let grp = F(f, "grp"); if (grp === "__new") { grp = F(f, "ng"); if (!need(grp, "Name the new list")) return false; }
      const row = { label, grp }; if (!id) row.sort = x.sort;
      await saveRow("checks", "wander_checks", id && x, row);
    },
    onDelete: id ? () => hideRow("checks", "wander_checks", id) : null
  });
}
function shareSheet() {
  const t = S.trip;
  const link = `${location.origin}${location.pathname}?view=${t.share_token}`;
  const people = () => {
    const owner = `<div class="person"><span class="face" style="background:${faceColor(t.owner_email)}">${esc(initial(t.owner_email))}</span><div class="grow"><b>${esc(t.owner_email || "Owner")}${t.owner_id === session.user_id ? " (you)" : ""}</b><span>Made this trip</span></div><span class="role">Owner</span></div>`;
    return owner + S.data.members.map(m => `<div class="person"><span class="face" style="background:${faceColor(m.email)}">${esc(initial(m.email))}</span>
      <div class="grow"><b>${esc(m.email)}${m.user_id === session.user_id ? " (you)" : ""}</b><span>${m.user_id ? "Joined" : "Invited, waiting to sign in"}</span></div>
      ${isOwner() ? `<button type="button" class="x-btn" data-rm="${m.id}" aria-label="Remove ${esc(m.email)}">${I.x}</button>` : `<span class="role ${m.user_id ? "ok" : "wait"}">${m.user_id ? "Can edit" : "Pending"}</span>`}</div>`).join("");
  };
  openSheet({
    title: "Share this trip",
    body: `<div class="field"><span class="lab">TRAVEL BUDDIES · CAN EDIT</span>
        <div class="invite"><input id="inv" name="inv" type="email" placeholder="Buddy's email" aria-label="Buddy's email" style="height:42px;border-radius:12px;border:1.5px solid #E3D6DC;padding:0 12px;font-size:14px"><button type="button" id="invBtn">Invite</button></div>
        <p class="hint">They sign in to Wander with this email (or create an account with it) and the trip appears for them.</p>
        <div class="card" id="ppl" style="padding:4px 14px">${people()}</div></div>
      <div class="field" style="margin-top:6px"><span class="lab">ANYONE WITH THE LINK · VIEW ONLY</span>
        <div class="card" style="display:flex;flex-direction:column;gap:12px">
          <div class="toggle-row"><div class="grow"><b>View-only link</b><span>For family. No login, no editing.</span></div>
            <button type="button" class="switch ${t.share_enabled ? "on" : ""}" id="sw" aria-label="View-only link" aria-pressed="${!!t.share_enabled}"><i></i></button></div>
          <button type="button" class="big-btn soft" id="copy" style="height:42px;border-radius:12px;font-size:13px;${t.share_enabled ? "" : "display:none"}">${I.copy} Copy link</button>
        </div></div>
      <div class="field" style="margin-top:6px"><span class="lab">PDF</span>
        <div class="card" style="display:flex;flex-direction:column;gap:12px">
          <div class="grow"><b>Trip as a PDF</b><span>Overview, flights, stays, day-by-day plan and budget.</span></div>
          <button type="button" class="big-btn" id="pdfBtn" style="height:42px;border-radius:12px;font-size:13px">${I.pdf} Make PDF</button>
        </div></div>`,
    bind: w => {
      const invBtn = $("#invBtn", w);
      $("#inv", w).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); invBtn.click(); } });
      invBtn.onclick = async () => {
        const email = $("#inv", w).value.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) return toast("Enter their email");
        if (email === (t.owner_email || "").toLowerCase() || S.data.members.some(m => m.email.toLowerCase() === email)) return toast("They're already on this trip");
        invBtn.disabled = true;
        try { const m = await db.add("wander_members", { trip_id: t.id, email }); S.data.members.push(m); cacheTrip(); $("#ppl", w).innerHTML = people(); $("#inv", w).value = ""; toast("Invite added. Tell them to sign in to Wander with " + email); }
        catch (e) { fail(e); } finally { invBtn.disabled = false; }
      };
      $("#ppl", w).onclick = async e => {
        const b = e.target.closest("[data-rm]"); if (!b) return;
        if (!b.dataset.sure) { b.dataset.sure = "1"; b.style.background = "#F8D7DD"; toast("Tap again to remove"); return; }
        try { await db.hide("wander_members", b.dataset.rm); S.data.members = S.data.members.filter(m => m.id !== b.dataset.rm); cacheTrip(); $("#ppl", w).innerHTML = people(); } catch (x) { fail(x); }
      };
      const sw = $("#sw", w);
      sw.onclick = async () => {
        const next = !S.trip.share_enabled; sw.classList.toggle("on", next); $("#copy", w).style.display = next ? "" : "none";
        try { S.trip = await db.set("wander_trips", t.id, { share_enabled: next }); cacheTrip(); }
        catch (e) { sw.classList.toggle("on", !next); $("#copy", w).style.display = !next ? "" : "none"; fail(e); }
      };
      let pdfFile = null;
      const pdfBtn = $("#pdfBtn", w), pdfName = `${S.trip.title} trip.pdf`.replace(/[\\/:*?"<>|]/g, "-");
      const download = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(pdfFile); a.download = pdfName; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
      const canShareFile = f => !!(navigator.canShare && navigator.share && navigator.canShare({ files: [f] }));
      pdfBtn.onclick = async () => {
        if (!pdfFile) {
          pdfBtn.disabled = true; pdfBtn.lastChild.textContent = " Making PDF…";
          try { const blob = await makeTripPdf(); pdfFile = new File([blob], pdfName, { type: "application/pdf" }); }
          catch (e) { pdfBtn.disabled = false; pdfBtn.lastChild.textContent = " Make PDF"; return toast("Couldn't make the PDF. Try again."); }
          pdfBtn.disabled = false;
          if (canShareFile(pdfFile)) { pdfBtn.lastChild.textContent = " Share PDF"; toast("PDF ready. Tap Share PDF."); }
          else { download(); pdfBtn.lastChild.textContent = " Download again"; toast("PDF downloaded"); }
          return;
        }
        if (canShareFile(pdfFile)) { try { await navigator.share({ files: [pdfFile], title: S.trip.title }); } catch (e) { if (e.name !== "AbortError") download(); } }
        else download();
      };
      $("#copy", w).onclick = async () => {
        try { if (navigator.share) { await navigator.share({ title: t.title, url: link }); return; } } catch (e) { if (e.name === "AbortError") return; }
        try { await navigator.clipboard.writeText(link); toast("Link copied"); } catch (e) { prompt("Copy this link", link); }
      };
    }
  });
}

/* ---------- PDF: drawn on canvas pages, saved as a real PDF file (works in the iPhone home-screen app) ---------- */
async function makeTripPdf() {
  const t = S.trip, d = S.data, days = planDays(t, d.flights), v = themeVars(t.theme);
  const C = { ink: "#2B2340", muted: "#6B6378", soft: "#8A8296", line: "#E3D6DC", head: v["--theme-soft"], deep: v["--theme-strong-ink"], accent: v["--theme"], cellBg: "#FBF6F2" };
  try { await Promise.all(["400", "500", "600", "700"].map(w => document.fonts.load(`${w} 12px Poppins`))); } catch (e) {}
  const SC = 3, W = 842, H = 595, M = 28, IW = W - 2 * M;
  const pages = []; let ctx, y;
  const newPage = () => { const cv = document.createElement("canvas"); cv.width = W * SC; cv.height = H * SC; ctx = cv.getContext("2d"); ctx.scale(SC, SC); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.textBaseline = "top"; pages.push(cv); y = M; };
  const font = (w, s) => `${w} ${s}px Poppins, -apple-system, "Helvetica Neue", sans-serif`;
  const wrap = (text, f, maxW) => {
    ctx.font = f; const out = [];
    String(text ?? "").split("\n").forEach(par => {
      let line = "";
      par.split(/(\s+)/).forEach(tok => {
        const tryL = line + tok;
        if (ctx.measureText(tryL).width <= maxW || !line.trim()) {
          if (ctx.measureText(tryL).width > maxW && !line.trim()) { // one very long word: break by letters
            let part = ""; for (const ch of tok) { if (ctx.measureText(part + ch).width > maxW && part) { out.push(part); part = ""; } part += ch; } line = part;
          } else line = tryL;
        } else { out.push(line.trimEnd()); line = tok.trimStart(); }
      });
      out.push(line.trimEnd());
    });
    return out;
  };
  // A block lays itself out to a width and returns { h, draw(x, y) }.
  const T = (text, o = {}) => ({ text, w: o.w || 400, s: o.s || 8, c: o.c || C.ink, strike: o.strike, lh: o.lh || 1.4, align: o.align });
  function lay(blocks, width) {
    const ops = []; let h = 0;
    blocks.forEach((b, i) => {
      if (!b) return;
      if (b.gap) { h += b.gap; return; }
      if (b.item) {
        const inner = lay(b.item, width - 40), y0 = h;
        ops.push({ y: y0, draw: (x, yy) => { textAt(b.time || "", x, yy, font(400, 7.5), C.deep); inner.draw(x + 40, yy); } });
        h += Math.max(inner.h, 10) + (b.sep ? 4 : 0);
        if (b.sep) { const yl = h - 2; ops.push({ y: yl, draw: (x, yy) => { ctx.strokeStyle = C.line; ctx.lineWidth = .5; ctx.setLineDash([1.5, 1.5]); ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + width, yy); ctx.stroke(); ctx.setLineDash([]); } }); }
        return;
      }
      if (b.pills) {
        const y0 = h;
        ops.push({ y: y0, draw: (x, yy) => {
          let cx = x;
          b.pills.forEach(p => { ctx.font = font(400, 6.5); const pw = ctx.measureText(p.text).width + 8; ctx.fillStyle = p.bg; roundRect(cx, yy + .5, pw, 9, 4.5); ctx.fill(); textAt(p.text, cx + 4, yy + 1.6, font(400, 6.5), p.fg); cx += pw + 4; });
          if (b.after) textAt(b.after, cx, yy + 1, font(400, 7.5), C.ink);
        } });
        h += 11; return;
      }
      const f = font(b.w, b.s), lines = wrap(b.text, f, width), lh = b.s * b.lh, y0 = h;
      ops.push({ y: y0, draw: (x, yy) => lines.forEach((ln, k) => {
        const tx = b.align === "right" ? x + width - (ctx.font = f, ctx.measureText(ln).width) : x;
        textAt(ln, tx, yy + k * lh, f, b.c);
        if (b.strike) { ctx.font = f; const lw = ctx.measureText(ln).width; ctx.strokeStyle = b.c; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(tx, yy + k * lh + b.s * .62); ctx.lineTo(tx + lw, yy + k * lh + b.s * .62); ctx.stroke(); }
      }) });
      h += lines.length * lh;
    });
    return { h, draw: (x, yy) => ops.forEach(o => o.draw(x, yy + o.y)) };
  }
  function textAt(s, x, yy, f, c) { ctx.font = f; ctx.fillStyle = c; ctx.fillText(s, x, yy); }
  function roundRect(x, yy, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); }
  const P = 5;
  function heading(text, sub) {
    if (y + 60 > H - M) newPage();
    y += 8; textAt(text, M, y, font(600, 11), C.deep);
    if (sub) { ctx.font = font(600, 11); textAt(sub, M + ctx.measureText(text).width + 6, y + 3, font(400, 8), C.soft); }
    y += 18;
  }
  function table(cols, rows, foot = []) {
    const ws = cols.map(c => c.w * IW), xs = []; ws.reduce((a, w, i) => (xs[i] = a, a + w), M);
    const head = () => {
      const hh = 16; ctx.fillStyle = C.head; ctx.fillRect(M, y, IW, hh);
      cols.forEach((c, i) => { textAt(c.label, xs[i] + P, y + 4.5, font(500, 7.5), C.ink); });
      grid(y, hh); y += hh;
    };
    const grid = (yy, hh) => { ctx.strokeStyle = C.line; ctx.lineWidth = .5; ctx.strokeRect(M, yy, IW, hh); xs.slice(1).forEach(x => { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + hh); ctx.stroke(); }); };
    head();
    [...rows.map(r => ({ r })), ...foot.map(r => ({ r, foot: true }))].forEach(({ r, foot: isFoot }) => {
      const laid = r.map((cell, i) => lay(cell.blocks || cell, ws[i] - 2 * P));
      const rh = Math.max(14, ...laid.map(l => l.h)) + 2 * P;
      if (y + rh > H - M) { newPage(); head(); }
      r.forEach((cell, i) => { const bg = isFoot ? C.cellBg : cell.bg; if (bg) { ctx.fillStyle = bg; ctx.fillRect(xs[i], y, ws[i], rh); } });
      grid(y, rh);
      laid.forEach((l, i) => l.draw(xs[i] + P, y + P));
      y += rh;
    });
  }
  const pill = s => s === "booked" ? { text: "Booked", bg: "#D7F0E1", fg: "#1F6B47" } : s === "pay" ? { text: "Pay at place", bg: "#FBEBCB", fg: "#8A5300" } : null;
  const f12 = s => s ? t12(s) : "";

  newPage();
  // header
  textAt(t.title, M, y, font(700, 20), C.ink);
  textAt(`Wander · ${fmtDM(today())}`, W - M - (ctx.font = font(400, 7.5), ctx.measureText(`Wander · ${fmtDM(today())}`).width), y + 14, font(400, 7.5), C.soft);
  y += 27;
  textAt(`${range(t.start_date, t.end_date)}${nights(t) ? ` · ${nights(t)} night${nights(t) > 1 ? "s" : ""}` : ""}${t.cities ? " · " + t.cities : ""}`, M, y, font(400, 9), C.muted);
  y += 15; ctx.fillStyle = C.accent; ctx.fillRect(M, y, IW, 2.5); y += 6;

  const flights = [...d.flights].sort((a, b) => ((a.dep_date || "") + (a.dep_time || "")).localeCompare((b.dep_date || "") + (b.dep_time || "")));
  if (flights.length) {
    heading("Flights");
    table([{ w: .15, label: "Flight" }, { w: .09, label: "No." }, { w: .17, label: "From" }, { w: .15, label: "Departs" }, { w: .17, label: "To" }, { w: .15, label: "Arrives" }, { w: .12, label: "Who" }],
      flights.map(f => [[T(f.label || "")], [T(f.flight_no || "")], [T(f.from_code || "", { w: 500 }), f.from_name ? T(f.from_name, { s: 7, c: C.muted }) : null],
        [T(`${f.dep_date ? fmtD(f.dep_date) : ""}${f.dep_time ? " · " + f12(f.dep_time) : ""}`)], [T(f.to_code || "", { w: 500 }), f.to_name ? T(f.to_name, { s: 7, c: C.muted }) : null],
        [T(`${f.arr_date ? fmtD(f.arr_date) : ""}${f.arr_time ? " · " + f12(f.arr_time) : ""}`)], [T(f.who || "")]]));
  }
  if (d.stays.length) {
    heading("Stays");
    table([{ w: .34, label: "Place" }, { w: .16, label: "City" }, { w: .26, label: "Dates" }, { w: .1, label: "Nights" }, { w: .14, label: "" }],
      d.stays.map(s => [[T(s.name, { w: 500 }), s.note ? T(s.note, { s: 7, c: C.muted }) : null], [T(s.city || "")],
        [T(`${s.check_in ? fmtD(s.check_in) : ""} – ${s.check_out ? fmtD(s.check_out) : ""}`)], [T(s.check_in && s.check_out ? String(diff(s.check_in, s.check_out)) : "")],
        [pill(s.status) ? { pills: [pill(s.status)] } : null]]));
  }
  if (days.length) {
    heading("Day by day");
    const partKey = p => p === "evening" ? "night" : p;
    const itemB = (it, sep) => ({ time: f12(it.time), sep, item: [T(it.title, { w: 500, s: 8, strike: it.done, c: it.done ? C.soft : C.ink }), it.note ? T(it.note, { s: 7, c: C.muted }) : null,
      (it.status !== "none" || it.price != null) ? { pills: pill(it.status) ? [pill(it.status)] : [], after: it.price != null ? money(it.price, it.price_cur) : "" } : null] });
    const flyB = (f, label, sep) => ({ time: "✈", sep, item: [T(`${label}${f.flight_no ? " · " + f.flight_no : ""}`, { w: 500, c: C.deep }), T(`${f.from_code || ""} ${f12(f.dep_time)} → ${f.to_code || ""} ${f12(f.arr_time)}`, { s: 7, c: C.muted })] });
    table([{ w: .12, label: "Day" }, { w: .2933, label: "Morning" }, { w: .2933, label: "Afternoon" }, { w: .2934, label: "Night" }],
      days.map((day, i) => {
        const items = d.items.filter(x => x.day === day).sort((a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || String(a.time || "").localeCompare(String(b.time || "")));
        const land = landFlight(t, d.flights, days, day), home = homeFlight(t, d.flights, days, day);
        const city = (d.stays.find(s => s.check_in && s.check_out && day >= s.check_in && day < s.check_out) || {}).city;
        const cell = key => {
          const list = [];
          if (land && partOf(land.arr_time) === key) list.push(["fly", land, "Flight in"]);
          items.filter(x => partKey(x.part) === key).forEach(it => list.push(["it", it]));
          if (home && partOf(home.dep_time) === key) list.push(["fly", home, "Flight home"]);
          return list.map((e, k) => e[0] === "fly" ? flyB(e[1], e[2], k < list.length - 1) : itemB(e[1], k < list.length - 1));
        };
        return [{ bg: C.cellBg, blocks: [T(`Day ${i + 1}`, { w: 600, s: 9 }), T(fmtD(day), { s: 7.5, c: C.muted }), city ? T(city, { s: 7.5, c: C.deep }) : null] }, cell("morning"), cell("afternoon"), cell("night")];
      }));
  }
  const all = d.budget;
  if (all.length) {
    heading("Budget", "per person");
    const tot = sums(all), paid = sums(all.filter(b => b.paid)), due = sums(all.filter(b => !b.paid));
    const st = b => ({ pills: [b.paid ? { text: "Paid", bg: "#D7F0E1", fg: "#1F6B47" } : { text: "To pay", bg: "#FBEBCB", fg: "#8A5300" }] });
    table([{ w: .34, label: "Item" }, { w: .32, label: "Note" }, { w: .2, label: "Amount" }, { w: .14, label: "Status" }],
      all.map(b => [[T(b.name, { w: 500 })], [T(b.note || "", { c: C.muted })], [T(b.amount == null ? "Amount TBC" : money(b.amount, b.cur), { align: "right", c: b.amount == null ? C.muted : C.ink })], [st(b)]]),
      [[[T("Total", { w: 600 })], [], [T(sumText(tot), { w: 600, align: "right" }), tot.RM && tot.FX ? T(`≈ ${rm(Math.round(roughRM(tot)))} altogether`, { s: 7, c: C.muted, align: "right" }) : null], []],
       [[T("Paid")], [], [T(sumText(paid), { align: "right" })], []],
       [[T("To pay")], [], [T(sumText(due) + (due.tbc ? ` · ${due.tbc} TBC` : ""), { align: "right" })], []]]);
  }
  return jpegPdf(pages, W, H);
}
// Wrap each page picture in a minimal PDF (one JPEG image per A4 page).
async function jpegPdf(canvases, W, H) {
  const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
  const push = p => { const b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body.forEach(push); push("\nendobj\n"); };
  const jpgs = await Promise.all(canvases.map(cv => new Promise(r => cv.toBlob(b => b.arrayBuffer().then(a => r(new Uint8Array(a))), "image/jpeg", .9))));
  const n = canvases.length, kids = [];
  for (let i = 0; i < n; i++) kids.push(`${3 + i * 3} 0 R`);
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, [`<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${n} >>`]);
  jpgs.forEach((jpg, i) => {
    const p = 3 + i * 3, c = p + 1, im = p + 2, cv = canvases[i];
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    obj(p, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${c} 0 R >>`]);
    obj(c, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    obj(im, [`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream"]);
  });
  const total = 3 + n * 3, xref = len;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(`${String(offs[i]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

/* ---------- start ---------- */
// When the app comes back to the front, quietly fetch what travel buddies changed.
let lastSync = Date.now();
document.addEventListener("visibilitychange", async () => {
  if (document.visibilityState !== "visible" || viewToken || !session || sheetOpen || Date.now() - lastSync < 20000) return;
  lastSync = Date.now();
  const r = route();
  try {
    if (r.view === "trip" && S.trip && S.trip.id === r.id) { await loadTrip(r.id); if (!sheetOpen && S.trip) { applyTheme(S.trip.theme); drawTrip(); } }
    else if (r.view === "home") { await loadTrips(); if (!sheetOpen && route().view === "home") drawHome(); }
  } catch (e) {}
});
window.addEventListener("online", () => { if (S.offline) { S.offline = false; render(); } });
document.addEventListener("gesturestart", e => e.preventDefault());
render();
})();
