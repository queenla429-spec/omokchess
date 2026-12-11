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
  const PLAYABLE = ["GO", "DP", "FO", "1B", "2B", "3B", "HR"];

  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const polar = (deg, d) => { const r = deg * Math.PI / 180; return [Math.sin(r) * d, Math.cos(r) * d]; };

  // ---- 친 공 만들기 ----
  function make(raw, seed, bases, outs, lefty) {
    const r = rng(seed), pull = lefty ? 1 : -1;
    const type = raw === "HR" ? "hr" : raw === "FO" ? "fly" : (raw === "GO" || raw === "DP") ? "gb" : "hit";
    const base = raw === "2B" ? 2 : raw === "3B" ? 3 : raw === "HR" ? 4 : 1;
    let ang = (r() * 2 - 1) * 40, d, flight;
    if (type === "gb") { d = .75 + r() * .55; ang = (r() * 2 - 1) * 42; flight = .45 + d * .25; }
    else if (type === "fly") { d = 1.6 + r() * 1.8; flight = 1.7 + r() * 1.1; }
    else if (type === "hr") { d = FENCE + .6; ang = (r() * 2 - 1) * 38; flight = 2.4; }
    else if (base === 1) { d = 2.0 + r() * .7; flight = .8 + d * .3; }
    else if (base === 2) { ang = (r() < .5 ? -1 : 1) * (16 + r() * 18); d = 3.05 + r() * .55; flight = 1.0 + d * .3; }
    else { ang = (r() < .5 ? pull : -pull) * (34 + r() * 8); d = 3.6 + r() * .35; flight = 1.1 + d * .3; }
    const land = polar(ang, d);
    // 가장 가까운 수비수 (땅볼은 내야수, 나머지는 외야수 · 짧은 뜬공은 내야수도)
    const pool = type === "gb" ? ["1B", "2B", "SS", "3B", "P"] : type === "fly" && d < 2.2 ? ["1B", "2B", "SS", "3B", "LF", "CF", "RF"] : ["LF", "CF", "RF"];
    let f = pool[0]; for (const k of pool) if (dist(FIELD[k], land) < dist(FIELD[f], land)) f = k;
    const runT = dist(FIELD[f], land) / (type === "gb" ? 1.4 : .32);
    let tf = type === "fly" ? Math.max(flight, runT) : type === "gb" ? Math.max(flight, runT) + .55 : Math.max(flight, Math.min(runT, 3.2)) + .9 + (base === 2 ? 2.4 : base === 3 ? 4.2 : 0);   // 공을 잡아 던질 준비까지
    const bob = type !== "hr" && type !== "fly" && r() < .1; if (bob) tf += 1.5;   // 가끔 수비가 공을 더듬어요
    return { bob: bob ? 1 : 0, type, base, raw, ang: +ang.toFixed(1), d: +d.toFixed(2), land: land.map(v => +v.toFixed(3)), f, tf: +tf.toFixed(2), fl: +flight.toFixed(2), bases: (bases || [0, 0, 0]).slice(), outs: outs || 0, seed };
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
  const runT = (k, to) => (k === 0 ? BAT0 : -LEAD) + Math.max(0, to - k) * RUN;
  const throwT = (h, base, from) => { const d = dist(from || h.land, BXY[base]); return h.tf + REL + d / (h.type === "gb" ? TH_IN : TH_V) + (d > 2.5 ? .3 : 0); };
  // 수비가 고를 수 있는 송구
  function defChoices(h, x) {
    if (h.type === "fly" || h.type === "hr") return [];
    const T = targets(h, x).filter(t => t.to > t.k), seen = new Set(), c = [];
    for (const t of T) if (!seen.has(t.to)) { seen.add(t.to); c.push({ id: "b" + t.to, base: t.to }); }
    if (h.type === "gb" && h.outs < 2 && T.some(t => t.k === 1 && t.to === 2 && t.forced) && T.some(t => t.k === 0 && t.to === 1)) c.push({ id: "dp", base: 2, dp: true });
    return c.sort((a, b) => b.base - a.base);
  }
  // 아웃 가능성 (여유 시간: +면 주자가 늦어요)
  function margin(h, x, base) { const t = targets(h, x).find(o => o.to === base && o.to > o.k); return t ? runT(t.k, t.to) - throwT(h, base) : -9; }

  // ---- AI ----
  function aiOff(h, level) {
    const x = [], m0 = level === "hard" ? .15 : level === "easy" ? -.45 : -.1;
    for (const c of offChoices(h)) { const xx = Object.assign([], x, { [c.k]: 1 }); const m = margin(h, xx, c.more); if (m < m0) x[c.k] = 1; }   // 늦게 도착할 확률이 낮으면 달려요
    return x;
  }
  function aiDef(h, x) {
    const opts = defChoices(h, x); if (!opts.length) return null;
    let best = opts[0], bv = -99;
    for (const o of opts) {
      const m = o.dp ? Math.min(margin(h, x, 2), runT(0, 1) - (throwT(h, 2) + .6 + dist(BXY[2], BXY[1]) / TH_IN)) : margin(h, x, o.base);
      const v = m + (o.base === 4 ? .35 : o.base === 3 ? .15 : 0) + (o.dp ? .9 : 0);
      if (v > bv) { bv = v; best = o; }
    }
    return best.id;
  }

  // ---- 결과 계산 ----
  function resolve(h, x, defId) {
    const r = rng((h.seed || 1) * 7 + 3), T = targets(h, x), outs0 = h.outs;
    const runners = T.map(t => ({ k: t.k, to: t.to, t: runT(t.k, t.to), out: false, forced: t.forced }));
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
          const t2 = t1 + .6 + dist(BXY[2], BXY[1]) / TH_IN + (r() - .5) * 1.0, bat = runners.find(o => o.k === 0);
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
    else if (h.type === "gb") lab = bat.out ? (outN >= 2 ? "DP" : "GO") : outN ? "FC" : "IS";
    else lab = bat.out ? "TO" : bat.to >= 4 ? "IHR" : ["", "1B", "2B", "3B"][bat.to] || "1B";
    const hit = h.type === "hr" || h.type === "hit" || lab === "IS";
    return { runners: runners.map(o => ({ k: o.k, to: o.to, t: +o.t.toFixed(2), out: o.out })), thr, b, runs, outs: outN, lab, hit };
  }

  // ======================= 그리기 =======================
  const LABEL = { HR: "홈런!!!", IHR: "그라운드 홈런!!!", FO: "뜬공 아웃", GO: "땅볼 아웃", DP: "병살타!!", FC: "야수 선택", IS: "내야 안타!", TO: "주루사!", "1B": "안타!", "2B": "2루타!!", "3B": "3루타!!" };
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
  // play: 게임에 저장된 인플레이 정보 · now: 지금(서버 시각) · me: 내 역할 "off"|"def"|null
  function draw(ctx, S, play, now, me, kits, opt) {
    const h = play.h, P = fieldXY(S), t = Math.max(0, now - play.at);
    drawField(ctx, S, opt && opt.night);
    const offK = kits.off || { top: "#2563eb", cap: "#1e3a8a" }, defK = kits.def || { top: "#dc2626", cap: "#7f1d1d" };
    const res = play.res, rt = res ? Math.max(0, now - res.at) : -1;
    const pa = Math.min(1, t / A_MS);
    // 공 위치
    let ball = null, ballH = 0;
    const flyP = Math.min(1, t / (A_MS * (h.type === "gb" ? .7 : 1)));
    if (!res || rt < 0) { ball = [h.land[0] * flyP, h.land[1] * flyP]; ballH = h.type === "gb" ? 0 : Math.sin(flyP * Math.PI) * (h.type === "hr" ? .9 : h.type === "fly" ? .8 : .35); }
    // 수비수
    for (const [k, p0] of Object.entries(FIELD)) {
      let p = p0;
      if (k === h.f) { const q = Math.min(1, t / A_MS); p = [p0[0] + (h.land[0] - p0[0]) * q, p0[1] + (h.land[1] - p0[1]) * q]; if (h.type === "hr") p = p0; }
      if (res && res.thr && k === "1B" && res.thr.to === 1 && h.f !== "1B") p = [BXY[1][0] - .05, BXY[1][1]];
      if (res && res.thr && k === (res.thr.to === 2 ? (h.ang > 0 ? "SS" : "2B") : res.thr.to === 3 ? "3B" : "") && h.f !== k) p = BXY[res.thr.to];
      const [x, y] = P(p); dot(ctx, x, y, S * .017, defK.top, defK.cap, "");
      if (k === h.f && !res) { ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText(FNAME[k], x, y - S * .03); }
    }
    // 주자
    const T0 = res ? res.runners : targets(h, (play.off && play.off.x) || (opt && opt.sel) || play.sel || []).map(o => ({ k: o.k, to: o.to, t: runT(o.k, o.to), out: false }));
    const span = res ? Math.max(...res.runners.map(o => o.t), res.thr ? (res.thr.relay ? res.thr.relay.t1 : res.thr.t1) : 0, h.tf) : 1;
    for (const o of T0) {
      let prog;
      if (res) { const timeSec = (h.tf * .55) + Math.min(1, rt / (RES_MS * .8)) * (span - h.tf * .55); prog = o.t > 0 ? Math.min(1, timeSec / o.t) : 1; if (o.out && h.type === "fly" && o.k === 0) prog = 0; }
      else prog = (o.t > 0 ? Math.min(.55 * h.tf / o.t, .9) : 0) * pa;
      if (h.type === "fly" && o.k !== 0) prog = 0;
      let p = pathPos(o.k, o.to, prog);
      const R = !res && opt && opt.run;
      if (R && h.type !== "fly" && h.type !== "hr") {   // [추가] 실시간 주루: 고른 루로 달리고, 귀루하면 되돌아와요
        if (R.key !== play.at) { R.key = play.at; R.p = {}; R.t = now; }
        if (R.p[o.k] == null) R.p[o.k] = o.k;
        const d0 = (DEF0(h)[o.k] != null ? DEF0(h)[o.k] : o.to), goal = o.to > d0 ? o.to - .22 : o.to, dt = Math.max(0, Math.min(.1, (now - (R.tl || now)) / 1000)), v = 1.8 / RUN;
        const cur = R.p[o.k]; R.p[o.k] = cur < goal ? Math.min(goal, cur + v * dt) : Math.max(goal, cur - v * dt);
        p = scPos(R.p[o.k]);
        if (Math.abs(R.p[o.k] - goal) > .02) { const back = goal < cur; ctx.fillStyle = back ? "#fca5a5" : "#86efac"; ctx.font = `900 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.textAlign = "center"; const [qx, qy] = P(p); ctx.fillText(back ? "귀루!" : "GO!", qx, qy - S * .034); }
      }
      const [x, y] = P(p), outNow = res && o.out && prog >= .98;
      dot(ctx, x, y, S * .019, outNow ? "#6b7280" : offK.top, outNow ? "#111827" : "#fde047", o.k === 0 ? "타" : String(o.k));
      if (res && prog >= .98 && o.to !== o.k && rt > RES_MS * .55) {
        const [bx, by] = P(BXY[o.to]); ctx.font = `900 ${Math.round(S * .03)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.lineWidth = S * .006; ctx.strokeStyle = "rgba(0,0,0,.7)";
        const w = o.out ? "OUT" : "SAFE"; ctx.strokeText(w, bx, by - S * .045); ctx.fillStyle = o.out ? "#f87171" : "#86efac"; ctx.fillText(w, bx, by - S * .045);
      }
    }
    // 송구
    if (res && res.thr) {
      const tSec = (h.tf * .55) + Math.min(1, rt / (RES_MS * .8)) * (span - h.tf * .55);
      const seg = (th, from, to) => { if (tSec < th.t0 || tSec > th.t1 + .2) return null; const q = Math.min(1, (tSec - th.t0) / Math.max(.1, th.t1 - th.t0)); return [from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q, Math.sin(q * Math.PI) * .25]; };
      const a = seg(res.thr, h.land, BXY[res.thr.to]) || (res.thr.relay && seg(res.thr.relay, BXY[2], BXY[1]));
      if (a) { ball = [a[0], a[1]]; ballH = a[2]; } else if (tSec < res.thr.t0) { ball = h.land; ballH = 0; }
    } else if (res && h.type !== "hr") { ball = h.land; ballH = 0; }
    if (ball) {
      const [x, y] = P(ball); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(x, y, S * .008, S * .004, 0, 0, 7); ctx.fill();
      const by = y - ballH * S * .12; ctx.fillStyle = "#fff"; ctx.strokeStyle = "#ef4444"; ctx.lineWidth = S * .002; ctx.beginPath(); ctx.arc(x, by, S * (.008 + ballH * .006), 0, 7); ctx.fill(); ctx.stroke();
    }
    if (opt && opt.run) opt.run.tl = now;
    // 위쪽 안내
    const banner = (txt, sub, col) => {
      ctx.fillStyle = "rgba(2,6,23,.78)"; ctx.fillRect(0, 0, S, S * .1); ctx.fillStyle = col || "#fde047"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `900 ${Math.round(S * .036)}px system-ui,sans-serif`; ctx.fillText(txt, S / 2, S * .038); if (sub) { ctx.fillStyle = "#e2e8f0"; ctx.font = `700 ${Math.round(S * .022)}px system-ui,sans-serif`; ctx.fillText(sub, S / 2, S * .077); }
    };
    const stage = stageOf(play, now);
    const btns = [];
    if (stage === "fly") banner(h.type === "hr" ? "넘어간다!" : h.type === "fly" ? "높이 뜬 공!" : h.type === "gb" ? "땅볼!" : "쭉 뻗어 나가는 타구!", h.bob && t > A_MS * .7 ? `앗! ${FNAME[h.f]}가 공을 더듬었어요!` : `${FNAME[h.f]} 쪽으로`);
    else if (stage === "off") {
      const left = Math.max(0, Math.ceil((play.at + A_MS + OFF_MS - now) / 1000)), sel = (opt && opt.sel) || play.sel || [], ch = offChoices(h, sel);
      if (me === "off") {
        banner("🏃 방향키로 달려요!", `↑ 2루 · ← 3루 · ↓ 홈 · → 1루(귀루)  ·  Space 출발 · ${left}초`);
        // 방향키 묶음 (키보드처럼 ↑ / ← ↓ →): 누르면 그 루로 진루, 원래 루 쪽 키는 귀루
        const kw = .12, kh = .062, gx = .5 - kw * 1.5 - .006, gy = .8, at = { 2: [gx + kw + .006, gy], 3: [gx, gy + kh + .008], 4: [gx + kw + .006, gy + kh + .008], 1: [gx + (kw + .006) * 2, gy + kh + .008] };
        for (const b of [2, 3, 4, 1]) {
          const can = !!keyAct(h, sel, b), going = ch.some(c => sel[c.k] && c.more === b);
          btns.push({ id: "k" + b, base: b, on: going, off: !can, label: `${KEY[b]} ${BNAME[b]}`, x: at[b][0], y: at[b][1], w: kw, h: kh });
        }
        btns.push({ id: "go", label: "출발 ▶", x: gx + (kw + .006) * 3 + .03, y: gy + kh + .008, w: kw * 1.15, h: kh, main: true });
      } else banner("🏃 상대가 주루를 고르는 중…", `${left}초`, "#93c5fd");
    } else if (stage === "def") {
      banner("🧤 수비가 공을 잡아 송구!", "", "#fca5a5");
    } else if (stage === "res") {
      if (rt > RES_MS * .62) banner(LABEL[res.lab] || "", res.runs ? `${res.runs}점!` : res.outs ? `${res.outs}아웃` : "", res.lab === "HR" || res.lab === "IHR" ? "#fde047" : res.outs ? "#fca5a5" : "#86efac");
    }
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
  function stageOf(play, now) {
    if (play.res) return now >= play.res.at ? "res" : "fly";
    if (now - play.at < A_MS) return "fly";
    if (!play.off) return "off";
    return "def";
  }
  window.BBPlay = { KEY, keyAct, PLAYABLE, A_MS, OFF_MS, DEF_MS, RES_MS, make, targets, offChoices, defChoices, aiOff, aiDef, resolve, draw, stageOf, LABEL };
})();
