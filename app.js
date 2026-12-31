"use strict";
{
const $ = i => document.getElementById(i), pad = n => String(n).padStart(2, "0");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt() + ";");
const dayKey = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const nice = (k, o = { weekday: "long", month: "long", day: "numeric" }) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-US", o); };
const get = (k, f) => { try { return JSON.parse(localStorage.getItem("wk-" + k)) ?? f; } catch { return f; } };
const put = (k, v) => { try { v === null ? localStorage.removeItem("wk-" + k) : localStorage.setItem("wk-" + k, JSON.stringify(v)); } catch {} };
const WEIGHTS = { dumbbell: [3, 5, 8, 10, 12, 15, 20, 25, 30, 35, 40, 45], machine: Array.from({ length: 60 }, (_, i) => (i + 1) * 5), reps: Array.from({ length: 30 }, (_, i) => i + 1), seconds: Array.from({ length: 36 }, (_, i) => (i + 1) * 5), bike: Array.from({ length: 60 }, (_, i) => (i + 1) * 5),
  band: [["Red", "Red (light)"], ["Blue", "Blue (medium)"], ["Green", "Green (heavy)"], ["Black", "Black (x-heavy)"], ["Purple", "Purple (ultra)"], ["Other", "Other band"]],
  belt: [6, 10, 16, 20, 24, 30, 40, 50, 60, 70, 80, 90], // two equal dumbbells on a belt, total
  heel: [["Full", "Full stack"], ["Half", "Half wedges"], ["Flat", "No wedges"]], // most lift first
  cord: [["Purple", "Purple (7 lb)"], ["Yellow", "Yellow (10 lb)"], ["Red", "Red (15 lb)"]], // lightest first
  flexbar: [["Red", "Red (light)"], ["Green", "Green (medium)"]] };
const UNIT = { belt: "lb", bike: "cal", band: "band", cord: "cord", flexbar: "bar", heel: "lift", reps: "reps", seconds: "sec", machine: "lb", dumbbell: "lb" };
const SKIP = "Skipped", skipped = (vals, r) => r.f.every(f => vals[r.key + f] === SKIP); // every set can be marked skipped: no calories, never offered as last time
// In a How to cell, {Name|https://youtube link} becomes a button that opens the video
const withVideos = t => esc(t).replace(/\s*\{([^{}|]+)\|(https:\/\/(?:www\.)?youtube\.com\/[\w\/?=-]+)\}/g, (_, n, u) => `<a class="vid" href="${u}" target="_blank" rel="noopener noreferrer">\u25B6 ${n}</a>`);
// His own marks: ~ hard, ~~ really hard, and an arrow for going up or down next time. They sit beside a set as _h and _w, one pair for each side (curl_1L_h). Early ones covered both sides at once, so they still count for each
const mk = (v, r, f, s) => v[r.key + f + s] ?? v[r.key + s] ?? "", marks = (v, r, f) => [mk(v, r, f, "_h"), mk(v, r, f, "_w")].filter(Boolean).join(" ");
const SIDE = f => f === "L" ? "left" : f === "R" ? "right" : "";
const both = a => a.every(z => z === a[0]) ? String(a[0]) : a.map(z => z ?? "\u2013").join(" / ");
const planned = r => !["reps", "seconds", "bike", "heel"].includes(r.x.kind) && !/sec/.test(r.t) ? parseInt(r.t) || 0 : 0; // sets that log a weight, band or cord, so reps are their own choice
// The weight his arrow asks for: the next one on the list, one plate, one rep or five seconds
function nextUp(r, v, w) {
  const k = r.x.kind, d = w === "\u2191" ? 1 : -1; if (k === "heel" || k === "bike" || v == null || v === SKIP) return null;
  if (typeof v === "number" && (k === "machine" || k === "reps" || k === "seconds")) return Math.max({ machine: 10, reps: 1, seconds: 5 }[k], v + d * { machine: 10, reps: 1, seconds: 5 }[k]);
  const L = WEIGHTS[k].map(z => Array.isArray(z) ? z[0] : z).filter(z => z !== "Other"), i = L.indexOf(v); return i < 0 ? null : L[Math.min(L.length - 1, Math.max(0, i + d))];
}
// Last time's numbers, each side moved by its own arrow
const moved = (r, h) => r.f.map(f => { const v = h.vals[r.key + f], w = mk(h.vals, r, f, "_w"); return w ? nextUp(r, v, w) : v; });
const LOADS = ["dumbbell", "belt", "machine"], COLORS = ["band", "cord", "flexbar"];
const firstOf = z => Array.isArray(z) ? z[0] : z;
// A plan note that opens with [2026-12-28] was written after that day's workout, so it beats that day's numbers. Later workouts beat it again
const DATED = /^\[(\d{4}-\d\d-\d\d)\]\s*/, coached = (r, h) => !!h && h.date <= (DATED.exec(r.w || "")?.[1] || "");
// The weight a box suggests, one per side: a fresh note, then last time (his arrow, or the same again), then the plan's first guess. After that it follows what he really used earlier today
function suggest(r, h, base, recs) {
  const k = r.x.kind, w = (r.w || "").replace(DATED, ""), fresh = coached(r, h), L = (WEIGHTS[k] || []).map(firstOf), got = q => q.f.every(f => cur[q.key + f] != null && cur[q.key + f] !== SKIP);
  if (![...LOADS, ...COLORS].includes(k)) return null;
  const arrow = !fresh && h && r.f.some(f => mk(h.vals, r, f, "_w")), was = !fresh && h ? r.f.map(f => h.vals[r.key + f]) : null, up = arrow && moved(r, h);
  const lb = LOADS.includes(k) && /(\d+(?:\.\d+)?)(?: or \d+)? lb/.exec(w), color = COLORS.includes(k) && L.find(z => new RegExp("\\b" + z + "\\b", "i").test(w));
  const own = up && up.every(z => z != null) ? up : was && was.every(z => L.includes(z)) ? was : lb ? r.f.map(() => +lb[1]) : color ? r.f.map(() => color) : null; base[r.key] = own;
  const before = rows.slice(0, rows.indexOf(r)).filter(got), mates = before.filter(q => q.x === r.x), last = mates[mates.length - 1], from = q => r.f.map((f, i) => cur[q.key + (q.f[i] ?? q.f[0])]);
  if (/\bsame\b/i.test(w)) {
    const all = rows.slice(0, rows.indexOf(r)), prev = all.filter(q => COLORS.includes(k) ? q.x.kind === k : q.x === r.x).pop(), twin = lb ? mates.find(q => q.t === r.t) : prev;
    if (twin && got(twin)) return from(twin); if (!lb && !was && twin && recs[twin.key]) return r.f.map((f, i) => recs[twin.key][i] ?? recs[twin.key][0]);
  }
  if (last && LOADS.includes(k) && own && base[last.key]) return r.f.map((f, i) => { const want = own[i] + from(last)[i] - base[last.key][i]; return L.reduce((a, z) => Math.abs(z - want) < Math.abs(a - want) ? z : a); });
  return own || (last ? from(last) : h ? r.f.map(f => h.vals[r.key + f]) : null);
}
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
    if (!x) b.x.push(x = { id: p["Exercise ID"], n: p.Exercise, kind: WEIGHTS[p.Type] ? p.Type : "reps", goal: p.Type === "reps goal", side: /^y/i.test(p["Each side"]), how: p["How to"], sets: [], mv: [p["Load x"], p["Load travel (in)"], p["Body share"], p["Body travel (in)"]].map(z => +z || 0) });
    b.o.push({ x, i: x.sets.length, w: p.Weight, rest: p["Rest after"] }); x.sets.push(p.Target);
  }
  return all;
}
// The next workout goes by order, not by weekday: one already started today, or else the one done longest ago. A missed day moves nothing
const ROW = /^[a-z0-9]+_\d+[LR]?$/;
function sched() {
  const all = build(data.plan || []), rot = [...new Map((data.schedule || []).filter(s => all[s["Workout ID"]]).map(s => [s["Workout ID"], s])).values()], last = {}; let open = null;
  for (const [id, v] of Object.entries(merged())) {
    const w = id.slice(0, -11), k = id.slice(-10); if (!all[w] || k > today) continue;
    const n = Object.keys(v).filter(z => ROW.test(z) && v[z] !== SKIP).length, of = all[w].blocks.flatMap(b => b.x).reduce((q, x) => q + x.sets.length * (x.side ? 2 : 1), 0);
    if (k === today && n && v.done !== "yes") open = w;
    if ((v.done === "yes" || (k < today && n >= of / 2)) && k > (last[w] || "")) last[w] = k; // forgot to tap Finish: half the sets is enough
  }
  const line = z => last[z["Workout ID"]] || z["Counts as done"] || ""; // a new workout can be given its place in line before it has ever been done
  const s = rot.find(z => z["Workout ID"] === open) || rot.reduce((q, z) => !q || line(z) < line(q) ? z : q, null);
  return s ? { ...s, last: last[s["Workout ID"]] || "", open: !!open } : {};
}
const merged = () => { const m = {}; for (const s of data.sessions || []) m[s.id] = s.vals; for (const [id, s] of Object.entries(pend)) m[id] = s.vals; return m; };
const past = () => Object.entries(merged()).map(([id, vals]) => ({ id, vals, date: id.slice(-10) })).filter(s => s.id === wid + "_" + s.date && s.date < today && rows.some(r => text(s, r))).sort((a, b) => a.date < b.date ? 1 : -1);
const text = (s, r) => { const v = r.f.map(f => s.vals[r.key + f]); return v.some(z => z != null && z !== "") ? v.map(z => z == null || z === "" ? "–" : z).join(" / ") : ""; };
const opts = (a, first) => `<option value="">${first}</option>` + a.map(v => Array.isArray(v) ? `<option value="${v[0]}" data-t="${v[1]}">${v[1].includes("(") ? v[0] : v[1]}</option>` : `<option>${v}</option>`).join("");
const painHTML = (p, js) => js.map(([k, n]) => `<label for="${p}-${esc(k)}">${esc(n)}<select id="${p}-${esc(k)}" data-j="${esc(k)}">${opts(TEN, "–")}</select></label>`).join("");

