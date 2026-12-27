"use strict";
{
const $ = i => document.getElementById(i), pad = n => String(n).padStart(2, "0");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
const dayKey = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const nice = (k, o = { weekday: "long", month: "long", day: "numeric" }) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", o); };
const get = (k, f) => { try { return JSON.parse(localStorage.getItem("wk-" + k)) ?? f; } catch { return f; } };
const put = (k, v) => { try { v === null ? localStorage.removeItem("wk-" + k) : localStorage.setItem("wk-" + k, JSON.stringify(v)); } catch {} };
const WEIGHTS = { dumbbell: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45], machine: Array.from({ length: 60 }, (_, i) => (i + 1) * 5), reps: Array.from({ length: 30 }, (_, i) => i + 1), seconds: Array.from({ length: 36 }, (_, i) => (i + 1) * 5),
  band: [["Red", "Red (light)"], ["Blue", "Blue (medium)"], ["Green", "Green (heavy)"], ["Black", "Black (x-heavy)"], ["Purple", "Purple (ultra)"], ["Other", "Other band"]],
  cord: [["Purple", "Purple (7 lb)"], ["Yellow", "Yellow (10 lb)"], ["Red", "Red (15 lb)"]] }; // lightest first
const UNIT = { band: "band", cord: "cord", reps: "reps", seconds: "sec", machine: "lb", dumbbell: "lb" };
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
let code = get("code", ""), data = get("data", null), pend = get("pend", {}), today = dayKey(), wid = "", W = null, rows = [], joints = [], cur = null, busy = false, tm;

const api = async body => {
  const r = await fetch(window.API, { method: "POST", body: JSON.stringify({ code, ...body }), redirect: "follow" }); // text/plain, so no preflight
  const j = await r.json();
  if (!j.ok) throw Object.assign(new Error(j.error), { kind: j.error });
  return j;
};
const say = t => { $("msg").textContent = t || ""; $("msg").hidden = !t; };

// The Plan tab's lines, one per set, become workouts > blocks > exercises
function build(plan) {
  const all = {};
  for (const p of plan) {
    const w = all[p["Workout ID"]] ??= { id: p["Workout ID"], title: p.Workout, blocks: [], joints: [] };
    if (p.Type === "soreness") { w.joints.push([p["Exercise ID"], p.Exercise]); continue; }
    let b = w.blocks.at(-1);
    if (!b || b.t !== p.Block) w.blocks.push(b = { t: p.Block, x: [], o: [] });
    b.how ||= p["Block note"];
    let x = b.x.find(x => x.id === p["Exercise ID"]); // a super set's lines alternate, in the order they are done
    if (!x) b.x.push(x = { id: p["Exercise ID"], n: p.Exercise, kind: WEIGHTS[p.Type] ? p.Type : "reps", side: /^y/i.test(p["Each side"]), how: p["How to"], sets: [] });
    b.o.push({ x, i: x.sets.length, w: p.Weight, rest: p["Rest after"] }); x.sets.push(p.Target);
  }
  return all;
}
const sched = () => (data.schedule || []).find(s => s.Day === new Date().toLocaleDateString("en-US", { weekday: "long" })) || {};
const merged = () => { const m = {}; for (const s of data.sessions || []) m[s.id] = s.vals; for (const [id, s] of Object.entries(pend)) m[id] = s.vals; return m; };
const past = () => Object.entries(merged()).map(([id, vals]) => ({ id, vals, date: id.slice(-10) })).filter(s => s.id === wid + "_" + s.date && s.date < today && rows.some(r => text(s, r))).sort((a, b) => a.date < b.date ? 1 : -1);
const text = (s, r) => { const v = r.f.map(f => s.vals[r.key + f]); return v.some(z => z != null && z !== "") ? v.map(z => z == null || z === "" ? "–" : z).join(" / ") : ""; };
const opts = (a, first) => `<option value="">${first}</option>` + a.map(v => Array.isArray(v) ? `<option value="${v[0]}">${v[1]}</option>` : `<option>${v}</option>`).join("");
const painHTML = p => joints.map(([k, n]) => `<label for="${p}-${esc(k)}">${esc(n)}<select id="${p}-${esc(k)}" data-j="${esc(k)}">${opts(TEN, "–")}</select></label>`).join("");

