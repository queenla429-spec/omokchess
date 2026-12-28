/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* 바둑돌 스킨: 플래티넘 이상 티어 학생의 돌(오목·알까기)에 티어 표시를 그려요.
   StoneSkin.draw(ctx, cx, cy, r, color(1=흑, 2=백), skinId) — 돌을 그린 바로 뒤에 불러요. */
(function () {
  const SKINS = ["gold", "platinum", "diamond", "master", "challenger", "champion"];
  const NAME = { gold: "골드", platinum: "플래티넘", diamond: "다이아", master: "마스터", challenger: "챌린저", champion: "챔피언", tchamp: "토너먼트 챔피언", xmas: "린린돌", bx_bungeo: "붕어빵", bx_gem: "태풍 바둑돌", bx_sun: "태양 바둑돌", bx_galaxy: "오로라 바둑돌", bx_snow: "별별돌", bx_gaping: "가핑돌", bx_sea: "찬찬돌", bx_ring: "링링돌", bx_es_dragon: "적룡황 바둑돌", bx_es_thunder: "뇌신황 바둑돌", bx_es_frost: "빙결황 바둑돌", bx_es_abyss: "심연황 바둑돌", tchampr: "오목 챔피언", victory: "승리의 바둑돌", victory2: "시즌 2 승리의 바둑돌" };

  function rim(ctx, cx, cy, r, stops, w) {
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.2, r * w);
    ctx.beginPath(); ctx.arc(cx, cy, r * (1 - w / 2) - 0.3, 0, Math.PI * 2); ctx.stroke();
  }
  function star(ctx, cx, cy, ro, ri, n, rot = -Math.PI / 2) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const rr = i % 2 ? ri : ro, a = rot + (i * Math.PI) / n;
      ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function outline(ctx, color, r) { ctx.lineJoin = "round"; ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.8, r * 0.07); ctx.stroke(); }

  // [수정] 가운데 그림 없이 테두리 색만 (위로 갈수록 테두리가 굵고 화려해져요)
  const RIM = {
    gold: { c: ["#fff0a3", "#c99700", "#ffe27a", "#a87900"], w: 0.12 },
    platinum: { c: ["#e6fffb", "#13a594", "#7ee8dc", "#0f877b"], w: 0.16 },
    diamond: { c: ["#d6e8ff", "#3d63c9", "#9cc0ff", "#1d3f9e"], w: 0.18 },
    master: { c: ["#f0d2ff", "#8b3dff", "#d8a8ff", "#521899"], w: 0.19, glow: "#b06bff" },
    challenger: { c: ["#ffd84a", "#e02858", "#1a8cff", "#ffd84a"], w: 0.2, glow: "#ff4f7c" },
    champion: { c: ["#fff3b0", "#ffb02e", "#fffbe0", "#c98a00", "#ffd24a"], w: 0.22, glow: "#ffcf4a" }
  };
  // 양옆 작은 날개 (깃털 3갈래)
  function wings(ctx, cx, cy, r, cols, sides = [-1, 1], size = 0.74) {
    const q = r * size;   // 작게
    for (const side of sides) {
      const x0 = cx + side * r * 0.92, y0 = cy - r * 0.05;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + q * 0.22);
      ctx.quadraticCurveTo(x0 + side * q * 0.25, y0 - q * 0.45, x0 + side * q * 0.62, y0 - q * 0.42);
      ctx.lineTo(x0 + side * q * 0.42, y0 - q * 0.22);
      ctx.lineTo(x0 + side * q * 0.6, y0 - q * 0.14);
      ctx.lineTo(x0 + side * q * 0.38, y0 + q * 0.02);
      ctx.lineTo(x0 + side * q * 0.5, y0 + q * 0.1);
      ctx.quadraticCurveTo(x0 + side * q * 0.2, y0 + q * 0.3, x0, y0 + q * 0.22);
      ctx.closePath();
      const g = ctx.createLinearGradient(x0, y0 - q * 0.45, x0 + side * q * 0.6, y0 + q * 0.2);
      g.addColorStop(0, "#ffffff"); g.addColorStop(.5, cols[2] || cols[0]); g.addColorStop(1, cols[1]);
      ctx.fillStyle = g; ctx.fill();
      ctx.lineJoin = "round"; ctx.strokeStyle = cols[cols.length - 1]; ctx.lineWidth = Math.max(0.6, r * 0.05); ctx.stroke();
    }
  }
  // 머리 위 작은 왕관
  function crown(ctx, cx, cy, r, id) {
    const w = r * 0.46, b = cy - r * 0.74, t = cy - r * 1.16;
    ctx.beginPath();
    ctx.moveTo(cx - w, b); ctx.lineTo(cx - w * 1.05, t + r * 0.12); ctx.lineTo(cx - w * 0.45, b - r * 0.2); ctx.lineTo(cx, t);
    ctx.lineTo(cx + w * 0.45, b - r * 0.2); ctx.lineTo(cx + w * 1.05, t + r * 0.12); ctx.lineTo(cx + w, b); ctx.closePath();
    const g = ctx.createLinearGradient(cx, t, cx, b); g.addColorStop(0, "#fff6c4"); g.addColorStop(.55, "#ffc72e"); g.addColorStop(1, "#c98a00");
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = r * 0.15; ctx.shadowOffsetY = r * 0.05;
    ctx.fillStyle = g; ctx.fill(); ctx.shadowColor = "transparent";
    ctx.lineJoin = "round"; ctx.strokeStyle = "#8a5a00"; ctx.lineWidth = Math.max(0.7, r * 0.055); ctx.stroke();
    ctx.fillStyle = id === "master" ? "#9b5cff" : id === "challenger" ? "#e02858" : "#1a8cff";
    ctx.beginPath(); ctx.arc(cx, b - r * 0.1, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; [[-w * 1.05, t + r * 0.12], [0, t], [w * 1.05, t + r * 0.12]].forEach(([dx, y]) => { ctx.beginPath(); ctx.arc(cx + dx, y, r * 0.065, 0, Math.PI * 2); ctx.fill(); });
  }
  // [추가] 토너먼트 챔피언 바둑돌 (선생님이 지급): 남색·파랑 테두리 + 금빛 테 + 가운데 작은 우승컵
  function tchampStone(ctx, cx, cy, r, color) {
    if (r < 3) return;
    ctx.save();
    ctx.shadowColor = "#3d86ff"; ctx.shadowBlur = r * 0.55;
    rim(ctx, cx, cy, r, ["#0a1a44", "#1f6bff", "#9fc2ff", "#1f6bff", "#0a1a44"], 0.2);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffcf4d"; ctx.lineWidth = Math.max(0.8, r * 0.06);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    // 우승컵
    const s = r * 0.36, g = ctx.createLinearGradient(cx, cy - s, cx, cy + s);
    g.addColorStop(0, "#fff6c4"); g.addColorStop(.5, "#ffc72e"); g.addColorStop(1, "#b07800");
    ctx.fillStyle = g; ctx.strokeStyle = color === 1 ? "#0a1a44" : "#7a5200"; ctx.lineWidth = Math.max(0.5, r * 0.035); ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - s * .85, cy - s * .8); ctx.lineTo(cx + s * .85, cy - s * .8);
    ctx.quadraticCurveTo(cx + s * .8, cy + s * .15, cx + s * .15, cy + s * .3);
    ctx.lineTo(cx + s * .15, cy + s * .55); ctx.lineTo(cx + s * .55, cy + s * .55); ctx.lineTo(cx + s * .55, cy + s * .85);
    ctx.lineTo(cx - s * .55, cy + s * .85); ctx.lineTo(cx - s * .55, cy + s * .55); ctx.lineTo(cx - s * .15, cy + s * .55);
    ctx.lineTo(cx - s * .15, cy + s * .3); ctx.quadraticCurveTo(cx - s * .8, cy + s * .15, cx - s * .85, cy - s * .8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 손잡이
    ctx.beginPath(); ctx.arc(cx - s * .85, cy - s * .35, s * .32, Math.PI * .5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + s * .85, cy - s * .35, s * .32, -Math.PI * .5, Math.PI * .5); ctx.stroke();
    // 반짝이 별
    ctx.fillStyle = "#ffe08a";
    star(ctx, cx + r * 0.55, cy - r * 0.55, r * 0.16, r * 0.06, 4); ctx.fill();
    ctx.restore();
  }
  // [추가] 오목 챔피언 바둑돌 (선생님이 지급): 진홍·금빛 테두리 + 여섯 개의 금빛 별 + 가운데 붉은 육각 보석
  function tchampRedStone(ctx, cx, cy, r, color) {
    if (r < 3) return;
    ctx.save();
    ctx.shadowColor = "#ff3b3b"; ctx.shadowBlur = r * 0.7;
    rim(ctx, cx, cy, r, ["#4a0008", "#c8102e", "#ffd24a", "#ff4d4d", "#ffd24a", "#c8102e", "#4a0008"], 0.22);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = Math.max(0.8, r * 0.055);
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2); ctx.stroke();
    // 여섯 걸음: 금빛 작은 마름모 6개
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 3, px = cx + Math.cos(a) * r * 0.58, py = cy + Math.sin(a) * r * 0.58, q = r * 0.09;
      ctx.fillStyle = k % 2 ? "#fff1b3" : "#ffc72e";
      ctx.beginPath(); ctx.moveTo(px, py - q); ctx.lineTo(px + q * .7, py); ctx.lineTo(px, py + q); ctx.lineTo(px - q * .7, py); ctx.closePath(); ctx.fill();
    }
    // 가운데 붉은 육각 보석
    const h = r * 0.3, g = ctx.createRadialGradient(cx - h * .3, cy - h * .35, h * .1, cx, cy, h * 1.1);
    g.addColorStop(0, "#ffb3b3"); g.addColorStop(.45, "#e0102e"); g.addColorStop(1, "#6a0010");
    ctx.fillStyle = g; ctx.strokeStyle = "#ffd24a"; ctx.lineWidth = Math.max(0.7, r * 0.05);
    ctx.shadowColor = "rgba(255,60,60,.9)"; ctx.shadowBlur = r * 0.3;
    ctx.beginPath();
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, px = cx + Math.cos(a) * h, py = cy + Math.sin(a) * h; k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
    // 보석 반사광 + 반짝이
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.beginPath(); ctx.ellipse(cx - h * .3, cy - h * .35, h * .28, h * .14, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff6d0";
    star(ctx, cx + r * 0.6, cy - r * 0.6, r * 0.17, r * 0.055, 4); ctx.fill();
    star(ctx, cx - r * 0.66, cy + r * 0.5, r * 0.1, r * 0.035, 4); ctx.fill();
    ctx.restore();
  }

  // ===== [추가 12-14] 🎄 선생님 지급 바둑알 「루돌프 · 눈사람」: 학생이 색연필로 그린 그림을 그대로 (흑 = 루돌프 · 백 = 눈사람)
  //  공책 줄과 종이 바탕만 지웠어요. 그림이 준비되기 전에는 보통 돌로 보여요.
  const XIMG = { 1: new Image(), 2: new Image() }, xOk = { 1: false, 2: false };
  [[1, "img/xmas-rudolph.png?v=2"], [2, "img/xmas-snowman-top.png?v=2"]].forEach(([c, src]) => { XIMG[c].onload = () => { xOk[c] = true; try { window.App && window.App.render && window.App.render(); } catch (e) {} }; XIMG[c].src = src; });
  const XFIT = { 1: { x: 121, y: 196, d: 196 }, 2: { x: 80, y: 78, d: 158 } };   // 그림 속 얼굴 동그라미 (가운데 · 지름, 그림 픽셀)
  // [추가 12-16] 🎁 랜덤박스 바둑돌 (학생 그림 그대로): 붕어빵 · 태풍 바둑돌 · 태양 바둑돌 · 오로라 바둑돌
  //  흑 · 백은 바깥 테두리 색으로 구분해요 (흑 = 검은 테두리 · 백 = 하얀 테두리)
  const BX = { bx_bungeo: "bungeo", bx_gem: "gem", bx_sun: "sun", bx_galaxy: "galaxy" }, BXI = {}, bxOk = {};
  for (const [id, f] of Object.entries(BX)) { BXI[id] = new Image(); BXI[id].onload = () => { bxOk[id] = true; try { window.App && window.App.render && window.App.render(); } catch (e) {} }; BXI[id].src = `img/bx-${f}.png?v=3`; }
  function bxStone(ctx, cx, cy, r, color, id) {
    if (!bxOk[id]) return; ctx.save(); ctx.shadowColor = "transparent";
    const cut = id === "bx_gem";   // [변경 12-16] 🌀 태풍 바둑돌: 학생 그림을 누끼로 — 바탕 없이 그림 선만 (흑 · 백은 바깥 굵은 테두리로)
    if (cut) { ctx.lineWidth = r * .17; ctx.strokeStyle = color === 1 ? "#111" : "#f8fafc"; ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = "rgba(255,255,255,.16)"; ctx.beginPath(); ctx.arc(cx, cy, r * .83, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = color === 1 ? "#111" : "#f8fafc"; ctx.fill(); }
    const ri = r * .84; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, ri, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(BXI[id], cx - ri, cy - ri, ri * 2, ri * 2); ctx.restore();
    ctx.lineWidth = Math.max(1, r * .05); if (!cut) { ctx.strokeStyle = color === 1 ? "rgba(255,255,255,.35)" : "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.arc(cx, cy, ri, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = color === 1 ? "rgba(0,0,0,.9)" : "rgba(100,116,139,.9)"; ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(cx - r * .35, cy - r * .4, 0, cx - r * .35, cy - r * .4, r * .7); g.addColorStop(0, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();   // 살짝 반짝
    ctx.restore();
  }
  // [추가 12-16] ⛄ 별별돌 (흑 = 초록 목도리 눈사람 · 백 = 빨간 목도리 눈사람) · 🌊 찬찬돌 (흑 = 밤바다 · 백 = 낮바다) — 학생 그림 그대로, 흑 · 백 그림이 달라요
  const BXP = { bx_snow: { 1: "snow-g", 2: "snow-r" }, bx_sea: { 1: "sea-n", 2: "sea" }, bx_gaping: { 1: "gp-1", 2: "gp-2" } }   /* [추가 12-28] 가핑돌: 흑 = 줄무늬 머리 얼굴 · 백 = 앞머리 얼굴 (학생 그림) */, BXPI = {}, bxpOk = {};
  for (const [id, m] of Object.entries(BXP)) for (const c of [1, 2]) { const k = id + c; BXPI[k] = new Image(); BXPI[k].onload = () => { bxpOk[k] = true; try { window.App && window.App.render && window.App.render(); } catch (e) {} }; BXPI[k].src = `img/bx-${m[c]}.png?v=2`; }
  function bxPairStone(ctx, cx, cy, r, color, id) {
    const k = id + (color === 1 ? 1 : 2); if (!bxpOk[k]) return; ctx.save(); ctx.shadowColor = "transparent";
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); ctx.save(); ctx.clip(); ctx.drawImage(BXPI[k], cx - r, cy - r, r * 2, r * 2); ctx.restore();
    if (id === "bx_sea") { ctx.lineWidth = Math.max(1, r * .07); ctx.strokeStyle = color === 1 ? "#0b1530" : "#e0f2fe"; ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  // [추가 12-17] 🍩 링링돌 — 학생이 그린 도넛 그대로(누끼). 도넛은 흑 · 백 같고, 가운데 구멍 색(흑 = 검정 · 백 = 하양)과 바깥 테두리로 흑 · 백을 알아봐요
  const RING = new Image(); let ringOk = false; RING.onload = () => { ringOk = true; try { window.App && window.App.render && window.App.render(); } catch (e) {} }; RING.src = "img/bx-ring.png?v=3";
  function ringStone(ctx, cx, cy, r, color) {
    if (!ringOk) return; const blk = color === 1; ctx.save(); ctx.shadowColor = "transparent";
    const hole = r * .72, hg = ctx.createRadialGradient(cx - hole * .3, cy - hole * .35, 0, cx, cy, hole);
    if (blk) { hg.addColorStop(0, "#4b5563"); hg.addColorStop(.5, "#1f2937"); hg.addColorStop(1, "#030712"); } else { hg.addColorStop(0, "#ffffff"); hg.addColorStop(.7, "#f1f5f9"); hg.addColorStop(1, "#cbd5e1"); }
    ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, hole, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(RING, cx - r, cy - r, r * 2, r * 2); ctx.restore();
    ctx.lineWidth = Math.max(1.2, r * .09); ctx.strokeStyle = blk ? "#111827" : "#e2e8f0"; ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();   // 흑 · 백 바깥 테두리
    ctx.lineWidth = Math.max(.8, r * .03); ctx.strokeStyle = blk ? "rgba(255,255,255,.35)" : "rgba(71,85,105,.55)"; ctx.beginPath(); ctx.arc(cx, cy, r - r * .09, 0, Math.PI * 2); ctx.stroke();
    const g = ctx.createRadialGradient(cx - r * .35, cy - r * .45, 0, cx - r * .35, cy - r * .45, r * .75); g.addColorStop(0, "rgba(255,255,255,.4)"); g.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();   // 설탕 코팅 반짝
    ctx.restore();
  }
  const full = (id, color) => !!EMPS[id] || (id === "bx_ring" && ringOk) || (id === "xmas" && xOk[color === 1 ? 1 : 2]) || (BX[id] && bxOk[id]) || (BXP[id] && bxpOk[id + (color === 1 ? 1 : 2)]);   // 이 스킨은 돌 대신 그림만 그려요
  function xmasStone(ctx, cx, cy, r, color) {
    const c = color === 1 ? 1 : 2, im = XIMG[c]; if (!xOk[c]) return;
    // [변경 12-14] 크기 · 판정을 기본 바둑돌과 완전히 같게: 루돌프 얼굴 · 눈사람 머리(목도리까지)의 동그라미가 돌 동그라미와 딱 겹쳐요
    //  (맞는 판정은 원래부터 돌 동그라미 그대로예요 · 뿔 · 귀 · 목도리 매듭은 그림 장식이라 판정에 들어가지 않아요)
    const F = XFIT[c], s = 2 * r / F.d, w = im.width * s, h = im.height * s;
    // [변경 12-14] 완전한 동그라미: 돌 동그라미 밖(루돌프 뿔 · 귀, 눈사람 목도리 아래)은 잘라내요 → 보이는 모양 = 판정 동그라미
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = c === 1 ? "#f2c7ab" : "#fcfcfc"; ctx.fill();   // 비는 곳은 그림 바탕색으로
    ctx.save(); ctx.shadowColor = "transparent"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(im, cx - F.x * s, cy - F.y * s, w, h); ctx.restore();
    ctx.save(); ctx.shadowColor = "transparent"; ctx.strokeStyle = "rgba(87,76,70,.92)"; ctx.lineWidth = Math.max(1, r * .08);   // 연필 테두리
    ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  // ===== [추가 12-22] 👑 사황 바둑돌 4종 (랜덤박스 0.03%) — 살아 움직이는 돌 =====
  //  흑 = 어두운 바탕 · 백 = 밝은 바탕 (모양 · 빛은 같아요) · 판정은 기본 돌 동그라미 그대로
  const EMPS = {
    bx_es_dragon: { d: ["#3b0000", "#9b0c16", "#ff3b2f"], w: ["#fff5f0", "#ffc9b8", "#ff7a59"], a: "#ffcf3f", g: "#ff2a2a", fx: "dragon" },
    bx_es_thunder: { d: ["#0d0221", "#3b1180", "#8b5cf6"], w: ["#f8f5ff", "#ddd0ff", "#a78bfa"], a: "#67e8f9", g: "#a78bfa", fx: "thunder" },
    bx_es_frost: { d: ["#031b2e", "#0e4f7a", "#38bdf8"], w: ["#ffffff", "#e0f4ff", "#9ad8ff"], a: "#ffffff", g: "#7dd3fc", fx: "frost" },
    bx_es_abyss: { d: ["#000000", "#1a0333", "#5b21b6"], w: ["#fdf7ff", "#ead5ff", "#c084fc"], a: "#f0abfc", g: "#c026d3", fx: "abyss" } };
  const animated = id => !!EMPS[id];
  function empStone(ctx, cx, cy, r, color, id) {
    const E = EMPS[id], t = (typeof performance !== "undefined" ? performance.now() : 0) / 1000, dk = color === 1, B = dk ? E.d : E.w;
    ctx.save(); ctx.shadowColor = "transparent";
    // 바탕 구슬
    const bg = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r); bg.addColorStop(0, B[2]); bg.addColorStop(.5, B[1]); bg.addColorStop(1, B[0]);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * .97, 0, Math.PI * 2); ctx.clip();
    if (E.fx === "dragon") {   // 🐉 용의 눈: 금빛 홍채 + 세로 동공 · 둘레를 도는 불꽃
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + t * 1.4, fl = .78 + .1 * Math.sin(t * 9 + k * 2.1); const fg = ctx.createRadialGradient(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0, cx + Math.cos(a) * r, cy + Math.sin(a) * r, r * .45);
        fg.addColorStop(0, "rgba(255,210,80,.9)"); fg.addColorStop(.5, "rgba(255,60,20,.55)"); fg.addColorStop(1, "rgba(255,0,0,0)"); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * fl, cy + Math.sin(a) * r * fl, r * .45, 0, Math.PI * 2); ctx.fill(); }
      const ir = r * .5, ig = ctx.createRadialGradient(cx, cy, ir * .1, cx, cy, ir); ig.addColorStop(0, "#fff7c2"); ig.addColorStop(.45, E.a); ig.addColorStop(.85, "#c2410c"); ig.addColorStop(1, "#450a0a");
      ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(cx, cy, ir, ir * .82, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(120,30,0,.55)"; ctx.lineWidth = Math.max(.6, r * .025); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * ir * .3, cy + Math.sin(a) * ir * .3); ctx.lineTo(cx + Math.cos(a) * ir * .95, cy + Math.sin(a) * ir * .8); ctx.stroke(); }
      const sw = ir * (.16 + .06 * Math.sin(t * 2)); ctx.fillStyle = "#0a0000"; ctx.beginPath(); ctx.ellipse(cx, cy, sw, ir * .78, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(cx - ir * .3, cy - ir * .35, ir * .1, 0, Math.PI * 2); ctx.fill();
    } else if (E.fx === "thunder") {   // ⚡ 번개 문양 + 둘레에서 지지직 튀는 번개
      ctx.globalCompositeOperation = "lighter";
      const seed = Math.floor(t * 12); const rnd = k => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
      for (let b = 0; b < 3; b++) { const a0 = rnd(b) * Math.PI * 2; ctx.strokeStyle = b % 2 ? E.a : "#e9d5ff"; ctx.lineWidth = Math.max(.8, r * .05); ctx.shadowColor = E.a; ctx.shadowBlur = r * .3;
        ctx.beginPath(); let x = cx + Math.cos(a0) * r, y = cy + Math.sin(a0) * r; ctx.moveTo(x, y); for (let q = 1; q <= 5; q++) { const f = 1 - q * .14, a = a0 + (rnd(b * 9 + q) - .5) * .9; x = cx + Math.cos(a) * r * f; y = cy + Math.sin(a) * r * f; ctx.lineTo(x, y); } ctx.stroke(); }
      ctx.shadowBlur = r * .35; ctx.shadowColor = E.a; ctx.globalCompositeOperation = "source-over";
      const s = r * .62, pts = [[.15, -1], [-.45, .12], [-.05, .12], [-.2, 1], [.45, -.2], [.05, -.2], [.3, -1]];
      const bgB = ctx.createLinearGradient(cx, cy - s, cx, cy + s); bgB.addColorStop(0, "#ffffff"); bgB.addColorStop(.5, E.a); bgB.addColorStop(1, "#facc15");
      ctx.fillStyle = bgB; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)); ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = dk ? "#1e0b3d" : "#4c1d95"; ctx.lineWidth = Math.max(.6, r * .035); ctx.stroke();
    } else if (E.fx === "frost") {   // ❄️ 얼음 결정: 깎인 면 + 가운데 눈꽃 + 반짝
      ctx.strokeStyle = dk ? "rgba(186,230,253,.35)" : "rgba(14,79,122,.25)"; ctx.lineWidth = Math.max(.5, r * .02);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); }
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * .4); ctx.strokeStyle = dk ? "#e0f2fe" : "#0369a1"; ctx.shadowColor = E.g; ctx.shadowBlur = r * .3; ctx.lineWidth = Math.max(.8, r * .07); ctx.lineCap = "round";
      for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * .62); ctx.moveTo(0, -r * .32); ctx.lineTo(-r * .14, -r * .46); ctx.moveTo(0, -r * .32); ctx.lineTo(r * .14, -r * .46); ctx.moveTo(0, -r * .5); ctx.lineTo(-r * .09, -r * .6); ctx.moveTo(0, -r * .5); ctx.lineTo(r * .09, -r * .6); ctx.stroke(); }
      ctx.restore();
      for (let k = 0; k < 4; k++) { const a = t * .9 + k * 1.7, rr = r * (.55 + .3 * ((k * .37) % 1)), tw = .5 + .5 * Math.sin(t * 5 + k * 2), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr, sz = r * .13 * tw;
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x, y - sz); ctx.lineTo(x + sz * .25, y); ctx.lineTo(x, y + sz); ctx.lineTo(x - sz * .25, y); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x, y + sz * .25); ctx.lineTo(x + sz, y); ctx.lineTo(x, y - sz * .25); ctx.closePath(); ctx.fill(); }
    } else {   // 🌌 심연: 빙글 도는 소용돌이 + 별 + 가운데 블랙홀
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-t * 1.2);
      for (let arm = 0; arm < 3; arm++) { ctx.rotate(Math.PI * 2 / 3); ctx.beginPath(); for (let q = 0; q <= 30; q++) { const f = q / 30, a = f * 4.2, rr = r * (.12 + f * .85); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.strokeStyle = arm === 1 ? E.a : dk ? "#7c3aed" : "#a855f7"; ctx.globalAlpha = .75; ctx.lineWidth = Math.max(.8, r * .09); ctx.shadowColor = E.g; ctx.shadowBlur = r * .3; ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
      for (let k = 0; k < 9; k++) { const a = k * 2.4 + t * .3, rr = r * (.3 + ((k * .53) % .65)), tw = .4 + .6 * Math.abs(Math.sin(t * 3 + k)); ctx.fillStyle = `rgba(255,255,255,${tw})`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, Math.max(.5, r * .035), 0, Math.PI * 2); ctx.fill(); }
      const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * .3); hg.addColorStop(0, "#000"); hg.addColorStop(.7, "#000"); hg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, r * .3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = E.a; ctx.lineWidth = Math.max(.6, r * .03); ctx.shadowColor = E.g; ctx.shadowBlur = r * .25; ctx.beginPath(); ctx.arc(cx, cy, r * .2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    // 황제의 왕관 테두리: 금빛 이중 고리 + 도는 빛 + 작은 보석 4개
    ctx.shadowColor = E.g; ctx.shadowBlur = r * .35; ctx.lineWidth = Math.max(1.2, r * .1);
    const rg = ctx.createConicGradient ? ctx.createConicGradient(t * 2, cx, cy) : null;
    if (rg) { rg.addColorStop(0, E.a); rg.addColorStop(.25, "#ffffff"); rg.addColorStop(.5, E.g); rg.addColorStop(.75, "#ffffff"); rg.addColorStop(1, E.a); ctx.strokeStyle = rg; } else ctx.strokeStyle = E.a;
    ctx.beginPath(); ctx.arc(cx, cy, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = Math.max(.6, r * .03); ctx.strokeStyle = dk ? "rgba(255,255,255,.55)" : "rgba(0,0,0,.4)"; ctx.beginPath(); ctx.arc(cx, cy, r * .86, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + t * .6, x = cx + Math.cos(a) * (r - r * .05), y = cy + Math.sin(a) * (r - r * .05), s = r * .11;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * .7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * .7, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = E.g; ctx.beginPath(); ctx.arc(x, y, s * .35, 0, Math.PI * 2); ctx.fill(); }
    if (!dk) { ctx.lineWidth = Math.max(.8, r * .045); ctx.strokeStyle = "#e2e8f0"; ctx.beginPath(); ctx.arc(cx, cy, r + ctx.lineWidth * .2, 0, Math.PI * 2); ctx.stroke(); }   // 백은 바깥 하얀 테두리
    const hl = ctx.createRadialGradient(cx - r * .35, cy - r * .45, 0, cx - r * .35, cy - r * .45, r * .7); hl.addColorStop(0, "rgba(255,255,255,.35)"); hl.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function draw(ctx, cx, cy, r, color, id) {
    if (EMPS[id]) return empStone(ctx, cx, cy, r, color, id);
    if (id === "xmas") return xmasStone(ctx, cx, cy, r, color);
    if (BX[id]) return bxStone(ctx, cx, cy, r, color, id);
    if (BXP[id]) return bxPairStone(ctx, cx, cy, r, color, id);
    if (id === "bx_ring") return ringStone(ctx, cx, cy, r, color);
    if (id === "tchampr") return tchampRedStone(ctx, cx, cy, r, color);
    if (id === "victory") return victoryStone(ctx, cx, cy, r, color);
    if (id === "victory2") return victory2Stone(ctx, cx, cy, r, color);
    if (id === "tchamp") return tchampStone(ctx, cx, cy, r, color);
    const k = RIM[id]; if (!k || r < 3) return;
    ctx.save();
    if (k.glow) { ctx.shadowColor = k.glow; ctx.shadowBlur = r * 0.45; }
    rim(ctx, cx, cy, r, k.c, k.w);
    ctx.shadowBlur = 0;
    if (id === "gold") wings(ctx, cx, cy, r, k.c, [-1, 1], 0.45);                 // 골드: 양쪽에 아주 작은 날개
    if (id === "platinum" || id === "diamond" || id === "champion") wings(ctx, cx, cy, r, k.c);
    if (id === "master" || id === "challenger" || id === "champion") crown(ctx, cx, cy, r, id);
    // 테두리 안쪽 가는 빛줄
    ctx.strokeStyle = color === 1 ? "#ffffff33" : "#ffffff99"; ctx.lineWidth = Math.max(0.6, r * 0.035);
    ctx.beginPath(); ctx.arc(cx, cy, r * (1 - k.w) - 0.5, Math.PI * 1.05, Math.PI * 1.65); ctx.stroke();
    ctx.restore();
  }
  // ===== [추가] 승리의 스킨 (시즌을 다이아 이상으로 마친 학생) — 보라·파랑·금 =====
  const V = { gold: ["#fff3c4", "#f2c94c", "#b8860b", "#ffe9a0"], deep: "#160f3d", mid: "#3a2a9c", blue: "#2f6bff", violet: "#8b5cf6" };
  function goldGrad(ctx, x0, y0, x1, y1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); V.gold.forEach((c, i) => g.addColorStop(i / 3, c)); return g; }
  // [수정] 승리의 바둑돌: 돌 전체를 다시 칠해요 (흑 = 깊은 보라·파랑 밤하늘, 백 = 연보라 진주)
  //  + 빛나는 금 테두리 + 금빛 월계관(양쪽 잎 5장씩) + 위쪽 작은 금별 + 반짝이 2개
  //  (챔피언 바둑돌보다는 한 단계 덜 화려하게: 가운데 큰 장식 없음, 후광 약하게)
  function victoryStone(ctx, cx, cy, r, color) {
    ctx.save();
    // [수정] 흑돌 = 칠흑 흑요석 + 검은 아우라 / 백돌 = 하얀 진주 (둘 다 승리의 바둑돌이어도 한눈에 구분돼요)
    if (color === 1 && r >= 3) {
      // 검은 아우라: 돌 바깥으로 번지는 어두운 보랏빛 연기 + 불꽃처럼 솟는 검은 결 8갈래
      const ag = ctx.createRadialGradient(cx, cy, r * .85, cx, cy, r * 1.45);
      ag.addColorStop(0, "rgba(20,0,35,.85)"); ag.addColorStop(.45, "rgba(60,10,90,.45)"); ag.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.2, bx = cx + Math.cos(a) * r * .95, by = cy + Math.sin(a) * r * .95;
        const tx = cx + Math.cos(a + 0.28) * r * 1.38, ty = cy + Math.sin(a + 0.28) * r * 1.38;
        const fg = ctx.createLinearGradient(bx, by, tx, ty); fg.addColorStop(0, "rgba(10,0,20,.95)"); fg.addColorStop(.6, "rgba(90,30,140,.55)"); fg.addColorStop(1, "rgba(150,80,255,0)");
        ctx.fillStyle = fg; ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - .22) * r * .95, cy + Math.sin(a - .22) * r * .95);
        ctx.quadraticCurveTo(cx + Math.cos(a + .05) * r * 1.25, cy + Math.sin(a + .05) * r * 1.25, tx, ty);
        ctx.quadraticCurveTo(cx + Math.cos(a + .3) * r * 1.1, cy + Math.sin(a + .3) * r * 1.1, cx + Math.cos(a + .22) * r * .95, cy + Math.sin(a + .22) * r * .95);
        ctx.closePath(); ctx.fill();
      }
    }
    if (color === 2 && r >= 3) {
      // [추가] 백돌: 푸른 빛 후광
      const bg = ctx.createRadialGradient(cx, cy, r * .85, cx, cy, r * 1.4);
      bg.addColorStop(0, "rgba(80,170,255,.75)"); bg.addColorStop(.5, "rgba(120,200,255,.35)"); bg.addColorStop(1, "rgba(160,220,255,0)");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    const g = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r);
    if (color === 1) { g.addColorStop(0, "#5a5566"); g.addColorStop(.28, "#1c1a24"); g.addColorStop(.7, "#08070c"); g.addColorStop(1, "#000000"); }
    else { g.addColorStop(0, "#ffffff"); g.addColorStop(.55, "#f7fbff"); g.addColorStop(.85, "#dcecff"); g.addColorStop(1, "#a9cdf5"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    if (r < 3) { ctx.restore(); return; }
    // 흑돌: 안쪽에 어두운 보랏빛 소용돌이 + 작은 별빛
    if (color === 1) {
      const mg = ctx.createRadialGradient(cx + r * .1, cy + r * .15, 0, cx, cy, r * .85);
      mg.addColorStop(0, "rgba(120,50,200,.35)"); mg.addColorStop(.6, "rgba(60,20,110,.15)"); mg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(cx, cy, r * .9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(220,200,255,.75)";
      [[.28, .3, .03], [-.2, .42, .025], [.45, -.05, .025]].forEach(([dx, dy, rr]) => { ctx.beginPath(); ctx.arc(cx + dx * r, cy + dy * r, Math.max(.5, rr * r), 0, Math.PI * 2); ctx.fill(); });
    }
    // 빛나는 금 테두리 (두 겹)
    ctx.strokeStyle = goldGrad(ctx, cx - r, cy - r, cx + r, cy + r); ctx.lineWidth = Math.max(1.2, r * .14);
    ctx.shadowColor = color === 2 ? "#4aa8ff" : "#ffd76a"; ctx.shadowBlur = r * (color === 2 ? .6 : .45);
    ctx.beginPath(); ctx.arc(cx, cy, r * .93, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = color === 1 ? "#9b5cff" : "#3b9bff"; ctx.lineWidth = Math.max(.6, r * .04);
    ctx.beginPath(); ctx.arc(cx, cy, r * .8, 0, Math.PI * 2); ctx.stroke();
    // 금빛 월계관: 아래에서 위로 올라가는 잎 5장씩 (양쪽)
    const lr = r * .66;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const a = Math.PI / 2 + side * (0.35 + k * 0.42), px = cx + Math.cos(a) * lr, py = cy + Math.sin(a) * lr;
        const rot = a + side * Math.PI / 2 * 0.85;
        ctx.save(); ctx.translate(px, py); ctx.rotate(rot);
        const lg = ctx.createLinearGradient(-r * .12, 0, r * .12, 0); lg.addColorStop(0, "#fff3c4"); lg.addColorStop(.5, "#f2c94c"); lg.addColorStop(1, "#b8860b");
        ctx.fillStyle = lg; ctx.beginPath(); ctx.ellipse(0, 0, r * .12, r * .05, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    // 위쪽 작은 금별
    const sg = ctx.createLinearGradient(cx, cy - r * .78, cx, cy - r * .42); sg.addColorStop(0, "#fff6c4"); sg.addColorStop(1, "#e0a800");
    ctx.fillStyle = sg; ctx.shadowColor = "rgba(255,215,106,.9)"; ctx.shadowBlur = r * .2;
    star(ctx, cx, cy - r * .58, r * .17, r * .07, 5); ctx.fill(); ctx.shadowBlur = 0;
    // 반짝이 2개 + 반사광
    ctx.fillStyle = "#fff6d0";
    star(ctx, cx - r * .34, cy - r * .2, r * .13, r * .04, 4); ctx.fill();
    star(ctx, cx + r * .3, cy + r * .26, r * .08, r * .028, 4); ctx.fill();
    ctx.fillStyle = color === 1 ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.6)";
    ctx.beginPath(); ctx.ellipse(cx - r * .28, cy - r * .42, r * .22, r * .09, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 바둑판 바탕 (오목·알까기 공통): 밤하늘 보라·파랑 + 가운데 빛
  function victoryBoardBg(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#7d70d2"); g.addColorStop(.5, "#6a7fd8"); g.addColorStop(1, "#6250b8");
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    const rg = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * .7);
    rg.addColorStop(0, "rgba(255,255,255,.22)"); rg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
    // 금빛 가장자리
    ctx.strokeStyle = goldGrad(ctx, x, y, x + w, y + h); ctx.lineWidth = Math.max(2, w * .012);
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  }
  const VICTORY = { line: "rgba(255,246,220,.55)", star: "#ffc928", label: "#ffc928", sqDark: ["#6f62c8", "#5a4db3"], sqLight: ["#efeaff", "#d9d1f7"], frame: ["#6658c2", "#4e42a6", "#30287c"] };
  const skinOf = tierId => SKINS.includes(tierId) ? tierId : null;

  // ===== [추가] 시즌 0 한정판 승리의 스킨: 짙은 남색 + 흑백 용 그림이 은은하게 =====
  const S0IMG = new Image(); let s0ok = false;
  S0IMG.onload = () => { s0ok = true; try { window.App && window.App.render && window.App.render(); } catch (e) {} };
  S0IMG.src = "img/s0-dragon.jpg?v=1";
  function s0Dragon(ctx, x, y, w, h, alpha) {
    if (!s0ok) return;
    const iw = S0IMG.width, ih = S0IMG.height, sc = Math.max(w / iw, h / ih), dw = iw * sc, dh = ih * sc;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.globalAlpha = alpha; ctx.globalCompositeOperation = "screen";
    ctx.drawImage(S0IMG, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  }
  function s0BoardBg(ctx, x, y, w, h) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, "#2a1f7a"); g.addColorStop(.5, "#1b2a8a"); g.addColorStop(1, "#160f3d");
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    s0Dragon(ctx, x, y, w, h, .3);
    const rg = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * .7);
    rg.addColorStop(0, "rgba(139,92,246,.22)"); rg.addColorStop(1, "rgba(139,92,246,0)");
    ctx.fillStyle = rg; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = goldGrad(ctx, x, y, x + w, y + h); ctx.lineWidth = Math.max(2, w * .012);
    ctx.strokeRect(x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth);
  }
  // ===== [추가] ❄️ 「전교회장 에디션」 알까기 판 (선생님 지급): 얼음빛 겨울 하늘 + 오로라 + 눈송이,
  //        가운데에 눈사람 그림이 은은하게, 테두리는 눈사람 모자처럼 주황 · 흰 줄무늬 + 금빛 · 하늘빛 ===
  const PRESIMG = new Image(); let presOk = false;
  PRESIMG.onload = () => { presOk = true; presCache.k = ""; try { window.App && window.App.render && window.App.render(); } catch (e) {} };
  PRESIMG.src = "img/snowman-gayeon.jpg?v=1";
  const presCache = { k: "", cv: null };
  function presFlake(c, x, y, r, a) {
    c.save(); c.translate(x, y); c.rotate(a); c.lineCap = "round";
    for (let k = 0; k < 6; k++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(0, -r * .55); c.lineTo(-r * .22, -r * .75); c.moveTo(0, -r * .55); c.lineTo(r * .22, -r * .75); c.stroke(); }
    c.restore();
  }
  function presPaint(c, w, h) {
    // 하늘빛 얼음 바탕
    const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#dff3ff"); g.addColorStop(.45, "#f7fbff"); g.addColorStop(1, "#d6e6ff");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // 오로라 (분홍 · 보라 · 하늘)
    [[.2, .18, "rgba(244,114,182,.22)"], [.8, .25, "rgba(167,139,250,.22)"], [.5, .85, "rgba(56,189,248,.2)"], [.12, .78, "rgba(250,204,21,.14)"]].forEach(([px, py, col]) => {
      const rg = c.createRadialGradient(px * w, py * h, 0, px * w, py * h, w * .55); rg.addColorStop(0, col); rg.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = rg; c.fillRect(0, 0, w, h); });
    // 눈사람 그림 (흰 바탕은 사라지고 선만 은은하게)
    if (presOk) {
      const iw = PRESIMG.width, ih = PRESIMG.height, sc = Math.min(w * .86 / iw, h * .9 / ih), dw = iw * sc, dh = ih * sc;
      c.save(); c.globalAlpha = .26; c.globalCompositeOperation = "multiply"; c.drawImage(PRESIMG, (w - dw) / 2, (h - dh) / 2, dw, dh); c.restore();
    }
    // 눈송이 (늘 같은 자리)
    let sd = 7; const rnd = () => (sd = (sd * 9301 + 49297) % 233280) / 233280;
    c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = Math.max(1, w * .0035);
    c.shadowColor = "rgba(59,130,246,.55)"; c.shadowBlur = w * .008;
    for (let i = 0; i < 34; i++) presFlake(c, rnd() * w, rnd() * h, w * (.01 + rnd() * .022), rnd() * 3);
    c.shadowBlur = 0;
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(255,255,255,${.5 + rnd() * .5})`; c.beginPath(); c.arc(rnd() * w, rnd() * h, w * (.002 + rnd() * .004), 0, 7); c.fill(); }
    // 테두리: 하늘빛 바깥선 → 주황 · 흰 사탕 줄무늬 → 금빛 안쪽선
    const bw = Math.max(6, w * .034);
    c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(bw, bw, w - 2 * bw, h - 2 * bw); c.clip("evenodd");
    c.fillStyle = "#fff"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#f2643a"; c.lineWidth = bw * .55;
    for (let t = -h; t < w + h; t += bw * 1.4) { c.beginPath(); c.moveTo(t, 0); c.lineTo(t + h, h); c.stroke(); }
    c.restore();
    c.lineWidth = Math.max(2, w * .008); c.strokeStyle = "#38bdf8"; c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth);
    c.strokeStyle = goldGrad(c, 0, 0, w, h); c.lineWidth = Math.max(2, w * .009); c.strokeRect(bw + c.lineWidth / 2, bw + c.lineWidth / 2, w - 2 * bw - c.lineWidth, h - 2 * bw - c.lineWidth);
    // 네 귀퉁이 보석 (하늘빛 눈 결정)
    [[bw / 2, bw / 2], [w - bw / 2, bw / 2], [bw / 2, h - bw / 2], [w - bw / 2, h - bw / 2]].forEach(([x, y]) => {
      const rg = c.createRadialGradient(x - bw * .15, y - bw * .15, 0, x, y, bw * .8); rg.addColorStop(0, "#fff"); rg.addColorStop(.5, "#7dd3fc"); rg.addColorStop(1, "#1d4ed8");
      c.fillStyle = rg; c.beginPath(); for (let k = 0; k < 8; k++) { const an = k * Math.PI / 4, rr = k % 2 ? bw * .38 : bw * .82; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.closePath(); c.fill();
      c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 1; c.stroke(); });
    // 위쪽 금빛 리본 글씨
    c.font = `900 ${Math.round(bw * .62)}px system-ui, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
    const tw = c.measureText("❄ 전교회장 에디션 ❄").width + bw * 1.2, tx = w / 2, ty = bw / 2;
    c.fillStyle = "#1e3a8a"; c.beginPath(); c.roundRect ? c.roundRect(tx - tw / 2, ty - bw * .44, tw, bw * .88, bw * .44) : c.rect(tx - tw / 2, ty - bw * .44, tw, bw * .88); c.fill();
    c.strokeStyle = goldGrad(c, tx - tw / 2, 0, tx + tw / 2, 0); c.lineWidth = Math.max(1.5, bw * .08); c.stroke();
    c.fillStyle = "#fde68a"; c.fillText("❄ 전교회장 에디션 ❄", tx, ty + 1);
  }
  function presBoardBg(ctx, x, y, w, h) {
    const k = Math.round(w) + "x" + Math.round(h) + (presOk ? "i" : "");
    if (presCache.k !== k) { const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w)); cv.height = Math.max(1, Math.round(h)); presPaint(cv.getContext("2d"), cv.width, cv.height); presCache.k = k; presCache.cv = cv; }
    ctx.drawImage(presCache.cv, x, y, w, h);
    // 반짝이는 빛 (매번 조금씩 움직여요)
    const t = (typeof performance !== "undefined" ? performance.now() : 0) / 1000, sx = x + ((t * .18) % 1.6 - .3) * w;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const sg = ctx.createLinearGradient(sx - w * .2, y, sx + w * .2, y + h); sg.addColorStop(0, "rgba(255,255,255,0)"); sg.addColorStop(.5, "rgba(255,255,255,.22)"); sg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = sg; ctx.fillRect(x, y, w, h); ctx.restore();
  }
  const THEMES = {
    victory: Object.assign({ bg: victoryBoardBg }, VICTORY),
    pres: { bg: presBoardBg, line: "rgba(30,64,175,.42)", star: "#f2643a", label: "#1e3a8a", sqDark: ["#93c5fd", "#60a5fa"], sqLight: ["#f0f9ff", "#dbeafe"], frame: ["#38bdf8", "#1d4ed8", "#1e3a8a"] },
    s0: { bg: s0BoardBg, overlay: (ctx, x, y, w, h) => s0Dragon(ctx, x, y, w, h, .26),
          line: "rgba(255,214,120,.62)", star: "#ffd76a", label: "#ffd76a",
          sqDark: ["#3b2fa0", "#241c6e"], sqLight: ["#cfc6f2", "#a99fdc"], frame: ["#3a2a9c", "#1d1563", "#0b0827"] }
  };
  const theme = id => THEMES[id] || null;

  // ===== [추가] 시즌 2 승리의 바둑돌: 「오로라」 (시즌 1의 보라·금 월계관과 다르게 — 은빛 + 오로라 물결 + 별자리 + 가운데 은빛 나침반 별)
  //  흑 = 깊은 남색 밤하늘에 초록·청록·분홍 오로라 띠 + 청록 후광 / 백 = 무지갯빛 자개(진주층) + 분홍·하늘 후광
  function silverGrad(ctx, x0, y0, x1, y1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); ["#ffffff", "#c9d3df", "#8a97a8", "#eef3f8"].forEach((c, i) => g.addColorStop(i / 3, c)); return g; }
  function victory2Stone(ctx, cx, cy, r, color) {
    ctx.save();
    const dark = color === 1;
    if (r >= 3) {   // 후광
      const hg = ctx.createRadialGradient(cx, cy, r * .85, cx, cy, r * 1.42);
      if (dark) { hg.addColorStop(0, "rgba(40,230,190,.7)"); hg.addColorStop(.5, "rgba(90,120,255,.32)"); hg.addColorStop(1, "rgba(160,80,255,0)"); }
      else { hg.addColorStop(0, "rgba(255,150,220,.6)"); hg.addColorStop(.5, "rgba(140,200,255,.3)"); hg.addColorStop(1, "rgba(200,255,240,0)"); }
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(cx, cy, r * 1.42, 0, Math.PI * 2); ctx.fill();
    }
    const g = ctx.createRadialGradient(cx - r * .35, cy - r * .4, r * .05, cx, cy, r);
    if (dark) { g.addColorStop(0, "#3c5a8a"); g.addColorStop(.35, "#0f1e44"); g.addColorStop(.75, "#060b1f"); g.addColorStop(1, "#02040c"); }
    else { g.addColorStop(0, "#ffffff"); g.addColorStop(.5, "#f5f9ff"); g.addColorStop(.85, "#e3ecf7"); g.addColorStop(1, "#c4d2e6"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    if (r < 3) { ctx.restore(); return; }
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r * .97, 0, Math.PI * 2); ctx.clip();
    if (dark) {
      // 오로라 띠 3줄 (초록 → 청록 → 분홍)
      [["rgba(60,255,170,", -.18, .5], ["rgba(40,220,255,", .02, .42], ["rgba(255,90,210,", .2, .32]].forEach(([c, off, a]) => {
        ctx.beginPath();
        ctx.moveTo(cx - r, cy + r * off);
        ctx.bezierCurveTo(cx - r * .45, cy + r * (off - .38), cx + r * .2, cy + r * (off + .3), cx + r, cy + r * (off - .22));
        ctx.lineTo(cx + r, cy + r * (off - .05));
        ctx.bezierCurveTo(cx + r * .2, cy + r * (off + .46), cx - r * .45, cy + r * (off - .2), cx - r, cy + r * (off + .16));
        ctx.closePath();
        const lg = ctx.createLinearGradient(cx - r, 0, cx + r, 0); lg.addColorStop(0, c + "0)"); lg.addColorStop(.5, c + a + ")"); lg.addColorStop(1, c + "0)");
        ctx.fillStyle = lg; ctx.fill();
      });
      // 별자리 (점 4개 + 가는 선)
      const pts = [[-.5, -.38], [-.22, -.52], [.12, -.4], [.42, -.55]];
      ctx.strokeStyle = "rgba(210,230,255,.55)"; ctx.lineWidth = Math.max(.4, r * .018);
      ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(cx + x * r, cy + y * r) : ctx.moveTo(cx + x * r, cy + y * r)); ctx.stroke();
      ctx.fillStyle = "#eaf4ff"; pts.forEach(([x, y]) => { ctx.beginPath(); ctx.arc(cx + x * r, cy + y * r, Math.max(.5, r * .035), 0, Math.PI * 2); ctx.fill(); });
    } else {
      // 무지갯빛 자개 결 (분홍 · 하늘 · 민트가 비스듬히)
      const ig = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      ig.addColorStop(0, "rgba(255,170,220,.35)"); ig.addColorStop(.3, "rgba(160,210,255,.3)"); ig.addColorStop(.55, "rgba(170,255,220,.3)"); ig.addColorStop(.8, "rgba(255,220,160,.25)"); ig.addColorStop(1, "rgba(200,170,255,.3)");
      ctx.fillStyle = ig; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(.4, r * .02);
      for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(cx + r * .9, cy + r * .9, r * (1.1 + k * .22), Math.PI * 1.05, Math.PI * 1.45); ctx.stroke(); }
    }
    ctx.restore();
    // 은빛 테두리 (두 겹, 후광)
    ctx.strokeStyle = silverGrad(ctx, cx - r, cy - r, cx + r, cy + r); ctx.lineWidth = Math.max(1.2, r * .13);
    ctx.shadowColor = dark ? "#3cffd0" : "#ff9ade"; ctx.shadowBlur = r * .55;
    ctx.beginPath(); ctx.arc(cx, cy, r * .93, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.strokeStyle = dark ? "rgba(60,255,200,.85)" : "rgba(255,120,200,.8)"; ctx.lineWidth = Math.max(.6, r * .035);
    ctx.setLineDash([r * .12, r * .08]); ctx.beginPath(); ctx.arc(cx, cy, r * .79, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    // 가운데 은빛 나침반 별 (8갈래) + 보석 점
    ctx.fillStyle = silverGrad(ctx, cx - r * .3, cy - r * .3, cx + r * .3, cy + r * .3);
    ctx.shadowColor = dark ? "rgba(120,255,220,.9)" : "rgba(255,160,220,.9)"; ctx.shadowBlur = r * .25;
    star(ctx, cx, cy + r * .08, r * .34, r * .07, 4); ctx.fill();
    star(ctx, cx, cy + r * .08, r * .2, r * .06, 4, -Math.PI / 4); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = dark ? "#3cffd0" : "#ff5fbf"; ctx.beginPath(); ctx.arc(cx, cy + r * .08, Math.max(.6, r * .055), 0, Math.PI * 2); ctx.fill();
    // 반사광
    ctx.fillStyle = dark ? "rgba(255,255,255,.18)" : "rgba(255,255,255,.65)";
    ctx.beginPath(); ctx.ellipse(cx - r * .3, cy - r * .55, r * .2, r * .07, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  window.StoneSkin = { animated, xmasStone, full, draw, skinOf, SKINS, NAME, victoryStone, victory2Stone, victoryBoardBg, goldGrad, VICTORY, theme, s0BoardBg, s0Dragon, presBoardBg };
})();