let view = "prog", heading = ["", ""];
const head = () => { const [t, w] = view === "prog" ? ["Progress", nice(today)] : heading; $("title").textContent = t; $("when").textContent = w; };
// The list of workouts and the line under the title. Drawn again after every change, so Finish shows at once
function labels() {
  const all = build(data.plan || []), s = sched(), M = merged(), did = id => (id === wid && cur ? cur : M[id + "_" + today])?.done === "yes";
  const tag = id => did(id) ? " (finished today)" : id === s["Workout ID"] ? (s.open ? " (in progress)" : " (next)") : "";
  const html = (W ? "" : `<option value="">${esc(s.Title || "Rest day")}</option>`) + Object.values(all).map(w => `<option value="${esc(w.id)}">${esc(w.title)}${tag(w.id)}</option>`).join("");
  if ($("pick")._html !== html) { $("pick").innerHTML = $("pick")._html = html; } $("pick").value = W ? wid : "";
  heading = [W ? W.title : s.Title || "Rest day", !W ? nice(today) : did(wid) ? "Finished today" : wid === s["Workout ID"] ? (s.open ? "In progress" : "Next workout") + (s.Note ? ", " + s.Note : "") : nice(today)]; head();
}
function show(id) {
  const all = build(data.plan || []), s = sched();
  wid = id; W = all[id] || null; rows = []; joints = W?.joints || [];
  cur = null; labels();

  $("none").hidden = !!W; $("after").hidden = !W; $("dock").hidden = !W || view !== "today"; $("blocks").innerHTML = ""; $("eta").hidden = !W;
  if (!W) { $("tbl").innerHTML = ""; $("empty").hidden = false; return; }
  W.blocks.forEach(b => b.o.forEach(({ x, i, w, rest }) => rows.push({ b, x, i, t: x.sets[i], w, rest, alt: b.x.indexOf(x) % 2, key: x.id + "_" + (i + 1), f: x.side ? ["L", "R"] : [""] })));
  const sel = (r, k, list, first, label, c = "") => `<select class="${c}" data-k="${esc(k)}" aria-label="${esc(r.x.n)} set ${r.i + 1}${label}">${opts(list, first)}</select>`;
  const field = (r, f, first) => `<div class="cell">${f ? `<i>${f}</i>` : ""}${sel(r, r.key + f, [...WEIGHTS[r.x.kind], SKIP], first, (f ? (f === "L" ? " left" : " right") : "") + ", " + UNIT[r.x.kind], r.x.kind)}</div>`;
  // Column labels follow what the block logs: the bike logs calories, and holds log time
  const cols = b => { const R = rows.filter(r => r.b === b), bike = R.every(r => r.x.kind === "bike"), time = R.every(r => /\b(sec|min)\b/.test(r.t));
    return `<div class="row cols" aria-hidden="true"><span></span><span>Last</span><span>${time ? "Time" : "Reps"}</span><span>${bike ? "Calories" : "Weight"}</span><span>${bike ? "" : "Mark"}</span></div>`; };
  // One line per set: the name opens its how-to, then last time, reps, weight and his own marks. A hold gets its own timer
  const line = (r, i) => { const k = r.x.kind, hold = /^(\d+) sec/.exec(r.t), n = planned(r), t = esc(r.t), wide = k === "heel", inReps = k === "reps" || k === "seconds", extra = wide ? r.t : (/^\d+ (each .*)$/.exec(r.t) || [])[1];
    const F = first => `<div class="stack">${r.f.map(f => field(r, f, first)).join("")}</div>`;
    const reps = wide ? "" : r.x.goal ? `<div class="mini"><small>Goal</small><span class="fix">${t}</span></div>` : inReps ? F("\u2013/" + (parseInt(r.t) || "")) : n ? `<div class="cell">${sel(r, r.key + "_n", WEIGHTS.reps, n, ", reps done", "reps")}</div>` : `<span class="fix">${t}</span>`;
    const S = (b, tag) => r.x.side ? `<div class="stack sides">${r.f.map(f => `<div class="cell">${tag ? `<i>${f}</i>` : ""}${b(f)}</div>`).join("")}</div>` : b("");
    return `<div class="row${wide ? " wide" : ""}" data-row="${i}"><div><em>Next</em>${r.x.how ? `<button class="name" data-how="how${i}" aria-expanded="false" aria-controls="how${i}"><span>${esc(r.x.n)}</span></button>` : `<b>${esc(r.x.n)}</b>`}${extra ? `<small>${esc(extra)}</small>` : ""}</div>${S(f => `<button class="last" data-last="${esc(r.key + f)}" disabled></button>`)}${reps}${r.x.goal ? `<div class="mini"><small>Actual</small>${F("\u2013")}</div>` : inReps ? "<span></span>" : F(UNIT[k])}${k === "bike" || wide ? "<span></span>" : S(f => `<button class="mark" data-mark="${esc(r.key + f)}" disabled></button>`, true)}<p class="try" data-try="${esc(r.key)}" data-w="${esc((r.w || "").replace(DATED, ""))}" hidden></p>${hold ? `<button class="hold" data-s="${hold[1]}">Start ${hold[1]} sec</button>` : ""}</div>${r.x.how ? `<div class="how" id="how${i}" hidden>${withVideos(r.x.how)}</div>` : ""}`; };
  // What to do after a set: seconds of rest, 0 is go straight on, blank says nothing
  const after = (r, n) => r.rest == null || r.rest === "" || !isFinite(r.rest) || !n ? "" : +r.rest ? `<button class="rest" data-after="${rows.indexOf(r)}" data-s="${+r.rest}"><b>Rest ${+r.rest} seconds</b><span>Tap to start timer</span></button>` : n.b === r.b && (n.i === r.i || n.x === r.x) ? `<p class="join" data-after="${rows.indexOf(r)}">then straight into</p>` : `<p class="go" data-after="${rows.indexOf(r)}">No rest, go straight on</p>`;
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
    return `<section class="block" data-block="${W.blocks.indexOf(b)}"><h2>${esc(b.t)}</h2>${b.how ? `<p class="note">${esc(b.how)}</p>` : ""}${cols(b)}${out}</section>`;
  }).join("");
  $("pain").innerHTML = painHTML("during", joints);
  cur = { ...(merged()[wid + "_" + today] || {}) };
  paint();
}
const whose_ = k => { for (const r of rows) for (const f of r.f) if (r.key + f === k) return [r, f]; };
function paint() {
  labels();
  const set = (s, v) => { v = v == null ? "" : String(v); if (s.value !== v) s.value = v; s.classList.toggle("set", v !== "" && v !== SKIP); s.classList.toggle("skip", v === SKIP); };
  document.querySelectorAll("[data-k]").forEach(s => set(s, cur[s.dataset.k]));
  document.querySelectorAll("[data-mark]").forEach(b => { const [r, f] = whose_(b.dataset.mark), m = marks(cur, r, f); b.disabled = cur[r.key + f] == null || cur[r.key + f] === SKIP; b.textContent = m || "\u2013"; b.classList.toggle("on", !!m); b.setAttribute("aria-label", "Mark " + r.x.n + " set " + (r.i + 1) + (f ? " " + SIDE(f) : "") + (m ? ", now " + m : "")); });
  $("pain").querySelectorAll("select").forEach(s => set(s, cur["during_" + s.dataset.j]));
  // The box belongs to one workout on one day. A change of either always resets it, even while it still has the keyboard
  const box = $("notes"), whose = wid + "_" + today; if (box._for !== whose || document.activeElement !== box) box.value = cur.notes || ""; if (box._for !== whose) { box.blur(); box._for = whose; }
  const P = past(), mine = { date: today, vals: cur }, started = rows.some(r => text(mine, r));
  const base = {}, recs = {};
  rows.forEach(r => {
    const h = P.find(h => text(h, r) && !r.f.some(f => h.vals[r.key + f] === SKIP)), n = h && (h.vals[r.key + "_n"] ?? planned(r));
    r.f.forEach(f => { const b = document.querySelector(`[data-last="${CSS.escape(r.key + f)}"]`), v = h?.vals[r.key + f], on = v != null && v !== "", m = on ? marks(h.vals, r, f) : "", w = on && mk(h.vals, r, f, "_w");
    b.disabled = !on; b._h = h; b.innerHTML = on ? (([hard, way, val]) => `<span>${hard ? `<b>${esc(hard)}</b>` : ""}${val}${n ? "" : way}</span>${n ? `<wbr><span>\u00d7${n}${way}</span>` : ""}`)([mk(h.vals, r, f, "_h"), w ? `<b>${esc(w)}</b>` : "", esc(v) + (r.x.kind === "seconds" ? "s" : "")]) : "\u2013"; b.setAttribute("aria-label", on ? "Use last time" + (f ? ", " + SIDE(f) : "") + ": " + v + (m ? ", marked " + m : "") : "No earlier number"); });
    // The arrow from last time beats the plan's own note
    const ws = !coached(r, h) && h ? r.f.map(f => mk(h.vals, r, f, "_w")) : [], to = ws.some(Boolean) && moved(r, h), w = ws.every(z => z === ws[0]) ? ws[0] : "", t = document.querySelector(`[data-try="${CSS.escape(r.key)}"]`), ok = to && to.every(z => z != null);
    const rec = recs[r.key] = suggest(r, h, base, recs), unit = COLORS.includes(r.x.kind) ? "" : " " + UNIT[r.x.kind]; if (LOADS.includes(r.x.kind) || COLORS.includes(r.x.kind)) r.f.forEach((f, i) => { const s = document.querySelector(`#blocks select[data-k="${CSS.escape(r.key + f)}"]`); s.options[0].text = rec ? rec[i] : UNIT[r.x.kind]; if (rec) s.dataset.rec = rec[i]; else delete s.dataset.rec; });
    t.textContent = ok ? `${w ? w + " " : ""}Try ${both(rec || to)}${unit}` : rec && LOADS.includes(r.x.kind) ? t.dataset.w.replace(/\d+(?:\.\d+)?(?: or \d+)? lb/, both(rec) + " lb") : t.dataset.w; t.hidden = !t.textContent;
  });
  // Where he is: finished sets go dark gray, and the first open one after the last finished set is marked Next
  const done = rows.map(r => r.f.every(f => cur[r.key + f] != null && cur[r.key + f] !== "")), far = done.lastIndexOf(true); let next = done.findIndex((d, i) => !d && i > far); if (next < 0) next = done.indexOf(false); if (cur.done === "yes") next = -1;
  document.querySelectorAll("[data-row]").forEach(e => { e.classList.toggle("done", done[+e.dataset.row]); e.classList.toggle("next", +e.dataset.row === next); });
  document.querySelectorAll("[data-after]").forEach(e => { const i = +e.dataset.after; e.classList.toggle("done", done[i] && (done[i + 1] || i < far)); });
  document.querySelectorAll("[data-block]").forEach(e => e.classList.toggle("done", rows.every((r, i) => r.b !== W.blocks[+e.dataset.block] || done[i])));
  document.querySelectorAll(".group").forEach(e => e.classList.toggle("done", [...e.querySelectorAll("[data-row]")].every(x => done[+x.dataset.row])));
  const said = P[0]?.vals.notes; $("lastnote").hidden = !said; $("lastnote").textContent = said ? "Your note from " + nice(P[0].date, { weekday: "short", month: "short", day: "numeric" }) + ": " + said : "";
  $("count").textContent = rows.filter(r => !skipped(cur, r) && r.f.every(f => cur[r.key + f] != null && cur[r.key + f] !== "")).length + " of " + rows.length + " sets logged" + (n => n ? ", " + n + " skipped" : "")(rows.filter(r => skipped(cur, r)).length) + (cur.cal ? ", " + cur.cal + " cal" : "");
  $("finish").textContent = cur.done === "yes" ? "Finished. Tap to reopen" : "Finish workout";
  eta();
  const S = [...P.slice(0, started ? 4 : 5).reverse(), ...(started ? [mine] : [])]; let b0;
  const line = (n, f, c = "") => `<tr class="${c}"><th>${esc(n)}</th>${S.map(h => `<td>${esc(f(h))}</td>`).join("")}</tr>`, hd = t => `<tr class="hd"><th colspan="${S.length + 1}">${esc(t)}</th></tr>`;
  $("empty").hidden = !!S.length;
  $("tbl").innerHTML = S.length ? line("Exercise", h => nice(h.date, { month: "short", day: "numeric" })) + rows.map(r => { const t = r.b !== b0 ? hd(r.b.t) : ""; b0 = r.b; return t + line(r.x.n + " - " + r.t, h => { const n = h.vals[r.key + "_n"]; return !text(h, r) ? "" : r.f.map(f => { const v = h.vals[r.key + f]; return v == null || v === "" ? "\u2013" : mk(h.vals, r, f, "_h") + v + mk(h.vals, r, f, "_w"); }).join(" / ") + (n && n !== planned(r) ? " \u00d7" + n : ""); }, r.alt ? "alt" : ""); }).join("") + (joints.length ? hd("Soreness, during then next morning") + joints.map(([k, n]) => line(n, h => (h.vals["during_" + k] ?? "–") + " / " + (h.vals["next_" + k] ?? "–"))).join("") : "") : "";
}

