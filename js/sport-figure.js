/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== 사람 선수 그리기 (야구 · 축구 공용) =====
   - 키 100 단위(발바닥 = 0, 위쪽이 −)로 그려요. 관절(어깨·팔꿈치·손·엉덩이·무릎·발)을 IK로 계산해서 자연스럽게 움직여요.
   - SportFigure.draw(ctx, x, y, k, { kit, sport: "bb" | "pk", pose: {...} | "이름", t, back, look, keeper, helmet, bat })
     · kit: { top, pants, cap(야구 모자·양말 / 축구 양말), num, name, gold }
     · pose: 손·발 목표 위치, 엉덩이 위치, 몸 기울기(rot) — POSES 의 이름을 쓰거나 직접 넘겨요. */
(function () {
  const SKIN = ["#f8d2ab", "#efbf8e", "#d99a62"], HAIR = "#2a1b12", HAIR2 = "#4a3020";
  const GOLD = ["#fff3b0", "#f5c542", "#b8860b"];
  const L = { thigh: 25.5, shin: 25, upper: 15.5, fore: 14 };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const lerp = (a, b, t) => a + (b - a) * t, lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function hexRgb(h) { const t = String(h || "#888888"), m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(t); if (m) return [+m[1], +m[2], +m[3]]; const n = parseInt(t.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }   // [수정] rgb() 색도 읽어요 (먼 쪽 팔다리가 검게 나오던 문제)
  function shade(h, f) { const [r, g, b] = hexRgb(h); const m = v => Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${m(r)},${m(g)},${m(b)})`; }
  const isLight = h => { const [r, g, b] = hexRgb(h); return r * .3 + g * .59 + b * .11 > 150; };
  // 두 마디 IK: 시작점 A에서 목표 T까지 길이 l1, l2 — bend(+1/−1)는 꺾이는 방향
  function ik(A, T, l1, l2, bend) {
    let d = Math.hypot(T[0] - A[0], T[1] - A[1]);
    const ang = Math.atan2(T[1] - A[1], T[0] - A[0]);
    const maxD = l1 + l2 - .01; if (d > maxD) d = maxD; if (d < 1) d = 1;
    const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const a = ang + bend * Math.acos(c);
    const J = [A[0] + Math.cos(a) * l1, A[1] + Math.sin(a) * l1];
    const E = [A[0] + Math.cos(ang) * d, A[1] + Math.sin(ang) * d];
    return [J, E];
  }
  // 마디(팔·다리): 굵기가 변하는 캡슐 + 옆으로 명암
  function seg(ctx, A, B, rA, rB, col, k) {
    const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const g = ctx.createLinearGradient((A[0] + nx * rA) * k, (A[1] + ny * rA) * k, (A[0] - nx * rA) * k, (A[1] - ny * rA) * k);
    if (Array.isArray(col)) { g.addColorStop(0, col[0]); g.addColorStop(.5, col[1]); g.addColorStop(1, col[2]); }
    else { g.addColorStop(0, shade(col, 1.25)); g.addColorStop(.45, col); g.addColorStop(1, shade(col, .68)); }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo((A[0] + nx * rA) * k, (A[1] + ny * rA) * k); ctx.lineTo((B[0] + nx * rB) * k, (B[1] + ny * rB) * k);
    ctx.lineTo((B[0] - nx * rB) * k, (B[1] - ny * rB) * k); ctx.lineTo((A[0] - nx * rA) * k, (A[1] - ny * rA) * k); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(A[0] * k, A[1] * k, rA * k, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(B[0] * k, B[1] * k, rB * k, 0, Math.PI * 2); ctx.fill();
  }
  const pt = (A, B, t) => lerpP(A, B, t);
  // [수정] 팔·다리를 한 덩어리로 부드럽게: 관절에서 동그랗게 끊기지 않고 곡선으로 이어져요
  //  pts: [시작, (관절), 끝] · rs: 각 점의 굵기 · capA/capB: 끝을 둥글게(true) 또는 반듯하게(false, 소매·바지 끝)
  function limb(ctx, k, pts, rs, col, capA = true, capB = true, outline = false) {
    const n = pts.length; if (n < 2) return;
    const dir = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
    const nor = d => [-d[1], d[0]];
    const ds = []; for (let i = 0; i < n - 1; i++) ds.push(dir(pts[i], pts[i + 1]));
    const P = (q) => [q[0] * k, q[1] * k];
    ctx.beginPath();
    const d0 = ds[0], n0 = nor(d0), dl = ds[ds.length - 1], nl = nor(dl);
    const L0 = [pts[0][0] + n0[0] * rs[0], pts[0][1] + n0[1] * rs[0]];
    ctx.moveTo(...P(L0));
    // 왼쪽 가장자리
    for (let i = 1; i < n - 1; i++) {
      const a = ds[i - 1], b = ds[i], na = nor(a), nb = nor(b), r = rs[i];
      const A1 = [pts[i][0] - a[0] * r * .9 + na[0] * r, pts[i][1] - a[1] * r * .9 + na[1] * r];
      const B1 = [pts[i][0] + b[0] * r * .9 + nb[0] * r, pts[i][1] + b[1] * r * .9 + nb[1] * r];
      const m = [na[0] + nb[0], na[1] + nb[1]], ml = Math.hypot(m[0], m[1]) || 1;
      const C = [pts[i][0] + m[0] / ml * r, pts[i][1] + m[1] / ml * r];
      ctx.lineTo(...P(A1)); ctx.quadraticCurveTo(...P(C), ...P(B1));
    }
    const Le = [pts[n - 1][0] + nl[0] * rs[n - 1], pts[n - 1][1] + nl[1] * rs[n - 1]];
    const Re = [pts[n - 1][0] - nl[0] * rs[n - 1], pts[n - 1][1] - nl[1] * rs[n - 1]];
    ctx.lineTo(...P(Le));
    const th = Math.atan2(dl[1], dl[0]);
    if (capB) ctx.arc(pts[n - 1][0] * k, pts[n - 1][1] * k, rs[n - 1] * k, th + Math.PI / 2, th - Math.PI / 2, true); else ctx.lineTo(...P(Re));
    // 오른쪽 가장자리 (거꾸로)
    for (let i = n - 2; i >= 1; i--) {
      const a = ds[i - 1], b = ds[i], na = nor(a), nb = nor(b), r = rs[i];
      const B1 = [pts[i][0] + b[0] * r * .9 - nb[0] * r, pts[i][1] + b[1] * r * .9 - nb[1] * r];
      const A1 = [pts[i][0] - a[0] * r * .9 - na[0] * r, pts[i][1] - a[1] * r * .9 - na[1] * r];
      const m = [na[0] + nb[0], na[1] + nb[1]], ml = Math.hypot(m[0], m[1]) || 1;
      const C = [pts[i][0] - m[0] / ml * r, pts[i][1] - m[1] / ml * r];
      ctx.lineTo(...P(B1)); ctx.quadraticCurveTo(...P(C), ...P(A1));
    }
    const R0 = [pts[0][0] - n0[0] * rs[0], pts[0][1] - n0[1] * rs[0]];
    ctx.lineTo(...P(R0));
    const t0 = Math.atan2(d0[1], d0[0]);
    if (capA) ctx.arc(pts[0][0] * k, pts[0][1] * k, rs[0] * k, t0 - Math.PI / 2, t0 + Math.PI / 2, true);
    ctx.closePath();
    // 명암: 팔 방향과 직각으로
    const all = dir(pts[0], pts[n - 1]), an = nor(all), mid = pt(pts[0], pts[n - 1], .5), w = Math.max(...rs) * 1.2;
    const g = ctx.createLinearGradient((mid[0] + an[0] * w) * k, (mid[1] + an[1] * w) * k, (mid[0] - an[0] * w) * k, (mid[1] - an[1] * w) * k);
    if (Array.isArray(col)) { g.addColorStop(0, col[0]); g.addColorStop(.45, col[1]); g.addColorStop(1, col[2]); }
    else { g.addColorStop(0, shade(col, 1.18)); g.addColorStop(.45, col); g.addColorStop(1, shade(col, .74)); }
    ctx.fillStyle = g; ctx.fill();
    if (outline) { ctx.strokeStyle = "rgba(60,30,10,.16)"; ctx.lineWidth = .45 * k; ctx.stroke(); }
  }
  // 손: 팔 방향으로 살짝 길쭉한 손 + 엄지
  function hand(ctx, k, E, H, col, big) {
    const ang = Math.atan2(H[1] - E[1], H[0] - E[0]), x = H[0] * k, y = H[1] * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, -3 * k, 0, 3 * k);
    if (Array.isArray(col)) { g.addColorStop(0, col[0]); g.addColorStop(.5, col[1]); g.addColorStop(1, col[2]); } else { g.addColorStop(0, shade(col, 1.15)); g.addColorStop(1, shade(col, .78)); }
    ctx.fillStyle = g;
    const s = big ? 1.55 : 1;
    ctx.beginPath(); ctx.ellipse(1.6 * k * s, 0, 3 * k * s, 2.2 * k * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(.6 * k * s, -2 * k * s, 1.5 * k * s, .9 * k * s, -.7, 0, 7); ctx.fill();   // 엄지
    ctx.strokeStyle = "rgba(60,30,10,.18)"; ctx.lineWidth = .4 * k; ctx.beginPath(); ctx.ellipse(1.6 * k * s, 0, 3 * k * s, 2.2 * k * s, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }

  // ---- 자세 ----
  const P0 = { hip: [0, 0], footL: [-7, 0], footR: [7, 0], handL: [-15, -50], handR: [15, -50], rot: 0, lean: 0, bendLegL: 1, bendLegR: -1, bendArmL: 1, bendArmR: -1 };
  const POSES = {
    stand: {},
    ready: { hip: [0, 5], footL: [-12, 0], footR: [12, 0], handL: [-19, -58], handR: [19, -58], bendArmL: -1, bendArmR: 1 },
    gkReady: { hip: [0, 11], footL: [-18, 0], footR: [18, 0], handL: [-36, -58], handR: [36, -58], bendArmL: 1, bendArmR: -1 },   // [추가] 골키퍼: 무릎 굽히고 양팔 활짝
    lead: { hip: [0, 7], footL: [-13, 0], footR: [11, 0], handL: [-9, -38], handR: [8, -38] },
    celebrate: { footL: [-8, 0], footR: [8, 0], handL: [-16, -112], handR: [16, -112] },
    sad: { hip: [0, 3], handL: [-8, -48], handR: [8, -48], lean: .12 }
  };
  // 야구 타자: t 0 = 준비 · 0.5 = 맞히는 순간 · 1 = 끝까지 휘두름
  function batPose(t) {
    const e = ease(Math.max(0, Math.min(1, t)));
    const hands = t <= 0 ? [15, -70] : e < .5 ? pt([15, -70], [26, -60], e * 2) : pt([26, -60], [-4, -80], (e - .5) * 2);
    return { hip: [0, 4], footL: [-15, 0], footR: [lerp(11, 17, Math.min(1, e * 2)), 0], handL: [hands[0] - 2, hands[1] + 4], handR: hands,
      bendArmL: 1, bendArmR: 1, bat: lerp(-2.05, 1.15, e), lean: lerp(0, -.08, e) };
  }
  // 야구 투수 (정면): 0~0.3 셋 · 0.3~0.6 다리 들기 · 0.6~0.85 팔 뒤로 · 0.85~1 던지기
  function pitchPose(t) {
    const K = [
      [0, { hip: [0, 0], footL: [-6, 0], footR: [6, 0], handL: [-3, -66], handR: [3, -66] }],
      [.3, { hip: [0, 1], footL: [-6, 0], footR: [6, 0], handL: [-2, -70], handR: [2, -70] }],
      [.6, { hip: [1, 0], footL: [-3, -24], footR: [5, 0], handL: [-4, -72], handR: [4, -72] }],
      [.85, { hip: [-2, 3], footL: [-16, 0], footR: [7, 0], handL: [-22, -66], handR: [20, -98] }],
      [1, { hip: [-4, 6], footL: [-16, 0], footR: [5, -6], handL: [-10, -48], handR: [-9, -54], lean: -.12 }]
    ];
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [t0, a] = K[i], [t1, b] = K[i + 1], u = ease(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
    const o = {}; for (const k of ["hip", "footL", "footR", "handL", "handR"]) o[k] = lerpP(a[k], b[k], u);
    o.lean = lerp(a.lean || 0, b.lean || 0, u); o.ball = t < .95; o.bendArmR = t > .8 ? -1 : 1; o.bendArmL = 1;
    return o;
  }
  function resolvePose(p) {
    const base = Object.assign({}, P0, typeof p === "string" ? POSES[p] || {} : p || {});
    return base;
  }

  // ---- 몸통 · 머리 ----
  function torso(ctx, k, S, H, col, gold, sport, back, kit, keeper) {
    const sl = S[0], sr = S[1], hl = H[0], hr = H[1];
    const g = ctx.createLinearGradient(sl[0] * k, 0, sr[0] * k, 0);
    if (gold) { g.addColorStop(0, GOLD[2]); g.addColorStop(.35, GOLD[0]); g.addColorStop(.7, GOLD[1]); g.addColorStop(1, GOLD[2]); }
    else { g.addColorStop(0, shade(col, .7)); g.addColorStop(.35, shade(col, 1.12)); g.addColorStop(.65, col); g.addColorStop(1, shade(col, .66)); }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo((sl[0] - 1.5) * k, (sl[1] + 1) * k);
    ctx.quadraticCurveTo(((sl[0] + sr[0]) / 2) * k, (sl[1] - 3) * k, (sr[0] + 1.5) * k, (sr[1] + 1) * k);
    ctx.quadraticCurveTo((sr[0] + 1) * k, ((sr[1] + hr[1]) / 2) * k, (hr[0] + 2.5) * k, (hr[1] + 2) * k);
    ctx.lineTo((hl[0] - 2.5) * k, (hl[1] + 2) * k);
    ctx.quadraticCurveTo((sl[0] - 1) * k, ((sl[1] + hl[1]) / 2) * k, (sl[0] - 1.5) * k, (sl[1] + 1) * k);
    ctx.closePath(); ctx.fill();
    if (kit.vic) {   // 금색 옆선 · 어깨선
      const gg = ctx.createLinearGradient(0, sl[1] * k, 0, hl[1] * k); gg.addColorStop(0, "#fff1b8"); gg.addColorStop(.5, "#e0ac2c"); gg.addColorStop(1, "#a87a10");
      ctx.strokeStyle = gg; ctx.lineWidth = 1.5 * k; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo((sl[0] - .6) * k, (sl[1] + 2) * k); ctx.quadraticCurveTo((sl[0] - .2) * k, ((sl[1] + hl[1]) / 2) * k, (hl[0] - 1.6) * k, (hl[1] + 1.5) * k); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((sr[0] + .6) * k, (sr[1] + 2) * k); ctx.quadraticCurveTo((sr[0] + .2) * k, ((sr[1] + hr[1]) / 2) * k, (hr[0] + 1.6) * k, (hr[1] + 1.5) * k); ctx.stroke();
      ctx.lineWidth = 1.1 * k; ctx.beginPath(); ctx.moveTo((sl[0] - 1) * k, (sl[1] + .8) * k); ctx.quadraticCurveTo(((sl[0] + sr[0]) / 2) * k, (sl[1] - 2.6) * k, (sr[0] + 1) * k, (sr[1] + .8) * k); ctx.stroke();
      ctx.fillStyle = "#d9a520"; ctx.fillRect((hl[0] - 2.2) * k, (hl[1] - .6) * k, (hr[0] - hl[0] + 4.4) * k, 1.6 * k);   // 금색 허리 밴드
    }
    // 주름 · 옆선
    ctx.strokeStyle = gold ? "rgba(120,80,0,.35)" : "rgba(0,0,0,.14)"; ctx.lineWidth = .7 * k;
    const mid = pt(sl, sr, .5), hm = pt(hl, hr, .5);
    ctx.beginPath(); ctx.moveTo((mid[0] - 4) * k, (mid[1] + 12) * k); ctx.quadraticCurveTo((hm[0] - 2) * k, (hm[1] - 8) * k, (hm[0] - 5) * k, (hm[1] - 1) * k); ctx.stroke();
    ctx.beginPath(); ctx.moveTo((mid[0] + 5) * k, (mid[1] + 15) * k); ctx.quadraticCurveTo((hm[0] + 3) * k, (hm[1] - 6) * k, (hm[0] + 6) * k, (hm[1] - 1) * k); ctx.stroke();
    // 옷깃
    const nc = pt(sl, sr, .5);
    if (!back) {
      ctx.fillStyle = gold ? GOLD[2] : kit.vic ? "#d9a520" : sport === "pk" ? shade(kit.cap, 1) : shade(col, .55);
      ctx.beginPath(); ctx.moveTo((nc[0] - 4) * k, (nc[1] - .5) * k); ctx.lineTo(nc[0] * k, (nc[1] + (sport === "pk" ? 4 : 6)) * k); ctx.lineTo((nc[0] + 4) * k, (nc[1] - .5) * k); ctx.lineTo((nc[0] + 2.4) * k, (nc[1] - .5) * k); ctx.lineTo(nc[0] * k, (nc[1] + (sport === "pk" ? 2.4 : 4)) * k); ctx.lineTo((nc[0] - 2.4) * k, (nc[1] - .5) * k); ctx.closePath(); ctx.fill();
      if (sport === "bb") { ctx.strokeStyle = gold ? "rgba(120,80,0,.5)" : "rgba(0,0,0,.25)"; ctx.lineWidth = .6 * k; ctx.beginPath(); ctx.moveTo(nc[0] * k, (nc[1] + 6) * k); ctx.lineTo(hm[0] * k, (hm[1] - 2) * k); ctx.stroke(); }
    } else {
      ctx.fillStyle = gold ? GOLD[2] : kit.vic ? "#d9a520" : shade(col, .55); ctx.beginPath(); ctx.ellipse(nc[0] * k, (nc[1] + .5) * k, 3.6 * k, 1.4 * k, 0, 0, 7); ctx.fill();
    }
    // 번호 · 이름
    const numCol = gold ? "#5c3d00" : kit.vic ? "#c8961a" : isLight(col) ? (isLight(kit.cap) ? "#1f2937" : kit.cap) : "#ffffff";
    ctx.fillStyle = numCol; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (kit.vic) { ctx.strokeStyle = "rgba(80,55,0,.55)"; ctx.lineWidth = .7 * k; ctx.lineJoin = "round"; const ft = ctx.fillText.bind(ctx); ctx.fillText = (t, X, Y) => { ctx.strokeText(t, X, Y); ft(t, X, Y); }; }
    const cx = (mid[0] + hm[0]) / 2;
    if (back) {
      if (kit.name) { ctx.font = `800 ${Math.max(1, 4.2 * k)}px system-ui, sans-serif`; ctx.fillText(String(kit.name).slice(0, 6), cx * k, (mid[1] + 7) * k); }
      ctx.font = `900 ${Math.max(1, 14 * k)}px system-ui, sans-serif`; ctx.fillText(String(kit.num), cx * k, (mid[1] + 17) * k);
    } else if (sport === "bb") {
      ctx.font = `900 ${Math.max(1, 8.5 * k)}px system-ui, sans-serif`; ctx.fillText(String(kit.num), (cx + 4.5) * k, (mid[1] + 13) * k);
    } else {
      ctx.font = `900 ${Math.max(1, 9 * k)}px system-ui, sans-serif`; ctx.fillText(String(kit.num), cx * k, (mid[1] + 14) * k);
      if (!keeper) { ctx.fillStyle = gold ? "#8a6a00" : kit.vic ? "#d9a520" : shade(col, .6); ctx.beginPath(); ctx.arc((mid[0] - 5) * k, (mid[1] + 6) * k, 1.6 * k, 0, 7); ctx.fill(); }   // 엠블럼
    }
    if (kit.vic) delete ctx.fillText;   // 금색 번호 테두리용으로 잠깐 바꾼 것 되돌리기
  }
  function head(ctx, k, N, C, o) {
    const { back, look = 0, sport, kit, gold, helmet, cap } = o;
    // 목
    seg(ctx, N, add(C, [0, 4]), 2.6, 2.6, SKIN, k);
    const [x, y] = [C[0] * k, C[1] * k], rx = 6 * k, ry = 7.2 * k;
    // 귀
    ctx.fillStyle = SKIN[1]; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 5.9 * k, y + .5 * k, 1.4 * k, 2.2 * k, 0, 0, 7); ctx.fill(); }
    // 얼굴
    const fg = ctx.createRadialGradient(x - 2 * k, y - 2.5 * k, 1 * k, x, y, 8 * k); fg.addColorStop(0, SKIN[0]); fg.addColorStop(.7, SKIN[1]); fg.addColorStop(1, SKIN[2]);
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
    // 머리카락
    ctx.fillStyle = HAIR;
    if (back) { ctx.beginPath(); ctx.ellipse(x, y - .6 * k, rx * 1.02, ry * .98, 0, Math.PI * 1.02, Math.PI * 1.98 + .6); ctx.lineTo(x + rx, y + 1 * k); ctx.quadraticCurveTo(x, y + 6.5 * k, x - rx, y + 1 * k); ctx.closePath(); ctx.fill();
      const hg = ctx.createLinearGradient(x, y - ry, x, y + ry); hg.addColorStop(0, HAIR2); hg.addColorStop(1, HAIR); ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(x, y - .3 * k, rx * .98, ry * .95, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.ellipse(x, y - 2.6 * k, rx * 1.03, ry * .72, 0, Math.PI * .95, Math.PI * 2.05); ctx.quadraticCurveTo(x + 2 * k, y - 4.2 * k, x - rx * 1.03, y - 1.6 * k); ctx.fill(); }
    if (!back) {
      // 눈 · 눈썹 · 코 · 입
      const ex = look * 1.1 * k;
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(x + s * 2.3 * k, y + .2 * k, 1.25 * k, .85 * k, 0, 0, 7); ctx.fill();
        ctx.fillStyle = "#2b1a10"; ctx.beginPath(); ctx.arc(x + s * 2.3 * k + ex * .45, y + .25 * k, .62 * k, 0, 7); ctx.fill();
        ctx.strokeStyle = HAIR; ctx.lineWidth = .65 * k; ctx.beginPath(); ctx.moveTo(x + s * 1.3 * k, y - 1.4 * k); ctx.lineTo(x + s * 3.4 * k, y - 1.7 * k); ctx.stroke();
      }
      ctx.strokeStyle = "rgba(150,80,40,.55)"; ctx.lineWidth = .5 * k; ctx.beginPath(); ctx.moveTo(x + .2 * k + ex * .3, y + .8 * k); ctx.lineTo(x + .7 * k + ex * .3, y + 3 * k); ctx.lineTo(x - .2 * k + ex * .3, y + 3.2 * k); ctx.stroke();
      ctx.strokeStyle = "#9b3f2b"; ctx.lineWidth = .6 * k; ctx.beginPath(); ctx.arc(x + ex * .2, y + 3.6 * k, 1.5 * k, .25, Math.PI - .25); ctx.stroke();
      ctx.fillStyle = "rgba(240,120,110,.18)"; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * 3.6 * k, y + 2.4 * k, 1.3 * k, .8 * k, 0, 0, 7); ctx.fill(); }
    }
    // 모자 · 헬멧 (야구)
    if (sport === "bb" && (cap || helmet)) {
      const cc = gold ? null : kit.cap;
      const cg = ctx.createLinearGradient(x - rx, y - ry, x + rx, y); if (gold) { cg.addColorStop(0, GOLD[0]); cg.addColorStop(.6, GOLD[1]); cg.addColorStop(1, GOLD[2]); } else { cg.addColorStop(0, shade(cc, 1.3)); cg.addColorStop(.5, cc); cg.addColorStop(1, shade(cc, .65)); }
      ctx.fillStyle = cg;
      if (helmet) {
        ctx.beginPath(); ctx.ellipse(x, y - 1.6 * k, rx * 1.18, ry * .98, 0, Math.PI * .98, Math.PI * 2.02); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x - rx * .95, y + 1 * k, 2.6 * k, 3.6 * k, 0, 0, 7); ctx.fill();   // 귀 덮개
        if (!back) { ctx.beginPath(); ctx.ellipse(x + look * 1.5 * k, y - 2.4 * k, rx * 1.05, 1.5 * k, 0, 0, Math.PI); ctx.fill(); }
        ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.ellipse(x - 2 * k, y - 6.2 * k, 2.6 * k, 1.1 * k, -.3, 0, 7); ctx.fill();
      } else {
        ctx.beginPath(); ctx.ellipse(x, y - 2.4 * k, rx * 1.05, ry * .82, 0, Math.PI * .98, Math.PI * 2.02); ctx.closePath(); ctx.fill();
        if (!back) { ctx.fillStyle = gold ? GOLD[2] : shade(cc, .7); ctx.beginPath(); ctx.ellipse(x + look * 1.2 * k, y - 2.6 * k, rx * 1.1, 1.8 * k, 0, 0, Math.PI); ctx.fill(); }
        ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.beginPath(); ctx.arc(x, y - 8.2 * k, .9 * k, 0, 7); ctx.fill();
      }
    }
  }

  // [추가] 🏆 승리의 유니폼: 흰색 바탕 + 금색 모자·양말·옷깃·옆선·번호
  const VIC_W = "#fbfaf4", VIC_G = "#c9971c";
  const vicKit = kit => kit && kit.mound ? Object.assign({}, kit, { top: "#101c46", pants: "#f4f1e6", cap: "#101c46", gold: false, vic: true, mound: true })   // [추가 12-28] ⚾ 「마운드 가장 높은 곳에 선 자」: 밤하늘 남색 + 금색 옆선 · 번호 + 머리 위 금관 + 보랏빛 후광
    : kit && kit.vic ? Object.assign({}, kit, { top: VIC_W, pants: VIC_W, cap: VIC_G, gold: false, vic: true }) : kit;
  function moundAura(ctx, k, cx, cy) {
    const t = (typeof performance !== "undefined" ? performance.now() : 0) / 1000, g = ctx.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, 44 * k);
    g.addColorStop(0, "rgba(167,139,250,.42)"); g.addColorStop(.55, "rgba(250,204,21,.16)"); g.addColorStop(1, "rgba(250,204,21,0)");
    ctx.save(); ctx.globalAlpha = .8 + .2 * Math.sin(t * 2); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx * k, cy * k, 40 * k, 64 * k, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,226,140,.55)"; ctx.lineWidth = 1 * k; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + t * .4; ctx.beginPath(); ctx.moveTo(cx * k + Math.cos(a) * 30 * k, cy * k + Math.sin(a) * 48 * k); ctx.lineTo(cx * k + Math.cos(a) * 40 * k, cy * k + Math.sin(a) * 62 * k); ctx.stroke(); }
    ctx.restore();
  }
  function moundCrown(ctx, k, hx, hy) {   // 머리 위에 떠 있는 작은 금관
    const t = (typeof performance !== "undefined" ? performance.now() : 0) / 1000, y = hy - 13 + Math.sin(t * 2.4) * 1.2;
    ctx.save(); ctx.translate(hx * k, y * k);
    const g = ctx.createLinearGradient(0, -6 * k, 0, 2 * k); g.addColorStop(0, "#fff3b0"); g.addColorStop(.5, "#f5c542"); g.addColorStop(1, "#a16207");
    ctx.fillStyle = g; ctx.strokeStyle = "#5c3d00"; ctx.lineWidth = .7 * k; ctx.beginPath(); ctx.moveTo(-6 * k, 2 * k); ctx.lineTo(-7 * k, -4 * k); ctx.lineTo(-3.4 * k, -1.2 * k); ctx.lineTo(0, -6.5 * k); ctx.lineTo(3.4 * k, -1.2 * k); ctx.lineTo(7 * k, -4 * k); ctx.lineTo(6 * k, 2 * k); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#e11d48"; ctx.beginPath(); ctx.arc(0, -.6 * k, 1.2 * k, 0, 7); ctx.fill(); ctx.fillStyle = "#fffaf0"; for (const x of [-7, 0, 7]) { ctx.beginPath(); ctx.arc(x * k, (x ? -4 : -6.5) * k, .9 * k, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  function vicGlow(ctx, k, cx, cy, rx, ry) {   // 몸 뒤 은은한 금빛
    const g = ctx.createRadialGradient(cx * k, cy * k, 0, cx * k, cy * k, rx * k);
    g.addColorStop(0, "rgba(255,226,140,.38)"); g.addColorStop(.6, "rgba(255,214,110,.14)"); g.addColorStop(1, "rgba(255,214,110,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx * k, cy * k, rx * k, ry * k, 0, 0, 7); ctx.fill();
  }
  function vicSparkle(ctx, k, pts) { ctx.fillStyle = "#fff6cf"; for (const [sx, sy, sr] of pts) { ctx.beginPath(); ctx.moveTo(sx * k, (sy - sr * 2) * k); ctx.lineTo((sx + sr * .5) * k, sy * k); ctx.lineTo(sx * k, (sy + sr * 2) * k); ctx.lineTo((sx - sr * .5) * k, sy * k); ctx.closePath(); ctx.fill(); } }
  // ---- 전체 그리기 ----
  function draw(ctx, x, y, k, o = {}) {
    const kit = vicKit(Object.assign({ top: "#2563eb", pants: "#f3f4f6", cap: "#1e3a8a", num: 7, name: "" }, o.kit || {}));
    const gold = !!kit.gold, sport = o.sport || "bb", back = !!o.back, keeper = !!o.keeper;
    const p = resolvePose(o.pose);
    ctx.save(); ctx.translate(x, y);
    // 그림자
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(0, 0, 17 * k, 3.6 * k, 0, 0, 7); ctx.fill();
    if (p.shift) ctx.translate(p.shift[0] * k, p.shift[1] * k);
    const hipC = [p.hip[0], -50 + p.hip[1]];
    if (kit.mound) moundAura(ctx, k, hipC[0], hipC[1] - 20); else if (kit.vic) vicGlow(ctx, k, hipC[0], hipC[1] - 18, 34, 58);
    if (p.rot) { ctx.translate(hipC[0] * k, hipC[1] * k); ctx.rotate(p.rot); ctx.translate(-hipC[0] * k, -hipC[1] * k); }
    if (o.flip) ctx.scale(-1, 1);
    const lean = p.lean || 0;
    const shC = [hipC[0] + Math.sin(lean) * 32, hipC[1] - Math.cos(lean) * 32];
    const SL = [shC[0] - 9.6, shC[1] + 1.2], SR = [shC[0] + 9.6, shC[1] + .2];
    const HL = [hipC[0] - 6.5, hipC[1]], HR = [hipC[0] + 6.5, hipC[1]];
    const neck = [shC[0], shC[1] - 2.5], headC = [shC[0] + Math.sin(lean) * 9, shC[1] - 11.5];
    const [kneeL, ankL] = ik(HL, p.footL, L.thigh, L.shin, p.bendLegL);
    const [kneeR, ankR] = ik(HR, p.footR, L.thigh, L.shin, p.bendLegR);
    const [elbL, handL] = ik(SL, add(p.handL, [0, 0]), L.upper, L.fore, p.bendArmL);
    const [elbR, handR] = ik(SR, p.handR, L.upper, L.fore, p.bendArmR);
    const topC = gold ? GOLD : kit.top;
    const pantsC = gold ? (sport === "pk" ? GOLD : "#fbf3d5") : kit.pants;
    const sockC = gold ? GOLD[1] : kit.cap;
    // --- 다리 ---
    for (const [H, K, A] of [[HL, kneeL, ankL], [HR, kneeR, ankR]]) {
      if (sport === "bb") {
        limb(ctx, k, [H, K, A], [5.3, 4.1, 2.7], sockC);
        limb(ctx, k, [H, K, pt(K, A, .55)], [5.4, 4.4, 3.9], pantsC, true, false);
      } else {
        limb(ctx, k, [H, K, A], [5.0, 3.6, 2.5], SKIN);
        limb(ctx, k, [pt(K, A, .1), A], [3.7, 2.8], sockC, false, true);
        ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); const sb = pt(K, A, .18); ctx.ellipse(sb[0] * k, sb[1] * k, 3.6 * k, .6 * k, Math.atan2(A[1] - K[1], A[0] - K[0]) + Math.PI / 2, 0, 7); ctx.fill();
        limb(ctx, k, [H, pt(H, K, .7)], [6.0, 5.6], pantsC, true, false);
      }
      // 신발
      const dir = A[0] >= H[0] - 1 ? 1 : -1;
      ctx.fillStyle = "#111827"; ctx.beginPath(); ctx.ellipse((A[0] + dir * 2) * k, (A[1] + .6) * k, 4.6 * k, 2.2 * k, 0, 0, 7); ctx.fill();
      ctx.fillStyle = sport === "pk" ? (gold ? GOLD[1] : "#f97316") : "#e5e7eb"; ctx.fillRect((A[0] + dir * 1.5 - 1.8) * k, (A[1] - .3) * k, 3.6 * k, .7 * k);
    }
    if (sport === "pk") {   // 반바지 허리
      const g2 = ctx.createLinearGradient(HL[0] * k, 0, HR[0] * k, 0); if (gold) { g2.addColorStop(0, GOLD[2]); g2.addColorStop(.5, GOLD[0]); g2.addColorStop(1, GOLD[2]); } else { g2.addColorStop(0, shade(kit.pants, .88)); g2.addColorStop(.5, shade(kit.pants, 1.05)); g2.addColorStop(1, shade(kit.pants, .85)); }
      ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo((HL[0] - 3) * k, (HL[1] - 4) * k); ctx.lineTo((HR[0] + 3) * k, (HR[1] - 4) * k); ctx.quadraticCurveTo((HR[0] + 5.5) * k, (HR[1] + 2) * k, (HR[0] + 5) * k, (HR[1] + 7) * k); ctx.lineTo((HL[0] - 5) * k, (HL[1] + 7) * k); ctx.quadraticCurveTo((HL[0] - 5.5) * k, (HL[1] + 2) * k, (HL[0] - 3) * k, (HL[1] - 4) * k); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = gold ? "#fbf3d5" : kit.pants; ctx.beginPath(); ctx.moveTo((HL[0] - 3.5) * k, (HL[1] - 5) * k); ctx.lineTo((HR[0] + 3.5) * k, (HR[1] - 5) * k); ctx.lineTo((HR[0] + 4.5) * k, (HR[1] + 5) * k); ctx.lineTo((HL[0] - 4.5) * k, (HL[1] + 5) * k); ctx.closePath(); ctx.fill();
    }
    // --- 소매 윗부분은 몸통 뒤에 먼저 (어깨선이 몸통과 이어지게) ---
    const sleeveT = keeper ? .62 : sport === "bb" ? .55 : .62;
    const sleeve = (S, E) => { const d0 = [E[0] - S[0], E[1] - S[1]], l0 = Math.hypot(d0[0], d0[1]) || 1, S0 = [S[0] - d0[0] / l0 * 1.2, S[1] - d0[1] / l0 * 1.2];
      const up = (E[1] - S[1]) / l0 < .3;   // 팔을 들었으면 어깨가 솟지 않게 조금 작게
      limb(ctx, k, [up ? S : S0, pt(S, E, sleeveT)], [up ? 4.3 : 4.9, 4.3], topC, true, false); };
    sleeve(SL, elbL); sleeve(SR, elbR);
    // --- 몸통 ---
    torso(ctx, k, [SL, SR], [[HL[0], HL[1] - 4], [HR[0], HR[1] - 4]], gold ? "#f5c542" : kit.top, gold, sport, back, kit, keeper);
    if (sport === "bb") { ctx.fillStyle = gold ? "#8a6a00" : "#1f2937"; ctx.fillRect((HL[0] - 3.2) * k, (HL[1] - 5.5) * k, (HR[0] - HL[0] + 6.4) * k, 2.4 * k); }
    // --- 머리 ---
    head(ctx, k, neck, headC, { back, look: o.look || 0, sport, kit, gold, helmet: o.helmet, cap: o.cap !== false && sport === "bb" });
    if (kit.mound) moundCrown(ctx, k, headC[0], headC[1] + 1);
    // --- 팔 ---
    const arm = (S, E, Hn, side) => {
      // 소매 끝에서 나온 팔 (맨살 또는 야구 언더셔츠 · 골키퍼는 긴소매)
      const under = keeper ? topC : sport === "bb" ? (gold ? GOLD : kit.cap) : SKIN;
      const se = pt(S, E, sleeveT);
      limb(ctx, k, [se, E, Hn], [keeper ? 4.1 : 3.3, 2.9, 2.2], under, false, true);
      if (!keeper) {   // 소매 끝단 (팔보다 살짝 넓게)
        const d = [E[0] - S[0], E[1] - S[1]], l = Math.hypot(d[0], d[1]) || 1, nx = -d[1] / l, ny = d[0] / l;
        const c0 = pt(S, E, sleeveT - .1);
        limb(ctx, k, [c0, se], [4.35, 4.25], topC, false, false);
        ctx.strokeStyle = gold ? "rgba(120,80,0,.45)" : "rgba(0,0,0,.2)"; ctx.lineWidth = .6 * k;
        ctx.beginPath(); ctx.moveTo((se[0] + nx * 4.2) * k, (se[1] + ny * 4.2) * k); ctx.lineTo((se[0] - nx * 4.2) * k, (se[1] - ny * 4.2) * k); ctx.stroke();
      }
      // 손 / 장갑
      if (keeper) hand(ctx, k, E, Hn, gold ? GOLD : "#a3e635", true);
      else hand(ctx, k, E, Hn, SKIN);
      if (sport === "bb" && side === "L" && o.glove) { ctx.fillStyle = "#8b5a2b"; ctx.beginPath(); ctx.ellipse(Hn[0] * k, Hn[1] * k, 4.6 * k, 5.4 * k, -.3, 0, 7); ctx.fill(); ctx.strokeStyle = "#5c3a1a"; ctx.lineWidth = .6 * k; ctx.stroke(); }
    };
    // 방망이는 팔보다 먼저(뒤에)
    if (o.bat != null || p.bat != null) {
      const ba = p.bat != null ? p.bat : o.bat, Hn = pt(handL, handR, .5);
      ctx.save(); ctx.translate(Hn[0] * k, Hn[1] * k); ctx.rotate(ba);
      const bg = ctx.createLinearGradient(0, -2 * k, 0, 2 * k); bg.addColorStop(0, "#e9c08a"); bg.addColorStop(.5, "#b97935"); bg.addColorStop(1, "#7a4a1c");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-3 * k, -.9 * k); ctx.lineTo(18 * k, -1.4 * k); ctx.quadraticCurveTo(36 * k, -2.6 * k, 38 * k, 0); ctx.quadraticCurveTo(36 * k, 2.6 * k, 18 * k, 1.4 * k); ctx.lineTo(-3 * k, .9 * k); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#1f2937"; ctx.fillRect(-4 * k, -1.1 * k, 7 * k, 2.2 * k);
      ctx.restore();
    }
    arm(SL, elbL, handL, "L"); arm(SR, elbR, handR, "R");
    if (p.ball) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(handR[0] * k, (handR[1] - 1.5) * k, 2 * k, 0, 7); ctx.fill(); ctx.strokeStyle = "#e11d48"; ctx.lineWidth = .4 * k; ctx.stroke(); }
    if (kit.vic) vicSparkle(ctx, k, [[shC[0] - 12, shC[1] - 4, 1.5], [shC[0] + 13, shC[1] + 14, 1.2], [headC[0] - 9, headC[1] - 4, 1]]);
    if (gold) {   // 반짝이
      ctx.fillStyle = "#fffbe6";
      for (const [sx, sy, sr] of [[shC[0] - 5, shC[1] + 8, 1.8], [shC[0] + 6, shC[1] + 20, 1.4], [headC[0] + 4, headC[1] - 6, 1.2]]) { ctx.beginPath(); ctx.moveTo(sx * k, (sy - sr * 2) * k); ctx.lineTo((sx + sr * .5) * k, sy * k); ctx.lineTo(sx * k, (sy + sr * 2) * k); ctx.lineTo((sx - sr * .5) * k, sy * k); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }

  // =====================================================================
  //  [추가] 옆모습 타자 (포수 자리에서 보는 것처럼 — 홈플레이트(오른쪽)를 보고 옆으로 서요)
  //  t: 0 = 준비 자세 · 0.2 = 앞발 내딛기 · 0.5 = 맞히는 순간 · 1 = 팔로스루
  // =====================================================================
  // [변경] 스윙 전 과정: 준비 → 다리 들기(로드) → 내딛기 → 허리 회전(런치) → 맞히기 → 뻗기 → 감아 돌리기 → 피니시
  //  bl = 배트가 보이는 길이 (몸을 돌아 앞뒤로 지나갈 때는 짧게 보여요)
  const BATK = [
    [0, { hip: [0, -47], fF: [15, 0], bF: [-15, 0], grip: [1, -88.5], bat: -1.84, bl: 1, lean: .1, head: [3, -94], heelUp: 0 }],
    [.12, { hip: [-2, -48], fF: [8, -8], bF: [-15, 0], grip: [-3, -88], bat: -1.9, bl: 1, lean: .05, head: [1, -95], heelUp: 0 }],
    [.25, { hip: [1, -46], fF: [21, 0], bF: [-15, 0], grip: [-2.5, -86.5], bat: -1.95, bl: 1, lean: .12, head: [4, -93], heelUp: 0 }],
    [.36, { hip: [3, -46], fF: [21, 0], bF: [-14, 0], grip: [-5, -76], bat: -2.75, bl: .9, lean: .14, head: [5, -92], heelUp: 1 }],
    [.44, { hip: [4, -46], fF: [21, 0], bF: [-13, 0], grip: [5, -70], bat: -.7, bl: .42, lean: .16, head: [6, -92], heelUp: 2 }],
    [.5, { hip: [5, -46], fF: [21, 0], bF: [-13, 0], grip: [14, -66], bat: .12, bl: 1, lean: .16, head: [6, -92], heelUp: 2 }],
    [.62, { hip: [6, -47], fF: [21, 0], bF: [-12, -.5], grip: [16, -71], bat: -.4, bl: .9, lean: .14, head: [6, -93], heelUp: 3 }],
    [.8, { hip: [7, -48], fF: [21, 0], bF: [-10, -1], grip: [8, -83], bat: -1.45, bl: .45, lean: .09, head: [6, -94], heelUp: 4 }],
    [1, { hip: [7, -48], fF: [21, 0], bF: [-9, -1], grip: [1, -88], bat: -2.75, bl: 1, lean: .05, head: [6, -94], heelUp: 5 }]
  ];
  function sideKey(t) {
    t = Math.max(0, Math.min(1, t)); let i = 0; while (i < BATK.length - 2 && t > BATK[i + 1][0]) i++;
    const [t0, a] = BATK[i], [t1, b] = BATK[i + 1], u = ease((t - t0) / (t1 - t0)), o = {};
    for (const k of ["hip", "fF", "bF", "grip", "head"]) o[k] = lerpP(a[k], b[k], u);
    for (const k of ["bat", "bl", "lean", "heelUp"]) o[k] = lerp(a[k], b[k], u);
    return o;
  }
  // [추가] 배트 모양 (기본 나무 / 🏆 승리의 배트: 짙은 파랑 + 금색 띠)
  function batShape(ctx, k, skin) {
    const path = () => { ctx.beginPath(); ctx.moveTo(-4 * k, -.9 * k); ctx.lineTo(18 * k, -1.3 * k); ctx.quadraticCurveTo(36 * k, -2.6 * k, 39 * k, 0); ctx.quadraticCurveTo(36 * k, 2.6 * k, 18 * k, 1.3 * k); ctx.lineTo(-4 * k, .9 * k); ctx.closePath(); };
    if (skin === "vic") {
      ctx.save(); ctx.shadowColor = "rgba(255,210,90,.9)"; ctx.shadowBlur = 4 * k;
      const bg = ctx.createLinearGradient(0, -2.4 * k, 0, 2.4 * k); bg.addColorStop(0, "#8fb6ff"); bg.addColorStop(.35, "#2f5fe0"); bg.addColorStop(.7, "#14309a"); bg.addColorStop(1, "#0a1a5c");
      ctx.fillStyle = bg; path(); ctx.fill(); ctx.restore();
      ctx.save(); path(); ctx.clip();
      const gb = ctx.createLinearGradient(0, -2.4 * k, 0, 2.4 * k); gb.addColorStop(0, "#fff3c2"); gb.addColorStop(.5, "#e3b131"); gb.addColorStop(1, "#9c6e0c");
      ctx.fillStyle = gb; for (const [a, w] of [[2, 1.4], [5, .6], [33.5, 1.2], [36, .5]]) ctx.fillRect(a * k, -3 * k, w * k, 6 * k);
      ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.fillRect(8 * k, -1.7 * k, 26 * k, .45 * k);
      ctx.restore();
      ctx.fillStyle = "#e3b131"; ctx.beginPath(); ctx.ellipse(-4.4 * k, 0, 1.1 * k, 1.5 * k, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff6cf"; ctx.beginPath(); ctx.moveTo(27 * k, -3.4 * k); ctx.lineTo(27.5 * k, -1.9 * k); ctx.lineTo(27 * k, -.4 * k); ctx.lineTo(26.5 * k, -1.9 * k); ctx.closePath(); ctx.fill();
      return;
    }
    const bg = ctx.createLinearGradient(0, -2 * k, 0, 2 * k); bg.addColorStop(0, "#e9c08a"); bg.addColorStop(.5, "#b97935"); bg.addColorStop(1, "#7a4a1c");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-4 * k, -.9 * k); ctx.lineTo(18 * k, -1.3 * k); ctx.quadraticCurveTo(36 * k, -2.6 * k, 39 * k, 0); ctx.quadraticCurveTo(36 * k, 2.6 * k, 18 * k, 1.3 * k); ctx.lineTo(-4 * k, .9 * k); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#1f2937"; ctx.beginPath(); ctx.ellipse(-4.4 * k, 0, 1 * k, 1.4 * k, 0, 0, 7); ctx.fill();
  }
  function drawBatterSide(ctx, x, y, k, o = {}) {
    const kit = vicKit(Object.assign({ top: "#f3f4f6", pants: "#1e3a8a", cap: "#1e3a8a", num: 7 }, o.kit || {})), gold = !!kit.gold;
    const P = sideKey(o.t || 0);
    if (o.mix > 0) {   // [추가] 자세를 준비 자세 쪽으로 천천히 되돌려요
      const Q = sideKey(0), w = ease(Math.min(1, o.mix));
      for (const k of ["hip", "fF", "bF", "grip", "head"]) P[k] = lerpP(P[k], Q[k], w);
      for (const k of ["bat", "bl", "lean", "heelUp"]) P[k] = lerp(P[k], Q[k], w);
    }
    if (o.waggle) { P.bat += o.waggle; P.grip = [P.grip[0] + o.waggle * 6, P.grip[1] + Math.abs(o.waggle) * 3]; }   // 준비 자세에서 배트 까딱까딱
    const topC = gold ? GOLD : kit.top, pantsC = gold ? "#fbf3d5" : kit.pants, sockC = gold ? GOLD[1] : kit.cap, underC = gold ? GOLD : kit.cap;
    const far = c => Array.isArray(c) ? c.map(v => shade(v, .82)) : shade(c, .8);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(2 * k, 0, 24 * k, 4 * k, 0, 0, 7); ctx.fill();
    if (kit.vic) vicGlow(ctx, k, P.hip[0] + 2, P.hip[1] - 18, 32, 58);
    const hip = P.hip, sh = [hip[0] + Math.sin(P.lean) * 32, hip[1] - Math.cos(P.lean) * 32];
    const shN = [sh[0] - 1.5, sh[1] + 1], shF = [sh[0] + 2.5, sh[1] - .5];   // 가까운(뒤쪽) 어깨 · 먼(앞쪽) 어깨
    const hipN = [hip[0] - 2, hip[1]], hipF = [hip[0] + 2, hip[1] - .5];
    const grip = P.grip, gF = [grip[0] + 1.2, grip[1] + 2.4];   // 아래 손(먼 팔) · 위 손(가까운 팔)
    // --- 먼 쪽(앞) 다리 · 팔 (조금 어둡게) ---
    const [kneeF, ankF] = ik(hipF, P.fF, L.thigh, L.shin, -1);
    limb(ctx, k, [hipF, kneeF, ankF], [5.2, 4, 2.7], far(sockC));
    limb(ctx, k, [hipF, kneeF, pt(kneeF, ankF, .55)], [5.3, 4.3, 3.8], far(pantsC), true, false);
    const shoe = (A, heel) => { ctx.fillStyle = "#111827"; ctx.beginPath(); ctx.moveTo((A[0] - 3) * k, (A[1] - heel - 1.8) * k); ctx.quadraticCurveTo((A[0] + 7) * k, (A[1] - 2.6) * k, (A[0] + 8) * k, (A[1] + .3) * k); ctx.lineTo((A[0] - 3.5) * k, (A[1] + .5) * k); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#e5e7eb"; ctx.fillRect((A[0] - 1) * k, (A[1] - .1) * k, 6 * k, .6 * k); };
    shoe(ankF, 0);
    const [elbF, hndF] = ik(shF, gF, L.upper, L.fore, -1);
    limb(ctx, k, [shF, pt(shF, elbF, .55)], [4.6, 4.1], far(topC), true, false);
    limb(ctx, k, [pt(shF, elbF, .55), elbF, hndF], [3.3, 2.8, 2.2], far(underC), false, true);
    // --- 가까운 쪽(뒤) 다리 ---
    const bF = [P.bF[0], P.bF[1] - P.heelUp];
    const [kneeN, ankN] = ik(hipN, bF, L.thigh, L.shin, -1);
    limb(ctx, k, [hipN, kneeN, ankN], [5.4, 4.1, 2.8], sockC);
    limb(ctx, k, [hipN, kneeN, pt(kneeN, ankN, .55)], [5.6, 4.4, 3.9], pantsC, true, false);
    ctx.save(); ctx.translate(ankN[0] * k, ankN[1] * k); ctx.rotate(P.heelUp * .08); ctx.translate(-ankN[0] * k, -ankN[1] * k); shoe(ankN, 0); ctx.restore();
    // --- 몸통 (옆모습: 가슴은 오른쪽, 등은 왼쪽) ---
    const tg = ctx.createLinearGradient((sh[0] - 8) * k, 0, (sh[0] + 8) * k, 0);
    if (gold) { tg.addColorStop(0, GOLD[2]); tg.addColorStop(.5, GOLD[0]); tg.addColorStop(1, GOLD[1]); } else { tg.addColorStop(0, shade(kit.top, .72)); tg.addColorStop(.55, shade(kit.top, 1.1)); tg.addColorStop(1, shade(kit.top, .85)); }
    ctx.fillStyle = tg; ctx.beginPath();
    ctx.moveTo((sh[0] - 6.5) * k, (sh[1] + 1) * k);
    ctx.quadraticCurveTo((sh[0] - 1) * k, (sh[1] - 3.2) * k, (sh[0] + 6) * k, (sh[1] + 1.5) * k);   // 어깨
    ctx.quadraticCurveTo((sh[0] + 9.5) * k, ((sh[1] + hip[1]) / 2 - 4) * k, (hip[0] + 6.5) * k, (hip[1] - 2) * k);   // 가슴·배
    ctx.lineTo((hip[0] - 7) * k, (hip[1] - 1) * k);
    ctx.quadraticCurveTo((sh[0] - 10) * k, ((sh[1] + hip[1]) / 2) * k, (sh[0] - 6.5) * k, (sh[1] + 1) * k);   // 등
    ctx.closePath(); ctx.fill();
    if (kit.vic) {   // 금색 옆선(등쪽 · 가슴쪽)
      ctx.strokeStyle = "#d9a520"; ctx.lineWidth = 1.4 * k; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo((sh[0] - 5.8) * k, (sh[1] + 2) * k); ctx.quadraticCurveTo((sh[0] - 9) * k, ((sh[1] + hip[1]) / 2) * k, (hip[0] - 6.2) * k, (hip[1] - 1.5) * k); ctx.stroke();
      ctx.beginPath(); ctx.moveTo((sh[0] + 5.4) * k, (sh[1] + 2) * k); ctx.quadraticCurveTo((sh[0] + 8.6) * k, ((sh[1] + hip[1]) / 2 - 4) * k, (hip[0] + 5.8) * k, (hip[1] - 2.5) * k); ctx.stroke();
    }
    ctx.strokeStyle = gold ? "rgba(120,80,0,.35)" : "rgba(0,0,0,.14)"; ctx.lineWidth = .6 * k;
    ctx.beginPath(); ctx.moveTo((sh[0] - 2) * k, (sh[1] + 10) * k); ctx.quadraticCurveTo((hip[0] - 1) * k, (hip[1] - 12) * k, (hip[0] - 4) * k, (hip[1] - 2) * k); ctx.stroke();
    // 등번호 (등 쪽에 작게)
    ctx.save(); ctx.translate(((sh[0] + hip[0]) / 2 - 4.4) * k, ((sh[1] + hip[1]) / 2 - 3) * k); ctx.scale(o.mirror ? -.32 : .32, .8);   // 좌우를 뒤집어 그릴 때도 번호는 바로
    ctx.fillStyle = gold ? "#5c3d00" : kit.vic ? "#c8961a" : isLight(kit.top) ? kit.cap : "#fff"; ctx.font = `900 ${Math.max(1, 10 * k)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(kit.num), 0, 0); ctx.restore();
    // 벨트 · 엉덩이
    ctx.fillStyle = gold ? "#8a6a00" : kit.vic ? "#d9a520" : "#1f2937"; ctx.save(); ctx.translate(hip[0] * k, (hip[1] - 2.5) * k); ctx.rotate(.05); ctx.fillRect(-7 * k, -1.2 * k, 14 * k, 2.4 * k); ctx.restore();
    // --- 머리 (옆얼굴 + 헬멧) ---
    const hc = [P.head[0] + (sh[0] - hip[0]) * .4, P.head[1]], hx = hc[0] * k, hy = hc[1] * k;
    seg(ctx, [sh[0] + 1, sh[1] - 1], [hc[0] - .5, hc[1] + 5], 2.6, 2.4, SKIN, k);
    const fg = ctx.createRadialGradient(hx + 1.5 * k, hy - 1 * k, 1 * k, hx, hy, 8 * k); fg.addColorStop(0, SKIN[0]); fg.addColorStop(.7, SKIN[1]); fg.addColorStop(1, SKIN[2]);
    ctx.fillStyle = fg; ctx.beginPath(); ctx.ellipse(hx, hy, 6.3 * k, 7.2 * k, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + 5.6 * k, hy - .5 * k); ctx.lineTo(hx + 7.6 * k, hy + 1.8 * k); ctx.lineTo(hx + 5.6 * k, hy + 2.4 * k); ctx.closePath(); ctx.fill();   // 코
    ctx.fillStyle = HAIR; ctx.beginPath(); ctx.ellipse(hx - 1.5 * k, hy + 1 * k, 4.6 * k, 4.6 * k, 0, Math.PI * .5, Math.PI * 1.3); ctx.fill();   // 뒷머리
    ctx.fillStyle = SKIN[1]; ctx.beginPath(); ctx.ellipse(hx - 1.2 * k, hy + .8 * k, 1.5 * k, 2.3 * k, 0, 0, 7); ctx.fill();   // 귀
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(hx + 3.6 * k, hy + .1 * k, 1.1 * k, .8 * k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#2b1a10"; ctx.beginPath(); ctx.arc(hx + 4.1 * k, hy + .15 * k, .6 * k, 0, 7); ctx.fill();   // 눈 (투수를 봐요)
    ctx.strokeStyle = HAIR; ctx.lineWidth = .7 * k; ctx.beginPath(); ctx.moveTo(hx + 2.6 * k, hy - 1.4 * k); ctx.lineTo(hx + 5 * k, hy - 1.5 * k); ctx.stroke();
    ctx.strokeStyle = "#9b3f2b"; ctx.lineWidth = .6 * k; ctx.beginPath(); ctx.moveTo(hx + 3.4 * k, hy + 4 * k); ctx.lineTo(hx + 5.2 * k, hy + 3.8 * k); ctx.stroke();
    const cg = ctx.createLinearGradient(hx - 7 * k, hy - 8 * k, hx + 6 * k, hy); if (gold) { cg.addColorStop(0, GOLD[0]); cg.addColorStop(.6, GOLD[1]); cg.addColorStop(1, GOLD[2]); } else { cg.addColorStop(0, shade(kit.cap, 1.3)); cg.addColorStop(.5, kit.cap); cg.addColorStop(1, shade(kit.cap, .65)); }
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(hx - .4 * k, hy - 1.8 * k, 7.4 * k, 7 * k, 0, Math.PI * .96, Math.PI * 2.02); ctx.closePath(); ctx.fill();   // 헬멧
    ctx.beginPath(); ctx.moveTo(hx + 5 * k, hy - 2.6 * k); ctx.quadraticCurveTo(hx + 10 * k, hy - 2.6 * k, hx + 10.5 * k, hy - 1.2 * k); ctx.lineTo(hx + 5 * k, hy - 1.2 * k); ctx.closePath(); ctx.fill();   // 챙
    ctx.beginPath(); ctx.ellipse(hx - 3 * k, hy + .4 * k, 3.4 * k, 4.2 * k, 0, 0, 7); ctx.fill();   // 귀 덮개
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.ellipse(hx - 2 * k, hy - 6.4 * k, 3 * k, 1.1 * k, -.2, 0, 7); ctx.fill();
    // --- 배트 (손 사이에서) ---
    const bh = pt(grip, gF, .5);
    ctx.save(); ctx.translate(bh[0] * k, bh[1] * k); ctx.rotate(P.bat); ctx.scale(Math.max(.25, P.bl == null ? 1 : P.bl), 1);
    batShape(ctx, k, o.bat);
    ctx.restore();
    // --- 가까운 쪽(뒤) 팔 ---
    const [elbN, hndN] = ik(shN, grip, L.upper, L.fore, 1);
    limb(ctx, k, [[shN[0] - .8, shN[1] - .8], pt(shN, elbN, .55)], [4.9, 4.3], topC, true, false);
    limb(ctx, k, [pt(shN, elbN, .55), elbN, hndN], [3.4, 2.9, 2.3], underC, false, true);
    // 장갑 낀 두 손
    for (const H of [hndF, hndN]) { ctx.fillStyle = gold ? GOLD[0] : shade(kit.cap, 1.25); ctx.beginPath(); ctx.ellipse(H[0] * k, H[1] * k, 2.6 * k, 2.2 * k, P.bat, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.2)"; ctx.lineWidth = .4 * k; ctx.stroke(); }
    if (kit.vic) vicSparkle(ctx, k, [[sh[0] - 10, sh[1] - 2, 1.4], [hip[0] + 9, hip[1] - 14, 1.1]]);
    if (gold) { ctx.fillStyle = "#fffbe6"; for (const [sx, sy] of [[sh[0] - 3, sh[1] + 9], [hip[0] + 2, hip[1] - 10]]) { ctx.beginPath(); ctx.moveTo(sx * k, (sy - 3) * k); ctx.lineTo((sx + .8) * k, sy * k); ctx.lineTo(sx * k, (sy + 3) * k); ctx.lineTo((sx - .8) * k, sy * k); ctx.closePath(); ctx.fill(); } }
    ctx.restore();
  }

  // =====================================================================
  //  [추가 12-11] 뒷모습 타자 — 포수 뒤 높은 곳에서 보는 시점 (등 · 헬멧 뒤가 보이고, 두 손은 얼굴 옆, 배트는 헬멧 뒤로 비스듬히)
  //  t: 0 준비 · .12 다리 들기 · .25 내딛기 · .36 배트 내리기 · .5 맞히기 · .62~1 감아 돌려 어깨 뒤로
  // =====================================================================
  const BACKK = [
    [0, { hip: [0, -49], fF: [15, -4], bF: [-14, 0], grip: [10, -85], bat: -2.25, bl: 1, tw: .42, heelUp: 0 }],
    [.12, { hip: [-2, -50], fF: [10, -13], bF: [-14, 0], grip: [12, -86], bat: -2.42, bl: 1, tw: .34, heelUp: 0 }],
    [.25, { hip: [1, -48], fF: [20, -4], bF: [-14, 0], grip: [11, -84.5], bat: -2.35, bl: 1, tw: .42, heelUp: 0 }],
    [.36, { hip: [3, -48], fF: [20, -4], bF: [-13, 0], grip: [5, -79], bat: -2.95, bl: .8, tw: .5, heelUp: 1 }],
    [.44, { hip: [4, -48], fF: [20, -4], bF: [-12, 0], grip: [9, -71], bat: -3.55, bl: .38, tw: .35, heelUp: 2 }],
    [.5, { hip: [5, -48], fF: [20, -4], bF: [-12, 0], grip: [15, -67], bat: -6.13, bl: 1, tw: .7, heelUp: 2.5 }],
    [.62, { hip: [6, -49], fF: [20, -4], bF: [-11, -.5], grip: [17, -73], bat: -6.85, bl: .62, tw: .95, heelUp: 3.5 }],
    [.8, { hip: [6, -50], fF: [20, -4], bF: [-10, -1], grip: [11, -85], bat: -7.75, bl: .55, tw: 1, heelUp: 4.5 }],
    [1, { hip: [6, -50], fF: [20, -4], bF: [-9, -1], grip: [2, -91], bat: -8.55, bl: .95, tw: 1, heelUp: 5 }]
  ];
  function backKey(t) {
    t = Math.max(0, Math.min(1, t)); let i = 0; while (i < BACKK.length - 2 && t > BACKK[i + 1][0]) i++;
    const [t0, a] = BACKK[i], [t1, b] = BACKK[i + 1], u = ease((t - t0) / (t1 - t0)), o = {};
    for (const k of ["hip", "fF", "bF", "grip"]) o[k] = lerpP(a[k], b[k], u);
    for (const k of ["bat", "bl", "tw", "heelUp"]) o[k] = lerp(a[k], b[k], u);
    return o;
  }
  function drawBatterBack(ctx, x, y, k, o = {}) {
    const kit = vicKit(Object.assign({ top: "#f3f4f6", pants: "#1e3a8a", cap: "#1e3a8a", num: 7 }, o.kit || {})), gold = !!kit.gold;
    const P = backKey(o.t || 0);
    if (o.bunt > 0) {   // [추가 12-14] 🏏 번트 자세: 몸을 투수 쪽으로 돌리고 배트를 가슴 앞에 눕혀요
      const Bq = { hip: [2, -50], fF: [18, -4], bF: [-12, 0], grip: [15, -76], bat: -.1, bl: .9, tw: .9, heelUp: 0 }, w = ease(Math.min(1, o.bunt));
      for (const q of ["hip", "fF", "bF", "grip"]) P[q] = lerpP(P[q], Bq[q], w); for (const q of ["bat", "bl", "tw", "heelUp"]) P[q] = lerp(P[q], Bq[q], w);
    }
    if (o.mix > 0) { const Q = backKey(0), w = ease(Math.min(1, o.mix)); for (const q of ["hip", "fF", "bF", "grip"]) P[q] = lerpP(P[q], Q[q], w); for (const q of ["bat", "bl", "tw", "heelUp"]) P[q] = lerp(P[q], Q[q], w); }
    if (o.waggle) { P.bat += o.waggle; P.grip = [P.grip[0] + o.waggle * 5, P.grip[1] + Math.abs(o.waggle) * 2.5]; }
    const topC = gold ? GOLD : kit.top, pantsC = gold ? "#fbf3d5" : kit.pants, sockC = gold ? GOLD[1] : kit.cap, underC = gold ? GOLD : kit.cap;
    const far = c => Array.isArray(c) ? c.map(v => shade(v, .82)) : shade(c, .8);
    const tw = Math.max(0, P.tw);
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "rgba(0,0,0,.24)"; ctx.beginPath(); ctx.ellipse(3 * k, -1 * k, 27 * k, 5.5 * k, 0, 0, 7); ctx.fill();
    const hip = P.hip, sh = [hip[0] + 2 + tw * 2, hip[1] - 33];
    if (kit.vic) vicGlow(ctx, k, hip[0] + 2, hip[1] - 20, 34, 60);
    const wS = 14 - 4.5 * tw, wH = 10 - 2.5 * tw;
    const shL = [sh[0] - wS, sh[1] + 2.5], shR = [sh[0] + wS * .82, sh[1] + 1], hipL = [hip[0] - wH, hip[1]], hipR = [hip[0] + wH * .9, hip[1] - .5];
    const shoe = (A, heel, rot) => { ctx.save(); ctx.translate(A[0] * k, A[1] * k); ctx.rotate(rot || 0); ctx.fillStyle = "#111827"; ctx.beginPath(); ctx.ellipse(1 * k, -1.2 * k - heel * k * .3, 5.2 * k, 2.8 * k, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#e5e7eb"; ctx.fillRect(-3.5 * k, -.6 * k, 8 * k, .8 * k); ctx.restore(); };
    // --- 다리: 앞발(오른쪽 · 조금 멀리) → 뒷발(왼쪽 · 가까이) ---
    const legHipF = [hipR[0] - 3, hipR[1] + 1], legHipN = [hipL[0] + 3, hipL[1] + 1];
    // [수정] 다리: 엉덩이 → 발 사이 가운데에서 무릎을 살짝만 안쪽으로 (O다리 · X다리 모두 X, 운동선수처럼 자연스럽게)
    const knee = (Hp, A, dir, bend) => { const m = pt(Hp, A, .5), len = Math.hypot(A[0] - Hp[0], A[1] - Hp[1]), slack = Math.max(0, (L.thigh + L.shin) - len); return [m[0] + dir * (1.2 + slack * .22) * bend, m[1] - slack * .15]; };
    const ankF = P.fF, kneeF = knee(legHipF, ankF, -1, 1);
    limb(ctx, k, [legHipF, kneeF, ankF], [5.6, 4.3, 2.9], far(sockC));
    limb(ctx, k, [legHipF, kneeF, pt(kneeF, ankF, .55)], [5.8, 4.6, 4.1], far(pantsC), true, false);
    shoe(ankF, 0, .1);
    const bF = [P.bF[0], P.bF[1] - P.heelUp];
    const ankN = bF, kneeN = knee(legHipN, ankN, 1, 1);
    limb(ctx, k, [legHipN, kneeN, ankN], [6, 4.5, 3], sockC);
    limb(ctx, k, [legHipN, kneeN, pt(kneeN, ankN, .55)], [6.2, 4.8, 4.3], pantsC, true, false);
    shoe(ankN, P.heelUp, -P.heelUp * .07);
    // 바지 엉덩이
    const pg = ctx.createLinearGradient(hipL[0] * k, 0, hipR[0] * k, 0); if (gold) { pg.addColorStop(0, "#e9dcae"); pg.addColorStop(1, "#fbf3d5"); } else { pg.addColorStop(0, shade(pantsC, .78)); pg.addColorStop(.5, shade(pantsC, 1.08)); pg.addColorStop(1, shade(pantsC, .85)); }
    ctx.fillStyle = pg; ctx.beginPath(); ctx.moveTo((hipL[0] - .5) * k, (hipL[1] - 2) * k); ctx.lineTo((hipR[0] + .5) * k, (hipR[1] - 2) * k); ctx.quadraticCurveTo((hipR[0] + 2) * k, (hip[1] + 7) * k, (hip[0] + 2) * k, (hip[1] + 9) * k); ctx.quadraticCurveTo((hipL[0] - 2) * k, (hip[1] + 7) * k, (hipL[0] - .5) * k, (hipL[1] - 2) * k); ctx.fill();
    // --- 먼 팔(왼팔): 몸 뒤로 지나 아래 손 ---
    const gF = o.bunt > .5 ? [P.grip[0] + Math.cos(P.bat) * 12, P.grip[1] + Math.sin(P.bat) * 12 + 1] : [P.grip[0] + 1.6, P.grip[1] + 3.2];   // 번트: 위 손을 배트 가운데로
    const [elbF, hndF] = ik(shR, gF, L.upper, L.fore, -1);
    limb(ctx, k, [shR, pt(shR, elbF, .55)], [4.8, 4.2], far(topC), true, false);
    limb(ctx, k, [pt(shR, elbF, .55), elbF, hndF], [3.4, 2.9, 2.3], far(underC), false, true);
    // --- 등 (넓은 등판 + 등번호) ---
    const tg = ctx.createLinearGradient(shL[0] * k, 0, shR[0] * k, 0);
    if (gold) { tg.addColorStop(0, GOLD[2]); tg.addColorStop(.45, GOLD[0]); tg.addColorStop(1, GOLD[1]); } else { tg.addColorStop(0, shade(kit.top, .74)); tg.addColorStop(.42, shade(kit.top, 1.1)); tg.addColorStop(.8, kit.top); tg.addColorStop(1, shade(kit.top, .7)); }
    ctx.fillStyle = tg; ctx.beginPath();
    ctx.moveTo(shL[0] * k, shL[1] * k);
    ctx.quadraticCurveTo(sh[0] * k, (sh[1] - 4) * k, shR[0] * k, shR[1] * k);
    ctx.quadraticCurveTo((shR[0] + 2) * k, ((shR[1] + hipR[1]) / 2) * k, hipR[0] * k, (hipR[1] - 2) * k);
    ctx.lineTo(hipL[0] * k, (hipL[1] - 2) * k);
    ctx.quadraticCurveTo((shL[0] - 2.5) * k, ((shL[1] + hipL[1]) / 2) * k, shL[0] * k, shL[1] * k);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = gold ? "rgba(120,80,0,.35)" : "rgba(0,0,0,.13)"; ctx.lineWidth = .6 * k;   // 등 가운데 주름
    ctx.beginPath(); ctx.moveTo((sh[0] - 1) * k, (sh[1] + 5) * k); ctx.quadraticCurveTo((sh[0] - 2) * k, ((sh[1] + hip[1]) / 2) * k, (hip[0] - 1) * k, (hip[1] - 3) * k); ctx.stroke();
    if (kit.vic) { ctx.strokeStyle = "#d9a520"; ctx.lineWidth = 1.3 * k; ctx.beginPath(); ctx.moveTo((shL[0] + 1) * k, (shL[1] + 1) * k); ctx.quadraticCurveTo((shL[0] - 1.5) * k, ((shL[1] + hipL[1]) / 2) * k, (hipL[0] + 1) * k, (hipL[1] - 2.5) * k); ctx.stroke(); }
    ctx.save(); ctx.translate((sh[0] - 1.5 - tw * 2) * k, (sh[1] + 14) * k); ctx.scale((o.mirror ? -1 : 1) * (1 - .45 * tw), 1);   // 등번호 (좌타자로 뒤집어 그려도 번호는 바로)
    ctx.font = `900 ${Math.max(1, 15 * k)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 1.4 * k;
    const numC = gold ? "#5c3d00" : kit.vic ? "#c8961a" : isLight(kit.top) ? kit.cap : "#fff";
    ctx.strokeStyle = isLight(numC) ? "rgba(0,0,0,.35)" : "rgba(255,255,255,.55)"; ctx.strokeText(String(kit.num), 0, 0); ctx.fillStyle = numC; ctx.fillText(String(kit.num), 0, 0); ctx.restore();
    ctx.fillStyle = gold ? "#8a6a00" : kit.vic ? "#d9a520" : "#1f2937"; ctx.fillRect((hipL[0] - .3) * k, (hip[1] - 4.2) * k, (hipR[0] - hipL[0] + .6) * k, 2.6 * k);   // 벨트
    // --- 배트 (헬멧 뒤로 비스듬히 · 몸보다 앞, 머리보다 뒤) ---
    const bh = pt(P.grip, gF, .5);
    const batNow = () => { ctx.save(); ctx.translate(bh[0] * k, bh[1] * k); ctx.rotate(P.bat); ctx.scale(Math.max(.25, P.bl) * 1.08, 2.05); batShape(ctx, k, o.bat); ctx.restore(); };   // [변경 12-14] 굵은 배트 (게임빌 느낌)
    const batFront = (o.t || 0) > .4 && (o.t || 0) < .9 && !(o.mix > .5);   // 휘두르는 동안은 배트가 머리 앞으로 지나가요
    if (!batFront) batNow();
    // --- 가까운 팔(오른팔): 팔꿈치를 들고 손은 얼굴 옆 (팔뚝은 헬멧 뒤로 지나가요) ---
    const shN = [shL[0] + 3, shL[1] - .5];
    const [elbN, hndN] = ik(shN, P.grip, L.upper, L.fore, -1);
    limb(ctx, k, [[shN[0] - .8, shN[1] - .5], pt(shN, elbN, .55)], [5.2, 4.5], topC, true, false);
    limb(ctx, k, [pt(shN, elbN, .55), elbN, hndN], [3.6, 3.1, 2.4], underC, false, true);
    // --- 목 · 머리 (뒤통수 + 헬멧, 귀 덮개가 옆얼굴을 가려요) ---
    const hc = [sh[0] + 1.5 + tw * 3, sh[1] - 12.5], hx = hc[0] * k, hy = hc[1] * k;
    seg(ctx, [sh[0] + .5, sh[1] + 1], [hc[0] + .5, hc[1] + 5], 3, 2.6, [SKIN[2], SKIN[2], SKIN[2]], k);   // [수정 12-13] 목은 그늘지게 (얼굴처럼 보이지 않게)
    ctx.fillStyle = SKIN[1]; ctx.beginPath(); ctx.ellipse(hx + 8.6 * k, hy + 4.4 * k, 1.8 * k, 2.6 * k, -.3, 0, 7); ctx.fill();   // 턱 끝만 아주 살짝 (옆모습)
    ctx.fillStyle = HAIR; ctx.beginPath(); ctx.ellipse(hx + .5 * k, hy + 8.4 * k, 7.4 * k, 3.8 * k, 0, 0, 7); ctx.fill();   // 뒷머리 (뒤통수가 보여요)
    ctx.fillStyle = HAIR2; ctx.beginPath(); ctx.ellipse(hx - 1.5 * k, hy + 9.6 * k, 4 * k, 1.8 * k, 0, 0, 7); ctx.fill();
    const cg = ctx.createRadialGradient(hx - 3 * k, hy - 4 * k, 1 * k, hx, hy, 11 * k);
    if (gold) { cg.addColorStop(0, GOLD[0]); cg.addColorStop(.55, GOLD[1]); cg.addColorStop(1, GOLD[2]); } else { cg.addColorStop(0, shade(kit.cap, 1.45)); cg.addColorStop(.5, kit.cap); cg.addColorStop(1, shade(kit.cap, .6)); }
    ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(hx, hy - .5 * k, 9.6 * k, 9.2 * k, 0, 0, 7); ctx.fill();   // 헬멧 (뒤에서 본 둥근 모양)
    ctx.beginPath(); ctx.moveTo(hx + 6 * k, hy - 5.5 * k); ctx.quadraticCurveTo(hx + 12.5 * k, hy - 5.5 * k, hx + 13 * k, hy - 3 * k); ctx.lineTo(hx + 7.5 * k, hy - 2.6 * k); ctx.closePath(); ctx.fill();   // 챙 끝
    ctx.beginPath(); ctx.ellipse(hx + 5.6 * k, hy + 2.6 * k, 4.6 * k, 5.8 * k, -.25, 0, 7); ctx.fill();   // 귀 덮개 (옆얼굴을 가려요)
    ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = .5 * k; ctx.beginPath(); ctx.ellipse(hx + 5.6 * k, hy + 2.6 * k, 4.6 * k, 5.8 * k, -.25, 0, 7); ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,.45)"; for (const [vx, vy] of [[-3.5, -5.5], [-.5, -6.6], [2.5, -6]]) { ctx.beginPath(); ctx.ellipse(hx + vx * k, hy + vy * k, .9 * k, .5 * k, 0, 0, 7); ctx.fill(); }   // 숨구멍
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(hx - 3.6 * k, hy - 5 * k, 3.6 * k, 1.5 * k, -.5, 0, 7); ctx.fill();   // 광택
    if (batFront) batNow();
    for (const H of [hndF, hndN]) { ctx.fillStyle = gold ? GOLD[0] : shade(kit.cap, 1.25); ctx.beginPath(); ctx.ellipse(H[0] * k, H[1] * k, 2.8 * k, 2.4 * k, P.bat, 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(0,0,0,.22)"; ctx.lineWidth = .4 * k; ctx.stroke(); }
    if (kit.vic) vicSparkle(ctx, k, [[sh[0] - 12, sh[1] - 1, 1.4], [hip[0] + 10, hip[1] - 14, 1.1]]);
    if (gold) { ctx.fillStyle = "#fffbe6"; for (const [sx, sy] of [[sh[0] - 4, sh[1] + 8], [hip[0] + 3, hip[1] - 10]]) { ctx.beginPath(); ctx.moveTo(sx * k, (sy - 3) * k); ctx.lineTo((sx + .8) * k, sy * k); ctx.lineTo(sx * k, (sy + 3) * k); ctx.lineTo((sx - .8) * k, sy * k); ctx.closePath(); ctx.fill(); } }
    ctx.restore();
  }

  window.SportFigure = { draw, drawBatterBack, drawBatterSide, batShape, POSES, batPose, pitchPose, shade, isLight };
})();