function show(id) {
  const all = build(data.plan || []), s = sched();
  wid = id; W = all[id] || null; rows = []; joints = W?.joints || [];
  $("pick").innerHTML = (W ? "" : `<option value="">${esc(s.Title || "Rest day")}</option>`) + Object.values(all).map(w => `<option value="${esc(w.id)}">${esc(w.title)}</option>`).join("");
  $("pick").value = W ? id : "";
  $("title").textContent = W ? W.title : s.Title || "Rest day"; $("when").textContent = nice(today) + (W && id === s["Workout ID"] && s.Note ? ", " + s.Note : "");
  $("none").hidden = !!W; $("after").hidden = $("dock").hidden = !W; $("blocks").innerHTML = "";
  if (!W) { $("nextday").hidden = true; $("tbl").innerHTML = ""; $("empty").hidden = false; return; }
  W.blocks.forEach(b => b.o.forEach(({ x, i, w, rest }) => rows.push({ b, x, i, t: x.sets[i], w, rest, alt: b.x.indexOf(x) % 2, key: x.id + "_" + (i + 1), f: x.side ? ["L", "R"] : [""] })));
  const field = (r, f) => `<div>${f ? `<span class="lr">${f === "L" ? "Left" : "Right"}</span>` : ""}<select class="${r.x.kind}" data-k="${esc(r.key + f)}" aria-label="${esc(r.x.n)} set ${r.i + 1}${f ? (f === "L" ? " left" : " right") : ""}, ${UNIT[r.x.kind]}">${opts(WEIGHTS[r.x.kind], UNIT[r.x.kind])}</select></div>`;
  // One line per set. The name opens its how-to, and a hold gets its own timer
  const line = (r, i) => { const hold = /^(\d+) sec/.exec(r.t), name = `${esc(r.x.n)} - ${esc(r.t)}`;
    return `<div class="row"><div>${r.x.how ? `<button class="name" data-how="how${i}" aria-expanded="false" aria-controls="how${i}"><span>${name}</span></button>` : `<b>${name}</b>`}${r.w ? `<small>${esc(r.w)}</small>` : ""}${hold ? `<button class="hold" data-s="${hold[1]}">Start ${hold[1]} sec</button>` : ""}</div><button class="last" data-last="${esc(r.key)}" disabled></button><div class="${r.x.side ? "two" : ""}">${r.f.map(f => field(r, f)).join("")}</div></div>${r.x.how ? `<p class="how" id="how${i}" hidden>${esc(r.x.how)}</p>` : ""}`; };
  // What to do after a set: seconds of rest, 0 is go straight on, blank says nothing
  const after = (r, n) => r.rest == null || r.rest === "" || !isFinite(r.rest) || !n ? "" : +r.rest ? `<button class="rest" data-s="${+r.rest}"><b>Rest ${+r.rest} seconds</b><span>Tap to start timer</span></button>` : n.b === r.b && (n.i === r.i || n.x === r.x) ? `<p class="join">then straight into</p>` : `<p class="go">No rest, go straight on</p>`;
  $("blocks").innerHTML = W.blocks.map(b => {
    const R = rows.map((r, i) => ({ r, i })).filter(z => z.r.b === b), many = b.x.length > 1, zero = r => String(r.rest) === "0"; let out = "", open = false, part = 0;
    const parts = R.filter(({ r }, k) => zero(r) && !(k && zero(R[k - 1].r))).length; // one exercise, several sets with no rest: each run is a part
    R.forEach(({ r, i }) => { // sets that go together share one shaded box, and the rest line stands outside it
      const n = rows[i + 1], same = n && n.b === b && (many ? n.i === r.i : zero(r));
      if (!open && (many || same)) { const all = many ? r.x.sets.length : parts; out += `<div class="group"><h3>${all > 1 ? (many ? "Round " : "Part ") + (many ? r.i + 1 : ++part) + " of " + all : "Do these in a row"}</h3>`; open = true; }
      out += line(r, i); if (same) out += after(r, n);
      if (open && !same) { out += "</div>"; open = false; }
      if (!same) out += after(r, n);
    });
    return `<section class="block"><h2>${esc(b.t)}</h2>${b.how ? `<p class="note">${esc(b.how)}</p>` : ""}${out}</section>`;
  }).join("");
  $("pain").innerHTML = painHTML("during"); $("ndpain").innerHTML = painHTML("next");
  cur = { ...(merged()[wid + "_" + today] || {}) };
  paint();
}
function paint() {
  const set = (s, v) => { v = v == null ? "" : String(v); if (s.value !== v) s.value = v; s.classList.toggle("set", v !== ""); };
  document.querySelectorAll("[data-k]").forEach(s => set(s, cur[s.dataset.k]));
  $("pain").querySelectorAll("select").forEach(s => set(s, cur["during_" + s.dataset.j]));
  if (document.activeElement !== $("notes")) $("notes").value = cur.notes || "";
  const P = past(), mine = { date: today, vals: cur }, started = rows.some(r => text(mine, r));
  rows.forEach(r => { const h = P.find(h => text(h, r)), b = document.querySelector(`[data-last="${CSS.escape(r.key)}"]`); b.disabled = !h; b._h = h; b.textContent = h ? "last " + text(h, r) : ""; b.setAttribute("aria-label", h ? "Use last time: " + text(h, r) : "No earlier number"); });
  $("count").textContent = rows.filter(r => r.f.every(f => cur[r.key + f] != null && cur[r.key + f] !== "")).length + " of " + rows.length + " sets logged";
  $("finish").textContent = cur.done === "yes" ? "Finished. Tap to reopen" : "Finish workout";
  const l = P[0], asked = l && joints.some(([k]) => l.vals["next_" + k] != null && l.vals["next_" + k] !== "");
  $("nextday").hidden = !l || asked || !joints.length; if (l) $("ndwhen").textContent = "After " + nice(l.date) + ". If anything was above 3 or still sore the next day, go lighter today.";
  const S = [...P.slice(0, started ? 4 : 5).reverse(), ...(started ? [mine] : [])]; let b0;
  const line = (n, f, c = "") => `<tr class="${c}"><th>${esc(n)}</th>${S.map(h => `<td>${esc(f(h))}</td>`).join("")}</tr>`, hd = t => `<tr class="hd"><th colspan="${S.length + 1}">${esc(t)}</th></tr>`;
  $("empty").hidden = !!S.length;
  $("tbl").innerHTML = S.length ? line("Exercise", h => nice(h.date, { month: "short", day: "numeric" })) + rows.map(r => { const t = r.b !== b0 ? hd(r.b.t) : ""; b0 = r.b; return t + line(r.x.n + " - " + r.t, h => text(h, r), r.alt ? "alt" : ""); }).join("") + (joints.length ? hd("Soreness, during then next morning") + joints.map(([k, n]) => line(n, h => (h.vals["during_" + k] ?? "–") + " / " + (h.vals["next_" + k] ?? "–"))).join("") : "") : "";
}