// Saving: everything goes on the phone at once, then to the sheet when there is a connection
function toRows(vals) {
  const out = [], add = (k, ex, set, target, side, unit) => { if (vals[k] != null && vals[k] !== "") out.push({ k, ex, set, target, side, v: vals[k], unit }); };
  rows.forEach(r => r.f.forEach(f => add(r.key + f, r.x.n, r.i + 1, r.t, f === "L" ? "Left" : f === "R" ? "Right" : "", UNIT[r.x.kind])));
  rows.forEach(r => add(r.key + "_n", r.x.n, r.i + 1, r.t, "", "reps done"));
  rows.forEach(r => r.x.side && r.f.forEach(f => { const s = f === "L" ? "Left" : "Right"; add(r.key + f + "_h", r.x.n, r.i + 1, r.t, s, "how hard"); add(r.key + f + "_w", r.x.n, r.i + 1, r.t, s, "next time"); }));
  rows.forEach(r => { add(r.key + "_h", r.x.n, r.i + 1, r.t, "", "how hard"); add(r.key + "_w", r.x.n, r.i + 1, r.t, "", "next time"); });
  joints.forEach(([k, n]) => { add("during_" + k, "Soreness: " + n, "", "During", "", "0-10"); add("next_" + k, "Soreness: " + n, "", "Next morning", "", "0-10"); });
  add("cal", "Workout calories", "", "", "", "cal"); add("notes", "Notes", "", "", "", ""); add("done", "Finished", "", "", "", "");
  const have = new Set(out.map(o => o.k)); Object.keys(vals).forEach(k => { if (!have.has(k)) add(k, "Earlier exercise", "", "", "", ""); }); // sets of an exercise the plan has since dropped stay in the log
  return out;
}
const counts = id => (data.schedule || []).some(s => s["Workout ID"] === id); // short extras that are not in the Schedule tab never count as the day's workout
function queue(id, vals) { vals = { ...vals }; pend[id] = { id, title: W.title, vals, done: vals.done === "yes" && counts(wid), rows: toRows(vals) }; put("pend", pend); clearTimeout(tm); tm = setTimeout(flush, 900); }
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
// The Schedule tab's Progress line: targets # days # other exercise # food
const num0 = v => v === "" || v == null ? null : +String(v).replace(/,/g, "");
function feed() {
  const [t = "", d = "", x = "", m = "", sc = ""] = ((data.schedule || []).find(s => s.Day === "Progress")?.Note || "").split("#"), list = z => z.split(";").filter(Boolean).map(l => l.split("|")), days = {};
  const [base, protein, stepGoal, goal, plan, eff, lower, rate, carbs, fat, baseSteps, perStep, fatGoal, waistGoal] = t.split("|").map(num0);
  list(d).forEach(f => days[f[0]] = { eaten: num0(f[1]), protein: num0(f[2]), final: num0(f[3]), sofar: num0(f[4]), earned: num0(f[5]) || 0, budget: num0(f[6]), weight: num0(f[7]), workout: f[8], partial: f[9] === "Partial", at: f[10] || "", slept: num0(f[11]), deep: num0(f[12]), rem: num0(f[13]), awake: num0(f[14]), fell: f[15] || "", woke: f[16] || "", bf: num0(f[17]), waist: num0(f[18]) });
  return { base, protein, stepGoal, goal, plan, eff: eff || .22, lower: lower || 1.33, rate: rate || 1.4, carbs, fat, baseSteps, perStep, fatGoal, waistGoal, scans: list(sc).map(f => ({ k: f[0], bf: num0(f[1]), fat: num0(f[2]), lean: num0(f[3]) })).filter(z => z.bf != null).sort((p, q) => p.k < q.k ? -1 : 1), days, other: list(x), food: list(m).map(f => ({ date: f[0], meal: f[1], n: f[2], v: f.slice(3, 7).map(z => num0(z) || 0) })) };
}
// Calories for this workout: weight times distance for the load and for the body, over muscle efficiency, plus lowering, holds and recovery
const CORD = { Purple: 7, Yellow: 10, Red: 15 };
function credit() {
  const F = feed(), bw = Object.entries(F.days).filter(([, d]) => d.weight).sort().at(-1)?.[1].weight || 200; let joules = 0, secs = 0, bike = 0;
  rows.forEach(r => {
    if (skipped(cur, r)) return;
    if (r.x.kind === "bike") { bike += (cur[r.key] || 0) * .8; return; } // the machine counts what sitting still burns too, and that is already in the base
    const [lx, lt, bs, bt] = r.x.mv, hold = /^(\d+) sec/.exec(r.t); let any = false;
    r.f.forEach(f => {
      const v = cur[r.key + f]; if (v == null || v === "" || v === SKIP) return; any = true;
      const reps = hold ? 0 : (r.x.kind === "reps" ? v : cur[r.key + "_n"] ?? (parseInt(r.t) || 0)) * (/each way/.test(r.t) ? 2 : 1), load = r.x.kind === "cord" ? CORD[v] || 0 : typeof v === "number" && UNIT[r.x.kind] === "lb" ? v : 0;
      joules += reps * 9.81 * .4536 * .0254 * (load * lx * lt + bw * bs * bt);
      secs += hold ? (r.x.kind === "seconds" ? v : +hold[1]) : reps * 4;
    });
    if (any) secs += +r.rest || 0;
  });
  return Math.round(joules / 4184 / F.eff * F.lower + secs / 60 * F.rate + bike);
}
const change = () => { assign(cur, "cal", credit() || null);  queue(wid + "_" + today, cur); put("at", cur.done ? null : { id: wid, t: Date.now() }); paint(); };
const num = v => v === "" ? null : isNaN(v) ? v : +v, assign = (o, k, v) => { if (v == null || v === "") delete o[k]; else o[k] = v; };
// Our own picker: the phone's pop-up list only takes a tap right on its dot. Taps pass through the select (CSS) to what holds it; keyboards and screen readers still use the select itself
let picking = null;
// Long lists open on a few choices either side of where he is now: today's number, else the suggestion, else last time, else the plan. All shows the rest.
// The middle comes from his own log, so the range moves as he does
const NEAR = 4, setOf = el => el.dataset.k && rows.find(r => [r.key + "_n", ...r.f.map(f => r.key + f)].includes(el.dataset.k));
const asNum = v => v == null || v === "" || !isFinite(v) ? null : +v;
function center(el) {
  const r = setOf(el); if (!r) return null; const k = el.dataset.k, h = document.querySelector(`[data-last="${CSS.escape(r.key + r.f[0])}"]`)?._h;
  return asNum(el.value) ?? asNum(el.dataset.rec) ?? asNum(h?.vals[k]) ?? (k.endsWith("_n") || ["reps", "seconds"].includes(r.x.kind) ? asNum(parseInt(r.t)) : r.x.kind === "bike" ? 50 : 10);
}
function around(el, full) {
  const r = setOf(el), c = r && center(el); if (c == null || full.length <= NEAR * 2 + 2 || full.some(o => asNum(o.value) == null)) return null;
  const L = r.x.kind === "machine" && !el.dataset.k.endsWith("_n") ? full.filter(o => o.value % 10 === 0 || +o.value === c) : full; // his machine's plates are 10 lb
  const at = L.reduce((q, o, i) => Math.abs(o.value - c) < Math.abs(L[q].value - c) ? i : q, 0);
  return L.slice(Math.max(0, at - NEAR), at + NEAR + 1);
}
document.addEventListener("click", e => {
  if (!(e.target instanceof Element) || e.target.closest("dialog")) return;
  const el = [...e.target.querySelectorAll("select")].find(x => { const b = x.getBoundingClientRect(); return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom; });
  if (!el || el.disabled) return;
  e.preventDefault(); openPicker(el);
});
function openPicker(el, all) {
  picking = el; const O = [...el.options], full = O.filter(o => o.value !== "" && o.value !== SKIP), skip = O.find(o => o.value === SKIP), short = full.every(o => o.text.length < 4), none = O.find(o => o.value === "");
  $("pickerT").textContent = el.getAttribute("aria-label") || el.closest("label")?.firstChild.textContent || "Choose";
  $("pickerO").className = short ? "nums" : "words";
  const near = all ? null : around(el, full);
  $("pickerO").innerHTML = (near || full).map(o => `<button type="button" data-v="${esc(o.value)}" aria-pressed="${o.selected}">${esc(o.dataset.t || o.text)}</button>`).join("") + (near ? '<button type="button" id="pickerAll">All</button>' : "");
  $("pickerS").hidden = !skip; $("pickerS").setAttribute("aria-pressed", !!skip?.selected);
  $("pickerC").hidden = !none || el.value === "" || el.id === "pick";
  const rec = none ? [...$("pickerO").children].find(b => el.value === "" && b.dataset.v === el.dataset.rec) : null; if (rec) rec.classList.add("rec");
  if (!$("picker").open) $("picker").showModal(); const mid = String(center(el) ?? ""), on = $("pickerO").querySelector("[aria-pressed=true],.rec") || [...$("pickerO").children].find(b => mid && b.dataset.v === mid); $("pickerO").scrollTop = on ? on.offsetTop - $("pickerO").offsetTop - 120 : 0;
}
const choose = v => { let el = picking; $("picker").close(); if (el && !el.isConnected) el = el.dataset.k ? document.querySelector(`[data-k="${CSS.escape(el.dataset.k)}"]`) : $(el.id); if (el) { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); } picking = null; };
$("picker").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (e.target.id === "pickerAll") openPicker(picking, true); else if (b) choose(b.dataset.v); else if (e.target.id === "pickerS") choose(SKIP); else if (e.target.id === "pickerC") choose(""); else if (e.target.id === "picker" || e.target.id === "pickerX") $("picker").close(); });
$("blocks").addEventListener("change", e => { const k = e.target.dataset.k; if (k) { assign(cur, k, num(e.target.value)); const r = rows.find(r => r.x.side && r.f.some(f => r.key + f === k)); if (r && cur[k] === SKIP) r.f.forEach(f => cur[r.key + f] ??= SKIP); change(); } });
$("blocks").addEventListener("click", e => { const h = e.target.closest("[data-how]"); if (!h) return; const p = $(h.dataset.how); p.hidden = !p.hidden; h.setAttribute("aria-expanded", !p.hidden); });
$("blocks").addEventListener("click", e => { const b = e.target.closest(".last"); if (!b?._h) return; assign(cur, b.dataset.last, b._h.vals[b.dataset.last]); change(); });
$("upnext").onclick = () => { show(sched()["Workout ID"]); tab("today"); };
let marking = null;
const markPaint = () => { $("mark").querySelectorAll("[data-m]").forEach(b => b.setAttribute("aria-pressed", String((cur[marking + b.dataset.m] || "") === b.dataset.v))); };
$("blocks").addEventListener("click", e => { const b = e.target.closest("[data-mark]"); if (!b) return; marking = b.dataset.mark; const [r, f] = whose_(marking); $("markT").textContent = r.x.n + ", set " + (r.i + 1) + (f ? ", " + SIDE(f) : "");
  if (f) ["_h", "_w"].forEach(s => { const v = cur[r.key + s]; if (v) { r.f.forEach(q => cur[r.key + q + s] ??= v); assign(cur, r.key + s, null); change(); } }); // split an early mark that covered both sides
  markPaint(); $("mark").showModal(); });
