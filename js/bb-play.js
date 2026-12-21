// ===== ⚾ 인플레이 화면 (위에서 내려다본 야구장 전체) =====
//  공을 치면(땅볼 · 안타 · 뜬공 · 홈런) 야구장 전체 화면으로 넘어가요.
//  수비수는 자동으로 공을 쫓고, 공격은 「한 베이스 더 갈까?」를, 수비는 「어디로 던질까?」를 직접 골라요.
//  결과는 두 화면에서 똑같이 계산돼요 (seed · 고른 것만 저장).
(function () {
  "use strict";
  // ---- 단위: 베이스 사이 = 1, 시간 = 초 ----
  const RUN = 3.6, BAT0 = .55, LEAD = .3, TH_V = 1.0, TH_IN = 1.6, REL = .7;   // 주자 1베이스 3.6초 · 외야 송구 초당 1베이스(약 90ft/s, 원바운드 포함)
  const BXY = { 0: [0, 0], 1: [.707, .707], 2: [0, 1.414], 3: [-.707, .707], 4: [0, 0] };
  const FIELD = { P: [0, .65], C: [0, -.15], "1B": [1.0, 1.05], "2B": [.45, 1.55], SS: [-.45, 1.55], "3B": [-1.0, 1.05], LF: [-1.95, 2.85], CF: [0, 3.35], RF: [1.95, 2.85] };
  const FNAME = { P: "투수", C: "포수", "1B": "1루수", "2B": "2루수", SS: "유격수", "3B": "3루수", LF: "좌익수", CF: "중견수", RF: "우익수" };
  const BNAME = { 1: "1루", 2: "2루", 3: "3루", 4: "홈" };
  const FENCE = 4.05;
  const A_MS = 1500, OFF_MS = 5000, DEF_MS = 6500, RES_MS = 3200;   // 화면 시간 (밀리초)
  const BUNT_PREP = 1.1;   // 번트 공을 집어 던질 준비 시간
  const PLAYABLE = ["BU", "BP", "GO", "DP", "FO", "1B", "2B", "3B", "HR"];

  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const polar = (deg, d) => { const r = deg * Math.PI / 180; return [Math.sin(r) * d, Math.cos(r) * d]; };

  // ---- 친 공 만들기 ----
  function make(raw, seed, bases, outs, lefty, rf) {
    const r = rng(seed), pull = lefty ? 1 : -1;
    const bunt = raw === "BU" || raw === "BP";   // [추가 12-14] 번트 (BU 굴린 번트 · BP 번트 뜬공)
    const type = raw === "HR" ? "hr" : raw === "FO" || raw === "BP" ? "fly" : (raw === "GO" || raw === "DP" || raw === "BU") ? "gb" : "hit";
    const base = raw === "2B" ? 2 : raw === "3B" ? 3 : raw === "HR" ? 4 : 1;
    let ang = (r() * 2 - 1) * 40, d, flight;
    if (type === "gb") { d = 1.0 + r() * .65; ang = (r() * 2 - 1) * 42; flight = .45 + d * .25; if (raw === "DP") { d = 1.25 + r() * .3; ang = (r() < .5 ? -1 : 1) * (8 + r() * 22); flight = .4 + d * .2; } }   // [변경 12-14] 땅볼은 내야수 쪽으로 · DP는 유격수 · 2루수 정면
    else if (type === "fly") { d = 1.6 + r() * 1.8; flight = 1.7 + r() * 1.1; }
    else if (type === "hr") { d = FENCE + .6; ang = (r() * 2 - 1) * 38; flight = 2.4; }
    else if (base === 1) { d = 2.0 + r() * .7; flight = .8 + d * .3; }
    else if (base === 2) { ang = (r() < .5 ? -1 : 1) * (16 + r() * 18); d = 3.05 + r() * .55; flight = 1.0 + d * .3; }
    else { ang = (r() < .5 ? pull : -pull) * (34 + r() * 8); d = 3.6 + r() * .35; flight = 1.1 + d * .3; }
    if (raw === "BU") { d = .38 + r() * .3; ang = (r() < .55 ? -1 : 1) * (18 + r() * 22); flight = .35; }   // [추가 12-14] 3루 · 1루 쪽으로 데굴데굴
    if (raw === "BP") { d = .35 + r() * .45; ang = (r() * 2 - 1) * 35; flight = 1.15 + r() * .3; }   // 번트가 살짝 떠요
    const land = polar(ang, d);
    // 가장 가까운 수비수 (땅볼은 내야수, 나머지는 외야수 · 짧은 뜬공은 내야수도)
    const pool = bunt ? ["C", "P", "3B", "1B"] : type === "gb" ? ["1B", "2B", "SS", "3B", "P"] : type === "fly" && d < 2.2 ? ["1B", "2B", "SS", "3B", "LF", "CF", "RF"] : ["LF", "CF", "RF"];
    let f = pool[0]; for (const k of pool) if (dist(FIELD[k], land) < dist(FIELD[f], land)) f = k;
    const runT = dist(FIELD[f], land) / (bunt ? .9 : type === "gb" ? 1.4 : .32);
    let tf = type === "fly" ? Math.max(flight, runT) : type === "gb" ? Math.max(flight, runT) + .55 : Math.max(flight, Math.min(runT, 3.2)) + .9 + (base === 2 ? 2.4 : base === 3 ? 4.2 : 0);   // 공을 잡아 던질 준비까지
    if (raw === "BU") tf += BUNT_PREP;   // 달려 나와 맨손으로 집어 던질 준비
    const bob = type !== "hr" && type !== "fly" && r() < .1; if (bob) tf += 1.5;   // 가끔 수비가 공을 더듬어요
    return { bob: bob ? 1 : 0, type, base, raw, ang: +ang.toFixed(1), d: +d.toFixed(2), land: land.map(v => +v.toFixed(3)), f, tf: +tf.toFixed(2), fl: +flight.toFixed(2), bases: (bases || [0, 0, 0]).slice(), outs: outs || 0, seed, bunt: bunt ? 1 : 0, rf: Array.isArray(rf) ? rf.map(v => +(+v || 1).toFixed(3)) : null };
  }

  // ---- 누가 어디까지 달리나 (공격이 고른 x[k] = 한 베이스 더) ----
  //  k = 0 타자, 1~3 주자. 결과 [{k, to}] (to 4 = 홈)
  function targets(h, x) {
    x = x || [];
    const occ = [1, h.bases[0], h.bases[1], h.bases[2]];   // 0번(타자)은 늘 있어요
    const forced = [true, false, false, false];
    if (h.type === "gb" || h.type === "hit") { if (occ[1]) forced[1] = true; if (occ[1] && occ[2]) forced[2] = true; if (occ[1] && occ[2] && occ[3]) forced[3] = true; }
    const out = [];
    for (let k = 3; k >= 0; k--) {
      if (!occ[k]) continue;
      let to;
      if (h.type === "fly") to = k === 0 ? 0 : k;            // 뜬공: 타자 아웃 · 주자는 그대로
      else if (h.type === "hr") to = 4;
      else if (h.type === "gb" && h.bunt) to = k + 1;   // [추가 12-14] 번트: 주자는 모두 한 베이스씩 나아가요
      else if (h.type === "gb") to = k === 0 ? 1 : forced[k] ? k + 1 : k + (x[k] ? 1 : 0);
      else to = Math.min(4, k + h.base + (x[k] ? 1 : 0));
      to = Math.min(4, to);
      const lead = out.find(o => o.k > k && o.to < 4);       // 앞 주자를 앞지를 수 없어요
      if (lead && to >= lead.to) to = Math.max(k, lead.to - 1);
      out.push({ k, to, forced: !!forced[k] && h.type !== "fly" });
    }
    return out.sort((a, b) => b.k - a.k);
  }
  // 공격이 고를 수 있는 선택 (누가 한 베이스 더 갈 수 있나)
  function offChoices(h, sel) {   // [변경] 이미 고른 주자를 반영해요 (앞 주자가 3루로 가면 타자도 2루를 노릴 수 있어요)
    if (h.type === "fly" || h.type === "hr") return [];
    const cur = Object.assign([], sel || []), c = [];
    const base0 = targets(h, []), now = targets(h, cur);
    for (const t of base0) {
      if (h.type === "gb" && t.forced) continue;
      if (cur[t.k]) { const n = now.find(o => o.k === t.k); if (n && n.to > t.to) c.push({ k: t.k, from: t.k, to: t.to, more: n.to }); continue; }
      const t1 = now.find(o => o.k === t.k); if (!t1 || t1.to >= 4) continue;
      const tt = targets(h, Object.assign([], cur, { [t.k]: 1 })).find(o => o.k === t.k);
      if (tt && tt.to > t1.to) c.push({ k: t.k, from: t.k, to: t1.to, more: tt.to });
    }
    return c;
  }
  // [추가] 방향키 한 번: 그 루로 진루 → 같은 키 다시 = 취소 → 원래 루 방향 키 = 귀루
  function dropSel(h, cur, k) {
    cur[k] = 0;
    for (let n = 0; n < 4; n++) { const ok = offChoices(h, cur).filter(o => cur[o.k]).map(o => o.k); let ch = false; for (let j = 0; j < 4; j++) if (cur[j] && !ok.includes(j)) { cur[j] = 0; ch = true; } if (!ch) break; }
    return cur;
  }
  function keyAct(h, sel, base) {
    const cur = []; for (let i = 0; i < 4; i++) cur[i] = (sel || [])[i] ? 1 : 0;
    const ch = offChoices(h, cur);
    let c = ch.find(o => !cur[o.k] && o.more === base); if (c) { cur[c.k] = 1; return cur; }
    c = ch.find(o => cur[o.k] && o.more === base); if (c) return dropSel(h, cur, c.k);
    c = ch.find(o => cur[o.k] && o.to === base); if (c) return dropSel(h, cur, c.k);
    return null;
  }
  const B0 = h => h && h.bunt ? .12 : BAT0;   // [추가 12-14] 번트는 타자가 바로 뛰어 나가요
  const RF = (h, k) => (h && h.rf && h.rf[k]) || 1;   // [추가 12-13] 선수 스피드 · 주루 능력: 1보다 작으면 빨라요
  const runT = (k, to, h) => (k === 0 ? B0(h) : -LEAD) + Math.max(0, to - k) * RUN * RF(h, k);
  const throwT = (h, base, from) => { const d = dist(from || h.land, BXY[base]); return h.tf + REL + d / (h.type === "gb" ? TH_IN : TH_V) + (d > 2.5 ? .3 : 0); };
  // 수비가 고를 수 있는 송구
  function defChoices(h, x) {
    if (h.type === "fly" || h.type === "hr") return [];
    const T = targets(h, x).filter(t => t.to > t.k), seen = new Set(), c = [];
    for (const t of T) if (!seen.has(t.to)) { seen.add(t.to); c.push({ id: "b" + t.to, base: t.to }); }
    if (h.type === "gb" && !h.bunt && h.outs < 2 && T.some(t => t.k === 1 && t.to === 2 && t.forced) && T.some(t => t.k === 0 && t.to === 1)) c.push({ id: "dp", base: 2, dp: true });
    return c.sort((a, b) => b.base - a.base);
  }
  // 아웃 가능성 (여유 시간: +면 주자가 늦어요)
  function margin(h, x, base) { const t = targets(h, x).find(o => o.to === base && o.to > o.k); return t ? runT(t.k, t.to, h) - throwT(h, base) : -9; }

  // ---- AI ----
  function aiOff(h, level) {
    const x = [], m0 = level === "hard" ? .15 : level === "easy" ? -.45 : -.1;
    for (const c of offChoices(h)) { const xx = Object.assign([], x, { [c.k]: 1 }); const m = margin(h, xx, c.more); if (m < m0) x[c.k] = 1; }   // 늦게 도착할 확률이 낮으면 달려요
    return x;
  }
  function aiDef(h, x) {
    const opts = defChoices(h, x); if (!opts.length) return null;
    if (h.bunt) { const lead = opts.find(o => o.base > 1 && margin(h, x, o.base) > .7); return lead ? lead.id : (opts.find(o => o.base === 1) || opts[0]).id; }   // [추가 12-14] 번트: 확실할 때만 앞 주자, 아니면 1루에서 타자 아웃 (희생 번트)
    let best = opts[0], bv = -99;
    for (const o of opts) {
      const m = o.dp ? Math.min(margin(h, x, 2), runT(0, 1, h) - (throwT(h, 2) + .38 + dist(BXY[2], BXY[1]) / TH_IN)) : margin(h, x, o.base);
      const v = m + (o.base === 4 ? .35 : o.base === 3 ? .15 : 0) + (o.dp ? (h.raw === "DP" ? 3 : .9) : 0);   // [변경 12-14] 병살 기회면 적극적으로
      if (v > bv) { bv = v; best = o; }
    }
    return best.id;
  }

  // ---- 결과 계산 ----
  function resolve(h, x, defId) {
    const r = rng((h.seed || 1) * 7 + 3), T = targets(h, x), outs0 = h.outs;
    const runners = T.map(t => ({ k: t.k, to: t.to, t: runT(t.k, t.to, h), out: false, forced: t.forced }));
    let thr = null, outN = 0, forceOut = false, outAt = 99;
    if (h.type === "fly") { const b = runners.find(o => o.k === 0); if (b) { b.out = true; b.to = 0; b.t = .4; } outN = 1; outAt = h.fl; }
    else if (h.type !== "hr") {
      const opt = defChoices(h, x).find(o => o.id === defId) || defChoices(h, x).find(o => o.id === aiDef(h, x));
      if (opt) {
        const t1 = throwT(h, opt.base) + (r() - .5) * .9;
        thr = { from: h.land, to: opt.base, t0: h.tf + REL, t1 };
        const tgt = runners.find(o => o.to === opt.base && o.to > o.k);
        if (tgt && t1 < tgt.t) { tgt.out = true; outN++; outAt = Math.min(outAt, t1); if (tgt.forced) forceOut = true; }
        if (opt.dp) {
          const t2 = t1 + .38 + dist(BXY[2], BXY[1]) / TH_IN + (r() - .5) * .6, bat = runners.find(o => o.k === 0);
          thr.relay = { to: 1, t0: t1 + .6, t1: t2 };
          if (bat && tgt && tgt.out && t2 < bat.t && outs0 + outN < 3) { bat.out = true; outN++; forceOut = true; outAt = Math.min(outAt, t2); }
        }
      }
    }
    // 3아웃이면: 포스 아웃(또는 타자 아웃)으로 끝나면 점수 없음, 아니면 아웃보다 먼저 들어온 주자만 득점
    const inningOver = outs0 + outN >= 3;
    let runs = 0;
    for (const o of runners) if (!o.out && o.to === 4) { if (!inningOver || (!forceOut && o.t < outAt)) runs++; }
    const b = [0, 0, 0];
    if (!inningOver) for (const o of runners) if (!o.out && o.to >= 1 && o.to <= 3) b[o.to - 1] = 1;
    const bat = runners.find(o => o.k === 0) || { to: 0, out: true };
    let lab;
    if (h.type === "hr") lab = "HR";
    else if (h.type === "fly") lab = "FO";
    else if (h.type === "gb" && h.bunt) lab = bat.out ? (outN >= 2 ? "DP" : runners.some(o => o.k > 0 && !o.out && o.to > o.k) ? "SAC" : "GO") : outN ? "FC" : "BH";   // [추가] 희생 번트 · 번트 안타
    else if (h.type === "gb") lab = bat.out ? (outN >= 2 ? "DP" : "GO") : outN ? "FC" : "IS";
    else lab = bat.out ? "TO" : bat.to >= 4 ? "IHR" : ["", "1B", "2B", "3B"][bat.to] || "1B";
    const hit = h.type === "hr" || h.type === "hit" || lab === "IS" || lab === "BH";
    return { runners: runners.map(o => ({ k: o.k, to: o.to, t: +o.t.toFixed(2), out: o.out })), thr, b, runs, outs: outN, lab, hit };
  }

  // ======================= 그리기 =======================
  const LABEL = { SAC: "희생 번트!", BH: "번트 안타!", HR: "홈런!!!", IHR: "그라운드 홈런!!!", FO: "뜬공 아웃", GO: "땅볼 아웃", DP: "병살타!!", FC: "야수 선택", IS: "내야 안타!", TO: "주루사!", "1B": "안타!", "2B": "2루타!!", "3B": "3루타!!" };
  function fieldXY(S) { const sc = S * .178, hx = S * .5, hy = S * .82; return (p) => [hx + p[0] * sc, hy - p[1] * sc]; }
  function drawField(ctx, S, night) {
    const P = fieldXY(S), sc = S * .178;
    const sky = ctx.createLinearGradient(0, 0, 0, S); sky.addColorStop(0, night ? "#0b1530" : "#2f7d3a"); sky.addColorStop(1, night ? "#132a4a" : "#3d9447");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, S, S);
    // 관중석 (바깥)
    ctx.fillStyle = night ? "#1e293b" : "#475569"; ctx.beginPath(); const [hx, hy] = P([0, 0]);
    ctx.moveTo(hx, hy); ctx.arc(hx, hy, (FENCE + .55) * sc, -Math.PI * .75, -Math.PI * .25); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 160; i++) { const a = -Math.PI * .75 + (i / 160) * Math.PI * .5, rr = (FENCE + .2 + (i % 3) * .12) * sc; ctx.fillStyle = ["#f87171", "#fde047", "#60a5fa", "#f9fafb"][i % 4]; ctx.fillRect(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr, S * .006, S * .006); }
    // 잔디 (줄무늬)
    ctx.save(); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, FENCE * sc, -Math.PI * .75, -Math.PI * .25); ctx.closePath(); ctx.clip();
    for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 2 ? (night ? "#1f6b33" : "#3fa14c") : (night ? "#1a5e2c" : "#379443"); ctx.beginPath(); ctx.arc(hx, hy, FENCE * sc * (1 - i / 14), 0, 7); ctx.fill(); }
    ctx.restore();
    // 펜스
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = S * .008; ctx.beginPath(); ctx.arc(hx, hy, FENCE * sc, -Math.PI * .75, -Math.PI * .25); ctx.stroke();
    // 내야 흙
    ctx.fillStyle = "#c98b52"; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, 1.95 * sc, -Math.PI * .75, -Math.PI * .25); ctx.closePath(); ctx.fill();
    ctx.fillStyle = night ? "#1f6b33" : "#3fa14c"; ctx.beginPath(); const d = [P(BXY[0]), P([.62, .707]), P([0, 1.3]), P([-.62, .707])]; ctx.moveTo(...P([0, .1])); ctx.lineTo(...P([.6, .707])); ctx.lineTo(...P([0, 1.3])); ctx.lineTo(...P([-.6, .707])); ctx.closePath(); ctx.fill();
    // 파울 라인
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = S * .004; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(...P(polar(45, FENCE))); ctx.moveTo(hx, hy); ctx.lineTo(...P(polar(-45, FENCE))); ctx.stroke();
    // 마운드 · 베이스
    ctx.fillStyle = "#b9773f"; ctx.beginPath(); ctx.arc(...P([0, .65]), S * .022, 0, 7); ctx.fill();
    for (const k of [1, 2, 3]) { const [x, y] = P(BXY[k]); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#fff"; ctx.fillRect(-S * .011, -S * .011, S * .022, S * .022); ctx.restore(); }
    { const [x, y] = P([0, 0]); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x - S * .012, y - S * .008); ctx.lineTo(x + S * .012, y - S * .008); ctx.lineTo(x + S * .012, y + S * .004); ctx.lineTo(x, y + S * .014); ctx.lineTo(x - S * .012, y + S * .004); ctx.closePath(); ctx.fill(); }
  }
  function dot(ctx, x, y, r, fill, ring, txt) {
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(x, y + r * .8, r * 1.05, r * .45, 0, 0, 7); ctx.fill();
    ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = r * .32; ctx.strokeStyle = ring; ctx.stroke();
    if (txt) { ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(r * 1.05)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(txt, x, y + r * .05); }
  }
  // 베이스 경로 위의 위치 (k에서 to까지, 0~1 진행)
  function pathPos(k, to, p) {
    if (to <= k) return BXY[k];
    const seg = (to - k) * Math.max(0, Math.min(1, p)), i = Math.floor(seg), f = seg - i, a = BXY[Math.min(4, k + i)], b = BXY[Math.min(4, k + i + 1)];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const DEF0 = h => { if (!h._d0) { const m = {}; for (const o of targets(h, [])) m[o.k] = o.to; Object.defineProperty(h, "_d0", { value: m, enumerable: false }); } return h._d0; };
  const scPos = sc => { sc = Math.max(0, Math.min(4, sc)); const i = Math.min(3, Math.floor(sc)), f = sc - i, a = BXY[i], b = BXY[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
  // ===== [변경] 실시간 타임라인: 공 · 수비수 · 주자가 한 시계(초)로 움직여요 =====
  const K = 1.7;   // 화면 속도 (실제 1초에 경기 1.7초 — 빠르고 시원하게)
  const simT = (play, now) => Math.max(0, (now - play.at) / 1000 * K);
  const fRun = h => { const d = dist(FIELD[h.f], h.land) / (h.type === "gb" ? 1.4 : .32); return h.type === "fly" ? Math.max(.3, h.tf) : h.type === "gb" ? Math.max(.25, Math.min(d, h.tf - .4)) : Math.max(.3, Math.min(d, 3.2, h.tf)); };
  const outTime = (o, res, h) => !o.out ? 99 : h.type === "fly" ? h.fl : res.thr && res.thr.relay && o.k === 0 ? res.thr.relay.t1 : res.thr ? res.thr.t1 : o.t;
  const runSc = (o, ts, h) => {   // 경기 시각 ts에 주자가 있는 곳 (베이스 번호 단위)
    if (h.type === "hr") return Math.min(4, o.k + Math.max(0, ts - .4) * .85);
    const st = o.k === 0 ? B0(h) : -LEAD; return Math.min(Math.max(o.k, o.to), o.k + Math.max(0, ts - st) / (RUN * RF(h, o.k)));
  };
  // 이 인플레이가 끝나는 경기 시각
  function endSim(h, res) {
    let e = Math.max(h.fl, h.type === "hr" || h.type === "fly" ? 0 : h.tf);
    if (h.type === "hr") { for (const o of (res ? res.runners : [])) e = Math.max(e, .4 + (4 - o.k) / .85); return e + .3; }
    if (res) { for (const o of res.runners) e = Math.max(e, o.out ? outTime(o, res, h) : o.t); if (res.thr) e = Math.max(e, res.thr.relay ? res.thr.relay.t1 : res.thr.t1); }
    return e + .5;
  }
  const endAt = (play, res) => play.at + endSim(play.h, res) / K * 1000 + 1500;   // 결과 배너를 1.5초 보여 주고 다음 타석
  const offMs = h => Math.max(900, (h.tf - .15) / K * 1000);   // 주루를 고를 수 있는 시간 (공을 잡기 전까지)
  // play: 게임에 저장된 인플레이 정보 · now: 지금(서버 시각) · me: 내 역할 "off"|"def"|null
  function draw(ctx, S, play, now, me, kits, opt) {
    const h = play.h, P = fieldXY(S), ts = simT(play, now);
    drawField(ctx, S, opt && opt.night);
    const offK = kits.off || { top: "#2563eb", cap: "#1e3a8a" }, defK = kits.def || { top: "#dc2626", cap: "#7f1d1d" };
    const res = play.res, thr = res && res.thr, tA = fRun(h), lerp = (a, b, q) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
    // 잡는 순간 cT: 뜬공 = 공이 떨어질 때 · 땅볼 = 수비가 닿을 때 · 안타 = 굴러간 공을 쫓아가 잡을 때
    const cT = h.type === "fly" ? h.fl : h.type === "gb" ? tA : Math.max(tA, h.tf - .1);
    const wall = h.type === "hit" ? polar(h.ang, Math.min(FENCE - .12, h.d + (h.base === 3 ? .55 : h.base === 2 ? .45 : .2))) : h.land;
    const rollP = ts <= h.fl ? 0 : Math.min(1, (ts - h.fl) / Math.max(.2, cT - h.fl));
    const ballRoll = lerp(h.land, wall, 1 - (1 - rollP) * (1 - rollP));
    const fielder = h.type === "hr" ? FIELD[h.f] : h.type === "fly" ? lerp(FIELD[h.f], h.land, Math.min(1, ts / cT)) : ts < tA ? lerp(FIELD[h.f], h.land, ts / tA) : h.type === "hit" ? lerp(h.land, ballRoll, Math.min(1, (ts - tA) / Math.max(.2, cT - tA))) : h.land;
    const caught = ts >= cT && h.type !== "hr";
    // ---- 수비수 (공 쫓기 · 베이스 커버) ----
    const cover = {}; const cv = (b, who) => { if (who !== h.f) cover[who] = b; };
    if (h.type === "gb" || h.type === "hit") cv(1, "1B");
    if (thr) { cv(thr.to, thr.to === 1 ? "1B" : thr.to === 2 ? (h.ang > 0 ? "SS" : "2B") : thr.to === 3 ? "3B" : "C"); if (thr.relay) cv(1, "1B"); }
    else if (h.type === "hit" && h.bases.some(Boolean)) cv(2, h.ang > 0 ? "SS" : "2B");
    for (const [k, p0] of Object.entries(FIELD)) {
      let p = p0;
      if (k === h.f) p = fielder;
      else if (cover[k]) p = lerp(p0, BXY[cover[k]], Math.min(1, Math.max(0, ts - .25) / 1.1));
      const [x, y] = P(p), moving = k === h.f ? !caught && h.type !== "hr" : !!cover[k] && ts < 1.4;
      const hasBall = k === h.f && caught && (!thr || ts < thr.t0), throwing = k === h.f && thr && ts >= thr.t0 - .25 && ts < thr.t0 + .15;
      if (window.Chibi) window.Chibi.drawField(ctx, x, y + S * .008, S * .00058, { kit: defK, face: 1, run: moving ? ts * 11 + x : null, ball: hasBall, arm: throwing ? Math.min(1, (ts - thr.t0 + .25) / .4) : 0 });   // [변경 12-13] 2등신 수비수
      else dot(ctx, x, y, S * .017, defK.top, defK.cap, "");
      if (k === h.f && !caught) { ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(FNAME[k], x, y - S * .03); }
    }
    // ---- 공 (언제나 보여요) ----
    let ball = null, ballH = 0;
    if (ts <= h.fl) {
      const q = ts / h.fl, qq = h.type === "gb" ? 1 - (1 - q) * (1 - q) : q;
      ball = [h.land[0] * qq, h.land[1] * qq];
      ballH = h.type === "gb" ? Math.abs(Math.sin(q * Math.PI * 3)) * .14 * (1 - q) : Math.sin(q * Math.PI) * (h.type === "hr" ? 1.1 : h.type === "fly" ? 1 : .4);
      if (h.type === "fly" && caught) { ball = fielder; ballH = .05; }
    } else if (h.type === "hr") ball = null;
    else if (!caught) { ball = ballRoll; ballH = 0; }
    else {
      ball = [fielder[0] + .06, fielder[1] + .03]; ballH = .1;   // 글러브에 든 공
      if (thr) {
        const seg = (th, from, to) => ts < th.t0 ? null : ts >= th.t1 ? { p: to, h: .04 } : (q => ({ p: lerp(from, to, q), h: Math.sin(q * Math.PI) * .3 }))((ts - th.t0) / Math.max(.1, th.t1 - th.t0));
        const a = seg(thr, fielder, BXY[thr.to]), r2 = thr.relay && seg(thr.relay, BXY[2], BXY[1]);
        const pick = r2 || a; if (pick) { ball = pick.p; ballH = pick.h; }
      }
    }
    // 뜬공 잡는 순간
    if (h.type === "fly" && caught && ts < cT + 1.8) { const [x, y] = P(fielder); ctx.font = `900 ${Math.round(S * .032)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = S * .006; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText("잡았다!", x, y - S * .045); ctx.fillStyle = "#fca5a5"; ctx.fillText("잡았다!", x, y - S * .045); }
    // ---- 주자 ----
    const sel = (opt && opt.sel) || play.sel || [];
    const T0 = res ? res.runners : targets(h, (play.off && play.off.x) || sel).map(o => ({ k: o.k, to: o.to, t: runT(o.k, o.to, h), out: false }));
    const R = opt && opt.run;
    if (R && R.key !== play.at) { R.key = play.at; R.p = {}; }
    const dt = R ? Math.max(0, Math.min(.25, (now - (R.tl || now)) / 1000 * K)) : 0;
    for (const o of T0) {
      const fly = h.type === "fly", oT = res ? outTime(o, res, h) : 99, outNow = ts >= oT;
      let sc;
      if (fly) sc = o.k === 0 ? Math.min(1, Math.max(0, Math.min(ts, h.fl) - B0(h)) / (RUN * RF(h, 0))) : o.k;
      else if (h.type === "hr" || !R) sc = runSc(o, Math.min(ts, oT), h);
      else {   // 실시간 주루: 고른 루로 달리고, 귀루하면 되돌아와요 (아웃되면 그 자리에서 멈춰요)
        const model = runSc(o, ts, h);
        if (R.p[o.k] == null) R.p[o.k] = model;
        const st = o.k === 0 ? B0(h) : -LEAD, goal = Math.max(o.k, o.to), cur = R.p[o.k];
        if (!outNow && ts > st) R.p[o.k] = cur < goal ? Math.min(goal, cur + dt / (RUN * RF(h, o.k))) : Math.max(goal, cur - dt / (RUN * RF(h, o.k)));
        sc = R.p[o.k];
        if (!res && Math.abs(sc - goal) > .02 && ts > st) { const back = goal < cur, [qx, qy] = P(scPos(sc)); ctx.fillStyle = back ? "#fca5a5" : "#86efac"; ctx.font = `900 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(back ? "귀루!" : "GO!", qx, qy - S * .034); }
      }
      const [x, y] = P(scPos(sc)), grey = outNow || (fly && o.k === 0 && ts >= h.fl);
      if (window.Chibi) {   // [변경 12-13] 2등신 주자 (헬멧) — 달리는 방향으로 앞 · 뒤
        const nxt = scPos(Math.min(4, sc + .05)), up = nxt[1] > scPos(sc)[1] + 1e-4, movingR = !grey && R && R.p[o.k] != null && Math.abs((R.p[o.k] || 0) - Math.max(o.k, o.to)) > .02;
        window.Chibi.drawField(ctx, x, y + S * .008, S * .00062, { kit: offK, face: up ? -1 : 1, run: movingR || (!res && ts > (o.k === 0 ? B0(h) : 0)) ? ts * 13 + o.k : null, out: grey, helmet: true, glove: false });
      } else dot(ctx, x, y, S * .019, grey ? "#6b7280" : offK.top, grey ? "#111827" : "#fde047", o.k === 0 ? "타" : String(o.k));
      // SAFE / OUT 도장 (도착하거나 아웃되는 순간)
      if (res && !fly && o.to !== o.k && (outNow || sc >= o.to - .01)) {
        const [bx, by] = P(BXY[o.to]); ctx.font = `900 ${Math.round(S * .03)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = S * .006; ctx.strokeStyle = "rgba(0,0,0,.7)";
        const w = o.out ? "OUT" : o.to === 4 ? "HOME IN" : "SAFE"; ctx.strokeText(w, bx, by - S * .045); ctx.fillStyle = o.out ? "#f87171" : "#86efac"; ctx.fillText(w, bx, by - S * .045);
      }
    }
    if (R) R.tl = now;
    if (ball) {
      const [x, y] = P(ball); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y, S * .008, S * .004, 0, 0, 7); ctx.fill();
      const by = y - ballH * S * .12; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = S * .002; ctx.beginPath(); ctx.arc(x, by, S * (.008 + ballH * .006), 0, 7); ctx.fill(); ctx.stroke();
      if (ballH > .15) { ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = S * .003; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, by); ctx.stroke(); }
    }
    // ---- 위쪽 안내 ----
    const banner = (txt, sub, col) => {
      ctx.fillStyle = "rgba(2,6,23,.78)"; ctx.fillRect(0, 0, S, S * .1); ctx.fillStyle = col || "#fde047"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `900 ${Math.round(S * .036)}px system-ui,sans-serif`; ctx.fillText(txt, S / 2, S * .038); if (sub) { ctx.fillStyle = "#e2e8f0"; ctx.font = `700 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.fillText(sub, S / 2, S * .077); }
    };
    const stage = stageOf(play, now), btns = [];
    const hitTxt = h.type === "hr" ? "넘어간다!" : h.type === "fly" ? "높이 뜬 공!" : h.type === "gb" ? "땅볼!" : "쭉 뻗어 나가는 타구!";
    if (stage === "off") {
      const left = Math.max(0, Math.ceil((play.at + offMs(h) - now) / 1000)), ch = offChoices(h, sel);
      if (me === "off") {
        banner(`🏃 ${hitTxt} 방향키로 달려요!`, h.bob && ts > h.fl ? `앗! ${FNAME[h.f]}가 공을 더듬었어요! · ${left}초` : `↑ 2루 · ← 3루 · ↓ 홈 · → 1루(귀루) · Space 출발 · ${left}초`);
        const kw = .12, kh = .062, gx = .5 - kw * 1.5 - .006, gy = .8, at = { 2: [gx + kw + .006, gy], 3: [gx, gy + kh + .008], 4: [gx + kw + .006, gy + kh + .008], 1: [gx + (kw + .006) * 2, gy + kh + .008] };
        for (const b of [2, 3, 4, 1]) {
          const can = !!keyAct(h, sel, b), going = ch.some(c => sel[c.k] && c.more === b);
          btns.push({ id: "k" + b, base: b, on: going, off: !can, label: `${KEY[b]} ${BNAME[b]}`, x: at[b][0], y: at[b][1], w: kw, h: kh });
        }
        btns.push({ id: "go", label: "출발 ▶", x: gx + (kw + .006) * 3 + .03, y: gy + kh + .008, w: kw * 1.15, h: kh, main: true });
      } else banner(hitTxt, `${FNAME[h.f]} 쪽으로 · 주자가 달려요`, "#93c5fd");
    } else if (stage === "live") banner(hitTxt, h.type === "fly" ? `${FNAME[h.f]}가 쫓아가요!` : h.type === "hr" ? "담장을 넘어가요!" : caught ? `${FNAME[h.f]}가 잡아서 송구!` : `${FNAME[h.f]} 쪽으로`, h.type === "hr" ? "#fde047" : "#e2e8f0");
    else if (stage === "res" && (res.lab === "HR" || res.lab === "IHR") && window.Baseball && window.Baseball.drawHomeRun) { const t0 = play.at + (endSim(h, res) - .2) / K * 1000; window.Baseball.drawHomeRun(ctx, S, (now - t0) / 1700, res.lab === "IHR" ? "INSIDE-PARK" : "", res.runs ? `${res.runs}점!` : ""); }   // [추가 12-13] 🎆 HOME RUN
    else if (stage === "res") banner(LABEL[res.lab] || "", res.runs ? `${res.runs}점!` : res.outs ? `${res.outs}아웃` : "", res.lab === "HR" || res.lab === "IHR" ? "#fde047" : res.outs ? "#fca5a5" : "#86efac");
    for (const b of btns) {
      const x = b.x * S, y = b.y * S, w = b.w * S, hh = b.h * S;
      ctx.globalAlpha = b.off ? .38 : 1; ctx.fillStyle = b.main ? "#f59e0b" : b.on ? "#22c55e" : "rgba(15,23,42,.82)"; ctx.strokeStyle = b.on || b.main ? "#fff" : "rgba(255,255,255,.5)"; ctx.lineWidth = S * .004;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, hh, hh * .3) : ctx.rect(x, y, w, hh); ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.main ? "#1f2937" : "#fff"; ctx.font = `900 ${Math.round(S * .026)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(b.label, x + w / 2, y + hh / 2); ctx.globalAlpha = 1;
    }
    return btns;
  }
  // 지금 단계: fly(타구) → off(공격 선택) → def(수비 선택) → res(결과)
  const KEY = { 1: "→", 2: "↑", 3: "←", 4: "↓" };
  function stageOf(play, now) {   // off(주루 고르기) → live(공 · 송구 진행) → res(결과 배너)
    if (!play.off && !play.res) return "off";
    if (play.res && simT(play, now) >= endSim(play.h, play.res) - .2) return "res";
    return "live";
  }

  window.BBPlay = { K, endAt, offMs, endSim, KEY, keyAct, PLAYABLE, A_MS, OFF_MS, DEF_MS, RES_MS, make, targets, offChoices, defChoices, aiOff, aiDef, resolve, draw, stageOf, LABEL };
})();