// Saving: everything goes on the phone at once, then to the sheet when there is a connection
function toRows(vals) {
  const out = [], add = (k, ex, set, target, side, unit) => { if (vals[k] != null && vals[k] !== "") out.push({ k, ex, set, target, side, v: vals[k], unit }); };
  rows.forEach(r => r.f.forEach(f => add(r.key + f, r.x.n, r.i + 1, r.t, f === "L" ? "Left" : f === "R" ? "Right" : "", UNIT[r.x.kind])));
  joints.forEach(([k, n]) => { add("during_" + k, "Soreness: " + n, "", "During", "", "0-10"); add("next_" + k, "Soreness: " + n, "", "Next morning", "", "0-10"); });
  add("notes", "Notes", "", "", "", ""); add("done", "Finished", "", "", "", "");
  return out;
}
function queue(id, vals) { vals = { ...vals }; pend[id] = { id, title: W.title, vals, done: vals.done === "yes", rows: toRows(vals) }; put("pend", pend); clearTimeout(tm); tm = setTimeout(flush, 900); }
async function flush() {
  if (busy || !code || !Object.keys(pend).length) return; busy = true;
  try {
    for (const id of Object.keys(pend)) {
      const s = pend[id], { vals, ...session } = s; await api({ action: "save", session });
      const i = data.sessions.findIndex(z => z.id === id); if (i < 0) data.sessions.push({ id, vals }); else data.sessions[i] = { id, vals };
      put("data", data); if (pend[id] === s) { delete pend[id]; put("pend", pend); }
    }
    say("");
  } catch (e) { say(e.kind === "code" ? "The private code was changed. Remove it below and enter the new one. Your sets are still on this phone." : "Saved on this phone. It will go to your log when there is a connection."); clearTimeout(tm); if (e.kind !== "code") tm = setTimeout(flush, 20000); }
  busy = false; if (Object.values(pend).length && $("msg").hidden) flush();
}
async function refresh() {
  try { const j = await api({ action: "load" }); data = { plan: j.plan, schedule: j.schedule, sessions: j.sessions }; put("data", data); return true; }
  catch (e) { if (e.kind === "code") throw e; return false; }
}
const change = () => { queue(wid + "_" + today, cur); paint(); };
const num = v => v === "" ? null : isNaN(v) ? v : +v, assign = (o, k, v) => { if (v == null || v === "") delete o[k]; else o[k] = v; };
$("blocks").addEventListener("change", e => { const k = e.target.dataset.k; if (k) { assign(cur, k, num(e.target.value)); change(); } });
$("blocks").addEventListener("click", e => { const h = e.target.closest("[data-how]"); if (!h) return; const p = $(h.dataset.how); p.hidden = !p.hidden; h.setAttribute("aria-expanded", !p.hidden); });
$("blocks").addEventListener("click", e => { const b = e.target.closest(".last"); if (!b?._h) return; const r = rows.find(r => r.key === b.dataset.last); r.f.forEach(f => assign(cur, r.key + f, b._h.vals[r.key + f])); change(); });
$("pain").addEventListener("change", e => { assign(cur, "during_" + e.target.dataset.j, num(e.target.value)); change(); });
$("notes").addEventListener("input", e => { assign(cur, "notes", e.target.value); change(); });
$("finish").onclick = () => { assign(cur, "done", cur.done === "yes" ? null : "yes"); change(); if (cur.done) tab(true); };
$("ndsave").onclick = () => { const l = past()[0], v = { ...l.vals }; let any = 0; $("ndpain").querySelectorAll("select").forEach(s => { if (s.value !== "") { v["next_" + s.dataset.j] = +s.value; any = 1; } }); if (!any) return say("Pick at least one number first."); say(""); queue(l.id, v); paint(); };
const tab = s => { $("today").hidden = s; $("sheet").hidden = !s; $("tabSheet").setAttribute("aria-pressed", s); $("tabToday").setAttribute("aria-pressed", !s); scrollTo(0, 0); };
$("tabToday").onclick = () => tab(false); $("tabSheet").onclick = () => tab(true); $("pick").onchange = e => show(e.target.value);
let end = 0, iv; const tick = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); $("clock").textContent = s ? Math.floor(s / 60) + ":" + pad(s % 60) : "Time's up"; $("clock").classList.toggle("up", !s); if (!s) clearInterval(iv); };
document.addEventListener("click", e => { const s = e.target.closest("[data-s]")?.dataset.s; if (s) { $("clock").hidden = false; end = Date.now() + s * 1000; clearInterval(iv); iv = setInterval(tick, 250); tick(); } });
let sure = 0; $("forget").onclick = e => { if (!sure) { sure = 1; e.target.textContent = Object.keys(pend).length ? "Some sets aren't in your log yet. Tap again to remove anyway" : "Tap again to remove"; return; } ["code", "data", "pend"].forEach(k => put(k, null)); location.reload(); };