$("mark").addEventListener("click", e => { const b = e.target.closest("[data-m]"); if (b) { assign(cur, marking + b.dataset.m, b.dataset.v); change(); markPaint(); } else if (e.target.id === "mark" || e.target.id === "markX") $("mark").close(); });
$("pain").addEventListener("change", e => { assign(cur, "during_" + e.target.dataset.j, num(e.target.value)); change(); });
$("notes").addEventListener("input", e => { if (e.target._for !== wid + "_" + today) return; assign(cur, "notes", e.target.value); change(); });
$("finish").onclick = () => { assign(cur, "done", cur.done === "yes" ? null : "yes"); change(); if (cur.done) tab("sheet"); };
$("ndsave").onclick = () => {
  const m = morning(); if (!m) return askMorning(); const v = { ...m.vals }, rs = [...(pend[m.id]?.rows || Object.keys(v).filter(k => v[k] != null && v[k] !== "").map(k => ({ k, ex: "Earlier exercise", set: "", target: "", side: "", v: v[k], unit: "" })))]; let any = 0;
  $("ndpain").querySelectorAll("select").forEach(s => { if (s.value === "") return; const k = "next_" + s.dataset.j; v[k] = +s.value; rs.push({ k, ex: "Soreness: " + m.w.joints.find(j => j[0] === s.dataset.j)[1], set: "", target: "Next morning", side: "", v: v[k], unit: "0-10" }); any = 1; });
  if (!any) return say("Pick at least one number first."); say(""); pend[m.id] = { id: m.id, title: m.w.title, vals: v, done: v.done === "yes" && counts(m.w.id), rows: rs }; put("pend", pend); clearTimeout(tm); tm = setTimeout(flush, 900); if (W) paint(); askMorning();
};
$("ndskip").onclick = () => { const m = morning(); if (m) put("ndskip", m.id); askMorning(); };
const TABS = { today: "tabToday", prog: "tabProg", sheet: "tabSheet" };
const tab = v => { view = v; for (const [k, b] of Object.entries(TABS)) { $(k).hidden = k !== v; $(b).setAttribute("aria-pressed", k === v); } $("dock").hidden = v !== "today" || !W; $("pick").hidden = v === "prog"; head(); if (v === "prog") progress(); scrollTo(0, 0); awake(); };
for (const [k, b] of Object.entries(TABS)) $(b).onclick = () => { tab(k); if (k === "prog") wake(); };

