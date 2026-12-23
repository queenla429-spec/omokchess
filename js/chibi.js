// =====================================================================
//  [추가 12-13] ⚾ 2등신(머리가 큰) 야구 캐릭터 — 이 앱만의 그림
//   · drawBatter : 타석의 타자 (포수 뒤에서 본 옆 · 뒷모습, 얼굴은 안 보여요) + 스윙 동작
//   · drawPitcher: 마운드의 투수 (앞모습) + 투구 동작
//   · drawField  : 야구장 화면의 수비수 · 주자 (작게, 달리기 · 던지기)
//   x, y = 발 밑 가운데, s = 1단위 픽셀 (키 = 100단위)
// =====================================================================
(() => {
  "use strict";
  const SKIN = "#f8d2ab", SKIN_D = "#e8b789", HAIR = "#2a1b12";
  const lerp = (a, b, t) => a + (b - a) * t, lerpP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  const ease = t => t * t * (3 - 2 * t);
  const shade = (hex, f) => { const m = /^#([0-9a-f]{6})$/i.exec(String(hex)); if (!m) return hex; const n = parseInt(m[1], 16); const c = v => Math.round(Math.max(0, Math.min(255, f > 1 ? v + (255 - v) * (f - 1) : v * f))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };
  const GOLD = ["#fff3b0", "#f5c542", "#b8860b"];
  const kitC = k => {
    k = k || {};
    if (k.gold) return { cap: "#d4a017", top: "#f5c542", pants: "#fbf3d5", trim: "#8a6a00", num: k.num };
    if (k.vic) return { cap: "#1e3a8a", top: "#fbf6e6", pants: "#fbf6e6", trim: "#d4a017", num: k.num };
    return { cap: k.cap || "#1e3a8a", top: k.top || "#e5e7eb", pants: k.pants || "#1e3a8a", trim: shade(k.cap || "#1e3a8a", .8), num: k.num };
  };
  const E = (ctx, x, y, rx, ry, col, rot = 0) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rot, 0, 7); ctx.fill(); };
  const limb = (ctx, a, b, w, col, s) => { ctx.strokeStyle = col; ctx.lineWidth = w * s; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(a[0] * s, a[1] * s); ctx.lineTo(b[0] * s, b[1] * s); ctx.stroke(); };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  function bat(ctx, s, skin) {   // 손잡이(0,0) → 굵은 쪽(+x), 길이 52
    const L = 52;
    ctx.beginPath(); ctx.moveTo(-3 * s, -1.4 * s); ctx.lineTo(22 * s, -2.2 * s); ctx.quadraticCurveTo((L - 4) * s, -4.6 * s, L * s, 0); ctx.quadraticCurveTo((L - 4) * s, 4.6 * s, 22 * s, 2.2 * s); ctx.lineTo(-3 * s, 1.4 * s); ctx.closePath();
    const g = ctx.createLinearGradient(0, -4 * s, 0, 4 * s);
    if (skin === "vic") { g.addColorStop(0, "#8fb6ff"); g.addColorStop(.4, "#2f5fe0"); g.addColorStop(1, "#0a1a5c"); }
    else { g.addColorStop(0, "#f1c98f"); g.addColorStop(.45, "#c98a4b"); g.addColorStop(1, "#7a4a22"); }
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = "rgba(40,20,5,.45)"; ctx.lineWidth = .7 * s; ctx.stroke();
    if (skin === "vic") { ctx.fillStyle = "#e3b131"; ctx.fillRect(40 * s, -3.6 * s, 2 * s, 7.2 * s); ctx.fillRect(5 * s, -1.8 * s, 1.6 * s, 3.6 * s); }
    else { ctx.fillStyle = "#1f2937"; ctx.fillRect(1 * s, -1.6 * s, 6 * s, 3.2 * s); }   // 손잡이 테이프
    ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(14 * s, -2.4 * s, 30 * s, .9 * s);
    E(ctx, -3.6 * s, 0, 1.6 * s, 2.3 * s, skin === "vic" ? "#e3b131" : "#3f2a14");
  }

  // ---------------- 타자 (뒤 · 옆모습) ----------------
  //  t: 0 준비(배트를 뒤로 세움) · .12 다리 들기 · .25 내딛기 · .36 배트 내림 · .5 맞히기(배트가 앞으로 쭉) · .62~1 감아 돌려 어깨 뒤로
  const BK = [
    [0, { hand: [5, -58], bat: -2.4, bl: 1, tw: 0, fF: [15, -1], lean: 0 }],
    [.12, { hand: [7, -60], bat: -2.6, bl: 1, tw: -.1, fF: [10, -14], lean: -.04 }],
    [.25, { hand: [6, -57], bat: -2.55, bl: 1, tw: 0, fF: [19, -1], lean: .03 }],
    [.36, { hand: [3, -52], bat: -3.05, bl: .85, tw: .25, fF: [19, -1], lean: .06 }],
    [.44, { hand: [14, -47], bat: -3.6, bl: .5, tw: .55, fF: [19, -1], lean: .08 }],
    [.5, { hand: [22, -48], bat: -6.2, bl: 1, tw: .85, fF: [19, -1], lean: .1 }],
    [.62, { hand: [24, -55], bat: -6.85, bl: .75, tw: 1, fF: [19, -1], lean: .08 }],
    [.8, { hand: [12, -66], bat: -7.7, bl: .6, tw: 1, fF: [19, -1], lean: .04 }],
    [1, { hand: [-4, -70], bat: -8.55, bl: .95, tw: 1, fF: [19, -1], lean: 0 }]
  ];
  function keyAt(K, t) {
    t = Math.max(0, Math.min(1, t)); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const [t0, a] = K[i], [t1, b] = K[i + 1], u = ease((t - t0) / (t1 - t0)), o = {};
    for (const k in a) o[k] = Array.isArray(a[k]) ? lerpP(a[k], b[k], u) : lerp(a[k], b[k], u);
    return o;
  }
  function drawBatter(ctx, x, y, s, o = {}) {
    const C = kitC(o.kit), P = keyAt(BK, o.t || 0);
    if (o.mix > 0) { const Q = keyAt(BK, 0), w = ease(Math.min(1, o.mix)); for (const k in P) P[k] = Array.isArray(P[k]) ? lerpP(P[k], Q[k], w) : lerp(P[k], Q[k], w); }
    if (o.waggle) { P.bat += o.waggle; P.hand = [P.hand[0] + o.waggle * 6, P.hand[1]]; }
    const tw = Math.max(0, P.tw);
    ctx.save(); ctx.translate(x, y);
    E(ctx, 4 * s, 0, 30 * s, 6 * s, "rgba(0,0,0,.25)");   // 그림자
    // 다리 (짧고 통통)
    const hipY = -27, legC = C.pants;
    const leg = (hx, f, col) => { limb(ctx, [hx, hipY], [f[0], f[1] - 3], 10, col, s); E(ctx, (f[0] + 2) * s, (f[1] - 1.5) * s, 7 * s, 4 * s, "#111827"); E(ctx, (f[0] + 3.5) * s, (f[1] - 2.6) * s, 3 * s, 1.2 * s, "rgba(255,255,255,.35)"); };
    leg(-7, [-12, 0], shade(legC, .85));
    leg(7, P.fF, legC);
    // 몸통 (뒤에서 보면 등이 넓고, 돌면 좁아져요)
    ctx.save(); ctx.rotate(P.lean);
    const bw = 34 - 10 * tw, cx = 1 + tw * 4;
    const tg = ctx.createLinearGradient((cx - bw / 2) * s, 0, (cx + bw / 2) * s, 0); tg.addColorStop(0, shade(C.top, .78)); tg.addColorStop(.45, shade(C.top, 1.08)); tg.addColorStop(1, shade(C.top, .82));
    ctx.fillStyle = tg; rr(ctx, (cx - bw / 2) * s, -56 * s, bw * s, 32 * s, 11 * s); ctx.fill();
    ctx.fillStyle = C.trim; ctx.fillRect((cx - bw / 2 + 2) * s, -29 * s, (bw - 4) * s, 3.2 * s);   // 벨트
    if (tw < .6 && C.num != null) { ctx.save(); ctx.translate((cx - 2) * s, -42 * s); ctx.scale((1 - tw) * (o.mirror ? -1 : 1), 1); ctx.font = `900 ${Math.max(1, 15 * s)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 2 * s; ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.strokeText(String(C.num), 0, 0); ctx.fillStyle = C.cap; ctx.fillText(String(C.num), 0, 0); ctx.restore(); }
    // 배트 · 팔
    const sh = [cx - 10, -52], sh2 = [cx + 10, -52], hand = P.hand, hand2 = [hand[0] - 4, hand[1] + 3];
    const batDraw = () => { ctx.save(); ctx.translate(hand[0] * s, hand[1] * s); ctx.rotate(P.bat); ctx.scale(Math.max(.3, P.bl), 1); bat(ctx, s * 1.05, o.bat); ctx.restore(); };
    const batFront = (o.t || 0) > .4 && (o.t || 0) < .88 && !(o.mix > .5);
    if (!batFront) batDraw();
    limb(ctx, sh2, hand2, 8, shade(C.top, .85), s);
    // 머리 (뒷모습: 헬멧 · 뒷머리 · 귀덮개가 얼굴을 가려요)
    const hx = cx + 2 + tw * 4, hy = -76;
    E(ctx, hx * s, (hy + 14) * s, 7 * s, 6 * s, SKIN_D);   // 목
    E(ctx, (hx - 1) * s, (hy + 9) * s, 19 * s, 11 * s, HAIR);   // 뒷머리
    const hg = ctx.createRadialGradient((hx - 7) * s, (hy - 9) * s, 2 * s, hx * s, hy * s, 25 * s); hg.addColorStop(0, shade(C.cap, 1.55)); hg.addColorStop(.55, C.cap); hg.addColorStop(1, shade(C.cap, .55));
    ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(hx * s, (hy - 2) * s, 24 * s, 22 * s, 0, Math.PI * .92, Math.PI * 2.08); ctx.closePath(); ctx.fill();   // 헬멧
    ctx.beginPath(); ctx.ellipse((hx + 15) * s, (hy + 6) * s, 9 * s, 11 * s, -.25, 0, 7); ctx.fill();   // 귀덮개 (옆얼굴을 가려요)
    ctx.beginPath(); ctx.moveTo((hx + 14) * s, (hy - 9) * s); ctx.quadraticCurveTo((hx + 32) * s, (hy - 9) * s, (hx + 34) * s, (hy - 3) * s); ctx.lineTo((hx + 18) * s, (hy - 3) * s); ctx.closePath(); ctx.fill();   // 챙
    E(ctx, (hx - 8) * s, (hy - 12) * s, 8 * s, 4 * s, "rgba(255,255,255,.45)", -.5);   // 광택
    E(ctx, (hx + 20) * s, (hy + 11) * s, 3.5 * s, 4 * s, SKIN);   // 볼 끝만 살짝
    if (batFront) batDraw();
    limb(ctx, sh, hand, 9, C.top, s);   // 가까운 팔
    E(ctx, hand2[0] * s, hand2[1] * s, 5 * s, 4.5 * s, "#f8fafc"); E(ctx, hand[0] * s, hand[1] * s, 5.4 * s, 5 * s, "#ffffff");   // 장갑
    ctx.restore(); ctx.restore();
  }

  // ---------------- 투수 (앞모습) ----------------
  function face(ctx, s, hx, hy, look = 0) {
    E(ctx, hx * s, hy * s, 21 * s, 19 * s, SKIN);
    E(ctx, (hx - 7 + look) * s, (hy + 2) * s, 2.6 * s, 3.4 * s, "#1f2937"); E(ctx, (hx + 7 + look) * s, (hy + 2) * s, 2.6 * s, 3.4 * s, "#1f2937");
    E(ctx, (hx - 6.3 + look) * s, (hy + .8) * s, .9 * s, .9 * s, "#fff"); E(ctx, (hx + 7.7 + look) * s, (hy + .8) * s, .9 * s, .9 * s, "#fff");
    E(ctx, (hx - 12) * s, (hy + 8) * s, 3.4 * s, 2 * s, "rgba(244,114,182,.35)"); E(ctx, (hx + 12) * s, (hy + 8) * s, 3.4 * s, 2 * s, "rgba(244,114,182,.35)");
    ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.arc((hx + look) * s, (hy + 9) * s, 3 * s, .2, Math.PI - .2); ctx.stroke();
  }
  function cap(ctx, s, hx, hy, col, front = true) {
    const g = ctx.createLinearGradient(0, (hy - 22) * s, 0, (hy - 2) * s); g.addColorStop(0, shade(col, 1.35)); g.addColorStop(1, shade(col, .8));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(hx * s, (hy - 5) * s, 22 * s, 18 * s, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    if (front) { ctx.fillStyle = shade(col, .7); ctx.beginPath(); ctx.ellipse(hx * s, (hy - 4) * s, 22 * s, 5 * s, 0, 0, Math.PI); ctx.fill(); }
    E(ctx, (hx - 7) * s, (hy - 15) * s, 6 * s, 3 * s, "rgba(255,255,255,.35)", -.4);
  }
  function drawPitcher(ctx, x, y, s, o = {}) {
    const C = kitC(o.kit), w = Math.max(0, Math.min(1, o.w || 0));
    const kick = w > .15 && w < .55 ? Math.sin((w - .15) / .4 * Math.PI) : 0, rel = w > .55 ? Math.min(1, (w - .55) / .3) : 0;
    ctx.save(); ctx.translate(x, y);
    E(ctx, 0, 0, 24 * s, 5 * s, "rgba(0,0,0,.25)");
    const hipY = -27, lean = rel * .12;
    limb(ctx, [-6, hipY], [-9 + rel * 4, -3], 10, C.pants, s); E(ctx, (-9 + rel * 4) * s, -1.5 * s, 6 * s, 3.5 * s, "#111827");
    const kf = [7 + kick * 2 - rel * 2, -3 - kick * 20 + rel * 1]; limb(ctx, [6, hipY], kf, 10, C.pants, s); E(ctx, kf[0] * s, (kf[1] + 1.5) * s, 6 * s, 3.5 * s, "#111827");
    ctx.save(); ctx.rotate(lean);
    const tg = ctx.createLinearGradient(-17 * s, 0, 17 * s, 0); tg.addColorStop(0, shade(C.top, .8)); tg.addColorStop(.5, shade(C.top, 1.08)); tg.addColorStop(1, shade(C.top, .8));
    ctx.fillStyle = tg; rr(ctx, -17 * s, -56 * s, 34 * s, 31 * s, 11 * s); ctx.fill();
    ctx.fillStyle = C.trim; ctx.fillRect(-15 * s, -29 * s, 30 * s, 3 * s);
    if (C.num != null) { ctx.font = `900 ${Math.max(1, 11 * s)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = C.cap; ctx.fillText(String(C.num), 4 * s, -43 * s); }
    // 팔: 글러브 팔 · 던지는 팔
    const glove = w < .15 ? [0, -46] : w < .55 ? [-6 + kick * 2, -50] : [-14 + rel * 4, -46 + rel * 6];
    const throwH = w < .15 ? [3, -45] : w < .55 ? [lerp(3, 22, (w - .15) / .4), lerp(-45, -64, (w - .15) / .4)] : [lerp(22, -4, rel), lerp(-64, -34, rel)];
    limb(ctx, [-13, -50], glove, 8, C.top, s); E(ctx, glove[0] * s, glove[1] * s, 7 * s, 6.5 * s, "#7c4a1f"); E(ctx, (glove[0] - 1) * s, (glove[1] - 1) * s, 4 * s, 3.5 * s, "#a0632b");
    const hx = 0, hy = -76;
    face(ctx, s, hx, hy, 0); cap(ctx, s, hx, hy, C.cap, true);
    E(ctx, (hx - 21) * s, (hy + 3) * s, 3 * s, 5 * s, HAIR); E(ctx, (hx + 21) * s, (hy + 3) * s, 3 * s, 5 * s, HAIR);
    limb(ctx, [13, -50], throwH, 8, C.top, s); E(ctx, throwH[0] * s, throwH[1] * s, 4.2 * s, 4.2 * s, SKIN);
    if (w < .7) { E(ctx, (throwH[0] + 2) * s, (throwH[1] - 2) * s, 2.6 * s, 2.6 * s, "#fff"); }
    ctx.restore(); ctx.restore();
  }

  // ---------------- 수비수 · 주자 (야구장 화면 · 아주 작게) ----------------
  //  [변경 12-14] 게임 캐릭터처럼: 진한 외곽선 · 두 톤 그림자 · 큰 머리(모자 · 큰 눈) · 몸은 아주 작게
  const INK = "#1b1d2a";
  const OL = (ctx, s, w = 1.6) => { ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = INK; ctx.lineWidth = w * s; ctx.stroke(); };
  function drawField(ctx, x, y, s, o = {}) {
    const C = kitC(o.kit), fr = (o.face || 1) > 0, run = o.run, grey = !!o.out;
    ctx.save(); ctx.translate(x, y); if (grey) ctx.globalAlpha = .55;
    E(ctx, 0, 0, 16 * s, 4.2 * s, "rgba(0,0,0,.3)");
    const sw = run != null ? Math.sin(run) : 0, bob = run != null ? Math.abs(Math.cos(run)) * 3 : 0;
    ctx.translate(0, -bob * s);
    const top = grey ? "#9ca3af" : C.top, pants = grey ? "#6b7280" : C.pants, capC = grey ? "#6b7280" : C.cap;
    // 신발
    for (const sd of [-1, 1]) { const fx = sd * (6 + sw * 4 * sd); ctx.beginPath(); ctx.ellipse(fx * s, -2.2 * s, 5.2 * s, 3.2 * s, 0, 0, 7); ctx.fillStyle = "#2b2f3a"; ctx.fill(); OL(ctx, s, 1.2); }
    // 몸 (작은 상의 + 바지)
    ctx.beginPath(); ctx.moveTo(-9 * s, -12 * s); ctx.quadraticCurveTo(-9.5 * s, -4 * s, -4 * s, -3.5 * s); ctx.lineTo(4 * s, -3.5 * s); ctx.quadraticCurveTo(9.5 * s, -4 * s, 9 * s, -12 * s); ctx.closePath(); ctx.fillStyle = pants; ctx.fill(); OL(ctx, s, 1.2);
    ctx.beginPath(); ctx.moveTo(-11 * s, -11 * s); ctx.quadraticCurveTo(-12.5 * s, -21 * s, -6 * s, -23 * s); ctx.lineTo(6 * s, -23 * s); ctx.quadraticCurveTo(12.5 * s, -21 * s, 11 * s, -11 * s); ctx.closePath();
    const tg = ctx.createLinearGradient(-11 * s, 0, 11 * s, 0); tg.addColorStop(0, shade(top, 1.05)); tg.addColorStop(.6, top); tg.addColorStop(1, shade(top, .78)); ctx.fillStyle = tg; ctx.fill(); OL(ctx, s, 1.2);
    ctx.fillStyle = shade(capC, .9); ctx.fillRect(-10 * s, -12.6 * s, 20 * s, 2 * s);   // 벨트
    // 손 (글러브 · 맨손)
    const a = o.arm || 0, hL = [-13 + sw * 2, -15], hR = a > 0 ? [lerp(16, 8, a), lerp(-40, -16, a)] : [13 - sw * 2, -15];
    ctx.beginPath(); ctx.ellipse(hL[0] * s, hL[1] * s, 4.8 * s, 4.4 * s, 0, 0, 7); ctx.fillStyle = o.glove === false ? SKIN : "#a0632b"; ctx.fill(); OL(ctx, s, 1.1);
    ctx.beginPath(); ctx.ellipse(hR[0] * s, hR[1] * s, 3.4 * s, 3.4 * s, 0, 0, 7); ctx.fillStyle = SKIN; ctx.fill(); OL(ctx, s, 1);
    if (o.ball) { ctx.beginPath(); ctx.arc((hR[0] + 1) * s, (hR[1] - 3) * s, 2.6 * s, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); OL(ctx, s, .8); }
    // 큰 머리
    const hy = -40, hr = 19;
    ctx.beginPath(); ctx.ellipse(0, (hy + 2) * s, hr * s, (hr - 1) * s, 0, 0, 7);
    if (fr) {
      const fg = ctx.createRadialGradient(-5 * s, (hy - 2) * s, 2 * s, 0, (hy + 2) * s, hr * s); fg.addColorStop(0, "#ffe7cf"); fg.addColorStop(1, SKIN_D); ctx.fillStyle = fg; ctx.fill(); OL(ctx, s, 1.4);
      for (const sd of [-1, 1]) {   // 큰 눈 (반짝)
        ctx.beginPath(); ctx.ellipse(sd * 6.8 * s, (hy + 5) * s, 2.8 * s, 3.8 * s, 0, 0, 7); ctx.fillStyle = "#1f2937"; ctx.fill();
        E(ctx, (sd * 6.8 - .8) * s, (hy + 3.6) * s, 1.1 * s, 1.3 * s, "#fff"); E(ctx, (sd * 6.8 + .9) * s, (hy + 6.8) * s, .5 * s, .5 * s, "rgba(255,255,255,.8)");
      }
      E(ctx, -11.5 * s, (hy + 10.5) * s, 3 * s, 1.7 * s, "rgba(244,114,182,.45)"); E(ctx, 11.5 * s, (hy + 10.5) * s, 3 * s, 1.7 * s, "rgba(244,114,182,.45)");
      ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = 1.1 * s; ctx.beginPath(); ctx.arc(0, (hy + 10.5) * s, 2.2 * s, .3, Math.PI - .3); ctx.stroke();
      ctx.fillStyle = HAIR; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 18 * s, (hy - 1) * s); ctx.quadraticCurveTo(sd * 20 * s, (hy + 7) * s, sd * 16 * s, (hy + 9) * s); ctx.lineTo(sd * 15 * s, (hy + 1) * s); ctx.closePath(); ctx.fill(); }   // 옆머리
    } else {
      const bg = ctx.createRadialGradient(-5 * s, (hy - 4) * s, 2 * s, 0, (hy + 2) * s, hr * s); bg.addColorStop(0, "#4a3426"); bg.addColorStop(1, HAIR); ctx.fillStyle = bg; ctx.fill(); OL(ctx, s, 1.4);
    }
    // 모자 · 헬멧 (외곽선 · 반짝)
    const cg = ctx.createLinearGradient(0, (hy - hr) * s, 0, hy * s); cg.addColorStop(0, shade(capC, 1.45)); cg.addColorStop(.6, capC); cg.addColorStop(1, shade(capC, .72));
    ctx.beginPath();
    if (o.helmet) ctx.ellipse(0, (hy + 1) * s, (hr + 2) * s, (hr + 1) * s, 0, Math.PI * .96, Math.PI * 2.04); else ctx.ellipse(0, (hy - 1) * s, (hr + 1) * s, (hr - 2) * s, 0, Math.PI, 0);
    ctx.closePath(); ctx.fillStyle = cg; ctx.fill(); OL(ctx, s, 1.4);
    if (fr && !o.helmet) { ctx.beginPath(); ctx.ellipse(0, (hy - .5) * s, (hr + 2) * s, 4.6 * s, 0, 0, Math.PI); ctx.closePath(); ctx.fillStyle = shade(capC, .62); ctx.fill(); OL(ctx, s, 1.2); }   // 챙
    if (fr) { ctx.beginPath(); ctx.arc(0, (hy - 10) * s, 3.4 * s, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.fillStyle = capC; ctx.beginPath(); ctx.arc(0, (hy - 10) * s, 1.6 * s, 0, 7); ctx.fill(); }   // 모자 마크
    E(ctx, -8 * s, (hy - 12) * s, 5 * s, 2.2 * s, "rgba(255,255,255,.55)", -.45);   // 반짝
    ctx.restore();
  }

  // ---------------- [추가 12-14] 타석의 꼬마 타자 (포수 뒤에서 본 뒷모습 · 큰 헬멧) ----------------
  //  t: 0 준비(배트를 어깨 위로 세움) · .12 다리 들기 · .25 내딛기 · .36 배트 내림 · .5 맞히기(배트가 앞으로 쭉) · .62~1 감아 돌려 어깨 뒤로
  const RK = [   // [변경 12-14] 준비 자세: 두 손이 오른쪽 어깨 위에서 배트를 잡고, 배트는 머리 뒤로 넘어가요
    [0, { hand: [41, -57], bat: -2.3, bl: 1.38, tw: 0, fF: [19, -2], lean: 0, bob: 0 }],
    [.12, { hand: [42, -60], bat: -2.4, bl: 1.38, tw: -.12, fF: [14, -12], lean: -.05, bob: -1 }],
    [.25, { hand: [41, -56], bat: -2.35, bl: 1.38, tw: 0, fF: [23, -2], lean: .03, bob: 0 }],
    [.36, { hand: [28, -52], bat: -2.95, bl: 1.05, tw: .3, fF: [23, -2], lean: .06, bob: 1 }],
    [.44, { hand: [22, -49], bat: -3.4, bl: .55, tw: .6, fF: [23, -2], lean: .08, bob: 1.5 }],
    [.5, { hand: [27, -49], bat: -6.28, bl: .95, tw: .85, fF: [23, -2], lean: .1, bob: 2 }],
    [.62, { hand: [20, -60], bat: -7.3, bl: 1.1, tw: 1, fF: [23, -2], lean: .08, bob: 1 }],
    [.8, { hand: [-24, -57], bat: -6.95, bl: 1.3, tw: 1, fF: [23, -2], lean: .04, bob: 0 }],
    [1, { hand: [-30, -60], bat: -7.05, bl: 1.4, tw: 1, fF: [23, -2], lean: 0, bob: 0 }]
  ];
  function bigBat(ctx, s, skin) {   // 굵고 짧은 장난감 같은 배트 (손잡이 0 → 끝 +x, 길이 58)
    const L = 58;
    ctx.beginPath(); ctx.moveTo(-3 * s, -2 * s); ctx.lineTo(18 * s, -3 * s); ctx.quadraticCurveTo((L - 6) * s, -8.5 * s, L * s, -1 * s); ctx.quadraticCurveTo((L + 1) * s, 1 * s, (L - 1) * s, 3 * s); ctx.quadraticCurveTo((L - 8) * s, 8.5 * s, 18 * s, 3 * s); ctx.lineTo(-3 * s, 2 * s); ctx.closePath();
    const g = ctx.createLinearGradient(0, -8 * s, 0, 8 * s);
    if (skin === "vic") { g.addColorStop(0, "#9cc0ff"); g.addColorStop(.4, "#2f5fe0"); g.addColorStop(1, "#0a1a5c"); }
    else { g.addColorStop(0, "#7b8494"); g.addColorStop(.35, "#2a2f3a"); g.addColorStop(1, "#0b0d12"); }
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5 * s; ctx.lineJoin = "round"; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.beginPath(); ctx.ellipse(38 * s, -4 * s, 15 * s, 1.4 * s, -.05, 0, 7); ctx.fill();
    if (skin === "vic") { ctx.fillStyle = "#e3b131"; ctx.fillRect(48 * s, -6.5 * s, 2.4 * s, 12 * s); }
    E(ctx, -3.8 * s, 0, 2 * s, 3 * s, skin === "vic" ? "#e3b131" : "#111");
  }
  function drawBatterBack(ctx, x, y, s, o = {}) {   // [변경 12-14] 게임 캐릭터처럼: 진한 외곽선 · 두 톤 그림자 · 반짝이는 큰 헬멧 · 삐죽 머리
    const C = kitC(o.kit), P = keyAt(RK, o.t || 0);
    if (o.mix > 0) { const Q = keyAt(RK, 0), w = ease(Math.min(1, o.mix)); for (const k in P) P[k] = Array.isArray(P[k]) ? lerpP(P[k], Q[k], w) : lerp(P[k], Q[k], w); }
    const bunt = o.bunt > 0 ? ease(Math.min(1, o.bunt)) : 0;
    if (bunt) { const B = { hand: [14, -52], bat: -.1, bl: .95, tw: .55, fF: [21, -2], lean: .02, bob: 2 }; for (const k in B) P[k] = Array.isArray(P[k]) ? lerpP(P[k], B[k], bunt) : lerp(P[k], B[k], bunt); }
    if (o.waggle) { P.bat += o.waggle; P.hand = [P.hand[0] + o.waggle * 5, P.hand[1]]; }
    const tw = Math.max(0, P.tw), t = o.t || 0;
    ctx.save(); ctx.translate(x, y);
    E(ctx, 4 * s, 0, 36 * s, 7 * s, "rgba(0,0,0,.25)");   // 그림자
    ctx.translate(0, P.bob * s);
    const top = C.top, pants = C.pants;
    // ── 다리: 통 넓은 바지 · 무릎 주름 · 검은 양말 · 신발
    const hipY = -27;
    const leg = (hx, f, back) => {
      const kx = (hx + f[0]) / 2 + (back ? -3 : 3), ky = (hipY + f[1]) / 2 - 1;
      ctx.beginPath(); ctx.moveTo((hx - 7) * s, hipY * s); ctx.quadraticCurveTo((kx - 9) * s, ky * s, (f[0] - 5) * s, (f[1] - 9) * s); ctx.lineTo((f[0] + 5) * s, (f[1] - 9) * s); ctx.quadraticCurveTo((kx + 9) * s, ky * s, (hx + 7) * s, hipY * s); ctx.closePath();
      const lg = ctx.createLinearGradient((hx - 8) * s, 0, (hx + 8) * s, 0); lg.addColorStop(0, shade(pants, back ? .8 : 1.05)); lg.addColorStop(1, shade(pants, back ? .65 : .82)); ctx.fillStyle = lg; ctx.fill(); OL(ctx, s);
      ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 1 * s; ctx.beginPath(); ctx.moveTo((kx - 3) * s, (ky - 2) * s); ctx.quadraticCurveTo(kx * s, (ky + 2) * s, (kx + 3) * s, (ky - 1) * s); ctx.stroke();   // 무릎 주름
      ctx.beginPath(); rr(ctx, (f[0] - 4.5) * s, (f[1] - 10) * s, 9 * s, 7 * s, 2 * s); ctx.fillStyle = "#23263a"; ctx.fill(); OL(ctx, s, 1.2);   // 양말
      ctx.beginPath(); ctx.moveTo((f[0] - 6) * s, (f[1] - 4) * s); ctx.quadraticCurveTo((f[0] - 6) * s, (f[1] - 8) * s, (f[0] + 2) * s, (f[1] - 7) * s); ctx.quadraticCurveTo((f[0] + 12) * s, (f[1] - 6) * s, (f[0] + 12) * s, (f[1] - 1) * s); ctx.lineTo((f[0] - 6) * s, f[1] * s); ctx.closePath();
      ctx.fillStyle = "#1f2230"; ctx.fill(); OL(ctx, s, 1.3); ctx.fillStyle = "#e5e7eb"; ctx.fillRect((f[0] - 6) * s, (f[1] - 1.6) * s, 18 * s, 1.6 * s);   // 신발 · 밑창
    };
    leg(-8, [-15, 0], true); leg(8, P.fF, false);
    ctx.save(); ctx.rotate(P.lean);
    const bw = 31 - 9 * tw, cx = 1 + tw * 4, L0 = cx - bw / 2, R0 = cx + bw / 2;
    // ── 배트 · 팔
    const sh = [cx - 12, -48], sh2 = [cx + 12, -48], hand = P.hand;
    const choke = bunt ? 17 : 7.5, hand2 = [hand[0] + Math.cos(P.bat) * choke * Math.max(.3, P.bl), hand[1] + Math.sin(P.bat) * choke * Math.max(.3, P.bl)];   // 두 손 모두 배트 손잡이를 잡아요 (번트: 위 손을 배트 가운데로 · 짧게)
    const batDraw = () => { ctx.save(); ctx.translate(hand[0] * s, hand[1] * s); ctx.rotate(P.bat); ctx.scale(Math.max(.3, P.bl), 1); bigBat(ctx, s, o.bat); ctx.restore(); };
    const batFront = (t > .4 && t < .58 && !(o.mix > .5)) || bunt > .5;   // 준비 · 마무리 때 배트는 머리 뒤
    const arm = (a, b, col, side) => {   // [변경 12-14] 어깨 · 팔꿈치 · 손목이 이어진 사람 팔 (위팔 소매 → 둥근 팔꿈치 → 아래팔)
      const U = 11.5, Lw = 11.5, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(U + Lw - .01, Math.hypot(dx, dy) || 1);
      const ang = Math.atan2(dy, dx), k = Math.acos(Math.max(-1, Math.min(1, (U * U + d * d - Lw * Lw) / (2 * U * d)))), bend = side || 1;
      const el = [a[0] + Math.cos(ang + k * bend) * U, a[1] + Math.sin(ang + k * bend) * U];   // 팔꿈치는 아래 · 바깥으로 접혀요
      // 한 줄로 이어진 팔 (둥근 관절) — 외곽선 → 소매색 → 살짝 그림자
      const path = () => { ctx.beginPath(); ctx.moveTo(a[0] * s, a[1] * s); ctx.quadraticCurveTo(el[0] * s, el[1] * s, ((el[0] + b[0]) / 2) * s, ((el[1] + b[1]) / 2) * s); ctx.lineTo(b[0] * s, b[1] * s); };
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      path(); ctx.strokeStyle = INK; ctx.lineWidth = 10.6 * s; ctx.stroke();
      path(); ctx.strokeStyle = col; ctx.lineWidth = 8 * s; ctx.stroke();
      ctx.save(); ctx.translate(-1.4 * s, 1.4 * s); path(); ctx.strokeStyle = "rgba(0,0,0,.12)"; ctx.lineWidth = 3 * s; ctx.stroke(); ctx.restore();
    };
    const glove = (p, big) => { ctx.beginPath(); ctx.ellipse(p[0] * s, p[1] * s, (big ? 6 : 5.4) * s, (big ? 5.5 : 5) * s, 0, 0, 7); const g = ctx.createRadialGradient((p[0] - 2) * s, (p[1] - 2) * s, .5 * s, p[0] * s, p[1] * s, 6 * s); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#cbd5e1"); ctx.fillStyle = g; ctx.fill(); OL(ctx, s, 1.2); };
    // 뒤에서 보면 팔은 몸 앞쪽이라 몸통 뒤에 그려요 (팔꿈치만 옆으로 살짝) · 배트도 준비 · 마무리 때는 머리 뒤
    if (!batFront) batDraw();
    arm(sh2, hand2, shade(top, .8), -1); arm(sh, hand, top, 1);
    // ── 몸통 (등이 보이는 셔츠 · 어깨 소매 · 가운데 접힘)
    ctx.beginPath(); ctx.moveTo(L0 * s, -30 * s); ctx.quadraticCurveTo((L0 - 2) * s, -46 * s, (L0 + 4) * s, -53 * s); ctx.quadraticCurveTo(cx * s, -57 * s, (R0 - 4) * s, -53 * s); ctx.quadraticCurveTo((R0 + 2) * s, -46 * s, R0 * s, -30 * s); ctx.quadraticCurveTo(cx * s, -26 * s, L0 * s, -30 * s); ctx.closePath();
    const tg = ctx.createLinearGradient(L0 * s, 0, R0 * s, 0); tg.addColorStop(0, shade(top, 1.06)); tg.addColorStop(.55, top); tg.addColorStop(.56, shade(top, .86)); tg.addColorStop(1, shade(top, .74)); ctx.fillStyle = tg; ctx.fill(); OL(ctx, s);
    ctx.strokeStyle = "rgba(0,0,0,.16)"; ctx.lineWidth = 1.1 * s; ctx.beginPath(); ctx.moveTo((cx - 6) * s, -48 * s); ctx.quadraticCurveTo((cx - 3) * s, -40 * s, (cx - 7) * s, -33 * s); ctx.stroke();   // 주름
    ctx.beginPath(); rr(ctx, (L0 + 1) * s, -31.5 * s, (bw - 2) * s, 3.4 * s, 1.5 * s); ctx.fillStyle = shade(C.cap, .9); ctx.fill(); OL(ctx, s, 1);   // 벨트
    if (C.num != null && tw < .5) { ctx.save(); ctx.translate((cx - 1) * s, -41 * s); ctx.scale((1 - tw * 1.6) * (o.mirror ? -1 : 1), 1); ctx.font = `900 ${Math.max(1, 13 * s)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = 2.2 * s; ctx.strokeStyle = "#fff"; ctx.strokeText(String(C.num), 0, 0); ctx.fillStyle = C.cap; ctx.fillText(String(C.num), 0, 0); ctx.restore(); }
    // ── 큰 머리 (뒷모습: 반짝이는 둥근 헬멧 · 아래로 삐죽 머리 · 오른쪽 귀덮개)
    const hx = cx + 3 + tw * 5, hy = -82, hr = 30;
    ctx.beginPath();   // 뒷머리 (목덜미까지 삐죽삐죽)
    ctx.moveTo((hx - 24) * s, (hy + 6) * s);
    [[-22, 22], [-17, 18], [-14, 29], [-8, 22], [-3, 32], [2, 23], [8, 31], [13, 22], [18, 27], [22, 16]].forEach(([dx, dy]) => ctx.lineTo((hx + dx) * s, (hy + dy) * s));
    ctx.lineTo((hx + 24) * s, (hy + 6) * s); ctx.closePath();
    const hg2 = ctx.createLinearGradient(0, (hy + 6) * s, 0, (hy + 32) * s); hg2.addColorStop(0, "#3b2a20"); hg2.addColorStop(1, "#140c08"); ctx.fillStyle = hg2; ctx.fill(); OL(ctx, s, 1.4);
    ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1 * s; for (const dx of [-12, -2, 8]) { ctx.beginPath(); ctx.moveTo((hx + dx) * s, (hy + 10) * s); ctx.lineTo((hx + dx + 2) * s, (hy + 20) * s); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse((hx + 23) * s, (hy + 10) * s, 10 * s, 13 * s, -.3, 0, 7); ctx.fillStyle = shade(C.cap, .8); ctx.fill(); OL(ctx, s, 1.4);   // 귀덮개
    E(ctx, (hx + 25) * s, (hy + 10) * s, 2.6 * s, 3.6 * s, "rgba(0,0,0,.45)");   // 귀 구멍
    ctx.beginPath(); ctx.moveTo((hx + 16) * s, (hy - 5) * s); ctx.quadraticCurveTo((hx + 40) * s, (hy - 7) * s, (hx + 43) * s, (hy + 1) * s); ctx.quadraticCurveTo((hx + 32) * s, (hy + 4) * s, (hx + 20) * s, (hy + 3) * s); ctx.closePath(); ctx.fillStyle = shade(C.cap, .7); ctx.fill(); OL(ctx, s, 1.4);   // 챙
    ctx.beginPath(); ctx.ellipse(hx * s, hy * s, hr * s, (hr - 2) * s, 0, Math.PI * .84, Math.PI * 2.18); ctx.closePath();
    const hg = ctx.createRadialGradient((hx - 10) * s, (hy - 15) * s, 2 * s, hx * s, hy * s, hr * 1.15 * s); hg.addColorStop(0, shade(C.cap, 1.9)); hg.addColorStop(.35, shade(C.cap, 1.15)); hg.addColorStop(.8, shade(C.cap, .62)); hg.addColorStop(1, shade(C.cap, .42));
    ctx.fillStyle = hg; ctx.fill(); OL(ctx, s, 1.8);
    ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.ellipse(hx * s, hy * s, (hr - 4) * s, (hr - 6) * s, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();   // 테두리 빛
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.ellipse((hx - 12) * s, (hy - 15) * s, 9 * s, 4.2 * s, -.6, 0, 7); ctx.fill();   // 큰 반짝
    E(ctx, (hx - 2) * s, (hy - 23) * s, 3.5 * s, 1.6 * s, "rgba(255,255,255,.55)", -.15);
    ctx.beginPath(); ctx.ellipse((hx + 30) * s, (hy + 19) * s, 3.8 * s, 4.6 * s, 0, 0, 7); ctx.fillStyle = SKIN; ctx.fill(); OL(ctx, s, 1);   // 볼 끝
    if (batFront) batDraw();
    glove(hand2, false); glove(hand, true);   // 두 손으로 배트 손잡이를 꽉
    ctx.restore(); ctx.restore();
  }

  // ---------------- [변경 12-14] 마운드의 꼬마 투수 (앞모습 · 외곽선 · 큰 머리) ----------------
  function drawPitcherC(ctx, x, y, s, o = {}) {
    const C = kitC(o.kit), w = Math.max(0, Math.min(1, o.w || 0));
    const kick = w > .15 && w < .55 ? Math.sin((w - .15) / .4 * Math.PI) : 0, rel = w > .55 ? Math.min(1, (w - .55) / .3) : 0;
    ctx.save(); ctx.translate(x, y);
    E(ctx, 0, 0, 22 * s, 5 * s, "rgba(0,0,0,.28)");
    const top = C.top, pants = C.pants;
    // 다리
    const legP = (h0, f) => { ctx.beginPath(); ctx.moveTo((h0 - 6) * s, -24 * s); ctx.quadraticCurveTo((f[0] - 7) * s, ((f[1] - 24) / 2) * s, (f[0] - 4.5) * s, (f[1] - 6) * s); ctx.lineTo((f[0] + 4.5) * s, (f[1] - 6) * s); ctx.quadraticCurveTo((f[0] + 7) * s, ((f[1] - 24) / 2) * s, (h0 + 6) * s, -24 * s); ctx.closePath(); ctx.fillStyle = pants; ctx.fill(); OL(ctx, s, 1.3);
      ctx.beginPath(); ctx.ellipse(f[0] * s, (f[1] - 2) * s, 6.5 * s, 3.6 * s, 0, 0, 7); ctx.fillStyle = "#1f2230"; ctx.fill(); OL(ctx, s, 1.2); };
    legP(-6, [-9 + rel * 4, -1]); legP(6, [7 + kick * 2 - rel * 2, -1 - kick * 20 + rel]);
    ctx.save(); ctx.rotate(rel * .12);
    ctx.beginPath(); ctx.moveTo(-15 * s, -26 * s); ctx.quadraticCurveTo(-17 * s, -44 * s, -11 * s, -50 * s); ctx.quadraticCurveTo(0, -54 * s, 11 * s, -50 * s); ctx.quadraticCurveTo(17 * s, -44 * s, 15 * s, -26 * s); ctx.quadraticCurveTo(0, -22 * s, -15 * s, -26 * s); ctx.closePath();
    const tg = ctx.createLinearGradient(-15 * s, 0, 15 * s, 0); tg.addColorStop(0, shade(top, 1.05)); tg.addColorStop(.6, top); tg.addColorStop(1, shade(top, .76)); ctx.fillStyle = tg; ctx.fill(); OL(ctx, s, 1.4);
    ctx.fillStyle = shade(C.cap, .9); ctx.fillRect(-14 * s, -28.5 * s, 28 * s, 2.6 * s);
    if (C.num != null) { ctx.font = `900 ${Math.max(1, 10 * s)}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = C.cap; ctx.fillText(String(C.num), 5 * s, -40 * s); }
    const glovePt = w < .15 ? [0, -44] : w < .55 ? [-6 + kick * 2, -48] : [-14 + rel * 4, -44 + rel * 6];
    const throwH = w < .15 ? [3, -43] : w < .55 ? [lerp(3, 22, (w - .15) / .4), lerp(-43, -66, (w - .15) / .4)] : [lerp(22, -4, rel), lerp(-66, -32, rel)];
    const armP = (a, b) => { limb(ctx, a, b, 9.5, INK, s); limb(ctx, a, b, 7, top, s); };
    armP([-12, -46], glovePt); ctx.beginPath(); ctx.ellipse(glovePt[0] * s, glovePt[1] * s, 7 * s, 6.5 * s, 0, 0, 7); ctx.fillStyle = "#9a5b26"; ctx.fill(); OL(ctx, s, 1.2); E(ctx, (glovePt[0] - 1.5) * s, (glovePt[1] - 1.5) * s, 3.5 * s, 3 * s, "rgba(255,255,255,.2)");
    // 큰 얼굴 · 모자
    const hy = -72, hr = 22;
    ctx.beginPath(); ctx.ellipse(0, hy * s, hr * s, (hr - 1) * s, 0, 0, 7); const fg = ctx.createRadialGradient(-6 * s, (hy - 4) * s, 2 * s, 0, hy * s, hr * s); fg.addColorStop(0, "#ffe7cf"); fg.addColorStop(1, SKIN_D); ctx.fillStyle = fg; ctx.fill(); OL(ctx, s, 1.5);
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 8 * s, (hy + 3) * s, 3 * s, 4.2 * s, 0, 0, 7); ctx.fillStyle = "#1f2937"; ctx.fill(); E(ctx, (sd * 8 - .9) * s, (hy + 1.5) * s, 1.2 * s, 1.4 * s, "#fff"); ctx.strokeStyle = INK; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo((sd * 8 - 4) * s, (hy - 3.5) * s); ctx.lineTo((sd * 8 + 3) * s, (hy - 2.5 - sd * .8) * s); ctx.stroke(); }   // 눈 · 진지한 눈썹
    E(ctx, -13 * s, (hy + 9) * s, 3.4 * s, 2 * s, "rgba(244,114,182,.4)"); E(ctx, 13 * s, (hy + 9) * s, 3.4 * s, 2 * s, "rgba(244,114,182,.4)");
    ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = 1.2 * s; ctx.beginPath(); ctx.moveTo(-2.5 * s, (hy + 10) * s); ctx.lineTo(2.5 * s, (hy + 10) * s); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, (hy - 4) * s, (hr + 1.5) * s, (hr - 3) * s, 0, Math.PI, 0); ctx.closePath(); const cg = ctx.createLinearGradient(0, (hy - hr) * s, 0, (hy - 4) * s); cg.addColorStop(0, shade(C.cap, 1.45)); cg.addColorStop(1, shade(C.cap, .75)); ctx.fillStyle = cg; ctx.fill(); OL(ctx, s, 1.5);
    ctx.beginPath(); ctx.ellipse(0, (hy - 3.5) * s, (hr + 3) * s, 5.5 * s, 0, 0, Math.PI); ctx.closePath(); ctx.fillStyle = shade(C.cap, .6); ctx.fill(); OL(ctx, s, 1.3);
    ctx.beginPath(); ctx.arc(0, (hy - 14) * s, 4 * s, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.beginPath(); ctx.arc(0, (hy - 14) * s, 2 * s, 0, 7); ctx.fillStyle = C.cap; ctx.fill();
    E(ctx, -9 * s, (hy - 16) * s, 6 * s, 2.5 * s, "rgba(255,255,255,.5)", -.4);
    armP([12, -46], throwH); ctx.beginPath(); ctx.ellipse(throwH[0] * s, throwH[1] * s, 4.4 * s, 4.4 * s, 0, 0, 7); ctx.fillStyle = SKIN; ctx.fill(); OL(ctx, s, 1.1);
    if (w < .7) { ctx.beginPath(); ctx.arc((throwH[0] + 2) * s, (throwH[1] - 2.5) * s, 2.8 * s, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); OL(ctx, s, .8); }
    ctx.restore(); ctx.restore();
  }
  window.Chibi = { drawBatter, drawBatterBack, drawPitcher, drawPitcherC, drawField, bat };
})();