const gate = m => { $("app").hidden = true; $("gate").hidden = false; $("gmsg").textContent = m || ""; };
const start = () => { $("gate").hidden = true; $("app").hidden = false; show(sched()["Workout ID"] || ""); };
$("open").onclick = async () => {
  code = $("code").value.toUpperCase().replace(/[^A-Z0-9]/g, ""); if (!code) return;
  $("open").disabled = true; $("gmsg").textContent = "Checking";
  try { if (await refresh()) { put("code", code); $("code").value = ""; start(); } else { code = ""; $("gmsg").textContent = "Can't reach your log. Check the connection and try again."; } }
  catch { code = ""; $("gmsg").textContent = "That code didn't work."; }
  $("open").disabled = false;
};
$("code").addEventListener("keydown", e => { if (e.key === "Enter") $("open").click(); });
async function wake() { // opened, or back from the background
  if (!code || !data) return;
  if (today !== dayKey()) { today = dayKey(); start(); }
  try { const typing = document.activeElement === $("notes"), before = wid; const ok = !Object.keys(pend).length && await refresh(); if (ok && !Object.keys(pend).length && !typing && before === wid) show(wid || sched()["Workout ID"] || ""); } catch { say("The private code was changed. Remove it below and enter the new one."); }
  flush();
}
if (code && data) { start(); wake(); } else gate();
addEventListener("online", flush); document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
}