let mealDay = null, movesOpen = false; const openMeals = new Set();
// Sleep: each stage as a share of the time asleep, awake as a share of the whole night. Bands: hours, REM and awake follow the National Sleep Foundation; deep is the usual span around age 50; light is what those two leave
const BANDS = [["Deep", 10, 20], ["REM", 21, 30], ["Light", 50, 70], ["Awake", 0, 15]];
const mins = t => { const [x, y] = t.split(":").map(Number); return x * 60 + y; }, clock = t => { const [x, y] = t.split(":").map(Number); return `${(x + 11) % 12 + 1}:${pad(y)} ${x < 12 ? "AM" : "PM"}`; };
const stages = w => { // minutes and percent per stage, or null when only the total is known
  if (w.deep == null || w.rem == null || w.awake == null) return null;
  const night = w.fell && w.woke ? (mins(w.woke) - mins(w.fell) + 1440) % 1440 : w.slept * 60 + w.awake, asleep = night - w.awake, m = [w.deep, w.rem, asleep - w.deep - w.rem, w.awake];
  return m.map((v, i) => ({ v: Math.round(v), pc: v / (i === 3 ? night : asleep) * 100 }));
};
function sleepCard(days, nights7) {
  const all = Object.entries(days).filter(([, w]) => w.slept).sort((p, q) => p[0] < q[0] ? -1 : 1).map(([k, w]) => ({ k, ...w })), last = all.at(-1);
  if (!last) return `<section class="card"><h2>Sleep</h2><p>Wear your watch to bed and last night shows up here.</p></section>`;
  const wk = all.filter(w => nights7.includes(w.k)), mean = L => L.reduce((q, v) => q + v, 0) / L.length, hrs = v => v < 6.95 ? ["Low", "neg"] : v > 9.05 ? ["High", ""] : ["Good", "good"], hm = v => v < 60 ? v + " min" : Math.floor(v / 60) + " h " + v % 60 + " min";
  const S = stages(last), W = wk.map(stages).filter(Boolean), grade = (i, v) => { const x = Math.round(v), [, lo, hi] = BANDS[i]; return x < lo ? ["Low", i === 2 ? "" : "neg"] : x > hi ? (i === 0 ? ["Good", "good"] : ["High", i === 3 ? "neg" : ""]) : ["Good", "good"]; };
  const [g, gt] = hrs(last.slept), av = wk.length ? mean(wk.map(w => w.slept)) : null, dayName = nice(last.k, { weekday: "short", month: "short", day: "numeric" });
  return `<section class="card" id="sleep"><h2>Sleep</h2><p class="huge ${gt}">${last.slept.toFixed(1)}<span>hours ${last.k === today ? "last night" : "the night before " + dayName}</span></p>
<div class="eq"><div><b class="${gt}">${g}</b><span>7 to 9 hours is good</span></div><div><b class="${av == null || wk.length < 2 ? "" : hrs(av)[1]}">${wk.length < 2 ? "–" : av.toFixed(1)}</b><span>${wk.length < 2 ? "no average yet" : `average, last ${wk.length} nights`}</span></div></div>
${S ? `<div class="stages">${BANDS.map(([n, lo, hi], i) => { const [w, t] = grade(i, S[i].pc), max = [40, 50, 100, 30][i], x = v => Math.min(100, v / max * 100).toFixed(1); return `<div class="stage"><b>${n}</b><span>${hm(S[i].v)}, ${Math.round(S[i].pc)}%</span><strong class="${t}">${w}</strong><div class="bar band" role="img" aria-label="${n} ${Math.round(S[i].pc)}%, good is ${lo ? lo + " to " + hi : "under " + hi}%"><em style="left:${x(lo)}%;width:${(x(hi) - x(lo)).toFixed(1)}%"></em><u style="left:${x(S[i].pc)}%"></u></div><small>Good is ${lo ? lo + " to " + hi : "under " + hi}%${W.length > 1 ? `. Your average is ${Math.round(mean(W.map(z => z[i].pc)))}%` : ""}</small></div>`; }).join("")}</div>` : `<p>The watch total came through, but not the stages for this night.</p>`}
${wk.length > 1 ? `<div class="days">${nights7.map(k => { const w = days[k] || {}; return `<span>${nice(k, { weekday: "short" })}</span><div class="bar${w.slept && w.slept < 6.95 ? " over" : ""}"><i style="width:${Math.min(100, (w.slept || 0) / 10 * 100).toFixed(1)}%"></i><u style="left:70%"></u></div><span class="num">${w.slept ? w.slept.toFixed(1) + " h" : ""}</span>`; }).join("")}</div><p class="key">Each night is on the day you woke up. The line is 7 hours.</p>` : ""}
<p class="key">${last.fell && last.woke ? `Asleep ${clock(last.fell)} to ${clock(last.woke)}. ` : ""}${S ? "The shaded part of each bar is the good range, and the line is you. A watch only estimates stages, so go by the averages." : ""}</p></section>`;
}
// Body: fat and muscle, not just weight. Scale readings wobble with water, so each number is a 7-day average, set against about 4 weeks earlier (or the first week)
const BACK = (k, n) => { const [y, m, d] = k.split("-").map(Number); return dayKey(new Date(y, m - 1, d - n)); };
// Best set of each weighted exercise as a one-rep max, so more weight or more reps both count
function lifts() {
  const all = build(data.plan || []), by = {};
  Object.entries(merged()).forEach(([id, v]) => {
    const w = all[id.slice(0, -11)], k = id.slice(-10); if (!w || k > today) return;
    w.blocks.forEach(b => b.x.forEach(x => {
      if (UNIT[x.kind] !== "lb") return;
      const best = (x.side ? ["L", "R"] : [""]).map(f => Math.max(0, ...x.sets.map((t, i) => { const lb = v[x.id + "_" + (i + 1) + f], n = /sec/.test(t) ? 0 : +(v[x.id + "_" + (i + 1) + "_n"] || parseInt(t) || 0); return typeof lb === "number" ? lb * (1 + n / 30) : 0; }))).filter(z => z > 0);
      if (best.length) (by[w.id + "|" + x.id] ||= []).push({ k, v: best.reduce((q, z) => q + z, 0) / best.length });
    }));
  });
  const L = Object.values(by).map(z => z.sort((p, q) => p.k < q.k ? -1 : 1)), ch = L.filter(z => z.length > 1).map(z => { const last = z.at(-1), ref = z.filter(o => o.k >= BACK(last.k, 35)).find(o => o !== last) || z[0]; return (last.v / ref.v - 1) * 100; });
  return { any: L.length, n: ch.length, up: ch.filter(c => c > 1).length, pct: ch.length ? ch.reduce((q, c) => q + c, 0) / ch.length : null };
}
function bodyCard(F) {
  const D = Object.entries(F.days).sort((p, q) => p[0] < q[0] ? -1 : 1).map(([k, w]) => ({ k, ...w })), W = D.filter(w => w.weight && w.bf), first = W[0]?.k, last = W.at(-1), span = first ? Math.round((new Date(today) - new Date(first)) / 864e5) : 0;
  const mean = (L, f) => L.reduce((q, w) => q + f(w), 0) / L.length, fatOf = w => w.weight * w.bf / 100, win = (from, to) => W.filter(w => w.k > from && w.k <= to);
  const now = last ? win(BACK(last.k, 7), last.k) : [], four = win(BACK(today, 35), BACK(today, 21)), ref = four.length ? four : first ? win(BACK(first, 1), BACK(first, -6)) : [], ready = span >= 14 && ref.length && ref.at(-1).k < now[0]?.k, since = four.length ? "in 4 weeks" : first ? "since " + nice(first, { month: "short", day: "numeric" }) : "";
  const delta = (f, u, dp = 1) => { if (!ready) return null; const v = mean(now, f) - mean(ref, f); return { v, t: Math.abs(v) < .05 ? "No change " + since : `${v < 0 ? "Down" : "Up"} ${Math.abs(v).toFixed(dp)}${u} ${since}` }; };
  const bf = now.length ? mean(now, w => w.bf) : null, fat = now.length ? mean(now, fatOf) : null, wt = now.length ? mean(now, w => w.weight) : null, lean = wt - fat, dBf = delta(w => w.bf, " points"), dFat = delta(fatOf, " lb"), dLean = delta(w => w.weight - fatOf(w), " lb"), dWt = delta(w => w.weight, " lb");
  // Waist, measured on Tuesdays
  const M = D.filter(w => w.waist), m1 = M.at(-1), old = m1 && (M.filter(w => w.k <= BACK(m1.k, 14) && w.k >= BACK(m1.k, 35))[0] || (M[0].k <= BACK(m1.k, 14) ? M[0] : null)), dM = old ? m1.waist - old.waist : null, dow = new Date(today + "T12:00").getDay(), tue = (9 - dow) % 7, due = !m1 || m1.k < BACK(today, 5);
  const S = lifts(), full = D.filter(w => w.k < today && w.k >= BACK(today, 7) && w.eaten && !w.partial), hit = full.filter(w => w.protein >= F.protein).length, scan = F.scans.at(-1), scan0 = F.scans[0];
  const when = dow === 2 ? "Measure this morning, before eating" : tue === 1 ? "Measure tomorrow morning, before eating" : "Measure " + nice(BACK(today, -tue), { weekday: "long", month: "short", day: "numeric" });
  // What it adds up to
  const down = (dM != null && dM <= -.25) || (dM == null || dM < .25) && dFat && dFat.v <= -1, up = (dM != null && dM >= .5) || (dM == null || dM > -.25) && dFat && dFat.v >= 1.5, str = S.n >= 3 ? S.pct : null;
  const say = !first ? ["Starts with your first weigh-in.", ""] : !ready && dM == null ? [`Building your starting point. First read around ${nice(BACK(first, -14), { month: "short", day: "numeric" })}.`, ""] : down ? (str == null ? ["Losing fat. Log more workouts to check muscle.", "good"] : str < -3 ? ["Losing fat, but strength is slipping. Eat a little more, protein first.", "neg"] : ["Losing fat, keeping muscle.", "good"]) : up ? ["Fat is creeping up. Check your weekly calories.", "neg"] : str > 3 ? ["Getting stronger while fat holds steady.", "good"] : ["Holding steady. If this lasts 3 to 4 weeks, trim calories slightly.", ""];
  const line = (n, v, note, c = "") => `<div class="body"><b>${n}</b><strong>${v}</strong><small class="${c}">${note}</small></div>`, tone = (d, good, t) => !d || Math.abs(d.v) < t ? "" : (d.v < 0) === good ? "good" : "neg";
  return `<section class="card" id="bodycard"><h2>Body</h2>${bf == null ? "" : `<p class="huge">${bf.toFixed(1)}%<span>body fat, goal ${F.fatGoal || 20}%</span></p>`}<p class="say ${say[1]}">${say[0]}</p>
${line("Waist", m1 ? m1.waist + " in" : "–", (m1 ? (dM == null ? "Starting point" : Math.abs(dM) < .05 ? "No change" : `${dM < 0 ? "Down" : "Up"} ${+Math.abs(dM).toFixed(2)} in since ${nice(old.k, { month: "short", day: "numeric" })}`) + `. Goal is under ${F.waistGoal || 37}` + (due ? ". " + when : "") : when), dM == null ? "" : dM <= -.25 ? "good" : dM >= .5 ? "neg" : "")}
${line("Fat", fat == null ? "–" : fat.toFixed(1) + " lb", dFat ? dFat.t : "This should go down", tone(dFat, true, 1))}
${line("Muscle and lean", fat == null ? "–" : lean.toFixed(1) + " lb", dLean ? dLean.t : "This should hold steady or go up", tone(dLean, false, 1.5))}
${line("Strength", S.pct == null ? "–" : (S.pct < 0 ? "−" : "+") + Math.abs(S.pct).toFixed(0) + "%", S.pct == null ? (S.any ? "Starting point saved. Compares after you repeat a workout" : "Starts with your first logged workout") : `${S.up} of ${S.n} lifts are up`, S.pct == null ? "" : S.pct > 1 ? "good" : S.pct < -3 ? "neg" : "")}
${line("Protein", full.length ? `${hit} of ${full.length}` : "–", full.length ? `Days at ${F.protein} g or more, last 7 days` : "Starts tomorrow", full.length && hit >= full.length * .7 ? "good" : "")}
${line("Weight", wt == null ? "–" : wt.toFixed(1) + " lb", dWt ? dWt.t : now.length > 1 ? `Average of ${now.length} weigh-ins this week` : now.length ? "One weigh-in so far" : "No weigh-ins yet")}
${line("DEXA scan", scan ? scan.bf + "%" : "–", scan ? `${nice(scan.k, { month: "short", day: "numeric" })}${scan.lean ? `, ${scan.lean} lb lean` : ""}${scan !== scan0 ? `. ${scan.bf <= scan0.bf ? "Down" : "Up"} ${Math.abs(scan.bf - scan0.bf).toFixed(1)} points since ${nice(scan0.k, { month: "short", day: "numeric" })}` : ""}` : "Optional. Your result goes here")}
<p class="key">${fat == null ? "" : `At ${F.fatGoal || 20}% with the muscle you have now, you'd weigh about ${Math.round(lean / (1 - (F.fatGoal || 20) / 100))} lb. `}Body fat, fat, lean and weight are 7-day averages, because the scale moves with water.</p></section>`;
}
// The morning after a workout, Progress asks how it feels. It asks about the latest one from the last two days, by name, until it is answered or skipped
function morning() {
  const all = build(data.plan || []), d0 = new Date(today + "T12:00"), from = dayKey(new Date(d0 - 2 * 864e5));
  return Object.entries(merged()).map(([id, vals]) => ({ id, vals, w: all[id.slice(0, -11)], date: id.slice(-10) })).filter(s => s.w?.joints.length && s.date < today && s.date >= from && (s.vals.done === "yes" || Object.keys(s.vals).some(k => ROW.test(k) && s.vals[k] !== SKIP)))
    .sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 1).find(s => !Object.keys(s.vals).some(k => k.startsWith("next_") && s.vals[k] != null && s.vals[k] !== "") && get("ndskip", "") !== s.id);
}
function askMorning() {
  const m = morning(), c = $("nextday"); c.hidden = !m; if (!m) return c._for = null; if (c._for === m.id) return; c._for = m.id;
  const ago = Math.round((new Date(today + "T12:00") - new Date(m.date + "T12:00")) / 864e5) === 1 ? "yesterday" : "on " + nice(m.date, { weekday: "long" });
  $("ndT").textContent = "How do you feel after " + (ago === "yesterday" ? "yesterday's" : nice(m.date, { weekday: "long" }) + "'s") + " workout?";
  $("ndwhen").textContent = m.w.title + ", done " + ago + ", " + nice(m.date, { month: "long", day: "numeric" }) + ". 0 is no soreness, 10 is the worst.";
  $("ndpain").innerHTML = painHTML("next", m.w.joints);
}
function progress() {
  askMorning();
  const up = sched(); $("upnext").hidden = !up.Title; $("upnext").innerHTML = up.Title ? `${up.open ? "Workout in progress" : "Next workout"}<b>${esc(up.Title)}</b>${[up.Note, up.last && !up.open ? "last done " + nice(up.last, { weekday: "short", month: "short", day: "numeric" }) : ""].filter(Boolean).map(esc).join(", ")}` : "";
  const F = feed(), { base, protein, stepGoal, goal, plan, days } = F, cal = v => Math.round(Math.abs(v)).toLocaleString("en-US"), // Every calorie number is measured against the budget: a plain number is over, one in parentheses is under. Movement is the exception, a plus, because it is a bonus
    vs = v => Math.round(v) < 0 ? `(${cal(v)})` : cal(v), extra = v => "+" + cal(v), tone = v => Math.round(v) > 0 ? "neg" : Math.round(v) < 0 ? "good" : "", word = v => Math.round(v) > 0 ? "over" : Math.round(v) < 0 ? "under" : "right on budget";
  if (base == null || isNaN(base)) return $("cards").innerHTML = `<section class="card"><p>Progress shows up here after your log next loads.</p></section>`;
  const [y, m, dd] = today.split("-").map(Number), sun = new Date(y, m - 1, dd - new Date(y, m - 1, dd).getDay()), short = k => nice(k, { weekday: "short" });
  const week = Array.from({ length: 7 }, (_, i) => { const k = dayKey(new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + i)); return { k, ...(days[k] || {}) }; });
  const now = days[today] || {}, titles = build(data.plan || []), moves = [];
  // Activity only ever adds, so the calories left are always safe to plan around
  const steps = now.final ?? now.sofar;
  if (steps) {
    const [hh, mm] = now.at.split(":").map(Number), timed = now.final == null && now.at !== "" && !isNaN(hh);
    moves.push([`${steps.toLocaleString("en-US")} steps`, Math.max(0, steps - (F.baseSteps || 0)) * F.perStep, timed ? `As of ${(hh + 11) % 12 + 1}:${pad(mm || 0)}${hh < 12 ? " AM" : " PM"}` : "As of your last update"]);
  }
  Object.entries(merged()).filter(([id, v]) => id.endsWith("_" + today) && v.cal).forEach(([id, v]) => moves.push([titles[id.slice(0, -11)]?.title || "Workout", v.cal, v.done === "yes" ? "Finished" : "In progress"]));
  F.other.filter(f => f[0] === today && +f[3]).forEach(f => moves.push([f[1], +f[3], f[2] + " min"]));
  const bonus = Math.round(moves.reduce((q, z) => q + z[1], 0)), eaten = now.eaten || 0, food = base - eaten, left = food + bonus, top = Math.max(base, base + bonus, eaten), pc = v => (Math.max(0, v) / top * 100).toFixed(1) + "%";
  const bar = (v, max, over) => `<div class="bar${over ? " over" : ""}"><i style="width:${Math.min(100, Math.max(0, v / max * 100)).toFixed(1)}%"></i></div>`;
  const full = week.filter(w => w.k < today && w.eaten && !w.partial), past = full.reduce((q, w) => q + w.eaten - w.budget, 0), counts = !!eaten && !now.partial, total = past + (counts ? -left : 0), n = full.length + counts, wtop = Math.max(...week.map(w => Math.max(w.eaten || 0, w.budget || base)));
  const did = week.filter(w => w.workout), st = week.filter(w => w.final && w.k < today), avg = st.length ? Math.round(st.reduce((q, w) => q + w.final, 0) / st.length) : null, other = F.other.filter(f => f[0] >= week[0].k && f[0] <= week[6].k);
  const add = L => L.reduce((q, z) => q.map((v, i) => v + z.v[i]), [0, 0, 0, 0]), T = add(F.food.filter(f => f.date === today)), macro = (n, v, max) => `<div><b>${n}</b><span>${Math.round(v)} of ${max} g</span>${bar(v, max)}</div>`;
  // Meals, one day at a time
  const list = [...new Set([...F.food.map(f => f.date), today])].sort(); if (!list.includes(mealDay)) mealDay = today;
  const at = list.indexOf(mealDay), L = F.food.filter(f => f.date === mealDay), order = ["Breakfast", "Lunch", "Dinner", "Snack"], names = [...new Set(L.map(f => f.meal))].sort((p, q) => (order.indexOf(p) + 9) % 9 - (order.indexOf(q) + 9) % 9), tr = (n, v, c) => `<tr class="${c}"><th>${esc(n)}</th>${v.map(z => `<td>${Math.round(z).toLocaleString("en-US")}</td>`).join("")}</tr>`;
  $("cards").innerHTML = `<section class="card"><h2>Today</h2><p class="huge ${tone(-left)}">${vs(-left)}<span>calories ${word(-left)}</span></p>
<div class="eq"><div><b class="${tone(-food)}">${vs(-food)}</b><span>${word(-food)} before exercise</span></div><button id="moves" class="plus" aria-expanded="${movesOpen}" aria-controls="movelist"><b>${extra(bonus)}</b><span>from movement</span></button></div>
<div id="movelist"${movesOpen ? "" : " hidden"}>${moves.map(z => `<div class="move"><span>${esc(z[0])}<small>${esc(z[2])}</small></span><b>${extra(z[1])}</b></div>`).join("") || `<p>No steps or exercise logged yet today.</p>`}</div>
<div class="bar tall${left < 0 ? " over" : ""}"><em class="${bonus < 0 ? "lost" : ""}" style="left:${pc(Math.min(base, base + bonus))};width:${pc(Math.abs(bonus))}"></em><i style="width:${pc(eaten)}"></i>${left < 0 ? `<u style="left:${pc(base + bonus)}"></u>` : ""}</div><p class="key">${left > 0 ? `You have ${cal(left)} left to eat. ` : ""}Solid is the ${cal(eaten)} you've eaten. ${left < 0 ? `The line is your ${cal(base + bonus)} budget, movement included.` : bonus ? `The striped end is ${bonus < 0 ? "what low movement takes away" : "your movement bonus"}.` : `The full bar is your ${cal(base)} budget.`}</p>
<div class="macros">${macro("Protein", T[1], protein)}${macro("Carbs", T[2], F.carbs)}${macro("Fat", T[3], F.fat)}</div>${now.partial ? `<p class="key">Today is marked partly logged, so it won't count toward the week.</p>` : ""}</section>
<section class="card"><h2>Calories this week</h2>${n ? `<p class="huge ${tone(total)}">${vs(total)}<span>${word(total)} so far</span></p>` : `<p>Your running total starts when you log food.</p>`}
<div class="eq"><div><b class="${tone(past)}">${full.length ? vs(past) : "–"}</b><span>${full.length ? `${word(past)}, ${full.length === 1 ? "1 earlier day" : full.length + " earlier days"}` : "no earlier days yet"}</span></div><div><b class="${counts ? tone(-left) : ""}">${counts ? vs(-left) : "–"}</b><span>${counts ? word(-left) + " today" : now.partial ? "today, partly logged" : "today, no food yet"}</span></div></div>
<div class="days">${week.map(w => { const b = w.k === today ? base + bonus : w.budget || base, o = w.eaten ? w.eaten - b : 0; return `<span>${short(w.k)}</span><div class="bar${o > 0 ? " over" : ""}${w.partial ? " part" : ""}"><i style="width:${((w.eaten || 0) / wtop * 100).toFixed(1)}%"></i><u style="left:${Math.min(100, b / wtop * 100).toFixed(1)}%"></u></div><span class="num">${!w.eaten ? "" : w.partial ? "partial" : vs(o) + " " + (Math.round(o) ? word(o) : "even")}</span>`; }).join("")}</div><p class="key">Parentheses mean under budget. The line on each bar is that day's budget.</p></section>
${bodyCard(F)}
<section class="card"><div class="dayhead"><button id="mealPrev" aria-label="Earlier day" ${at ? "" : "disabled"}>‹</button><h2>Meals ${mealDay === today ? "today" : nice(mealDay, { weekday: "short", month: "short", day: "numeric" })}</h2><button id="mealNext" aria-label="Later day" ${at < list.length - 1 ? "" : "disabled"}>›</button></div>
${L.length ? `<table class="meals"><thead><tr><th></th><td>Cal</td><td>Protein</td><td>Carbs</td><td>Fat</td></tr></thead><tbody>${names.map(n => { const Z = L.filter(f => f.meal === n); const id = mealDay + "|" + n, on = openMeals.has(id), most = [0, 1, 2, 3].map(i => Z.length > 1 ? Math.max(...Z.map(f => f.v[i])) : 0); // biggest source in each column is bold
    return `<tr class="meal"><th><button data-meal="${esc(id)}" aria-expanded="${on}">${esc(n)}</button></th>${add(Z).map(v => `<td>${Math.round(v).toLocaleString("en-US")}</td>`).join("")}</tr>` + (on ? [...Z].sort((p, q) => q.v[0] - p.v[0]).map(f => `<tr><th>${esc(f.n)}</th>${f.v.map((v, i) => `<td${v && v === most[i] ? ' class="top"' : ""}>${Math.round(v).toLocaleString("en-US")}</td>`).join("")}</tr>`).join("") : ""); }).join("")}${tr("Day total", add(L), "total")}</tbody></table><p class="key">Tap a meal to see what's in it. The biggest number in each column is bold.</p>` : `<p>Nothing logged yet.</p>`}</section>
