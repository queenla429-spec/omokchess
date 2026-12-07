/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== 🏎️ 카트 레이스 (하늘에서 내려다보는 시점 · 3바퀴 · 아이템 · 맵 3개) =====
   - 맵: 🏘️ 손가락 마을 · 🌴 야자수 해변 · ❄️ 눈꽃 산길
   - 길 양옆 초록 잔디를 밟으면 느려져요. 그 바깥은 울타리.
   - 조작: 자동으로 달려요. ← → 방향 · ↓ 브레이크 · 스페이스(또는 Shift·Z) 드리프트 · 엔터(또는 X) 아이템  (태블릿: 화면 아래 버튼)
   - 드리프트로 게이지를 채우면 🔥 부스터! 드리프트를 놓는 순간 짧은 「순간 부스터」
   - 아이템: 🔥 부스터 · 🍌 바나나 · 🚀 미사일(바로 앞 카트) · 🛡️ 실드 · ⚡ 번개(나 빼고 모두 느려져요)
   - 화면: 바닥은 WebGL로 원근감 있게(모드7 방식), 카트·집·나무는 입체로 그려요. WebGL이 안 되면 위에서 보는 화면으로 바뀌어요. */
(function () {
  const HALF = 88, GRASS = 72, LAPS = 3;
  const FONT = "system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  // =====================================================================
  //  맵 3개
  // =====================================================================
  const TRACK_DEFS = [
    { id: "village", name: "빌리지 손가락", icon: "🏘️", world: [4000, 2900],
      ctrl: [[1000, 2600], [1800, 2625], [2600, 2600], [3200, 2520], [3560, 2250], [3660, 1900], [3560, 1550], [3410, 1300], [3395, 900], [3415, 560], [3335, 370], [3200, 320], [3070, 390], [3015, 620], [3005, 1000], [3020, 1260], [2950, 1430], [2820, 1475], [2690, 1410], [2640, 1150], [2630, 700], [2645, 430], [2570, 250], [2440, 205], [2310, 275], [2260, 500], [2250, 900], [2270, 1260], [2195, 1430], [2060, 1475], [1930, 1410], [1880, 1160], [1872, 860], [1878, 660], [1815, 485], [1685, 440], [1555, 505], [1505, 720], [1495, 1010], [1440, 1290], [1290, 1540], [1000, 1650], [700, 1705], [455, 1900], [380, 2200], [500, 2455], [750, 2585]],
      water: [[620, 600], [900, 470], [1200, 560], [1330, 820], [1260, 1150], [1020, 1330], [720, 1300], [520, 1080], [480, 820]],
      th: { ground: ["#6cbf58", "#79c964", "#5eb04c"], shoulder: "#7bc962", fence: "#8b6a3e", road: "#5a5f68", line: "rgba(255,255,255,.8)", water: ["#58b4ef", "#2f86d3"], rim: "#e2cf95",
        sky: ["#3f8fe0", "#cfe9ff"], fog: "#d6eaff", hill: ["#5aa65f", "#3f8a4a"], out: "#6cbf58" },
      scene: { houses: 70, trees: 240, kind: "village" } },
    { id: "beach", name: "야자수 해변", icon: "🌴", world: [4200, 3000],
      ctrl: [[900, 2560], [1700, 2600], [2500, 2560], [3200, 2420], [3700, 2120], [3820, 1700], [3600, 1330], [3200, 1250], [2900, 1450], [2600, 1700], [2200, 1660], [2000, 1380], [2150, 1080], [2550, 930], [3000, 820], [3350, 620], [3320, 330], [2900, 230], [2300, 260], [1750, 360], [1300, 560], [1050, 850], [1150, 1150], [1400, 1420], [1300, 1760], [950, 1900], [620, 2080], [560, 2350], [700, 2510]],
      water: [[0, 1900], [380, 1950], [430, 2250], [380, 2700], [700, 2850], [1500, 2860], [2600, 2840], [3600, 2800], [4200, 2700], [4200, 3000], [0, 3000]],
      th: { ground: ["#efd79c", "#f6e2ae", "#e2c584"], shoulder: "#86c96a", fence: "#c98f4a", road: "#5d6470", line: "rgba(255,240,200,.85)", water: ["#3fc6e8", "#1678c9"], rim: "#fff3cf",
        sky: ["#2d9be8", "#e6f7ff"], fog: "#e8f6ff", hill: ["#7cc9d9", "#4ea6c2"], out: "#3fa9dd" },
      scene: { houses: 26, trees: 170, kind: "beach" } },
    { id: "snow", name: "눈꽃 산길", icon: "❄️", world: [4000, 3000],
      ctrl: [[700, 2620], [1500, 2660], [2400, 2610], [3100, 2470], [3500, 2150], [3470, 1820], [3050, 1720], [2450, 1760], [1950, 1720], [1640, 1540], [1760, 1320], [2300, 1270], [3000, 1270], [3460, 1080], [3430, 760], [2950, 650], [2250, 700], [1600, 660], [1150, 470], [720, 470], [470, 760], [520, 1200], [720, 1600], [680, 2000], [470, 2320], [520, 2520]],
      water: [[1050, 900], [1350, 860], [1500, 1050], [1420, 1280], [1150, 1350], [980, 1200], [950, 1020]],
      th: { ground: ["#eef4fb", "#ffffff", "#dde8f4"], shoulder: "#78b56d", fence: "#7a5a3c", road: "#6b7280", line: "rgba(200,235,255,.9)", water: ["#c9ecff", "#8fd0f5"], rim: "#ffffff",
        sky: ["#8fb3d9", "#eef6ff"], fog: "#eef4fb", hill: ["#dfe9f5", "#a9bed6"], out: "#eef4fb" },
      scene: { houses: 24, trees: 260, kind: "snow" } }
  ];

  function catmull(P, step) {
    const out = [], n = P.length;
    for (let i = 0; i < n; i++) {
      const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      const m = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let j = 0; j < m; j++) {
        const t = j / m, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    return out;
  }
  function resample(pts, gap) {
    const out = [pts[0]]; let carry = 0; const all = pts.concat([pts[0]]);
    for (let i = 1; i < all.length; i++) {
      let [ax, ay] = all[i - 1]; const [bx, by] = all[i]; let seg = Math.hypot(bx - ax, by - ay);
      while (carry + seg >= gap) { const t = (gap - carry) / seg; ax += (bx - ax) * t; ay += (by - ay) * t; seg = Math.hypot(bx - ax, by - ay); out.push([ax, ay]); carry = 0; }
      carry += seg;
    }
    if (Math.hypot(out[out.length - 1][0] - out[0][0], out[out.length - 1][1] - out[0][1]) < gap * .5) out.pop();
    return out;
  }
  const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; } return c; }

  const TRACKS = [];
  function track(idx) {
    idx = Math.max(0, Math.min(TRACK_DEFS.length - 1, idx | 0));
    if (TRACKS[idx]) return TRACKS[idx];
    const d = TRACK_DEFS[idx], [WW, WH] = d.world;
    const PTS = resample(catmull(d.ctrl, 6), 10), N = PTS.length;
    const TAN = PTS.map((p, i) => { const q = PTS[(i + 1) % N], o = PTS[(i - 1 + N) % N]; const dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; });
    const ANG = TAN.map(t => Math.atan2(t[1], t[0]));
    const wrap = i => ((i % N) + N) % N;
    const BEND = PTS.map((p, i) => Math.abs(angDiff(ANG[wrap(i + 22)], ANG[i])));
    const boxes = [];
    [.12, .33, .52, .71, .88].forEach((f, r) => { const i = Math.round(f * N), p = PTS[i], t = TAN[i]; for (const lat of [-54, -18, 18, 54]) boxes.push({ id: `${r}${lat}`, x: p[0] - t[1] * lat, y: p[1] + t[0] * lat }); });
    const trackDist = (x, y) => { let bd = Infinity; for (let i = 0; i < N; i += 3) { const p = PTS[i], q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) bd = q; } return Math.sqrt(bd); };
    // 꾸미기 (항상 같은 모양)
    const r = rng(11 + idx * 97), houses = [], trees = [], flowers = [];
    const ROOF = d.scene.kind === "snow" ? ["#f4f7fb"] : d.scene.kind === "beach" ? ["#d9a94e", "#c98f3a", "#e0b85e"] : ["#d9534f", "#e07b39", "#3f7fbf", "#8e5bb5", "#c94f7c", "#4f9d69"];
    for (let k = 0; k < 1500 && houses.length < d.scene.houses; k++) {
      const x = 100 + r() * (WW - 200), y = 100 + r() * (WH - 200), w = 80 + r() * 60, h = 70 + r() * 50;
      if (trackDist(x, y) < HALF + GRASS + Math.max(w, h) * .8 || inPoly(x, y, d.water)) continue;
      if (houses.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 30 && Math.abs(o.y - y) < (o.h + h) / 2 + 30)) continue;
      houses.push({ x, y, w, h, hz: 55 + r() * 35, roof: ROOF[Math.floor(r() * ROOF.length)], rot: Math.round(r() * 4) * Math.PI / 2 + (r() - .5) * .2,
        wall: d.scene.kind === "snow" ? "#8a5a3c" : d.scene.kind === "beach" ? "#f6efe0" : ["#f3e7cf", "#f7f1e6", "#efe0c4"][k % 3] });
    }
    for (let k = 0; k < 5000 && trees.length < d.scene.trees; k++) {
      const x = r() * WW, y = r() * WH, s = 24 + r() * 22;
      if (trackDist(x, y) < HALF + GRASS + s + 8 || inPoly(x, y, d.water)) continue;
      if (houses.some(o => Math.abs(o.x - x) < o.w / 2 + s && Math.abs(o.y - y) < o.h / 2 + s)) continue;
      const kind = d.scene.kind === "beach" ? (r() < .78 ? "palm" : "umb") : d.scene.kind === "snow" ? (r() < .88 ? "pine" : "snowman") : (r() < .85 ? "tree" : "bush");
      trees.push({ x, y, s, kind, c: r() });
    }
    for (let k = 0; k < 600; k++) { const x = r() * WW, y = r() * WH; if (trackDist(x, y) > HALF + 16 && !inPoly(x, y, d.water)) flowers.push({ x, y, c: k }); }
    const T = { idx, def: d, id: d.id, name: d.name, icon: d.icon, th: d.th, W: WW, H: WH, PTS, N, TAN, ANG, BEND, wrap, boxes, water: d.water, houses, trees, flowers };
    TRACKS[idx] = T; return T;
  }
  function nearest(T, x, y, hint, back = 30, fwd = 60) {
    let best = hint, bd = Infinity;
    for (let k = -back; k <= fwd; k++) { const i = T.wrap(hint + k), p = T.PTS[i], q = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (q < bd) { bd = q; best = i; } }
    const p = T.PTS[best], t = T.TAN[best];
    return { i: best, d: Math.sqrt(bd), lat: (x - p[0]) * -t[1] + (y - p[1]) * t[0] };
  }

  // =====================================================================
  //  아이템
  // =====================================================================
  const ITEMS = { boost: { icon: "🔥", name: "부스터" }, banana: { icon: "🍌", name: "바나나" }, missile: { icon: "🚀", name: "미사일" }, shield: { icon: "🛡️", name: "실드" }, zap: { icon: "⚡", name: "번개" } };
  function rollItem(r, rand = Math.random) {
    const w = [["banana", 34 - 22 * r], ["shield", 24 - 10 * r], ["boost", 20 + 14 * r], ["missile", 14 + 18 * r], ["zap", 2 + 12 * r]];
    if (r === 0) w[3][1] = 4;
    const t = w.reduce((a, x) => a + x[1], 0); let v = rand() * t;
    for (const [k, x] of w) { if ((v -= x) <= 0) return k; } return "banana";
  }

  // =====================================================================
  //  카트 물리
  // =====================================================================
  const MAXV = 470, ACC = 330, BRAKE = 700, GRASS_V = 175, TURN = 2.7, TURN_DRIFT = 3.5, GRIP = 9, GRIP_DRIFT = 2.1, R_KART = 16;
  const COLORS = ["#e53935", "#1e88e5", "#43a047", "#fb8c00"];
  function gridPos(T, seat) { const row = Math.floor(seat / 2), side = seat % 2 ? 1 : -1, i = T.wrap(-5 - row * 11), p = T.PTS[i], t = T.TAN[i]; return { x: p[0] - t[1] * side * 34, y: p[1] + t[0] * side * 34, a: T.ANG[i], i }; }
  function newKart(T, seat) { const g = gridPos(T, seat); return { seat, x: g.x, y: g.y, a: g.a, m: g.a, v: 0, i: g.i, lap: 0, cp: 0, gauge: 0, item: null, boostT: 0, spinT: 0, shieldT: 0, zapT: 0, driftT: 0, drifting: false, fin: null, wrongT: 0, grass: false }; }
  function step(T, k, inp, dt) {
    const boosting = k.boostT > 0, zapped = k.zapT > 0;
    k.boostT = Math.max(0, k.boostT - dt); k.shieldT = Math.max(0, k.shieldT - dt); k.zapT = Math.max(0, k.zapT - dt);
    const near = nearest(T, k.x, k.y, k.i), onGrass = near.d > HALF; k.grass = onGrass; const st = k.st || {};
    const vmax = (onGrass ? GRASS_V * (st.gr || 1) : MAXV * (st.sp || 1)) * (boosting ? (onGrass ? 1.25 : 1 + .45 * (st.bo || 1)) : 1) * (zapped ? .62 : 1) * (k.bonus || 1);
    if (k.spinT > 0) { k.spinT = Math.max(0, k.spinT - dt); k.a += 11 * dt; k.v *= Math.pow(.25, dt); k.drifting = false; }
    else {
      if (inp.brake) k.v = k.v > 0 ? Math.max(-120, k.v - BRAKE * dt) : Math.max(-120, k.v - ACC * .5 * dt);
      else if (k.v < vmax) k.v = Math.min(vmax, k.v + ACC * (st.ac || 1) * (boosting ? 2.2 : 1) * (onGrass ? .6 : 1) * dt);
      if (k.v > vmax) k.v = Math.max(vmax, k.v - (onGrass ? 1100 : 400) * dt);   // 잔디: 빠르게 느려져요
      const wasDrift = k.drifting;
      k.drifting = !!inp.drift && Math.abs(inp.steer) > .1 && k.v > 180;
      const sp = Math.min(1, Math.abs(k.v) / 160) * Math.sign(k.v || 1);
      k.a += (inp.steer || 0) * (k.drifting ? TURN_DRIFT : TURN) * (st.tu || 1) * sp * dt;
      if (k.drifting) { k.driftT += dt; k.gauge = Math.min(100, k.gauge + Math.abs(angDiff(k.a, k.m)) * (k.v / MAXV) * dt * 150 * (st.dr || 1)); }
      else if (wasDrift) { if (k.driftT > .45 && !k.boostT) k.boostT = .45; k.driftT = 0; }
      if (k.gauge >= 100 && !k.item) { k.item = "boost"; k.gauge = 0; k.gotItem = performance.now(); }
    }
    k.m += angDiff(k.a, k.m) * Math.min(1, (k.drifting ? GRIP_DRIFT : GRIP) * dt);
    k.x += Math.cos(k.m) * k.v * dt; k.y += Math.sin(k.m) * k.v * dt;
    k.dist = (k.dist || 0) + k.v * dt;
    const n2 = nearest(T, k.x, k.y, near.i), lim = HALF + GRASS;
    if (n2.d > lim) { const p = T.PTS[n2.i], t = T.TAN[n2.i], s = Math.sign(n2.lat) || 1; k.x = p[0] - t[1] * s * (lim - 1); k.y = p[1] + t[0] * s * (lim - 1); k.v *= .55; k.m += angDiff(T.ANG[n2.i], k.m) * .6; k.bump = performance.now(); }
    const prev = k.i, N = T.N; k.i = n2.i;
    for (const [bit, f] of [[1, .25], [2, .5], [4, .75]]) if (Math.abs(k.i - Math.round(f * N)) < 25) k.cp |= bit;
    if (prev > N * .8 && k.i < N * .2) { if (k.lap === 0 || k.cp === 7) { k.lap++; k.cp = 0; k.lapAt = performance.now(); } }
    else if (prev < N * .2 && k.i > N * .8 && k.lap > 0) { k.lap--; k.cp = 7; }
    k.wrongT = Math.cos(k.a - T.ANG[k.i]) < -.3 && k.v > 60 ? k.wrongT + dt : 0;
  }
  const AI_CFG = { easy: { sp: .80, look: 14, drift: 0, err: .16, item: [2.5, 6] }, normal: { sp: .90, look: 16, drift: .35, err: .08, item: [1.5, 4] }, hard: { sp: .985, look: 18, drift: .8, err: .03, item: [.8, 2.5] } };
  function aiInput(T, k, lvl, rub = 1) {
    const cfg = AI_CFG[lvl] || AI_CFG.normal, ahead = T.wrap(k.i + cfg.look + Math.round(Math.abs(k.v) / 45)), p = T.PTS[ahead], t = T.TAN[ahead], lane = k.lane || 0;
    const d = angDiff(Math.atan2(p[1] + t[0] * lane - k.y, p[0] - t[1] * lane - k.x), k.a);
    k.wob = ((k.wob || 0) + (Math.random() - .5) * cfg.err) * .95;
    const bend = T.BEND[k.i]; k.bonus = cfg.sp * rub;
    return { steer: Math.max(-1, Math.min(1, d * 2.4 + k.wob)), brake: bend > 1.7 && k.v > MAXV * .62 * cfg.sp || bend > 1.1 && k.v > MAXV * .8 * cfg.sp, drift: bend > .9 && Math.random() < cfg.drift };
  }

  // =====================================================================
  //  땅 그림 (위에서 본 지도) — 3인칭 바닥 무늬 · 미니맵 · 예비 화면에 같이 써요
  // =====================================================================
  function shade(h, f) { const t = String(h), mm = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(t), n = mm ? 0 : parseInt(t.slice(1), 16), r = mm ? +mm[1] : n >> 16, g = mm ? +mm[2] : (n >> 8) & 255, b = mm ? +mm[3] : n & 255, m = v => Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${m(r)},${m(g)},${m(b)})`; }
  const pathCache = {};
  function trackPath(T) { if (pathCache[T.idx]) return pathCache[T.idx]; const p = new Path2D(); T.PTS.forEach((q, i) => p[i ? "lineTo" : "moveTo"](q[0], q[1])); p.closePath(); return (pathCache[T.idx] = p); }
  function paintGround(ctx, T, opts = {}) {   // 월드 좌표로 그려요 (ctx 변환은 밖에서)
    const th = T.th, r = rng(5 + T.idx), tp = trackPath(T);
    ctx.fillStyle = th.ground[0]; ctx.fillRect(-200, -200, T.W + 400, T.H + 400);
    for (let i = 0; i < (opts.light ? 1500 : 9000); i++) { ctx.fillStyle = th.ground[1 + (i % 2)]; ctx.fillRect(r() * T.W, r() * T.H, 6 + r() * 10, 4); }
    // 물 (호수 · 바다 · 얼음)
    ctx.beginPath(); T.water.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p[0], p[1])); ctx.closePath();
    ctx.lineJoin = "round"; ctx.lineWidth = 46; ctx.strokeStyle = th.rim; ctx.stroke();
    const xs = T.water.map(p => p[0]), ys = T.water.map(p => p[1]);
    const wg = ctx.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)); wg.addColorStop(0, th.water[0]); wg.addColorStop(1, th.water[1]);
    ctx.fillStyle = wg; ctx.fill();
    if (!opts.light) { ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 5; for (let i = 0; i < 60; i++) { const x = Math.min(...xs) + r() * (Math.max(...xs) - Math.min(...xs)), y = Math.min(...ys) + r() * (Math.max(...ys) - Math.min(...ys)); if (!inPoly(x, y, T.water)) continue; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 30, y - 10, x + 60, y); ctx.stroke(); } }
    // 꽃 · 조개 · 눈 결정
    if (!opts.light) for (const f of T.flowers) { ctx.fillStyle = T.id === "snow" ? "#cfe0f2" : T.id === "beach" ? ["#ffffff", "#f8b4c8", "#ffd6a0"][f.c % 3] : ["#ffd84d", "#ff7eb6", "#ffffff", "#ff9f43"][f.c % 4]; ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 7); ctx.fill(); }
    // 집 그림자 자리 (바닥에 살짝)
    if (opts.houses) for (const h of T.houses) { ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(-h.w / 2 - 8, -h.h / 2 - 8, h.w + 16, h.h + 16); ctx.restore(); }
    // 도로
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.strokeStyle = th.fence; ctx.lineWidth = (HALF + GRASS) * 2 + 14; ctx.stroke(tp);
    ctx.strokeStyle = shade(th.fence, 1.25); ctx.lineWidth = (HALF + GRASS) * 2 + 4; ctx.stroke(tp);
    ctx.strokeStyle = th.shoulder; ctx.lineWidth = (HALF + GRASS) * 2 - 6; ctx.stroke(tp);
    if (!opts.light) { ctx.setLineDash([10, 22]); ctx.strokeStyle = shade(th.shoulder, .86); ctx.lineWidth = (HALF + GRASS) * 2 - 30; ctx.stroke(tp); ctx.setLineDash([]); }
    ctx.setLineDash([34, 34]); ctx.strokeStyle = "#e53935"; ctx.lineWidth = HALF * 2 + 22; ctx.stroke(tp);
    ctx.lineDashOffset = 34; ctx.strokeStyle = "#f5f5f5"; ctx.stroke(tp); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    ctx.strokeStyle = th.road; ctx.lineWidth = HALF * 2; ctx.stroke(tp);
    if (!opts.light) { ctx.strokeStyle = "rgba(255,255,255,.06)"; ctx.lineWidth = HALF * 1.3; ctx.stroke(tp); ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.lineWidth = HALF * .5; ctx.stroke(tp); }
    ctx.setLineDash([40, 40]); ctx.strokeStyle = th.line; ctx.lineWidth = 7; ctx.stroke(tp); ctx.setLineDash([]);
    // 출발선 · 대시 화살표
    const p = T.PTS[0]; ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(T.ANG[0]);
    for (let rr = 0; rr < 3; rr++) for (let c = -6; c < 6; c++) { ctx.fillStyle = (rr + c) % 2 ? "#111" : "#fff"; ctx.fillRect(-12 + rr * 8, c * HALF / 6, 8, HALF / 6); }
    ctx.restore();
    for (const f of [.2, .42, .62, .8]) {   // 길 위 화살표
      const i = Math.round(f * T.N), q = T.PTS[i]; ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(T.ANG[i]); ctx.fillStyle = "rgba(255,255,255,.55)";
      for (const s of [-40, 40]) { ctx.beginPath(); ctx.moveTo(26, s); ctx.lineTo(-10, s - 20); ctx.lineTo(-2, s); ctx.lineTo(-10, s + 20); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }
  const mmCache = {};
  function minimap(T) {
    if (mmCache[T.idx]) return mmCache[T.idx];
    const W = 220, H = Math.round(W * T.H / T.W), c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d"), s = W / T.W;
    g.fillStyle = "rgba(15,30,25,.7)"; g.fillRect(0, 0, W, H);
    g.save(); g.scale(s, s);
    g.fillStyle = T.th.water[1]; g.globalAlpha = .7; g.beginPath(); T.water.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = "#f1f5f9"; g.lineWidth = HALF * 1.7; g.lineJoin = "round"; g.stroke(trackPath(T)); g.restore();
    const p = T.PTS[0], t = T.TAN[0]; g.strokeStyle = "#111"; g.lineWidth = 3; g.beginPath(); g.moveTo((p[0] + t[1] * 80) * s, (p[1] - t[0] * 80) * s); g.lineTo((p[0] - t[1] * 80) * s, (p[1] + t[0] * 80) * s); g.stroke();
    return (mmCache[T.idx] = c);
  }

  // =====================================================================
  //  3인칭 바닥 (WebGL 모드7) — 한 번 만들어 모든 화면이 같이 써요
  // =====================================================================
  const GL = { cv: null, gl: null, prog: null, tex: {}, fail: false };
  function glInit() {
    if (GL.gl || GL.fail) return GL.gl;
    if (window.__kartNoGL) return null;   // (점검용: 위에서 보는 화면)
    try {
      const cv = document.createElement("canvas"), gl = cv.getContext("webgl", { antialias: false, alpha: false, preserveDrawingBuffer: false }) || cv.getContext("experimental-webgl");
      if (!gl) { GL.fail = true; return null; }
      const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
      const fs = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D tex;uniform vec2 res,world;uniform vec3 cam,F,R,U,skyT,skyH,fog,outc;uniform vec2 tn;uniform float fogA,fogB,dark;
void main(){vec2 n=gl_FragCoord.xy/res*2.-1.;vec3 d=F+R*(n.x*tn.x)+U*(n.y*tn.y);
if(d.z>-0.0005){float h=clamp(n.y*1.6,0.,1.);gl_FragColor=vec4(mix(skyH,skyT,h)*(1.-dark*.6),1.);return;}
float t=-cam.z/d.z;vec2 w=cam.xy+d.xy*t;float dist=t*length(d);vec2 uv=w/world;
vec3 c=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?outc:texture2D(tex,uv).rgb;
c*=(1.-dark*.55);float f=smoothstep(fogA,fogB,dist);gl_FragColor=vec4(mix(c,fog*(1.-dark*.6),f),1.);}`;
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      GL.u = {}; for (const n of ["tex", "res", "world", "cam", "F", "R", "U", "skyT", "skyH", "fog", "outc", "tn", "fogA", "fogB", "dark"]) GL.u[n] = gl.getUniformLocation(prog, n);
      GL.cv = cv; GL.gl = gl; GL.prog = prog; GL.aniso = gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
      GL.big = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096 && !/Android|iPad|iPhone|CrOS/.test(navigator.userAgent);
      return gl;
    } catch (err) { console.warn("kart webgl", err); GL.fail = true; return null; }
  }
  function glTexture(T) {
    const gl = GL.gl; if (GL.tex[T.idx]) return GL.tex[T.idx];
    const tw = GL.big ? 4096 : 2048, thh = GL.big ? 4096 : 2048, c = document.createElement("canvas"); c.width = tw; c.height = thh;
    const g = c.getContext("2d"); g.scale(tw / T.W, thh / T.H); paintGround(g, T, { houses: true });
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (GL.aniso) gl.texParameterf(gl.TEXTURE_2D, GL.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(GL.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return (GL.tex[T.idx] = tex);
  }
  const hex3 = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  function glRender(T, cam, W, H, night) {
    const gl = GL.gl, cv = GL.cv; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.useProgram(GL.prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, glTexture(T)); gl.uniform1i(GL.u.tex, 0);
    const u = GL.u, th = T.th;
    gl.uniform2f(u.res, W, H); gl.uniform2f(u.world, T.W, T.H);
    gl.uniform3f(u.cam, cam.x, cam.y, cam.z); gl.uniform3fv(u.F, cam.F); gl.uniform3fv(u.R, cam.R); gl.uniform3fv(u.U, cam.U); gl.uniform2f(u.tn, cam.tx, cam.ty);
    gl.uniform3fv(u.skyT, night ? [.04, .06, .2] : hex3(th.sky[0])); gl.uniform3fv(u.skyH, night ? [.18, .16, .38] : hex3(th.sky[1])); gl.uniform3fv(u.fog, night ? [.12, .12, .3] : hex3(th.fog)); gl.uniform3fv(u.outc, hex3(th.out));
    gl.uniform1f(u.fogA, 1400); gl.uniform1f(u.fogB, 3600); gl.uniform1f(u.dark, night ? .55 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }

  // ---- 3D 투영 ----
  function makeCam(x, y, yaw, W, H) {
    const pitch = .36, dist = 290, h = 140;   // [변경] 더 뒤 · 더 위에서 봐요
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const ty = .43, tx = ty * W / H;
    return { x: x - cy * dist, y: y - sy * dist, z: h, F: [cy * cp, sy * cp, -sp], R: [-sy, cy, 0], U: [cy * sp, sy * sp, cp], tx, ty, W, H, yaw };
  }
  function proj(c, x, y, z) {
    const rx = x - c.x, ry = y - c.y, rz = z - c.z;
    const d = rx * c.F[0] + ry * c.F[1] + rz * c.F[2]; if (d < 8) return null;
    const sx = (rx * c.R[0] + ry * c.R[1]) / (d * c.tx), sy = (rx * c.U[0] + ry * c.U[1] + rz * c.U[2]) / (d * c.ty);
    return { x: c.W / 2 * (1 + sx), y: c.H / 2 * (1 - sy), d, s: c.H / 2 / (d * c.ty) };   // s = 1 단위가 몇 픽셀인지
  }
  // 상자 하나 (월드 좌표 꼭짓점 8개) — 보이는 면만 칠해요
  function box3(ctx, c, P, col, light = 1) {
    // P: [x,y,z] 8개 (아래 4: 0..3, 위 4: 4..7, 반시계)
    const q = P.map(p => proj(c, p[0], p[1], p[2])); if (q.some(v => !v)) return;
    const faces = [[4, 5, 6, 7, 1.15], [0, 1, 5, 4, .9], [1, 2, 6, 5, .78], [2, 3, 7, 6, .66], [3, 0, 4, 7, .82]];
    const cx = P.reduce((a, p) => a + p[0], 0) / 8, cy = P.reduce((a, p) => a + p[1], 0) / 8, cz = P.reduce((a, p) => a + p[2], 0) / 8;
    for (const [a, b, d2, e, lt] of faces) {
      // 바깥을 향한 면 + 카메라 쪽이면 그려요
      const fx = (P[a][0] + P[b][0] + P[d2][0] + P[e][0]) / 4, fy = (P[a][1] + P[b][1] + P[d2][1] + P[e][1]) / 4, fz = (P[a][2] + P[b][2] + P[d2][2] + P[e][2]) / 4;
      const nx = fx - cx, ny = fy - cy, nz = fz - cz;
      if (nx * (c.x - fx) + ny * (c.y - fy) + nz * (c.z - fz) <= 0) continue;
      ctx.fillStyle = shade(col, lt * light); ctx.beginPath(); ctx.moveTo(q[a].x, q[a].y); ctx.lineTo(q[b].x, q[b].y); ctx.lineTo(q[d2].x, q[d2].y); ctx.lineTo(q[e].x, q[e].y); ctx.closePath(); ctx.fill();
    }
  }
  function boxPts(x, y, a, x0, x1, y0, y1, z0, z1, s = 1) {
    const ca = Math.cos(a), sa = Math.sin(a), w = (lx, ly, z) => [x + (lx * ca - ly * sa) * s, y + (lx * sa + ly * ca) * s, z * s];
    return [w(x0, y0, z0), w(x1, y0, z0), w(x1, y1, z0), w(x0, y1, z0), w(x0, y0, z1), w(x1, y0, z1), w(x1, y1, z1), w(x0, y1, z1)];
  }
  // =====================================================================
  //  [추가] 레이서 10명 · 카트 6종 (모두 이 앱만의 캐릭터예요)
  // =====================================================================
  const SKINS = ["#ffd9b8", "#f6c7a0", "#e8b48a", "#c98b62", "#fde2c8", "#a86b45", "#7a4a2e", "#ffe4d0"];
  const CHARS = [
    { name: "하늘", hair: "#3b2416", style: "short", hat: "cap", hatC: "#2563eb", shirt: "#60a5fa", skin: 0, eye: "#2b1a10" },
    { name: "봄이", hair: "#6b3a1f", style: "pigtails", hat: "none", shirt: "#f472b6", skin: 4, eye: "#3a2416", acc: "blush" },
    { name: "번개", hair: "#facc15", style: "spiky", hat: "band", hatC: "#ef4444", shirt: "#ef4444", skin: 1, eye: "#1f2937" },
    { name: "루나", hair: "#7c3aed", style: "long", hat: "none", shirt: "#a78bfa", skin: 0, eye: "#4c1d95", acc: "star" },
    { name: "도토리", hair: "#8b5a2b", style: "bowl", hat: "none", shirt: "#f59e0b", skin: 2, eye: "#2b1a10", acc: "freckle" },
    { name: "민트", hair: "#1f2937", style: "short", hat: "beanie", hatC: "#10b981", shirt: "#34d399", skin: 1, eye: "#1f2937" },
    { name: "코코", hair: "#2b1a10", style: "curly", hat: "none", shirt: "#fb923c", skin: 3, eye: "#1a0f08" },
    { name: "해피", hair: "#111827", style: "side", hat: "none", shirt: "#22d3ee", skin: 0, eye: "#111827", acc: "glasses" },
    { name: "초코", hair: "#5b3416", style: "buns", hat: "none", shirt: "#fde047", skin: 2, eye: "#2b1a10", acc: "blush" },
    { name: "별이", hair: "#e5e7eb", style: "pony", hat: "helmet", hatC: "#f8fafc", shirt: "#6366f1", skin: 4, eye: "#1e3a8a", acc: "star" },
    // 🔒 히든 캐릭터 (조건을 채우면 나타나요)
    { name: "그림자", hair: "#111827", style: "short", hat: "ninja", hatC: "#1f2937", shirt: "#111827", skin: 1, eye: "#dc2626", hidden: true, req: { t: "wins", n: 30 }, hint: "카트 레이스에서 1등을 아주 많이 하면…" },
    { name: "토리", hair: "#f5f5f4", style: "long", hat: "wizard", hatC: "#4c1d95", shirt: "#6d28d9", skin: 4, eye: "#7c3aed", acc: "blush", hidden: true, req: { t: "games", n: 100 }, hint: "카트 레이스를 정말 정말 많이 달리면…" }
  ];
  // 능력치(1.0 = 기본): sp 최고 속도 · ac 가속 · tu 핸들링 · dr 드리프트 게이지 · gr 잔디에서 속도 · bo 부스터 세기
  //  획득 조건 req: { t: "wins" | "games" | "tier" | "vic", n / id }
  const KARTS = [
    { id: "practice", name: "연습 카트", body: "#2563eb", trim: "#ffffff", seat: "#374151", type: "basic", desc: "누구나 처음 타는 기본 카트", st: { sp: 1, ac: 1, tu: 1, dr: 1, gr: 1, bo: 1 } },
    { id: "candy", name: "캔디 카트", body: "#ec4899", trim: "#fde68a", seat: "#7c2d5a", type: "basic", desc: "출발이 빠르고 잘 꺾여요", req: { t: "wins", n: 10 }, st: { sp: .99, ac: 1.12, tu: 1.05, dr: 1.05, gr: 1, bo: 1 } },
    { id: "buggy", name: "모래 버기", body: "#16a34a", trim: "#f59e0b", seat: "#3f3f46", type: "buggy", desc: "잔디에서도 덜 느려져요", req: { t: "games", n: 50 }, st: { sp: .995, ac: 1.04, tu: 1, dr: .95, gr: 1.35, bo: 1 } },
    { id: "speed", name: "스피드 레이서", body: "#e53935", trim: "#ffd84d", seat: "#1f2937", type: "spoiler", desc: "최고 속도가 빨라요 (핸들은 조금 무거워요)", req: { t: "wins", n: 50 }, st: { sp: 1.035, ac: .97, tu: .94, dr: 1, gr: .95, bo: 1.03 } },
    { id: "rocket", name: "로켓 카트", body: "#7c3aed", trim: "#f97316", seat: "#2e1065", type: "rocket", desc: "부스터가 아주 세요", req: { t: "wins", n: 100 }, st: { sp: 1.02, ac: .98, tu: .98, dr: 1.12, gr: .95, bo: 1.15 } },
    { id: "diamond", name: "다이아 카트", body: "#7dd3fc", trim: "#e0f2fe", seat: "#1e3a8a", type: "wing", desc: "빠르고 잘 꺾이는 다이아의 카트", req: { t: "tier", id: "diamond" }, st: { sp: 1.03, ac: 1.03, tu: 1.04, dr: 1.05, gr: 1.05, bo: 1.05 } },
    { id: "master", name: "마스터 카트", body: "#581c87", trim: "#f5c542", seat: "#1c1917", type: "wing", desc: "모든 능력이 고르게 좋은 마스터의 카트", req: { t: "tier", id: "master" }, st: { sp: 1.04, ac: 1.05, tu: 1.05, dr: 1.08, gr: 1.08, bo: 1.08 } },
    { id: "victory", name: "승리의 카트", body: "#fbf6e6", trim: "#d4a017", seat: "#1e3a8a", type: "spoiler", desc: "🏆 승리의 스킨을 받은 학생의 카트", req: { t: "vic" }, vic: true, st: { sp: 1.03, ac: 1.04, tu: 1.03, dr: 1.06, gr: 1.05, bo: 1.06 } }
  ];

  const kartDef = id => KARTS.find(k => k.id === id) || KARTS[0];
  // ---- 레이서 그리기 (앉은 모습: 머리 · 몸통 · 팔) ----
  //  cx, cy = 엉덩이 자리(화면), s = 1단위 픽셀, view: "front" | "back", sq = 옆으로 볼 때 가로 줄임(0.55~1), lean = 좌우 기울기
  // [추가] 얼굴형
  function facePath(ctx, S, f, hy, hr) {
    if (f === "oval") { ctx.ellipse(0, S(hy + 1), S(hr * .88), S(hr * 1.02), 0, 0, 7); return; }
    if (f === "wide") { ctx.ellipse(0, S(hy + 1), S(hr * 1.08), S(hr * .92), 0, 0, 7); return; }
    if (f === "square") { const r = S(4), x0 = S(-hr * .96), x1 = S(hr * .96), y0 = S(hy - hr * .9), y1 = S(hy + hr * .95); ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r); ctx.arcTo(x0, y1, x0, y0, r); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); return; }
    if (f === "heart") { ctx.moveTo(S(-hr), S(hy - 2)); ctx.bezierCurveTo(S(-hr), S(hy - hr * 1.15), S(hr), S(hy - hr * 1.15), S(hr), S(hy - 2)); ctx.bezierCurveTo(S(hr), S(hy + 5), S(3.5), S(hy + hr), 0, S(hy + hr * 1.02)); ctx.bezierCurveTo(S(-3.5), S(hy + hr), S(-hr), S(hy + 5), S(-hr), S(hy - 2)); ctx.closePath(); return; }
    ctx.ellipse(0, S(hy + .5), S(hr), S(hr * .95), 0, 0, 7);
  }
  // [추가] 눈 · 눈썹 · 코 · 입 · 볼
  function drawFace(ctx, S, C, hy) {
    const ey = C.eyes || "round", line = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = S(w); ctx.lineCap = "round"; };
    for (const sx of [-1, 1]) {
      const ex = S(sx * 3.8), eyY = S(hy + 1.8);
      if (ey === "round" || ey === "big" || (ey === "wink" && sx < 0)) {
        const k = ey === "big" ? 1.2 : 1;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex, S(hy + 1.5), S(2.3 * k), S(2.9 * k), 0, 0, 7); ctx.fill();
        ctx.fillStyle = C.eye; ctx.beginPath(); ctx.ellipse(ex + S(.3), S(hy + 2), S(1.6 * k), S(2.2 * k), 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex - S(.3), S(hy + .9), S(.7 * k), 0, 7); ctx.fill();
        if (ey === "big") { ctx.beginPath(); ctx.arc(ex + S(.9), S(hy + 3), S(.4), 0, 7); ctx.fill(); }
      } else if (ey === "smile" || ey === "wink") { line(.9, C.eye); ctx.beginPath(); ctx.arc(ex, S(hy + 2.6), S(2), 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke(); }
      else if (ey === "sleepy") { line(.9, C.eye); ctx.beginPath(); ctx.arc(ex, S(hy + 1), S(2), .1 * Math.PI, .9 * Math.PI); ctx.stroke(); }
      else if (ey === "dot") { ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(ex, eyY, S(1.1), 0, 7); ctx.fill(); }
      else if (ey === "cool") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(ex, eyY, S(2.4), S(1.6), 0, 0, 7); ctx.fill(); ctx.fillStyle = C.eye; ctx.beginPath(); ctx.ellipse(ex + S(sx * .5), eyY, S(1.3), S(1.4), 0, 0, 7); ctx.fill(); line(.8, "#1f2937"); ctx.beginPath(); ctx.moveTo(ex - S(2.6), S(hy + .4)); ctx.lineTo(ex + S(2.6), S(hy + .2)); ctx.stroke(); }
      else if (ey === "star") { ctx.fillStyle = C.eye; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = S(i % 2 ? 1.1 : 2.6); ctx[i ? "lineTo" : "moveTo"](ex + Math.cos(a) * r, eyY + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); }
      // 눈썹
      const bw = C.brow || "none";
      if (bw !== "none") { line(bw === "thick" ? 1.3 : .75, shade(C.hair, .8)); ctx.beginPath(); const by = S(hy - 2.4);
        if (bw === "soft") { ctx.moveTo(ex - S(2), by + S(.4)); ctx.quadraticCurveTo(ex, by - S(.8), ex + S(2), by + S(.4)); }
        else if (bw === "angry") { ctx.moveTo(ex - S(sx * 2.2), by - S(.8)); ctx.lineTo(ex + S(sx * 2), by + S(.8)); }
        else if (bw === "worry") { ctx.moveTo(ex - S(sx * 2.2), by + S(.8)); ctx.lineTo(ex + S(sx * 2), by - S(.6)); }
        else { ctx.moveTo(ex - S(2.2), by); ctx.lineTo(ex + S(2.2), by); }
        ctx.stroke(); }
      if (C.acc === "blush" || C.acc === "star") { ctx.fillStyle = "rgba(255,120,140,.45)"; ctx.beginPath(); ctx.ellipse(S(sx * 6.4), S(hy + 5.2), S(1.9), S(1.1), 0, 0, 7); ctx.fill(); }
    }
    if (C.acc === "freckle") { ctx.fillStyle = "rgba(150,80,40,.55)"; for (const [x, y] of [[-6, 4.6], [-5, 5.6], [5, 4.6], [6, 5.6]]) { ctx.beginPath(); ctx.arc(S(x), S(hy + y), S(.45), 0, 7); ctx.fill(); } }
    if (C.acc === "glasses") { ctx.strokeStyle = "#1f2937"; ctx.lineWidth = S(.7); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * 3.8), S(hy + 1.8), S(3.1), 0, 7); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(S(-.8), S(hy + 1.6)); ctx.lineTo(S(.8), S(hy + 1.6)); ctx.stroke(); }
    if (C.acc === "bandaid") { ctx.save(); ctx.translate(S(5.6), S(hy + 5)); ctx.rotate(-.5); ctx.fillStyle = "#f5d0a9"; ctx.fillRect(S(-2.4), S(-.9), S(4.8), S(1.8)); ctx.fillStyle = "#e7b98a"; ctx.fillRect(S(-.8), S(-.9), S(1.6), S(1.8)); ctx.restore(); }
    // 코
    const ns = C.nose || "none";
    if (ns === "dot") { ctx.fillStyle = "rgba(120,60,40,.5)"; ctx.beginPath(); ctx.arc(0, S(hy + 3.8), S(.5), 0, 7); ctx.fill(); }
    if (ns === "button") { ctx.fillStyle = shade(SKINS[C.skin] || SKINS[0], .86); ctx.beginPath(); ctx.ellipse(0, S(hy + 3.7), S(1.1), S(.8), 0, 0, 7); ctx.fill(); }
    if (ns === "pink") { ctx.fillStyle = "#f9a8b8"; ctx.beginPath(); ctx.ellipse(0, S(hy + 3.7), S(1), S(.75), 0, 0, 7); ctx.fill(); }
    // 입
    const mo = C.mouth || "smile", my = S(hy + 5.3);
    line(.7, "#8a3b2b");
    if (mo === "smile") { ctx.beginPath(); ctx.arc(0, my, S(1.6), .15 * Math.PI, .85 * Math.PI); ctx.stroke(); }
    else if (mo === "grin" || mo === "teeth") { ctx.fillStyle = "#7f1d1d"; ctx.beginPath(); ctx.moveTo(S(-2.4), my); ctx.quadraticCurveTo(0, my + S(4), S(2.4), my); ctx.closePath(); ctx.fill(); if (mo === "teeth") { ctx.fillStyle = "#fff"; ctx.fillRect(S(-1.9), my, S(3.8), S(1)); } else { ctx.fillStyle = "#f87171"; ctx.beginPath(); ctx.ellipse(0, my + S(1.9), S(1.1), S(.6), 0, 0, 7); ctx.fill(); } }
    else if (mo === "o") { ctx.fillStyle = "#7f1d1d"; ctx.beginPath(); ctx.ellipse(0, my + S(.8), S(1.1), S(1.4), 0, 0, 7); ctx.fill(); }
    else if (mo === "tongue") { ctx.beginPath(); ctx.arc(0, my, S(1.7), .1 * Math.PI, .9 * Math.PI); ctx.stroke(); ctx.fillStyle = "#f87171"; ctx.beginPath(); ctx.ellipse(S(.5), my + S(1.9), S(1), S(1.2), 0, 0, 7); ctx.fill(); }
    else if (mo === "flat") { ctx.beginPath(); ctx.moveTo(S(-1.6), my + S(.8)); ctx.lineTo(S(1.6), my + S(.8)); ctx.stroke(); }
    else if (mo === "cat") { ctx.beginPath(); ctx.arc(S(-1), my, S(1), .1 * Math.PI, .95 * Math.PI); ctx.moveTo(S(2), my + S(.2)); ctx.arc(S(1), my, S(1), .05 * Math.PI, .9 * Math.PI); ctx.stroke(); }
    else if (mo === "pout") { ctx.beginPath(); ctx.arc(0, my + S(2.2), S(1.5), 1.2 * Math.PI, 1.8 * Math.PI); ctx.stroke(); }
  }
  function drawRacer(ctx, cx, cy, s, ci, view, sq = 1, lean = 0, crown = false) {
    const C = CHARS[((ci | 0) % CHARS.length + CHARS.length) % CHARS.length], skin = SKINS[C.skin] || SKINS[0], back = view === "back";
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sq, 1); ctx.rotate(lean);
    const S = v => v * s;
    // 몸통 (티셔츠)
    const tg = ctx.createLinearGradient(S(-9), 0, S(9), 0); tg.addColorStop(0, shade(C.shirt, .8)); tg.addColorStop(.5, shade(C.shirt, 1.08)); tg.addColorStop(1, shade(C.shirt, .78));
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(S(-8), 0); ctx.quadraticCurveTo(S(-10), S(-10), S(-7), S(-15)); ctx.lineTo(S(7), S(-15)); ctx.quadraticCurveTo(S(10), S(-10), S(8), 0); ctx.closePath(); ctx.fill();
    // 팔 (앞으로 뻗어 핸들을 잡아요)
    ctx.strokeStyle = shade(C.shirt, .92); ctx.lineCap = "round"; ctx.lineWidth = S(4.2);
    const arm = (sx) => { ctx.beginPath(); ctx.moveTo(S(sx * 7), S(-13)); ctx.quadraticCurveTo(S(sx * 10.5), S(-6), S(sx * 6), S(back ? -3 : -2)); ctx.stroke(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(S(sx * 5.5), S(back ? -2.5 : -1.5), S(2.3), 0, 7); ctx.fill(); };
    arm(-1); arm(1);
    if (!back) { ctx.fillStyle = shade(C.shirt, 1.25); ctx.beginPath(); ctx.moveTo(S(-3), S(-15)); ctx.lineTo(0, S(-11.5)); ctx.lineTo(S(3), S(-15)); ctx.closePath(); ctx.fill(); }   // 옷깃
    // 목 · 머리
    ctx.fillStyle = shade(skin, .9); ctx.fillRect(S(-2.2), S(-17.5), S(4.4), S(3));
    const hy = -27, hr = 10.5;
    const hairBack = () => {   // 머리 뒤쪽에 늘어지는 머리카락
      ctx.fillStyle = C.hair;
      if (C.style === "long") { ctx.beginPath(); ctx.ellipse(0, S(hy + 6), S(hr + 1.5), S(hr + 3), 0, 0, 7); ctx.fill(); }
      if (C.style === "pigtails") for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(S(sx * (hr + 2.5)), S(hy + 4), S(3.4), S(6.5), sx * .35, 0, 7); ctx.fill(); }
      if (C.style === "buns") for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * 7.5), S(hy - 9), S(4.2), 0, 7); ctx.fill(); }
      if (C.style === "pony") { ctx.beginPath(); ctx.ellipse(0, S(hy + (back ? 8 : 9)), S(3.6), S(7.5), 0, 0, 7); ctx.fill(); }
    };
    hairBack();
    // 귀
    ctx.fillStyle = shade(skin, .95); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(S(sx * (hr - .3)), S(hy + 1.5), S(2), S(2.8), 0, 0, 7); ctx.fill(); }
    // 얼굴(앞) 또는 뒷머리(뒤)
    if (back) {
      const hg = ctx.createRadialGradient(S(-3), S(hy - 4), S(1), 0, S(hy), S(hr + 1)); hg.addColorStop(0, shade(C.hair, 1.35)); hg.addColorStop(1, shade(C.hair, .8));
      ctx.fillStyle = shade(skin, .88); ctx.beginPath(); ctx.ellipse(0, S(hy + 9.5), S(4.2), S(2.6), 0, 0, 7); ctx.fill();   // 목덜미
      ctx.fillStyle = hg; ctx.beginPath(); ctx.moveTo(S(-hr), S(hy + 4));
      ctx.bezierCurveTo(S(-hr - 1), S(hy - hr * 1.3), S(hr + 1), S(hy - hr * 1.3), S(hr), S(hy + 4));
      for (let i = 0; i <= 6; i++) { const t = i / 6, xx = hr - t * hr * 2; const deep = C.style === "short" || C.style === "spiky" || C.style === "side" ? 8.5 : 10.5; ctx.quadraticCurveTo(S(xx + hr / 6), S(hy + deep + (i % 2 ? .8 : -.6)), S(xx), S(hy + deep - 1 + (i % 2 ? 0 : 1.4))); }   // 뒷머리 끝 (삐죽삐죽)
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(C.hair, 1.45); ctx.globalAlpha = .55; ctx.lineWidth = S(1.1); ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(S(1), S(hy - 4), S(3.2), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.globalAlpha = 1;   // 가마 · 윤기
      if (C.style === "spiky") { ctx.fillStyle = C.hair; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(S(i * 4 - 3), S(hy - 6)); ctx.lineTo(S(i * 4.6), S(hy - 14)); ctx.lineTo(S(i * 4 + 3), S(hy - 6)); ctx.fill(); } }
      if (C.style === "curly") { ctx.fillStyle = C.hair; for (let i = 0; i < 9; i++) { const an = Math.PI * (1 + i / 8); ctx.beginPath(); ctx.arc(S(Math.cos(an) * hr), S(hy + Math.sin(an) * hr), S(3.4), 0, 7); ctx.fill(); } }
    } else {
      const fg = ctx.createRadialGradient(S(-3), S(hy - 3), S(1), 0, S(hy), S(hr + 1)); fg.addColorStop(0, shade(skin, 1.08)); fg.addColorStop(1, shade(skin, .92));
      ctx.fillStyle = fg; ctx.beginPath(); facePath(ctx, S, C.face, hy, hr); ctx.fill();
      // 앞머리
      ctx.fillStyle = C.hair; ctx.beginPath();
      if (C.style === "bowl") { ctx.ellipse(0, S(hy - 3), S(hr + .8), S(hr * .75), 0, Math.PI, 0); ctx.lineTo(S(hr + .8), S(hy - 1)); ctx.lineTo(S(-hr - .8), S(hy - 1)); }
      else if (C.style === "spiky") { ctx.moveTo(S(-hr - 1), S(hy - 1)); for (let i = 0; i <= 6; i++) ctx.lineTo(S(-hr + i * hr / 3), S(hy - (i % 2 ? 6 : 15))); ctx.lineTo(S(hr + 1), S(hy - 1)); ctx.quadraticCurveTo(0, S(hy - 5), S(-hr - 1), S(hy - 1)); }
      else if (C.style === "side") { ctx.ellipse(0, S(hy - 4), S(hr + .6), S(hr * .7), 0, Math.PI, 0); ctx.quadraticCurveTo(S(2), S(hy - 6), S(-hr), S(hy + 1)); }
      else if (C.style === "curly") { for (let i = 0; i < 9; i++) { const an = Math.PI * (1 + i / 8); ctx.moveTo(S(Math.cos(an) * hr + 3.2), S(hy - 2 + Math.sin(an) * hr)); ctx.arc(S(Math.cos(an) * hr), S(hy - 2 + Math.sin(an) * hr), S(3.4), 0, 7); } }
      else { ctx.ellipse(0, S(hy - 3.5), S(hr + .6), S(hr * .72), 0, Math.PI, 0); ctx.quadraticCurveTo(S(4), S(hy - 3), S(1), S(hy - 6)); ctx.quadraticCurveTo(S(-3), S(hy - 2), S(-hr - .6), S(hy - 3.5)); }
      ctx.fill();
      // 눈 · 코 · 입 · 볼  ([추가] 나만의 레이서는 표정을 골라요)
      drawFace(ctx, S, C, hy);
    }
    // 모자 · 장식
    if (C.hat === "cap") { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - 4), S(hr + .8), S(hr * .62), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(C.hatC, .75); if (back) ctx.fillRect(S(-3), S(hy - 4.5), S(6), S(1.6)); else { ctx.beginPath(); ctx.ellipse(0, S(hy - 3.6), S(hr + 3), S(2.2), 0, 0, Math.PI); ctx.fill(); } ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, S(hy - 9), S(1.4), 0, 7); ctx.fill(); }
    if (C.hat === "beanie") { ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - 4), S(hr + .9), S(hr * .75), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = shade(C.hatC, .8); ctx.fillRect(S(-hr - .9), S(hy - 5), S(hr * 2 + 1.8), S(3)); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, S(hy - 12.5), S(2.4), 0, 7); ctx.fill(); }
    if (C.hat === "band") { ctx.fillStyle = C.hatC; ctx.fillRect(S(-hr - .4), S(hy - 5.5), S(hr * 2 + .8), S(2.6)); if (back) { ctx.beginPath(); ctx.moveTo(S(-1), S(hy - 4)); ctx.lineTo(S(-5), S(hy + 4)); ctx.lineTo(S(-2), S(hy + 4)); ctx.lineTo(S(1), S(hy - 3)); ctx.lineTo(S(5), S(hy + 5)); ctx.lineTo(S(2), S(hy - 4)); ctx.fill(); } }
    if (C.hat === "helmet") { const g2 = ctx.createLinearGradient(S(-hr), S(hy - hr), S(hr), S(hy)); g2.addColorStop(0, "#ffffff"); g2.addColorStop(1, "#cbd5e1"); ctx.fillStyle = g2; ctx.beginPath(); ctx.ellipse(0, S(hy - 2.5), S(hr + 1.4), S(hr * .82), 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#6366f1"; ctx.fillRect(S(-1.2), S(hy - 11), S(2.4), S(8.5)); }
    if (C.hat === "ninja") {   // 머리를 감싼 두건 + 눈 부분만 열려요
      ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.ellipse(0, S(hy - .5), S(hr + 1), S(hr + .6), 0, 0, 7); ctx.fill();
      if (!back) { ctx.fillStyle = shade(skin, 1.02); ctx.fillRect(S(-hr + 1.5), S(hy - .4), S(hr * 2 - 3), S(4.4)); for (const sx of [-1, 1]) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(S(sx * 3.8), S(hy + 1.6), S(2.1), S(1.6), 0, 0, 7); ctx.fill(); ctx.fillStyle = C.eye; ctx.beginPath(); ctx.arc(S(sx * 3.8 + .3), S(hy + 1.7), S(1.1), 0, 7); ctx.fill(); } }
      ctx.fillStyle = "#dc2626"; ctx.fillRect(S(-hr - 1), S(hy - 4.5), S(hr * 2 + 2), S(2.2));
      if (back) { ctx.beginPath(); ctx.moveTo(0, S(hy - 3.5)); ctx.quadraticCurveTo(S(-6), S(hy + 2), S(-9), S(hy + 9)); ctx.lineTo(S(-6.5), S(hy + 9)); ctx.quadraticCurveTo(S(-3), S(hy + 2), S(1.5), S(hy - 3)); ctx.fill(); }
    }
    if (C.hat === "wizard") {   // 별이 박힌 고깔 모자
      ctx.fillStyle = shade(C.hatC, .85); ctx.beginPath(); ctx.ellipse(0, S(hy - 5), S(hr + 4.5), S(2.6), 0, 0, 7); ctx.fill();
      ctx.fillStyle = C.hatC; ctx.beginPath(); ctx.moveTo(S(-hr + .5), S(hy - 5)); ctx.quadraticCurveTo(S(-2), S(hy - 18), S(5), S(hy - 25)); ctx.quadraticCurveTo(S(2), S(hy - 14), S(hr - .5), S(hy - 5)); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fde047"; for (const [x2, y2] of [[-3, -9], [2, -14], [-1, -6.5]]) { ctx.beginPath(); ctx.arc(S(x2), S(hy + y2), S(1), 0, 7); ctx.fill(); }
    }
    if (crown) {   // 👑 챔피언 왕관
      const cy2 = hy - hr - (C.hat === "wizard" ? 1 : C.hat === "beanie" || C.hat === "cap" || C.hat === "helmet" ? 1.5 : .5), g3 = ctx.createLinearGradient(0, S(cy2 - 7), 0, S(cy2 + 1)); g3.addColorStop(0, "#fff3b0"); g3.addColorStop(.5, "#f5c542"); g3.addColorStop(1, "#b8860b");
      ctx.fillStyle = g3; ctx.beginPath(); ctx.moveTo(S(-6.5), S(cy2 + 1)); ctx.lineTo(S(-7.5), S(cy2 - 6)); ctx.lineTo(S(-3.5), S(cy2 - 2.5)); ctx.lineTo(0, S(cy2 - 8)); ctx.lineTo(S(3.5), S(cy2 - 2.5)); ctx.lineTo(S(7.5), S(cy2 - 6)); ctx.lineTo(S(6.5), S(cy2 + 1)); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#8a6a00"; ctx.lineWidth = S(.5); ctx.stroke();
      for (const [x2, col] of [[-4, "#e11d48"], [0, "#2563eb"], [4, "#16a34a"]]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(S(x2), S(cy2 - 1.2), S(1), 0, 7); ctx.fill(); }
    }
    if (C.acc === "star") { ctx.fillStyle = "#ffd84d"; const sx = back ? -6 : 6.5, sy = hy - 6.5; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r2 = i % 2 ? 1.3 : 3, an = -Math.PI / 2 + i * Math.PI / 5; ctx[i ? "lineTo" : "moveTo"](S(sx + Math.cos(an) * r2), S(sy + Math.sin(an) * r2)); } ctx.closePath(); ctx.fill(); }
    if (C.style === "pigtails" || C.style === "buns") { ctx.fillStyle = "#ff6fa8"; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(S(sx * (C.style === "buns" ? 5 : hr)), S(hy - (C.style === "buns" ? 6.5 : 1)), S(1.4), 0, 7); ctx.fill(); } }
    ctx.restore();
  }
  // ---- 둥근 모양 그리기 도우미 ----
  function roundPoly(x0, x1, y0, y1, r, n = 4) {   // 모서리가 둥근 사각형 (로컬 x·y)
    const pts = [], cs = [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI], [x1 - r, y0 + r, Math.PI * 1.5]];
    for (const [cx, cy, a0] of cs) for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return pts;
  }
  // 바닥 모양(poly)을 z0~z1로 세운 덩어리: 옆면(카메라 쪽만) + 윗면
  function extrude3(ctx, c, X, Y, A, s, poly, z0, z1, col, light = 1) {
    const ca = Math.cos(A), sa = Math.sin(A), W = (lx, ly) => [X + (lx * ca - ly * sa) * s, Y + (lx * sa + ly * ca) * s];
    const wp = poly.map(p => W(p[0], p[1])), n = wp.length;
    const bot = wp.map(p => proj(c, p[0], p[1], z0 * s)), top = wp.map(p => proj(c, p[0], p[1], z1 * s));
    if (bot.some(v => !v) || top.some(v => !v)) return;
    let cx = 0, cy = 0; wp.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= n; cy /= n;
    const sides = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, mx = (wp[i][0] + wp[j][0]) / 2, my = (wp[i][1] + wp[j][1]) / 2;
      const nx = mx - cx, ny = my - cy; if (nx * (c.x - mx) + ny * (c.y - my) <= 0) continue;
      const lt = .7 + .3 * Math.max(-1, Math.min(1, (nx * .6 - ny * .8) / (Math.hypot(nx, ny) || 1)));
      sides.push({ i, j, lt, d: (mx - c.x) * c.F[0] + (my - c.y) * c.F[1] });
    }
    sides.sort((a, b) => b.d - a.d);
    for (const { i, j, lt } of sides) { ctx.fillStyle = shade(col, lt * .85 * light); ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(bot[i].x, bot[i].y); ctx.lineTo(bot[j].x, bot[j].y); ctx.lineTo(top[j].x, top[j].y); ctx.lineTo(top[i].x, top[i].y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const g = ctx.createLinearGradient(top[0].x, Math.min(...top.map(p => p.y)), top[0].x, Math.max(...top.map(p => p.y)));
    g.addColorStop(0, shade(col, 1.18 * light)); g.addColorStop(1, shade(col, .98 * light));
    ctx.fillStyle = g; ctx.beginPath(); top.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.fill();
  }
  // 바퀴 (진짜 둥근 원통): 로컬 (lx, ly) 위치, 반지름 r, 폭 w
  function wheel3(ctx, c, X, Y, A, s, lx, ly, r, w, hub = "#cbd5e1", spin = 0) {
    const ca = Math.cos(A), sa = Math.sin(A), side = Math.sign(ly) || 1;
    const P = (ox, oy, oz) => { const wx = X + (ox * ca - oy * sa) * s, wy = Y + (ox * sa + oy * ca) * s; return proj(c, wx, wy, oz * s); };
    const N = 18, inner = [], outer = [];
    for (let i = 0; i < N; i++) { const t = i / N * Math.PI * 2, ox = lx + Math.cos(t) * r, oz = r + Math.sin(t) * r; inner.push(P(ox, ly - side * w / 2, oz)); outer.push(P(ox, ly + side * w / 2, oz)); }
    if (inner.some(v => !v) || outer.some(v => !v)) return;
    // 카메라 쪽 원판이 어느 쪽인지
    const cxw = X + (lx * ca - ly * sa) * s, cyw = Y + (lx * sa + ly * ca) * s, axx = -sa * side, axy = ca * side;
    const outerNear = axx * (c.x - cxw) + axy * (c.y - cyw) > 0, near = outerNear ? outer : inner, far = outerNear ? inner : outer;
    const disc = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.fill(); };
    disc(far, "#141418");
    ctx.fillStyle = "#1f2025"; for (let i = 0; i < N; i++) { const j = (i + 1) % N; ctx.beginPath(); ctx.moveTo(far[i].x, far[i].y); ctx.lineTo(far[j].x, far[j].y); ctx.lineTo(near[j].x, near[j].y); ctx.lineTo(near[i].x, near[i].y); ctx.closePath(); ctx.fill(); }
    // 타이어 홈 (돌아가요)
    ctx.strokeStyle = "#34353c"; ctx.lineWidth = Math.max(.6, (near[0].x - near[N / 2].x) / 30);
    for (let i = 0; i < 6; i++) { const t = ((i / 6) + spin) % 1, k2 = Math.floor(t * N) % N; ctx.beginPath(); ctx.moveTo(far[k2].x, far[k2].y); ctx.lineTo(near[k2].x, near[k2].y); ctx.stroke(); }
    disc(near, "#2a2b31");
    // 휠(림) · 허브
    const cen = P(lx, ly + (outerNear ? 1 : -1) * side * w / 2, r), rim = near.map(p => ({ x: cen.x + (p.x - cen.x) * .62, y: cen.y + (p.y - cen.y) * .62 }));
    const rg = ctx.createLinearGradient(rim[N / 4 * 3 | 0].x, rim[N / 4 * 3 | 0].y, rim[N / 4 | 0].x, rim[N / 4 | 0].y); rg.addColorStop(0, shade(hub, 1.2)); rg.addColorStop(1, shade(hub, .7));
    ctx.fillStyle = rg; ctx.beginPath(); rim.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(hub, .55); ctx.lineWidth = Math.max(.5, Math.abs(rim[0].x - rim[N / 2].x) / 14);
    for (let i = 0; i < 5; i++) { const k2 = Math.floor((i / 5 + spin) * N) % N; ctx.beginPath(); ctx.moveTo(cen.x, cen.y); ctx.lineTo(rim[k2].x, rim[k2].y); ctx.stroke(); }
    ctx.fillStyle = shade(hub, .5); ctx.beginPath(); ctx.arc(cen.x, cen.y, Math.max(1, Math.abs(rim[0].x - rim[N / 2].x) * .14 + Math.abs(rim[N / 4 | 0].y - rim[N * 3 / 4 | 0].y) * .14), 0, 7); ctx.fill();
  }
  // 핸들 (둥근 고리)
  function steer3(ctx, c, X, Y, A, s, lx, z, r, turn) {
    const ca = Math.cos(A), sa = Math.sin(A), pts = [];
    for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2 + turn, ly = Math.cos(t) * r, oz = z + Math.sin(t) * r, ox = lx - Math.sin(t) * r * .35; const p = proj(c, X + (ox * ca - ly * sa) * s, Y + (ox * sa + ly * ca) * s, oz * s); if (!p) return; pts.push(p); }
    ctx.strokeStyle = "#111827"; ctx.lineWidth = Math.max(1, Math.hypot(pts[0].x - pts[8].x, pts[0].y - pts[8].y) / 7); ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.stroke();
  }
  // [추가] 티어 테두리: 카트 둘레 바닥에 티어 색 고리 (플래티넘부터 빛나요 · 챔피언은 금빛 무지개)
  const TIER_RING = { bronze: ["#c07a45", 0], silver: ["#cbd5e1", 0], gold: ["#f5c542", .3], platinum: ["#2dd4bf", .6], diamond: ["#60a5fa", .8], master: ["#c084fc", 1], challenger: ["#fb7185", 1], champion: ["rainbow", 1.2] };
  function tierRing(ctx, c, k, t, s) {
    const R = TIER_RING[t]; if (!R) return;
    const ca = Math.cos(k.a), sa = Math.sin(k.a), pts = [];
    for (let i = 0; i < 28; i++) { const th = i / 28 * Math.PI * 2, lx = Math.cos(th) * 41, ly = Math.sin(th) * 30; const p = proj(c, k.x + (lx * ca - ly * sa) * s, k.y + (lx * sa + ly * ca) * s, 1); if (!p) return; pts.push(p); }
    const w = Math.max(1.5, pts[0].s * 3.2), now = performance.now();
    ctx.save(); ctx.lineJoin = "round";
    if (R[1] > 0) { ctx.shadowColor = R[0] === "rainbow" ? "#ffd84d" : R[0]; ctx.shadowBlur = w * 3 * (R[1] + Math.sin(now / 300) * .3); }
    if (R[0] === "rainbow") { const xs = pts.map(p => p.x), g = ctx.createLinearGradient(Math.min(...xs), 0, Math.max(...xs) + 1, 0), h = now / 20 % 360; for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(h + i * 72) % 360},95%,62%)`); ctx.strokeStyle = g; }
    else ctx.strokeStyle = R[0];
    ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.restore();
  }
  // ---- 카트 + 레이서 (3인칭) ----
  function kart3(ctx, c, k, look, o = {}) {
    const kd = kartDef(look && look.k), s = (k.zapT > 0 || o.zapped) ? .7 : 1, x = k.x, y = k.y, a = k.a;
    const base = proj(c, x, y, 0); if (!base) return;
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(base.x, base.y, 30 * base.s * s, 12 * base.s * s, 0, 0, 7); ctx.fill();
    tierRing(ctx, c, k, look && look.t, s);
    if (o.shield) { const g = ctx.createRadialGradient(base.x, base.y - 18 * base.s, 4, base.x, base.y - 18 * base.s, 44 * base.s); g.addColorStop(0, "rgba(140,210,255,0)"); g.addColorStop(.75, "rgba(140,210,255,.3)"); g.addColorStop(1, "rgba(200,240,255,.8)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(base.x, base.y - 18 * base.s, 44 * base.s, 0, 7); ctx.fill(); }
    const B = kd.body, T2 = kd.trim, SEAT = kd.seat, big = kd.type === "buggy" ? 2.6 : 0, spin = ((k.dist || 0) / 40) % 1;
    const ca = Math.cos(a), sa = Math.sin(a), depth = (lx, ly) => { const wx = x + (lx * ca - ly * sa) * s, wy = y + (lx * sa + ly * ca) * s; return (wx - c.x) * c.F[0] + (wy - c.y) * c.F[1]; };
    const items = [];
    const ex = (lx, ly, poly, z0, z1, col) => items.push({ d: depth(lx, ly), f: () => extrude3(ctx, c, x, y, a, s, poly, z0, z1, col) });
    // 바닥판 (앞이 좁아지는 둥근 판)
    const tray = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI * 2, cx2 = Math.cos(t), w = cx2 > 0 ? 15 - 5 * cx2 * cx2 : 15; tray.push([3 + cx2 * 28, Math.sin(t) * w]); }
    ex(0, 0, tray, 3, 7.5, B);
    ex(28, 0, roundPoly(24, 33, -7.5, 7.5, 3.5), 4.5, 11, T2);            // 앞 범퍼
    for (const sd of [-1, 1]) { ex(1, sd * 17, roundPoly(-14, 17, sd > 0 ? 13 : -20.5, sd > 0 ? 20.5 : -13, 3.4), 3.5, 12, B); ex(1, sd * 17.5, roundPoly(-11, 14, sd > 0 ? 14.5 : -20.8, sd > 0 ? 20.8 : -14.5, 1.5), 12, 13.2, T2); }   // 옆 날개 + 띠
    ex(-27, 0, roundPoly(-31, -24, -17, 17, 3), 4, 9.5, "#4b5563");      // 뒤 범퍼
    ex(-9, 0, roundPoly(-15, -3, -8, 8, 3), 7, 10, SEAT);                 // 좌석
    items.push({ d: depth(-16, 0), f: () => extrude3(ctx, c, x, y, a, s, roundPoly(-18.5, -14.5, -8.5, 8.5, 2.6), 7, 18.5, shade(SEAT, 1.25)) });   // 등받이 (낮게 · 조금 밝게)
    items.push({ d: depth(6, 0), f: () => { box3(ctx, c, boxPts(x, y, a, 4, 8, -1.5, 1.5, 7, 14, s), "#6b7280"); steer3(ctx, c, x, y, a, s, 9, 15.5, 5.5, (o.steer || 0) * .6); } });
    if (kd.type === "spoiler") { ex(-29, 0, roundPoly(-32, -25, -19, 19, 2.5), 21, 24, T2); for (const sd of [-11, 11]) ex(-27, sd, roundPoly(-28.5, -26, sd - 1.2, sd + 1.2, .8), 9, 21, "#374151"); }
    if (kd.type === "buggy") { for (const sd of [-10, 10]) ex(-17, sd, roundPoly(-18.6, -15.6, sd - 1.4, sd + 1.4, 1), 7, 32, T2); ex(-17, 0, roundPoly(-18.6, -15.6, -11.4, 11.4, 1.2), 30, 33.5, T2); }
    if (kd.type === "wing") { ex(-29, 0, roundPoly(-33, -25, -21, 21, 3), 20, 23.5, T2); for (const sd of [-14, 14]) ex(-29, sd, roundPoly(-31, -27, sd - 1.3, sd + 1.3, .8), 9, 20, shade(B, .7)); for (const sd of [-1, 1]) ex(20, sd * 12, roundPoly(16, 26, sd > 0 ? 10 : -14, sd > 0 ? 14 : -10, 1.5), 7, 12, T2); }
    if (kd.type === "rocket") { const rk = []; for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2; rk.push([-27 + Math.cos(t) * 8, Math.sin(t) * 5.5]); } ex(-27, 0, rk, 9, 17, "#9ca3af"); ex(-36, 0, roundPoly(-38, -34, -4, 4, 2), 10, 16, T2); }
    // 바퀴 4개
    for (const [lx, ly, r] of [[15, -18.5, 6.5 + big], [15, 18.5, 6.5 + big], [-17, -19, 7.2 + big], [-17, 19, 7.2 + big]]) items.push({ d: depth(lx, ly), f: () => wheel3(ctx, c, x, y, a, s, lx, ly, r, 6.5 + big * .6, kd.vic ? "#e3b131" : "#cbd5e1", spin) });
    // 레이서
    const rx = x + (-8 * ca) * s, ry = y + (-8 * sa) * s, rel = angDiff(a, c.yaw), view = Math.abs(rel) < Math.PI / 2 ? "back" : "front", sq = Math.max(.6, Math.abs(Math.cos(rel)));
    items.push({ d: depth(-8, 0) - (view === "back" ? 0 : 0), f: () => { const p = proj(c, rx, ry, 9 * s); if (p) drawRacer(ctx, p.x, p.y, p.s * s * 1.05, look ? look.c : 0, view, sq, (o.steer || 0) * (view === "back" ? .12 : -.12), !!(look && look.crown)); } });
    items.sort((p, q) => q.d - p.d);
    for (const it of items) it.f();
    if (kd.vic) { const p = proj(c, x, y, 30 * s); if (p) { ctx.fillStyle = "rgba(255,240,180,.9)"; for (const [dx, dy] of [[-22, -6], [20, 4]]) { const X = p.x + dx * p.s, Y = p.y + dy * p.s, r2 = 3 * p.s; ctx.beginPath(); ctx.moveTo(X, Y - r2 * 2); ctx.lineTo(X + r2 * .5, Y); ctx.lineTo(X, Y + r2 * 2); ctx.lineTo(X - r2 * .5, Y); ctx.closePath(); ctx.fill(); } } }
    if (o.boost) for (const sd of [-6, 6]) { const p0 = proj(c, x + (-31 * ca - sd * sa) * s, y + (-31 * sa + sd * ca) * s, 9 * s), p1 = proj(c, x + (-56 * ca - sd * sa) * s, y + (-56 * sa + sd * ca) * s, 9 * s); if (!p0 || !p1) continue; const g = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y); g.addColorStop(0, "#fff6a8"); g.addColorStop(.4, "#ff9c1a"); g.addColorStop(1, "rgba(255,60,0,0)"); ctx.strokeStyle = g; ctx.lineCap = "round"; ctx.lineWidth = 9 * p0.s; ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x + (Math.random() - .5) * 4, p1.y + (Math.random() - .5) * 4); ctx.stroke(); }
  }
  // 고르기 화면용 미리보기 (카트를 비스듬히 앞에서 봐요)
  function preview(cv, ci, kid, ang = 2.5, ex) {
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#dbeafe"); g.addColorStop(.62, "#eff6ff"); g.addColorStop(.63, "#a7d98e"); g.addColorStop(1, "#7cc362"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const cam = makeCam(0, 0, 0, W, H); cam.x = -95; cam.y = 0; cam.z = 45; const pitch = .26, cp = Math.cos(pitch), sp = Math.sin(pitch); cam.F = [cp, 0, -sp]; cam.R = [0, 1, 0]; cam.U = [sp, 0, cp]; cam.ty = .38; cam.tx = .38 * W / H; cam.yaw = 0;
    kart3(ctx, cam, { x: 0, y: 0, a: ang, zapT: 0 }, Object.assign({ c: ci, k: kid }, ex || {}), {});
  }
  function house3(ctx, c, h, night) {
    const P = boxPts(h.x, h.y, h.rot, -h.w / 2, h.w / 2, -h.h / 2, h.h / 2, 0, h.hz);
    box3(ctx, c, P, h.wall, night ? .55 : 1);
    // 지붕 (박공): 긴 변을 따라 용마루
    const ca = Math.cos(h.rot), sa = Math.sin(h.rot), w = (lx, ly, z) => [h.x + lx * ca - ly * sa, h.y + lx * sa + ly * ca, z];
    const ov = 8, L = h.w / 2 + ov, D = h.h / 2 + ov, top = h.hz + Math.min(h.w, h.h) * .45;
    const A = [w(-L, -D, h.hz), w(L, -D, h.hz), w(L, 0, top), w(-L, 0, top)], B = [w(L, D, h.hz), w(-L, D, h.hz), w(-L, 0, top), w(L, 0, top)];
    const quads = [[A, .95], [B, .72]].map(([Q, lt]) => ({ Q, lt, d: Q.reduce((a2, p) => a2 + (p[0] - c.x) * c.F[0] + (p[1] - c.y) * c.F[1], 0) }));
    quads.sort((a2, b) => b.d - a2.d);
    // 양쪽 삼각 벽
    for (const sgn of [-1, 1]) { const T3 = [w(sgn * h.w / 2, -h.h / 2, h.hz), w(sgn * h.w / 2, h.h / 2, h.hz), w(sgn * h.w / 2, 0, top)].map(p => proj(c, ...p)); if (T3.every(Boolean)) { ctx.fillStyle = shade(h.wall, night ? .5 : .85); ctx.beginPath(); ctx.moveTo(T3[0].x, T3[0].y); ctx.lineTo(T3[1].x, T3[1].y); ctx.lineTo(T3[2].x, T3[2].y); ctx.closePath(); ctx.fill(); } }
    for (const { Q, lt } of quads) { const q = Q.map(p => proj(c, ...p)); if (!q.every(Boolean)) continue; ctx.fillStyle = shade(h.roof, lt * (night ? .55 : 1)); ctx.beginPath(); q.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.fill(); }
    // 문 · 창문 (카메라 쪽 긴 벽에)
    const front = (c.x - h.x) * -sa + (c.y - h.y) * ca > 0 ? 1 : -1;
    const win = (lx, z0, z1, ww, col) => { const q = [w(lx - ww, front * (h.h / 2 + .5), z0), w(lx + ww, front * (h.h / 2 + .5), z0), w(lx + ww, front * (h.h / 2 + .5), z1), w(lx - ww, front * (h.h / 2 + .5), z1)].map(p => proj(c, ...p)); if (!q.every(Boolean)) return; ctx.fillStyle = col; ctx.beginPath(); q.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.closePath(); ctx.fill(); };
    win(0, 0, h.hz * .6, 9, night ? "#3a2b20" : "#7a4a2a");
    win(-h.w / 4, h.hz * .45, h.hz * .8, 9, night ? "#ffd86b" : "#9fd3ff"); win(h.w / 4, h.hz * .45, h.hz * .8, 9, night ? "#ffd86b" : "#9fd3ff");
  }
  function tree3(ctx, c, t, night, now) {
    const b = proj(c, t.x, t.y, 0); if (!b) return;
    const s = b.s, dk = night ? .5 : 1;
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(b.x, b.y, t.s * 1.1 * s, t.s * .4 * s, 0, 0, 7); ctx.fill();
    if (t.kind === "tree" || t.kind === "bush") {
      const hgt = t.kind === "bush" ? t.s * .6 : t.s * 1.6;
      if (t.kind === "tree") { ctx.fillStyle = shade("#7a5230", dk); ctx.fillRect(b.x - 4 * s, b.y - hgt * s, 8 * s, hgt * s); }
      const top = b.y - (hgt + t.s * .5) * s, R = t.s * s * (t.kind === "bush" ? .8 : 1.15), base = t.c < .3 ? "#2f8a4a" : t.c < .65 ? "#3c9a4f" : "#4aab55";
      for (const [ox, oy, rr] of [[-.45, .25, .75], [.45, .25, .75], [0, -.15, 1]]) { const g = ctx.createRadialGradient(b.x + (ox - .3) * R, top + (oy - .3) * R, R * .1, b.x + ox * R, top + oy * R, R * rr); g.addColorStop(0, shade(base, 1.35 * dk)); g.addColorStop(1, shade(base, .7 * dk)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x + ox * R, top + oy * R, R * rr, 0, 7); ctx.fill(); }
    } else if (t.kind === "pine") {
      const hgt = t.s * 3.2; ctx.fillStyle = shade("#6b4a2e", dk); ctx.fillRect(b.x - 3.5 * s, b.y - t.s * .7 * s, 7 * s, t.s * .7 * s);
      for (let i = 0; i < 3; i++) { const y0 = b.y - (t.s * .5 + i * hgt * .26) * s, w = t.s * (1.2 - i * .3) * s, hh = hgt * .42 * s;
        ctx.fillStyle = shade(i % 2 ? "#2f6f4a" : "#275f40", dk); ctx.beginPath(); ctx.moveTo(b.x - w, y0); ctx.lineTo(b.x + w, y0); ctx.lineTo(b.x, y0 - hh); ctx.closePath(); ctx.fill();
        ctx.fillStyle = night ? "#9fb3c8" : "#ffffff"; ctx.beginPath(); ctx.moveTo(b.x - w * .45, y0 - hh * .55); ctx.lineTo(b.x + w * .45, y0 - hh * .55); ctx.lineTo(b.x, y0 - hh); ctx.closePath(); ctx.fill(); }
    } else if (t.kind === "snowman") {
      for (const [z, r] of [[.5, .6], [1.45, .45], [2.15, .32]]) { ctx.fillStyle = night ? "#c7d3e2" : "#ffffff"; ctx.beginPath(); ctx.arc(b.x, b.y - t.s * z * s, t.s * r * s, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(120,150,190,.5)"; ctx.lineWidth = 1.2 * s; ctx.stroke(); }
      ctx.fillStyle = "#e25b2a"; ctx.beginPath(); ctx.moveTo(b.x, b.y - t.s * 2.15 * s); ctx.lineTo(b.x + t.s * .45 * s, b.y - t.s * 2.1 * s); ctx.lineTo(b.x, b.y - t.s * 2.05 * s); ctx.fill();
      ctx.fillStyle = "#d9343a"; ctx.fillRect(b.x - t.s * .4 * s, b.y - t.s * 1.85 * s, t.s * .8 * s, t.s * .14 * s);
    } else if (t.kind === "palm") {
      const hgt = t.s * 3.4, sway = Math.sin(now / 900 + t.x) * .06;
      ctx.strokeStyle = shade("#9a6b3a", dk); ctx.lineWidth = 7 * s; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.quadraticCurveTo(b.x + t.s * .6 * s, b.y - hgt * .5 * s, b.x + t.s * .35 * s, b.y - hgt * s); ctx.stroke();
      const tx = b.x + t.s * .35 * s, ty = b.y - hgt * s;
      for (let i = 0; i < 7; i++) { const an = -Math.PI / 2 + (i - 3) * .55 + sway, L = t.s * 1.6 * s; ctx.strokeStyle = shade(i % 2 ? "#2f9a4a" : "#3cb35a", dk); ctx.lineWidth = 6 * s; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(an) * L * .6, ty + Math.sin(an) * L * .6 - 6 * s, tx + Math.cos(an) * L, ty + Math.sin(an) * L + L * .35); ctx.stroke(); }
      ctx.fillStyle = "#7a4a1c"; ctx.beginPath(); ctx.arc(tx, ty + 4 * s, 4 * s, 0, 7); ctx.fill();
    } else if (t.kind === "umb") {
      ctx.strokeStyle = "#ddd"; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.y - t.s * 1.6 * s); ctx.stroke();
      const cols = ["#ff5a5f", "#ffffff"], R = t.s * 1.2 * s, cy = b.y - t.s * 1.6 * s;
      for (let i = 0; i < 6; i++) { ctx.fillStyle = shade(cols[i % 2], dk); ctx.beginPath(); ctx.moveTo(b.x, cy - R * .35); ctx.lineTo(b.x - R + i * R / 3, cy + R * .1); ctx.lineTo(b.x - R + (i + 1) * R / 3, cy + R * .1); ctx.closePath(); ctx.fill(); }
    }
  }
  function itemBox3(ctx, c, b, now) {
    const z = 16 + Math.sin(now / 260 + b.x) * 3, a = now / 700 + b.y, hue = (now / 12 + b.x) % 360;
    box3(ctx, c, boxPts(b.x, b.y, a, -15, 15, -15, 15, z - 15, z + 15), `#${hslHex(hue, .85, .62)}`);
    const p = proj(c, b.x, b.y, z + 2); if (p) { ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.max(6, 22 * p.s)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 2 * p.s; ctx.strokeText("?", p.x, p.y); ctx.fillText("?", p.x, p.y); }
  }
  function hslHex(h, s, l) { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l), v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, "0"); }; return f(0) + f(8) + f(4); }
  function banana3(ctx, c, x, y) {
    const p = proj(c, x, y, 0); if (!p) return; const s = p.s;
    ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(p.x, p.y, 16 * s, 6 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#ffd83a"; ctx.strokeStyle = "#a87a00"; ctx.lineWidth = 2 * s;
    ctx.beginPath(); ctx.moveTo(p.x - 15 * s, p.y - 20 * s); ctx.quadraticCurveTo(p.x, p.y + 4 * s, p.x + 15 * s, p.y - 20 * s); ctx.quadraticCurveTo(p.x, p.y - 8 * s, p.x - 15 * s, p.y - 20 * s); ctx.fill(); ctx.stroke();
  }
  function missile3(ctx, c, x, y, z, a) {
    const p = proj(c, x, y, z); if (!p) return; const s = p.s;
    for (let i = 0; i < 5; i++) { const q = proj(c, x - Math.cos(a) * (14 + i * 9), y - Math.sin(a) * (14 + i * 9), z); if (!q) continue; ctx.fillStyle = `rgba(255,${150 + i * 18},60,${.55 - i * .09})`; ctx.beginPath(); ctx.arc(q.x, q.y, (8 - i) * q.s, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#e8e8ee"; ctx.beginPath(); ctx.ellipse(p.x, p.y, 12 * s, 8 * s, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#e53935"; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * s, 0, 7); ctx.fill();
  }

  // =====================================================================
  //  위에서 보는 화면 (작은 그림 · WebGL이 없을 때)
  // =====================================================================
  const flatCache = {};
  function flatMap(T) {
    if (flatCache[T.idx]) return flatCache[T.idx];
    const c = document.createElement("canvas"), s = 1000 / T.W; c.width = 1000; c.height = Math.round(T.H * s);
    const g = c.getContext("2d"); g.scale(s, s); paintGround(g, T, { light: true, houses: false });
    for (const h of T.houses) { g.save(); g.translate(h.x, h.y); g.rotate(h.rot); g.fillStyle = h.roof; g.fillRect(-h.w / 2, -h.h / 2, h.w, h.h); g.restore(); }
    for (const t of T.trees) { g.fillStyle = t.kind === "pine" ? "#275f40" : t.kind === "snowman" ? "#fff" : t.kind === "umb" ? "#ff5a5f" : "#3c9a4f"; g.beginPath(); g.arc(t.x, t.y, t.s, 0, 7); g.fill(); }
    return (flatCache[T.idx] = c);
  }
  function kartFlat(ctx, k, col, sc) {
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a); ctx.scale(sc, sc);
    ctx.fillStyle = "#1b1b20"; for (const [x, y] of [[-13, -16], [-13, 16], [13, -16], [13, 16]]) ctx.fillRect(x - 6, y - 4, 12, 8);
    ctx.fillStyle = col; ctx.fillRect(-22, -13, 46, 26); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-5, 0, 7, 0, 7); ctx.fill(); ctx.restore();
  }


  // =====================================================================
  //  [변경] 🛰️ 하늘에서 내려다보는 화면 (GTA 차이나타운처럼) — 가볍게!
  //   땅 · 집 · 나무는 맵마다 한 번만 그려 두고(TM), 매 프레임은 그 그림의 필요한 부분만 잘라 붙여요.
  // =====================================================================
  const TM_S = .7, tmCache = {};
  function topMap(T) {
    if (tmCache[T.idx]) return tmCache[T.idx];
    const c = document.createElement("canvas"); c.width = Math.round(T.W * TM_S); c.height = Math.round(T.H * TM_S);
    const g = c.getContext("2d"); g.scale(TM_S, TM_S); paintGround(g, T, { houses: false });
    // 나무 · 집 그림자
    g.fillStyle = "rgba(0,0,0,.2)";
    for (const t of T.trees) { g.beginPath(); g.ellipse(t.x + t.s * .35, t.y + t.s * .45, t.s * .95, t.s * .8, 0, 0, 7); g.fill(); }
    for (const h of T.houses) { g.save(); g.translate(h.x + 14, h.y + 18); g.rotate(h.rot); g.fillRect(-h.w / 2, -h.h / 2, h.w, h.h); g.restore(); }
    // 집 (지붕을 위에서 본 모습: 박공 두 면 + 용마루 + 굴뚝)
    for (const h of T.houses) {
      g.save(); g.translate(h.x, h.y); g.rotate(h.rot);
      const w = h.w / 2 + 6, d = h.h / 2 + 6, long = h.w >= h.h;
      g.fillStyle = shade(h.roof, 1.12); g.fillRect(-w, -d, w * 2, d * 2);
      g.fillStyle = shade(h.roof, .82); if (long) g.fillRect(-w, 0, w * 2, d); else g.fillRect(0, -d, w, d * 2);
      g.strokeStyle = shade(h.roof, .62); g.lineWidth = 3; g.beginPath(); if (long) { g.moveTo(-w, 0); g.lineTo(w, 0); } else { g.moveTo(0, -d); g.lineTo(0, d); } g.stroke();
      g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 2; g.strokeRect(-w, -d, w * 2, d * 2);
      g.fillStyle = "#8a7a70"; g.fillRect(w * .45, -d * .7, 12, 12); g.fillStyle = "#5f5550"; g.fillRect(w * .45 + 2, -d * .7 + 2, 8, 8);
      g.restore();
    }
    // 나무 · 야자수 · 파라솔 · 눈사람
    for (const t of T.trees) {
      const x = t.x, y = t.y, sz = t.s;
      if (t.kind === "palm") { g.fillStyle = "#2f8f46"; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + t.c * 3; g.beginPath(); g.ellipse(x + Math.cos(a) * sz * .55, y + Math.sin(a) * sz * .55, sz * .62, sz * .2, a, 0, 7); g.fill(); } g.fillStyle = "#7a5230"; g.beginPath(); g.arc(x, y, sz * .18, 0, 7); g.fill(); }
      else if (t.kind === "umb") { const cols = ["#ff5a5f", "#fff", "#38bdf8", "#fff"]; for (let i = 0; i < 8; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, sz * .9, i / 8 * Math.PI * 2, (i + 1) / 8 * Math.PI * 2); g.fill(); } }
      else if (t.kind === "snowman") { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, sz * .6, 0, 7); g.fill(); g.fillStyle = "#e5edf7"; g.beginPath(); g.arc(x - sz * .1, y - sz * .1, sz * .38, 0, 7); g.fill(); g.fillStyle = "#f97316"; g.beginPath(); g.arc(x, y - sz * .05, sz * .08, 0, 7); g.fill(); }
      else if (t.kind === "pine") { for (const [k, col] of [[1, "#1f5a3a"], [.7, "#2a7048"], [.4, "#3c8a5a"]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, rr = sz * k * (i % 2 ? .6 : 1); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); } g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.arc(x - sz * .2, y - sz * .2, sz * .25, 0, 7); g.fill(); }
      else { const base = t.kind === "bush" ? "#4c9a3f" : "#3c9a4f", k = t.kind === "bush" ? .7 : 1; g.fillStyle = shade(base, .8); g.beginPath(); g.arc(x, y, sz * k, 0, 7); g.fill(); g.fillStyle = base; g.beginPath(); g.arc(x - sz * .15 * k, y - sz * .15 * k, sz * .78 * k, 0, 7); g.fill(); g.fillStyle = shade(base, 1.25); g.beginPath(); g.arc(x - sz * .32 * k, y - sz * .32 * k, sz * .35 * k, 0, 7); g.fill(); }
    }
    return (tmCache[T.idx] = c);
  }
  // 위에서 본 카트 + 레이서 (k.a 방향이 앞)
  function kartTop(ctx, k, look, o = {}) {
    const kd = kartDef(look && look.k), C = CHARS[((look && typeof look.c === "number" ? look.c : 0) % CHARS.length + CHARS.length) % CHARS.length], sc = (k.zapT > 0 || o.zapped) ? .7 : 1;
    ctx.save(); ctx.translate(k.x, k.y);
    // 티어 테두리
    const R = TIER_RING[look && look.t];
    if (R) { ctx.save(); ctx.lineWidth = 5; if (R[0] === "rainbow") { const g = ctx.createLinearGradient(-40, 0, 40, 0), h = performance.now() / 20 % 360; for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(h + i * 72) % 360},95%,62%)`); ctx.strokeStyle = g; } else ctx.strokeStyle = R[0]; ctx.globalAlpha = .9; ctx.beginPath(); ctx.arc(0, 0, 38 * sc, 0, 7); ctx.stroke(); ctx.restore(); }
    if (o.shield) { ctx.fillStyle = "rgba(140,210,255,.28)"; ctx.strokeStyle = "rgba(200,240,255,.9)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.rotate(k.a); ctx.scale(sc, sc);
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(4, 5, 30, 20, 0, 0, 7); ctx.fill();
    if (o.boost) { const f = 10 + Math.random() * 10; ctx.fillStyle = "#ffb020"; for (const y of [-7, 7]) { ctx.beginPath(); ctx.moveTo(-24, y - 4); ctx.lineTo(-24 - f, y); ctx.lineTo(-24, y + 4); ctx.fill(); } ctx.fillStyle = "#fff3b0"; for (const y of [-7, 7]) { ctx.beginPath(); ctx.moveTo(-24, y - 2); ctx.lineTo(-24 - f * .5, y); ctx.lineTo(-24, y + 2); ctx.fill(); } }
    // 바퀴
    const big = kd.type === "buggy" ? 1.25 : 1; ctx.fillStyle = "#1b1b20";
    for (const [x, y] of [[-14, -17], [-14, 17], [15, -16], [15, 16]]) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - 7 * big, y - 4.5 * big, 14 * big, 9 * big, 3) : ctx.rect(x - 7 * big, y - 4.5 * big, 14 * big, 9 * big); ctx.fill(); }
    // 차체
    const body = kd.body, trim = kd.trim;
    ctx.fillStyle = shade(body, .75); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-24, -14, 50, 28, 9) : ctx.rect(-24, -14, 50, 28); ctx.fill();
    ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-22, -12, 46, 24, 8) : ctx.rect(-22, -12, 46, 24); ctx.fill();
    ctx.fillStyle = trim; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(14, -10, 11, 20, 5) : ctx.rect(14, -10, 11, 20); ctx.fill();   // 앞 범퍼
    ctx.fillRect(-2, -12, 3, 24);   // 줄무늬
    if (kd.type === "spoiler" || kd.type === "wing") { ctx.fillStyle = shade(trim, .85); ctx.fillRect(-29, -16, 6, 32); }
    if (kd.type === "wing") { ctx.fillStyle = trim; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-6, sd * 12); ctx.lineTo(8, sd * 21); ctx.lineTo(12, sd * 12); ctx.fill(); } }
    if (kd.type === "rocket") { ctx.fillStyle = "#64748b"; for (const y of [-7, 7]) ctx.fillRect(-28, y - 3.5, 9, 7); }
    if (kd.vic) { ctx.strokeStyle = "#d4a017"; ctx.lineWidth = 2; ctx.strokeRect(-22, -12, 46, 24); }
    // 핸들
    ctx.strokeStyle = "#222"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(9, -5); ctx.lineTo(9, 5); ctx.stroke();
    // 레이서 (어깨 → 머리 → 머리카락/모자)
    ctx.fillStyle = C.shirt; ctx.beginPath(); ctx.ellipse(-5, 0, 7, 10.5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = shade(C.shirt, .9); ctx.lineWidth = 3.4; ctx.lineCap = "round"; for (const y of [-7, 7]) { ctx.beginPath(); ctx.moveTo(-3, y); ctx.lineTo(8, y * .75); ctx.stroke(); }
    const hatC = C.hat === "helmet" ? "#f1f5f9" : C.hat !== "none" && C.hatC ? C.hatC : null;
    ctx.fillStyle = SKINS[C.skin] || SKINS[0]; ctx.beginPath(); ctx.arc(-3, 0, 7.6, 0, 7); ctx.fill();
    ctx.fillStyle = C.hair; ctx.beginPath(); ctx.arc(-4.2, 0, 7, 0, 7); ctx.fill();
    if (C.style === "pigtails") for (const y of [-8.5, 8.5]) { ctx.beginPath(); ctx.arc(-6, y, 3, 0, 7); ctx.fill(); }
    if (C.style === "buns") for (const y of [-5, 5]) { ctx.beginPath(); ctx.arc(-8, y, 3.2, 0, 7); ctx.fill(); }
    if (C.style === "pony" || C.style === "long") { ctx.beginPath(); ctx.ellipse(-11, 0, 4.5, 3.2, 0, 0, 7); ctx.fill(); }
    if (hatC) { ctx.fillStyle = hatC; ctx.beginPath(); ctx.arc(-4, 0, C.hat === "band" ? 0 : 6.4, 0, 7); ctx.fill(); if (C.hat === "cap") { ctx.beginPath(); ctx.ellipse(3, 0, 4, 5.5, 0, -Math.PI / 2, Math.PI / 2); ctx.fill(); } if (C.hat === "band") { ctx.fillRect(-5.5, -7, 3, 14); } if (C.hat === "wizard") { ctx.fillStyle = "#fde047"; ctx.beginPath(); ctx.arc(-4, 0, 1.6, 0, 7); ctx.fill(); } if (C.hat === "ninja") { ctx.fillStyle = "#dc2626"; ctx.fillRect(-6, -7, 2.4, 14); } }
    if (look && look.crown) { ctx.fillStyle = "#f5c542"; ctx.strokeStyle = "#8a6a00"; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, rr = i % 2 ? 3.4 : 6.2; ctx.lineTo(-4 + Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#e11d48"; ctx.beginPath(); ctx.arc(-4, 0, 1.5, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // =====================================================================
  //  화면 (KartBoardView)
  // =====================================================================
  const KEYMAP = { ArrowLeft: "L", KeyA: "L", ArrowRight: "R", KeyD: "R", ArrowDown: "B", KeyS: "B", Space: "D", ShiftLeft: "D", ShiftRight: "D", KeyZ: "D", Enter: "I", NumpadEnter: "I", KeyX: "I" };   // [변경] 스페이스 = 드리프트 · 엔터 = 아이템
  const typing = e => { const t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable); };
  class KartBoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.opts = opts;
      this.state = { mini: false, map: 0, seats: [], me: -1, driver: false, startAt: 0, remote: {}, fx: {}, fin: {}, over: false, names: [], theme: null };
      this.karts = {}; this.ghost = {}; this.keys = {}; this.touch = {}; this.boxGone = {}; this.parts = []; this.seenFx = new Set(); this.done = new Set(); this.msgs = [];
      this.lastPub = 0; this.lastT = 0; this.raf = 0; this.camYaw = null;
      this._ro = new ResizeObserver(() => this.draw()); this._ro.observe(canvas);
      if (opts.interactive) {
        window.__kartView = this;   // (점검용)
        this._kd = e => { const k = KEYMAP[e.code]; if (!k || typing(e) || !this.playing()) return; e.preventDefault(); if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();   // 버튼이 눌리지 않게
         if (e.repeat && k === "I") return; if (k === "I" && !this.keys.I) this.useItem(this.myKart()); this.keys[k] = true; };
        this._ku = e => { const k = KEYMAP[e.code]; if (!k) return; this.keys[k] = false; if (!typing(e) && this.playing()) e.preventDefault(); };
        window.addEventListener("keydown", this._kd); window.addEventListener("keyup", this._ku);
        this._pd = e => this.onPointer(e, true); this._pu = e => this.onPointer(e, false);
        canvas.addEventListener("pointerdown", this._pd); window.addEventListener("pointerup", this._pu); window.addEventListener("pointercancel", this._pu);
        canvas.style.touchAction = "none";
      }
      this.draw();
    }
    destroy() {
      this.dead = true; cancelAnimationFrame(this.raf); this._ro && this._ro.disconnect();
      if (this._kd) { window.removeEventListener("keydown", this._kd); window.removeEventListener("keyup", this._ku); this.canvas.removeEventListener("pointerdown", this._pd); window.removeEventListener("pointerup", this._pu); window.removeEventListener("pointercancel", this._pu); }
    }
    get busy() { return false; }
    get T() { return track(this.state.map || 0); }
    now() { return this.opts.now ? this.opts.now() : Date.now(); }
    playing() { const s = this.state; return !s.mini && s.me >= 0 && !s.over && this.karts[s.me] && this.karts[s.me].fin == null; }
    myKart() { return this.karts[this.state.me]; }
    set(next) {
      const s = this.state, oldMap = s.map, oldGid = s.gid; Object.assign(s, next || {});
      if (s.map !== oldMap || (s.gid && s.gid !== oldGid)) { this.karts = {}; this.ghost = {}; this.boxGone = {}; this.done = new Set(); this.seenFx = new Set(); this.msgs = []; this.parts = []; this.camYaw = null; }
      if (s.mini) { this.draw(); return; }
      const T = this.T, mine = [];
      if (s.me >= 0) mine.push(s.me);
      if (s.driver) (s.seats || []).forEach((u, i) => { if (String(u).startsWith("ai:")) mine.push(i); });
      for (const i of mine) if (!this.karts[i]) {
        const pub = (s.remote || {})[i], k = newKart(T, i);
        if (pub && pub.x != null) Object.assign(k, { x: pub.x, y: pub.y, a: (pub.a || 0) / 100, m: (pub.a || 0) / 100, v: pub.v || 0, lap: pub.l || 0, i: pub.i != null ? pub.i : k.i, cp: pub.c || 0, fin: pub.f != null ? pub.f : null, item: pub.it || null });
        k.st = kartDef(((s.looks || [])[i] || {}).k).st;
        if (String((s.seats || [])[i]).startsWith("ai:")) { k.ai = String(s.seats[i]).split(":")[1] || "normal"; k.lane = [-40, 30, -10, 45][i % 4]; }
        this.karts[i] = k;
      }
      for (const i of Object.keys(this.karts)) if (!mine.includes(+i)) delete this.karts[i]; else this.karts[i].st = kartDef(((s.looks || [])[i] || {}).k).st;
      for (const [i, p] of Object.entries(s.remote || {})) {
        if (this.karts[i] || !p) continue;
        const gh = this.ghost[i] || (this.ghost[i] = { x: p.x, y: p.y, a: (p.a || 0) / 100 });
        Object.assign(gh, { tx: p.x, ty: p.y, ta: (p.a || 0) / 100, v: p.v || 0, lap: p.l || 0, i: p.i || 0, fin: p.f, e: p.e || 0, t: p.t || 0 });
      }
      this.handleFx(); this.loop();
    }
    // ---- 입력 ----
    btnRects() {
      const W = this.W || 1, H = this.H || 1, u = Math.min(W, H) / 100;
      return { L: { x: 2 * u, y: H - 24 * u, w: 15 * u, h: 20 * u }, R: { x: 19 * u, y: H - 24 * u, w: 15 * u, h: 20 * u }, B: { x: 36 * u, y: H - 14 * u, w: 12 * u, h: 10 * u },
        D: { x: W - 36 * u, y: H - 24 * u, w: 16 * u, h: 20 * u }, I: { x: W - 18 * u, y: H - 24 * u, w: 16 * u, h: 20 * u } };
    }
    onPointer(e, down) {
      if (!down) { for (const k of Object.keys(this.touch)) if (this.touch[k] === e.pointerId) delete this.touch[k]; return; }
      if (!this.playing()) return;
      const r = this.canvas.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * this.W, y = (e.clientY - r.top) / r.height * this.H;
      for (const [k, b] of Object.entries(this.btnRects())) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { this.touch[k] = e.pointerId; if (k === "I") this.useItem(this.myKart()); e.preventDefault(); return; }
    }
    myInput() { const k = this.keys, t = this.touch; return { steer: ((k.R || t.R != null) ? 1 : 0) - ((k.L || t.L != null) ? 1 : 0), brake: !!(k.B || t.B != null), drift: !!(k.D || t.D != null) }; }
    // ---- 순위 · 아이템 ----
    order() {
      const s = this.state, N = this.T.N, all = [];
      (s.seats || []).forEach((u, i) => { const k = this.karts[i] || this.ghost[i]; if (!k) return; const f = (s.fin || {})[i] != null ? s.fin[i] : k.fin; all.push({ i, p: f != null ? 1e9 - f : (k.lap === 0 ? k.i - N : (k.lap - 1) * N + k.i) }); });
      return all.sort((a, b) => b.p - a.p).map(o => o.i);
    }
    useItem(k) {
      if (!k || !k.item || k.spinT > 0 || this.now() < this.state.startAt) return;
      const it = k.item; k.item = null;
      if (it === "boost") k.boostT = 1.6;
      else if (it === "shield") k.shieldT = 6;
      else if (it === "banana") this.opts.onFx && this.opts.onFx({ t: "ban", x: Math.round(k.x - Math.cos(k.a) * 44), y: Math.round(k.y - Math.sin(k.a) * 44), by: k.seat, at: this.now() });
      else if (it === "missile") { const ord = this.order(), r = ord.indexOf(k.seat), to = r > 0 ? ord[r - 1] : -1; if (to >= 0) this.opts.onFx && this.opts.onFx({ t: "mis", by: k.seat, to, at: this.now() }); else k.boostT = .8; }
      else if (it === "zap") this.opts.onFx && this.opts.onFx({ t: "zap", by: k.seat, at: this.now() });
      this.toast(k.seat, `${ITEMS[it].icon} ${ITEMS[it].name}!`);
    }
    hit(k, kind) {
      if (k.fin != null) return;
      if (k.shieldT > 0) { k.shieldT = 0; this.toast(k.seat, "🛡️ 막았어요!"); return; }
      if (kind === "zap") { k.zapT = 2.6; this.toast(k.seat, "⚡ 번개를 맞았어요!"); return; }
      k.spinT = kind === "mis" ? 1.3 : 1.0; k.boostT = 0; k.drifting = false;
      this.toast(k.seat, kind === "mis" ? "🚀 미사일에 맞았어요!" : "🍌 미끄덩!");
    }
    toast(seat, text) { if (seat === this.state.me) this.msgs.push({ text, t0: performance.now() }); }
    handleFx() {
      const fx = this.state.fx || {}, now = this.now();
      for (const [key, f] of Object.entries(fx)) if (f && f.t === "zap" && !this.seenFx.has(key)) { this.seenFx.add(key); if (now - f.at < 4000) for (const k of Object.values(this.karts)) if (k.seat !== f.by) this.hit(k, "zap"); }
    }
    fxTick() {
      const fx = this.state.fx || {}, now = this.now();
      for (const [key, f] of Object.entries(fx)) {
        if (!f || this.done.has(key)) continue;
        if (f.t === "mis" && now >= f.at + 1000) { const k = this.karts[f.to]; this.done.add(key); if (k && now - f.at < 5000) this.hit(k, "mis"); }
        else if (f.t === "ban" && !f.hit) for (const k of Object.values(this.karts)) {
          if (k.fin != null) continue;
          if ((k.x - f.x) ** 2 + (k.y - f.y) ** 2 < 30 * 30 && !(f.by === k.seat && now - f.at < 700)) { this.done.add(key); this.hit(k, "ban"); this.opts.onFxHit && this.opts.onFxHit(key, k.seat); break; }
        }
      }
    }
    tick(dt) {
      const s = this.state, T = this.T, N = T.N, now = this.now(), started = s.startAt > 0 && now >= s.startAt, ord = this.order();
      for (const k of Object.values(this.karts)) {
        let inp;
        if (k.fin != null) inp = aiInput(T, k, "easy");
        else if (k.ai) {
          const lead = ord[0], lk = this.karts[lead] || this.ghost[lead], gap = lk ? (lk.lap * N + lk.i) - (k.lap * N + k.i) : 0;
          inp = aiInput(T, k, k.ai, gap > N * .15 ? 1.06 : gap < -N * .1 ? .95 : 1);
          if (k.item && started) { const [a, b] = (AI_CFG[k.ai] || AI_CFG.normal).item; if (!k.nextItemAt) k.nextItemAt = performance.now() + (a + Math.random() * (b - a)) * 1000; else if (performance.now() > k.nextItemAt) { this.useItem(k); k.nextItemAt = 0; } }
        } else { inp = this.myInput(); k.bonus = 1; }
        if (!started) { k.v = 0; continue; }
        step(T, k, inp, dt);
        if ((k.drifting || k.grass) && k.v > 120 && Math.random() < (k.grass ? .6 : .7)) this.parts.push({ x: k.x - Math.cos(k.a) * 22 + (Math.random() - .5) * 20, y: k.y - Math.sin(k.a) * 22 + (Math.random() - .5) * 20, z: 4, t: performance.now(), c: k.grass ? "#8fbf5a" : k.gauge > 70 ? "#8fdcff" : "#ffffff", g: k.grass });
        if (this.parts.length > 200) this.parts.splice(0, this.parts.length - 200);
        for (const b of T.boxes) {
          if (this.boxGone[b.id] && performance.now() - this.boxGone[b.id] < 2500) continue;
          if ((k.x - b.x) ** 2 + (k.y - b.y) ** 2 < 36 * 36) { this.boxGone[b.id] = performance.now(); if (!k.item && k.fin == null) { const r = ord.indexOf(k.seat), n = Math.max(1, ord.length - 1); k.item = rollItem(Math.max(0, r) / n); k.gotItem = performance.now(); if (k.seat === s.me) this.msgs.push({ text: `${ITEMS[k.item].icon} ${ITEMS[k.item].name} 획득!`, t0: performance.now(), small: true }); } }
        }
        for (const o of Object.values(this.karts).concat(Object.values(this.ghost))) {
          if (o === k) continue; const dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy);
          if (d > 0 && d < R_KART * 2) { const push = (R_KART * 2 - d) * .6; k.x += dx / d * push; k.y += dy / d * push; k.v *= .985; }
        }
        if (k.lap > (s.laps || LAPS) && k.fin == null) { k.fin = Math.max(1, now - s.startAt); this.opts.onFinish && this.opts.onFinish(k.seat, k.fin); if (k.seat === s.me) this.msgs.push({ text: "🏁 FINISH!", t0: performance.now(), big: true }); }
        if (k.seat === s.me && k.lap === (s.laps || LAPS) && k.lapAt && !k.lastLapShown) { k.lastLapShown = true; this.msgs.push({ text: "🏁 마지막 바퀴!", t0: performance.now() }); }
      }
      this.fxTick();
      for (const g of Object.values(this.ghost)) { if (g.tx == null) continue; const f = Math.min(1, dt * 10); g.x += (g.tx - g.x) * f; g.y += (g.ty - g.y) * f; g.a += angDiff(g.ta, g.a) * f; if (Math.hypot(g.tx - g.x, g.ty - g.y) > 400) { g.x = g.tx; g.y = g.ty; } }
      if (this.opts.onPub && performance.now() - this.lastPub > 100 && Object.keys(this.karts).length && s.startAt) {
        this.lastPub = performance.now(); const out = {};
        for (const k of Object.values(this.karts)) out[k.seat] = { x: Math.round(k.x), y: Math.round(k.y), a: Math.round(k.a * 100), v: Math.round(k.v), l: k.lap, i: k.i, c: k.cp, f: k.fin, it: k.item || null, e: (k.drifting ? 1 : 0) | (k.boostT > 0 ? 2 : 0) | (k.spinT > 0 ? 4 : 0) | (k.shieldT > 0 ? 8 : 0) | (k.zapT > 0 ? 16 : 0), t: now };
        this.opts.onPub(out);
      }
    }
    loop() {
      if (this.raf || this.dead || this.state.mini) return;
      const fr = () => { this.raf = 0; if (this.dead) return; const t = performance.now(), dt = Math.min(.05, (t - (this.lastT || t)) / 1000); this.lastT = t; this.tick(dt); this.draw(); if (!this.state.stop) this.raf = requestAnimationFrame(fr); };
      this.raf = requestAnimationFrame(fr);
    }
    // ---- 그리기 ----
    draw() {
      const { canvas, ctx, state: s } = this, T = this.T;
      const dpr = Math.min(1.25, window.devicePixelRatio || 1);
      const W = Math.max(160, Math.round((canvas.clientWidth || 320) * dpr)), H = W;   // 다른 게임처럼 정사각형
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      this.W = W; this.H = H;
      const night = s.theme === "victory", pnow = performance.now();
      if (s.mini) { this.drawMini(ctx, W, H, T); return; }
      let focus = this.myKart();
      if (!focus) { const i = this.order()[0]; focus = this.karts[i] || this.ghost[i]; }
      if (!focus) { const g = gridPos(T, 0); focus = { x: g.x, y: g.y, a: g.a, m: g.a, v: 0 }; }
      const yawT = focus.spinT > 0 ? (focus.m != null ? focus.m : focus.a) : focus.a;
      if (this.camYaw == null) this.camYaw = yawT; else this.camYaw += angDiff(yawT, this.camYaw) * .12;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.drawTop(ctx, W, H, T, focus, night, pnow); this.hud(ctx, W, H, T, pnow); return;   // [변경] 하늘에서 보는 화면만 써요 (3인칭 WebGL은 쓰지 않아요)
      const cam = makeCam(focus.x, focus.y, this.camYaw, W, H);
      if (focus.bump && pnow - focus.bump < 200) { cam.x += (Math.random() - .5) * 6; cam.y += (Math.random() - .5) * 6; }
      ctx.drawImage(glRender(T, cam, W, H, night), 0, 0);
      this.horizon(ctx, W, H, T, cam, night);
      // 그릴 것 모으기 (먼 것부터)
      const list = [], vis = (x, y) => { const rx = x - cam.x, ry = y - cam.y, d = rx * cam.F[0] + ry * cam.F[1]; if (d < 20 || d > 3400) return -1; const lat = rx * cam.R[0] + ry * cam.R[1]; if (Math.abs(lat) > d * cam.tx * 1.3 + 150) return -1; return d; };
      for (const h of T.houses) { const d = vis(h.x, h.y); if (d > 0) list.push({ d: d + 30, f: () => house3(ctx, cam, h, night) }); }
      for (const t of T.trees) { const d = vis(t.x, t.y); if (d > 0) list.push({ d, f: () => tree3(ctx, cam, t, night, pnow) }); }
      for (const b of T.boxes) { if (this.boxGone[b.id] && pnow - this.boxGone[b.id] < 2500) continue; const d = vis(b.x, b.y); if (d > 0) list.push({ d, f: () => itemBox3(ctx, cam, b, pnow) }); }
      const now = this.now();
      for (const [key, f] of Object.entries(s.fx || {})) {
        if (!f) continue;
        if (f.t === "ban" && !f.hit && !this.done.has(key) && now - f.at < 60000) { const d = vis(f.x, f.y); if (d > 0) list.push({ d, f: () => banana3(ctx, cam, f.x, f.y) }); }
        if (f.t === "mis") { const u = (now - f.at) / 1000; if (u < 0 || u > 1) continue; const a = this.karts[f.by] || this.ghost[f.by], b = this.karts[f.to] || this.ghost[f.to]; if (!a || !b) continue; const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, d = vis(x, y); if (d > 0) list.push({ d, f: () => missile3(ctx, cam, x, y, 22 + Math.sin(u * Math.PI) * 40, Math.atan2(b.y - a.y, b.x - a.x)) }); }
      }
      (s.seats || []).forEach((u, i) => {
        const own = this.karts[i], k = own || this.ghost[i]; if (!k) return; const d = vis(k.x, k.y); if (d < 0 || (i !== s.me && d < 100)) return;   // 카메라 바로 앞 다른 카트는 생략
        const e = own ? 0 : (k.e || 0);
        list.push({ d, f: () => {
          ctx.globalAlpha = i !== s.me && d < 180 ? Math.max(.15, (d - 90) / 90) : 1;
          kart3(ctx, cam, k, (s.looks || [])[i] || { c: (i * 3 + 1) % CHARS.length, k: KARTS[i % 5].id }, { steer: own && i === s.me ? this.myInput().steer : 0, boost: own ? k.boostT > 0 : !!(e & 2), shield: own ? k.shieldT > 0 : !!(e & 8), zapped: own ? k.zapT > 0 : !!(e & 16) });
          if (i !== s.me) { const p = proj(cam, k.x, k.y, 48); if (p) { const nm = (s.names || [])[i] || ""; ctx.font = `800 ${Math.max(10, Math.min(22, 15 * p.s * 1.4))}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; const w = ctx.measureText(nm).width + 12; ctx.fillStyle = "rgba(15,23,42,.7)"; ctx.fillRect(p.x - w / 2, p.y - 11, w, 22); ctx.fillStyle = COLORS[i % 4]; ctx.fillRect(p.x - w / 2, p.y + 9, w, 3); ctx.fillStyle = "#fff"; ctx.fillText(nm, p.x, p.y); } }
          ctx.globalAlpha = 1;
        } });
      });
      for (const p of this.parts) { const age = (pnow - p.t) / 500; if (age > 1) continue; const d = vis(p.x, p.y); if (d > 0) list.push({ d, f: () => { const q = proj(cam, p.x, p.y, p.z + age * 18); if (!q) return; ctx.globalAlpha = (1 - age) * .6; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(q.x, q.y, (6 + age * 12) * q.s, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } }); }
      this.parts = this.parts.filter(p => pnow - p.t < 500);
      list.sort((a, b) => b.d - a.d); for (const o of list) o.f();
      // 속도선 (부스터)
      if (focus.boostT > 0) { ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; for (let i = 0; i < 14; i++) { const an = Math.random() * Math.PI * 2, r0 = W * .32, r1 = W * .6; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(an) * r0, H * .55 + Math.sin(an) * r0 * .7); ctx.lineTo(W / 2 + Math.cos(an) * r1, H * .55 + Math.sin(an) * r1 * .7); ctx.stroke(); } }
      this.hud(ctx, W, H, T, pnow);
    }
    horizon(ctx, W, H, T, cam, night) {   // 먼 산 (방향에 따라 옆으로 흘러가요)
      const hy = H / 2 * (1 - (0 - 0) / 1) , hz = H / 2 - (cam.F[2] / cam.U[2]) * 0;
      // 지평선 높이: 방향 F의 수평 성분이 화면에 닿는 곳
      const yH = H / 2 * (1 - (Math.tan(-Math.asin(cam.F[2]))) / cam.ty);
      const off = ((cam.yaw / (Math.PI * 2)) % 1 + 1) % 1, bw = W * 2.2;
      const r = rng(30 + T.idx);
      ctx.save();
      for (let layer = 0; layer < 2; layer++) {
        ctx.fillStyle = night ? (layer ? "#1a2240" : "#232c52") : T.th.hill[layer];
        const amp = (layer ? .07 : .1) * H, x0 = -off * bw * (layer ? 1.3 : 1);
        for (let rep = -1; rep < 3; rep++) {
          ctx.beginPath(); ctx.moveTo(x0 + rep * bw, yH + 2);
          for (let i = 0; i <= 24; i++) { const x = x0 + rep * bw + i / 24 * bw, h = (Math.sin(i * 1.7 + layer * 3) * .5 + Math.sin(i * .6 + layer) * .5 + 1) / 2; ctx.lineTo(x, yH - amp * (.3 + h * .7)); }
          ctx.lineTo(x0 + (rep + 1) * bw, yH + 2); ctx.closePath(); ctx.fill();
        }
      }
      if (!night) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (let i = 0; i < 6; i++) { const x = ((i * .19 - off * 1.6) % 1 + 1) % 1 * W * 1.2 - W * .1, y = yH - H * (.18 + (i % 3) * .05); ctx.beginPath(); ctx.ellipse(x, y, W * .06, H * .02, 0, 0, 7); ctx.ellipse(x + W * .04, y - H * .01, W * .045, H * .022, 0, 0, 7); ctx.fill(); } }
      else { ctx.fillStyle = "#fff"; for (let i = 0; i < 40; i++) { const x = ((i * .137 - off) % 1 + 1) % 1 * W, y = (i * 37 % 100) / 100 * yH * .9; ctx.fillRect(x, y, 2, 2); } }
      ctx.restore();
    }
    drawMini(ctx, W, H, T) {   // 게임 고르기 카드용 그림
      const fm = flatMap(T), s = Math.max(W / fm.width, H / fm.height) * 1.9;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = T.th.ground[0]; ctx.fillRect(0, 0, W, H);
      const cx = fm.width * .78, cy = fm.height * .35; ctx.drawImage(fm, W / 2 - cx * s, H / 2 - cy * s, fm.width * s, fm.height * s);
      const k = s * fm.width / T.W;
      ctx.setTransform(k, 0, 0, k, W / 2 - cx * s, H / 2 - cy * s);
      [[3400, 820, -1.55], [3330, 980, -1.6], [3010, 760, 1.6], [3400, 1150, -1.55]].forEach(([x, y, a], i) => kartFlat(ctx, { x, y, a }, COLORS[i], 1.4));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    drawTop(ctx, W, H, T, focus, night, pnow) {
      const s = this.state, tm = topMap(T), now = this.now();
      // 카메라: 내 카트가 늘 위쪽을 보게 돌려요 · 앞을 더 넓게 · 빠를수록 살짝 멀리
      const span = 760 + Math.min(1, (focus.v || 0) / MAXV) * 120, z = W / span;
      const yaw = this.camYaw, rot = -yaw - Math.PI / 2;
      const cx = W / 2, cy = H * .66;
      let fx = focus.x, fy = focus.y; if (focus.bump && pnow - focus.bump < 200) { fx += (Math.random() - .5) * 8; fy += (Math.random() - .5) * 8; }
      ctx.fillStyle = T.th.ground[0]; ctx.fillRect(0, 0, W, H);
      const cs = Math.cos(rot) * z, sn = Math.sin(rot) * z;
      ctx.setTransform(cs, sn, -sn, cs, cx - (cs * fx - sn * fy), cy - (sn * fx + cs * fy));   // 월드 → 화면
      // 땅: 화면을 덮는 만큼만 잘라서 붙여요
      const R = Math.hypot(W, H) / z * .75 + 40, sx = Math.max(0, (fx - R) * TM_S), sy = Math.max(0, (fy - R) * TM_S), ex = Math.min(tm.width, (fx + R) * TM_S), ey = Math.min(tm.height, (fy + R) * TM_S);
      if (ex > sx && ey > sy) ctx.drawImage(tm, sx, sy, ex - sx, ey - sy, sx / TM_S, sy / TM_S, (ex - sx) / TM_S, (ey - sy) / TM_S);
      const near = (x, y, m = 0) => Math.abs(x - fx) < R + m && Math.abs(y - fy) < R + m;
      // 아이템 상자
      T.boxes.forEach((b, bj) => { if (this.boxGone[b.id] && pnow - this.boxGone[b.id] < 2500) return; if (!near(b.x, b.y)) return;
        const spin = pnow / 600 + bj; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(spin); const h = (pnow / 8 + bj * 40) % 360;
        ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.fillRect(-12, -10, 28, 28); ctx.fillStyle = `hsl(${h},85%,62%)`; ctx.fillRect(-15, -15, 30, 30); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.strokeRect(-15, -15, 30, 30);
        ctx.rotate(-spin - rot); ctx.fillStyle = "#fff"; ctx.font = `900 20px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 0, 1); ctx.restore(); });
      // 바나나 · 미사일
      for (const [key, f] of Object.entries(s.fx || {})) {
        if (!f) continue;
        if (f.t === "ban" && !f.hit && !this.done.has(key) && now - f.at < 60000 && near(f.x, f.y)) { ctx.save(); ctx.translate(f.x, f.y); ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(3, 4, 13, 8, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#ffd83a"; ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -6, 13, .25 * Math.PI, .95 * Math.PI); ctx.arc(-1, -12, 15, .9 * Math.PI, .3 * Math.PI, true); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
        if (f.t === "mis") { const u = (now - f.at) / 1000; if (u < 0 || u > 1) continue; const a = this.karts[f.by] || this.ghost[f.by], b = this.karts[f.to] || this.ghost[f.to]; if (!a || !b) continue; const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
          ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x)); ctx.fillStyle = "#ef4444"; ctx.beginPath(); ctx.ellipse(0, 0, 16, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#fff"; ctx.fillRect(-4, -6, 3, 12); ctx.fillStyle = "#ffb020"; ctx.beginPath(); ctx.moveTo(-15, -4); ctx.lineTo(-28 - Math.random() * 8, 0); ctx.lineTo(-15, 4); ctx.fill(); ctx.restore(); }
      }
      // 연기 · 불꽃
      for (const p of this.parts) { const age = (pnow - p.t) / 500; if (age > 1) continue; ctx.globalAlpha = (1 - age) * .55; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 6 + age * 14, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; this.parts = this.parts.filter(p => pnow - p.t < 500);
      // 카트 (내 카트는 맨 위에)
      const order = (s.seats || []).map((u, i) => i).sort((a, b) => (a === s.me) - (b === s.me));
      for (const i of order) {
        const own = this.karts[i], k = own || this.ghost[i]; if (!k || !near(k.x, k.y, 60)) continue;
        const e = own ? 0 : (k.e || 0);
        kartTop(ctx, k, (s.looks || [])[i] || { c: (i * 3 + 1) % CHARS.length, k: KARTS[i % 5].id }, { boost: own ? k.boostT > 0 : !!(e & 2), shield: own ? k.shieldT > 0 : !!(e & 8), zapped: own ? k.zapT > 0 : !!(e & 16) });
      }
      // 이름표 (화면 기준으로 똑바로)
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `800 ${Math.max(11, W / 52)}px ${FONT}`;
      for (const i of order) {
        if (i === s.me) continue; const k = this.karts[i] || this.ghost[i]; if (!k) continue;
        const dx = k.x - fx, dy = k.y - fy, px = cx + cs * dx - sn * dy, py = cy + sn * dx + cs * dy - 44 * z; if (px < -60 || px > W + 60 || py < -30 || py > H + 30) continue;
        const nm = (s.names || [])[i] || "", w = ctx.measureText(nm).width + 12, hh = Math.max(18, W / 34);
        ctx.fillStyle = "rgba(15,23,42,.7)"; ctx.fillRect(px - w / 2, py - hh / 2, w, hh); ctx.fillStyle = COLORS[i % 4]; ctx.fillRect(px - w / 2, py + hh / 2 - 3, w, 3); ctx.fillStyle = "#fff"; ctx.fillText(nm, px, py);
      }
      if (focus.boostT > 0) { ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 2; for (let i = 0; i < 10; i++) { const x = Math.random() * W; ctx.beginPath(); ctx.moveTo(x, Math.random() * H * .4); ctx.lineTo(x, H * .4 + Math.random() * H * .5); ctx.stroke(); } }
      if (night) { ctx.fillStyle = "rgba(10,15,50,.4)"; ctx.fillRect(0, 0, W, H); }
    }
    drawFlat(ctx, W, H, T, focus, night) {   // WebGL이 없을 때: 위에서 보는 화면
      const fm = flatMap(T), sc = W / 1100, k = sc, mapS = fm.width / T.W;
      ctx.fillStyle = T.th.ground[0]; ctx.fillRect(0, 0, W, H);
      ctx.setTransform(k / mapS, 0, 0, k / mapS, W / 2 - focus.x * k, H * .55 - focus.y * k); ctx.drawImage(fm, 0, 0);
      ctx.setTransform(k, 0, 0, k, W / 2 - focus.x * k, H * .55 - focus.y * k);
      for (const b of T.boxes) { if (this.boxGone[b.id] && performance.now() - this.boxGone[b.id] < 2500) continue; ctx.fillStyle = "#c084fc"; ctx.fillRect(b.x - 14, b.y - 14, 28, 28); }
      for (const [key, f] of Object.entries(this.state.fx || {})) if (f && f.t === "ban" && !f.hit && !this.done.has(key)) { ctx.fillStyle = "#ffd83a"; ctx.beginPath(); ctx.arc(f.x, f.y, 12, 0, 7); ctx.fill(); }
      (this.state.seats || []).forEach((u, i) => { const kk = this.karts[i] || this.ghost[i]; if (kk) kartFlat(ctx, kk, COLORS[i % 4], kk.zapT > 0 ? .7 : 1); });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (night) { ctx.fillStyle = "rgba(10,15,50,.45)"; ctx.fillRect(0, 0, W, H); }
    }
    hud(ctx, W, H, T, pnow) {
      const s = this.state, u = Math.min(W, H) / 100, k = this.myKart() || null, ord = this.order(), now = this.now();
      ctx.textBaseline = "middle";
      const pill = (x, y, w, h, bg) => { ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2.6) : ctx.rect(x, y, w, h); ctx.fill(); };
      const meRef = k || (s.me >= 0 ? this.ghost[s.me] : null);
      if (meRef) {
        const r = ord.indexOf(s.me) + 1;
        pill(2 * u, 2 * u, 23 * u, 14 * u, "rgba(10,18,40,.72)");
        ctx.textAlign = "left"; ctx.fillStyle = r === 1 ? "#ffd84d" : "#fff"; ctx.font = `900 ${9 * u}px ${FONT}`; ctx.fillText(String(r || "-"), 4 * u, 9.3 * u);
        ctx.font = `800 ${3.6 * u}px ${FONT}`; ctx.fillStyle = "#cbd5e1"; ctx.fillText(`/ ${ord.length} 등`, 11 * u, 11 * u);
        pill(27 * u, 2 * u, 27 * u, 7 * u, "rgba(10,18,40,.72)");
        ctx.fillStyle = "#fff"; ctx.font = `900 ${4 * u}px ${FONT}`; const NL = s.laps || LAPS; ctx.fillText(`LAP ${meRef.fin != null ? NL : Math.max(1, Math.min(NL, meRef.lap || 1))}/${NL}`, 29 * u, 5.6 * u);
        pill(27 * u, 10 * u, 27 * u, 6 * u, "rgba(10,18,40,.55)");
        ctx.fillStyle = "#a5f3fc"; ctx.font = `800 ${3.4 * u}px ${FONT}`; ctx.fillText(`⏱ ${fmtMs(meRef.fin != null ? meRef.fin : Math.max(0, now - s.startAt))}`, 29 * u, 13.1 * u);
      }
      // 맵 이름 · 속도
      if (s.startAt && now < s.startAt + 1500) { ctx.textAlign = "center"; ctx.font = `900 ${5 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = 1 * u; const mt = `${T.icon} ${T.name}`; ctx.strokeText(mt, W / 2, H * .22); ctx.fillText(mt, W / 2, H * .22); }
      if (k) {
        const kmh = Math.round(Math.abs(k.v) * .32); ctx.fillStyle = "rgba(10,18,40,.55)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W - 41 * u, H - 35 * u, 21 * u, 11 * u, 3 * u) : ctx.rect(W - 41 * u, H - 35 * u, 21 * u, 11 * u); ctx.fill(); ctx.font = `900 ${6 * u}px ${FONT}`; ctx.textAlign = "right"; ctx.fillStyle = k.boostT > 0 ? "#ffb02e" : "#fff"; ctx.strokeText(`${kmh}`, W - 22 * u, H - 30 * u); ctx.fillText(`${kmh}`, W - 22 * u, H - 30 * u);
        ctx.font = `800 ${2.6 * u}px ${FONT}`; ctx.fillStyle = "#e2e8f0"; ctx.fillText("km/h", W - 22 * u, H - 26 * u);
        if (k.grass) { ctx.textAlign = "center"; ctx.font = `900 ${4.2 * u}px ${FONT}`; ctx.fillStyle = "#bef264"; ctx.strokeText("🌿 잔디! 느려져요", W / 2, H * .2); ctx.fillText("🌿 잔디! 느려져요", W / 2, H * .2); }
        // 아이템 칸
        const bx = W - 18 * u, by = 2 * u, bs = 16 * u, glow = k.item && pnow - (k.gotItem || 0) < 600;
        ctx.fillStyle = "rgba(10,18,40,.75)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, bs, bs, 3 * u) : ctx.rect(bx, by, bs, bs); ctx.fill();
        ctx.strokeStyle = glow ? "#ffd84d" : "rgba(255,255,255,.5)"; ctx.lineWidth = glow ? u : .5 * u; ctx.stroke();
        ctx.textAlign = "center"; ctx.font = `${10 * u}px ${FONT}`; ctx.fillStyle = "#fff"; if (k.item) ctx.fillText(ITEMS[k.item].icon, bx + bs / 2, by + bs / 2 + .5 * u);
        else { ctx.font = `800 ${2.6 * u}px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillText("아이템", bx + bs / 2, by + bs / 2); }
        const gx = W - 41 * u, gy = 4 * u, gw = 21 * u, gh = 3.4 * u;
        ctx.fillStyle = "rgba(10,18,40,.7)"; ctx.fillRect(gx, gy, gw, gh);
        const gg = ctx.createLinearGradient(gx, 0, gx + gw, 0); gg.addColorStop(0, "#38bdf8"); gg.addColorStop(1, "#f472b6"); ctx.fillStyle = gg; ctx.fillRect(gx, gy, gw * k.gauge / 100, gh);
        ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = .3 * u; ctx.strokeRect(gx, gy, gw, gh);
        ctx.textAlign = "left"; ctx.font = `800 ${2.4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText("드리프트 게이지 → 🔥", gx, gy + gh + 2.4 * u);
      }
      // 미니맵
      const mm = minimap(T), mw = 26 * u, mh = mw * mm.height / mm.width, mx = 2 * u, my = 19 * u;
      ctx.globalAlpha = .9; ctx.drawImage(mm, mx, my, mw, mh); ctx.globalAlpha = 1;
      (s.seats || []).forEach((uid, i) => { const kk = this.karts[i] || this.ghost[i]; if (!kk) return; ctx.fillStyle = COLORS[i % 4]; ctx.strokeStyle = i === s.me ? "#fff" : "rgba(0,0,0,.5)"; ctx.lineWidth = (i === s.me ? .5 : .25) * u; ctx.beginPath(); ctx.arc(mx + kk.x / T.W * mw, my + kk.y / T.H * mh, (i === s.me ? 1.4 : 1) * u, 0, 7); ctx.fill(); ctx.stroke(); });
      // 터치 버튼
      if (this.opts.interactive && k && k.fin == null) {
        const B = this.btnRects(), lab = { L: "◀", R: "▶", D: "드리프트", I: k.item ? ITEMS[k.item].icon : "아이템", B: "브레이크" };
        for (const [key, b] of Object.entries(B)) {
          const on = this.touch[key] != null || this.keys[key];
          ctx.fillStyle = on ? "rgba(255,216,77,.55)" : "rgba(10,18,40,.35)"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 3 * u) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = .4 * u; ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `900 ${key === "L" || key === "R" ? 7 * u : key === "I" && k.item ? 8 * u : 2.8 * u}px ${FONT}`; ctx.fillText(lab[key], b.x + b.w / 2, b.y + b.h / 2);
        }
      }
      // 카운트다운
      const cd = s.startAt - now;
      if (s.startAt && cd > -900) {
        const n = cd > 0 ? Math.ceil(cd / 1000) : 0, txt = n > 0 ? String(n) : "GO!", frac = cd > 0 ? (cd % 1000) / 1000 : (cd + 900) / 900;
        ctx.save(); ctx.translate(W / 2, H * .38); ctx.scale(1 + frac * .4, 1 + frac * .4); ctx.textAlign = "center"; ctx.font = `900 ${22 * u}px ${FONT}`;
        ctx.lineWidth = 2.4 * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(txt, 0, 0); ctx.fillStyle = n > 0 ? "#ffd84d" : "#4ade80"; ctx.fillText(txt, 0, 0); ctx.restore();
        if (cd > 0) { ctx.textAlign = "center"; ctx.font = `800 ${3.4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = .8 * u; const t = "← → 방향 · 스페이스 드리프트 · 엔터 아이템 · ↓ 브레이크"; ctx.strokeText(t, W / 2, H * .53); ctx.fillText(t, W / 2, H * .53); }
      }
      if (k && k.wrongT > .8) { ctx.textAlign = "center"; ctx.font = `900 ${7 * u}px ${FONT}`; ctx.fillStyle = (pnow / 250 | 0) % 2 ? "#ff4d4d" : "#fff"; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.lineWidth = 1.2 * u; ctx.strokeText("역주행!", W / 2, H * .3); ctx.fillText("역주행!", W / 2, H * .3); }
      this.msgs = this.msgs.filter(m => pnow - m.t0 < (m.big ? 2500 : 1400));
      const seen = new Set(); let row = 0;
      for (const m of this.msgs) {
        if (seen.has(m.text)) continue; seen.add(m.text);
        const a = 1 - (pnow - m.t0) / (m.big ? 2500 : 1400); ctx.globalAlpha = Math.max(0, Math.min(1, a * 2)); ctx.textAlign = "center"; ctx.font = `900 ${(m.big ? 12 : m.small ? 4 : 5.5) * u}px ${FONT}`;
        const y = m.big ? H * .38 : H * (.27 + row++ * .06); ctx.lineWidth = (m.big ? 1.6 : .9) * u; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(m.text, W / 2, y); ctx.fillStyle = m.big ? "#ffd84d" : "#fff"; ctx.fillText(m.text, W / 2, y); ctx.globalAlpha = 1;
      }
      if (k && k.fin != null && !s.over) { ctx.textAlign = "center"; ctx.font = `800 ${4 * u}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.lineWidth = .8 * u; const t = `🏁 ${ord.indexOf(s.me) + 1}등으로 들어왔어요! 다른 친구를 기다려요…`; ctx.strokeText(t, W / 2, H * .9); ctx.fillText(t, W / 2, H * .9); }
    }
  }
  function fmtMs(ms) { const t = Math.max(0, ms | 0), m = Math.floor(t / 60000), s = Math.floor(t / 1000) % 60, c = Math.floor(t / 10) % 100; return `${m}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`; }

  window.KartUI = { liveCard(card, a) { const App = window.App, fin = a.fin || {}; card.querySelector(".vs").innerHTML = (a.players || []).map((u, i) => `<div class="row"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${COLORS[i % 4]};margin-right:4px"></i>${App.nameTag(u, "", { level: String(u).split(":")[1] })}${fin[i] != null ? ` <span class="muted">🏁 ${fmtMs(fin[i])}</span>` : ""}</div>`).join(""); const T = track(a.map || 0); card.querySelector(".meta").innerHTML = `<span>${a.mode === "rank" ? "🏆 랭크" : "🎮 일반"} · ${(a.players || []).length}인 카트 · ${T.icon} ${T.name}</span><span>${a.status === "waiting" ? `⏳ 대기 ${(a.players || []).length}/${a.n || 2}` : a.status === "active" ? `🏁 ${Object.keys(fin).length}명 완주` : "종료"}</span>`; } };
  window.Kart = { SKINS, CHARS, KARTS, preview, drawRacer, TRACK_DEFS, track, LAPS, ITEMS, COLORS, newKart, step, aiInput, nearest, rollItem, fmtMs, angDiff, HALF, GRASS, paintGround, AI_CFG };
  window.KartBoardView = KartBoardView;
})();