<section class="card"><h2>Exercise this week</h2><p class="huge">${did.length}<span>of ${plan} strength workouts</span></p>${bar(did.length, plan)}${did.map(w => `<p>${short(w.k)}: ${esc(w.workout)}</p>`).join("")}${other.map(f => `<p>${short(f[0])}: ${esc(f[1])}, ${esc(f[2])} min${+f[3] ? ", " + cal(+f[3]) + " calories" : ""}</p>`).join("")}<p><b>Average steps:</b> ${avg == null ? "starts tomorrow" : avg.toLocaleString("en-US") + " of " + stepGoal.toLocaleString("en-US")}</p></section>
${sleepCard(days, Array.from({ length: 7 }, (_, i) => dayKey(new Date(y, m - 1, dd - 6 + i))))}`;
  $("prog").querySelectorAll("[data-meal]").forEach(b => b.onclick = () => { const id = b.dataset.meal; openMeals.has(id) ? openMeals.delete(id) : openMeals.add(id); progress(); [...$("prog").querySelectorAll("[data-meal]")].find(z => z.dataset.meal === id)?.focus({ preventScroll: true }); });
  $("moves").onclick = () => { movesOpen = !movesOpen; $("moves").setAttribute("aria-expanded", movesOpen); $("movelist").hidden = !movesOpen; };
  $("mealPrev").onclick = () => { mealDay = list[at - 1]; progress(); }; $("mealNext").onclick = () => { mealDay = list[at + 1]; progress(); };
}
$("pick").onchange = e => show(e.target.value);
let end = 0, iv; const tick = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); $("clock").textContent = s ? Math.floor(s / 60) + ":" + pad(s % 60) : "Time's up"; $("clock").classList.toggle("up", !s); if (!s) { clearInterval(iv); try { navigator.vibrate?.([300, 120, 300]); } catch {} } };
// Timer sounds are short sound clips made here, played like any other media on the phone. A blip at the start, then three short beeps and a long one that ends the timer
const VERSION = "50";
function clip(len, parts) { // parts: [start, length, pitch] in seconds
  const R = 8000, n = Math.round(len * R), b = new DataView(new ArrayBuffer(44 + n * 2)), put4 = (at, w) => [...w].forEach((c, k) => b.setUint8(at + k, c.charCodeAt(0)));
  put4(0, "RIFF"); b.setUint32(4, 36 + n * 2, true); put4(8, "WAVEfmt "); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, R, true); b.setUint32(28, R * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put4(36, "data"); b.setUint32(40, n * 2, true);
  for (let k = 0; k < n; k++) b.setInt16(44 + k * 2, k % 80 < 40 ? 6 : -6, true); // far too quiet to hear
  for (const [at, l, hz] of parts) for (let k = 0, m = Math.round(l * R); k < m; k++) { const fade = Math.min(1, k / 200, (m - k) / 200); b.setInt16(44 + (Math.round(at * R) + k) * 2, (Math.sin(2 * Math.PI * hz * k / R) >= 0 ? 1 : -1) * 22000 * fade, true); }
  const a = new Audio(URL.createObjectURL(new Blob([b.buffer], { type: "audio/wav" }))); a.preload = "auto"; return a;
}
// The whole timer is one sound track: a blip, near silence, then the beeps. A phone keeps a page running in the background only while it plays sound,
// so this is what lets the beeps come on time when he is in another app. The phone shows it as a media notification, and pause and play there work the timer
let track = null, test = null, lock = null;
const BEEPS = [[0, .2, 880], [1, .2, 880], [2, .2, 880], [3, 1, 1320]], LEAD = 3;
const drop = () => { if (!track) return; const a = track; track = null; a.pause(); URL.revokeObjectURL(a.src); a.removeAttribute("src"); };
function beeps(s, hello) {
  drop(); const M = navigator.mediaSession; if (!s) { if (M && !held) M.playbackState = "none"; return; }
  try {
    const a = track = clip(s + 1.1, [...(hello && s > LEAD + .5 ? [[.02, .2, 660]] : []), ...BEEPS.map(([at, l, hz]) => [at + s - LEAD, l, hz]).filter(p => p[0] >= 0)]);
    a.onended = () => { if (track === a) { drop(); if (M) M.playbackState = "none"; } };
    if (M) { M.metadata = new MediaMetadata({ title: from?.classList.contains("rest") ? "Rest timer" : "Hold timer", artist: "Fuel + Move" }); for (const [k, f] of [["pause", () => pause()], ["play", () => { if (held) run(held / 1000); }]]) try { M.setActionHandler(k, f); } catch {} }
    a.play().catch(() => {});
  } catch {}
}
$("ver").textContent = "Version " + VERSION;
$("sound").onclick = async () => { const say_ = m => $("soundsay").textContent = m; if (left() && !held) return say_("A timer is running. Try this when it ends."); try { test ||= clip(4.1, BEEPS); test.currentTime = 0; await test.play(); say_("Playing now. If you hear nothing, turn up Media volume on this phone."); } catch (e) { say_("This phone blocked the sound (" + e.name + "). Tell Claude what this says."); } };
// The screen stays on while the Workout tab is showing, until 20 minutes pass with no touch and no timer
let touched = Date.now(), asking = false;
const awake = async () => {
  const want = view === "today" && W && !document.hidden && !$("app").hidden && (left() || Date.now() - touched < 12e5);
  if (!want) { lock?.release().catch(() => {}); lock = null; return; }
  if (asking || lock && !lock.released) return;
  asking = true; try { lock = await navigator.wakeLock?.request("screen"); } catch {} asking = false;
};
document.addEventListener("pointerdown", () => { touched = Date.now(); awake(); }, true); document.addEventListener("visibilitychange", () => { awake(); const ms = end - Date.now(); if (!document.hidden && !held && ms > 300 && (!track || track.paused || Math.abs(track.duration - 1.1 - track.currentTime - ms / 1000) > .7)) beeps(ms / 1000); }); setInterval(awake, 3e4);
// Time left: each open set costs its work plus the rest before it, scaled by how fast the sets logged today really went
const work = r => { const m = /^(\d+) (sec|min)/.exec(r.t), n = parseInt(r.t) || 0; return (m ? m[1] * (m[2] === "min" ? 60 : 1) : n * (/each way/.test(r.t) ? 5 : 3.5)) * r.f.length + 12; };
const cost = i => work(rows[i]) + (i ? +rows[i - 1].rest || 0 : 0), logged = r => r.f.every(f => cur[r.key + f] != null && cur[r.key + f] !== "");
function eta() {
  const e = $("eta"); e.hidden = !W || !cur; if (e.hidden) return;
  const id = wid + "_" + today, all = get("pace", {}), old = all[id], now = Date.now(), on = rows.map(logged), keys = rows.filter((r, i) => on[i]).map(r => r.key);
  let p = old || { n: keys, t: 0, real: 0, est: 0 }; const fresh_ = rows.map((r, i) => i).filter(i => on[i] && !p.n.includes(rows[i].key)), did = fresh_.filter(i => !skipped(cur, rows[i]));
  if (did.length) { // a long break or a batch typed in afterward counts at most double or half
    const est = did.reduce((q, i) => q + cost(i), 0); if (p.t) { p.real += Math.min(est * 2, Math.max(est / 2, (now - p.t) / 1000)); p.est += est; } p.t = now;
  }
  if (!old && keys.length || keys.length !== p.n.length || fresh_.length) { p.n = keys; put("pace", { ...Object.fromEntries(Object.entries(all).filter(([k]) => k.endsWith(today))), [id]: p }); }
  const pace = Math.min(1.6, Math.max(.7, (p.real + 900) / (p.est + 900))), open = rows.map((r, i) => i).filter(i => !on[i]);
  let s = open.reduce((q, i) => q + cost(i), 0) * pace; if (p.t && open.length) s -= Math.min((now - p.t) / 1000, cost(open[0]) * pace);
  const over = cur.done === "yes" || !open.length, m = Math.max(1, Math.round(s / 60)), d = new Date(now + s * 1000);
  $("etaL").textContent = cur.done === "yes" ? "Workout finished" : over ? "All sets logged" : `About ${m} min left`; $("etaD").textContent = over ? "" : `Done around ${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`;
}
setInterval(() => { if (view === "today" && !document.hidden) eta(); }, 5e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden && view === "today") eta(); });
let held = 0; // milliseconds left while paused
const face = () => { $("clock").classList.toggle("paused", !!held); $("stop").hidden = $("resume").hidden = !held; $("count").hidden = !!held; $("clock").setAttribute("aria-label", held ? "Paused, tap to go on" : "Timer, tap to pause"); };
const run = s => { held = 0; $("clock").hidden = false; end = Date.now() + s * 1000; beeps(+s, true); clearInterval(iv); iv = setInterval(tick, 250); tick(); face(); awake(); };
const pause = () => { if (held || end <= Date.now()) return; held = end - Date.now(); clearInterval(iv); beeps(0); face(); };
const halt = () => { held = 0; clearInterval(iv); end = 0; beeps(0); $("clock").hidden = true; face(); };
// A tap while a timer is running asks first, and the timer keeps going behind the question
let yes = null;
const ask = (t, sub, ok, then, hold) => { $("askP").hidden = !hold || !!held; $("askN").textContent = held ? "Leave it paused" : "Keep it going"; $("askT").textContent = t; $("askS").textContent = sub; $("askY").textContent = ok; yes = then; $("ask").showModal(); };
const name = b => (b.classList.contains("rest") ? "rest" : "hold"), left = () => held > 0 || end - Date.now() > 0;
let from = null;
document.addEventListener("click", e => {
  const b = e.target.closest?.("[data-s]"); if (!b) return; const s = +b.dataset.s, go = () => { from = b; run(s); };
  if (!left()) return go();
  b === from ? ask("Restart the timer?", `It will go back to ${s} seconds.`, "Restart", go, true) : ask(`Start the ${s}-second ${name(b)}?`, "This ends the timer you have now.", "Start", go);
});
$("clock").onclick = () => held ? run(held / 1000) : left() ? pause() : halt(); $("resume").onclick = () => run(held / 1000); $("stop").onclick = halt; $("askP").onclick = () => { $("ask").close(); pause(); };
$("ask").addEventListener("click", e => { if (e.target.id === "askY") { const f = yes; $("ask").close(); f?.(); } else if (e.target.id === "askN" || e.target.id === "ask") $("ask").close(); });
let sure = 0; $("forget").onclick = e => { if (!sure) { sure = 1; e.target.textContent = Object.keys(pend).length ? "Some sets aren't in your log yet. Tap again to remove anyway" : "Tap again to remove"; return; } ["code", "data", "pend", "at"].forEach(k => put(k, null)); location.reload(); };

const gate = m => { $("app").hidden = true; $("gate").hidden = false; $("gmsg").textContent = m || ""; };
const start = () => { $("gate").hidden = true; $("app").hidden = false; 
  // Opens on Progress, unless a set was logged in the last hour (the phone can reload the page mid-workout) or the link asks for the workout
  const at = get("at", null), mid = at && dayKey(new Date(at.t)) === today && Date.now() - at.t < 36e5, go = location.hash === "#workout";
  show(mid ? at.id : sched()["Workout ID"] || ""); tab(mid || go ? "today" : "prog"); if (go) history.replaceState(null, "", "./");
};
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
  try { const typing = document.activeElement === $("notes"), before = wid; const ok = !Object.keys(pend).length && await refresh(); if (ok && !Object.keys(pend).length && !typing && before === wid) { show(wid || sched()["Workout ID"] || ""); if (view === "prog") progress(); } } catch { say("The private code was changed. Remove it below and enter the new one."); }
  flush();
}
if (code && data) { start(); wake(); } else gate();
addEventListener("online", flush); document.addEventListener("visibilitychange", () => { if (!document.hidden) { renew(); wake(); } });
// New versions: look for one on opening and on every return. Reload into it at once, but never under a workout or the code screen
let reg = null, fresh = false;
const renew = () => { if (fresh && !$("app").hidden && view !== "today") return location.reload(); reg?.update().catch(() => {}); };
if ("serviceWorker" in navigator && isSecureContext) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { fresh = true; renew(); } });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => { reg = r; r.update().catch(() => {}); }).catch(() => {});
}
}
