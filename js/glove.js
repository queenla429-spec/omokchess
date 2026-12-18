/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== [추가 12-15] 🧤 카트 전용 장갑 티어 =====
   500 흰 장갑 → 550 노란 → 600 초록 → 700 빨간 → 900 검정 → 1100 무지개
   → 1200 노란 별 → 1300 초록 별 → 1400 파란 별 → 1500 빨간 별 → 1700 검정 별 → 2000 무지개 별
   한 장갑 안에서는 점수를 3등분해서 손가락 3개 → 2개 → 1개 (1개가 가장 높아요). 그림은 캔버스로 직접 그려요. */
(function () {
  const T = window.T || (s => s);
  const TIERS = [
    { id: "white", name: "흰 장갑", min: 500, c: ["#ffffff", "#d6d9e0"] },
    { id: "yellow", name: "노란 장갑", min: 550, c: ["#ffd93b", "#e0a400"] },
    { id: "green", name: "초록 장갑", min: 600, c: ["#3ccf4e", "#1d8f35"] },
    { id: "red", name: "빨간 장갑", min: 700, c: ["#ff4b4b", "#c01818"] },
    { id: "black", name: "검정 장갑", min: 900, c: ["#4b4f58", "#1c1e24"] },
    { id: "rainbow", name: "무지개 장갑", min: 1100, rb: true },
    { id: "s_yellow", name: "노란 별 장갑", min: 1200, c: ["#ffd93b", "#e0a400"], star: true },
    { id: "s_green", name: "초록 별 장갑", min: 1300, c: ["#3ccf4e", "#1d8f35"], star: true },
    { id: "s_blue", name: "파란 별 장갑", min: 1400, c: ["#3b9bff", "#1559c4"], star: true },
    { id: "s_red", name: "빨간 별 장갑", min: 1500, c: ["#ff4b4b", "#c01818"], star: true },
    { id: "s_black", name: "검정 별 장갑", min: 1700, c: ["#4b4f58", "#1c1e24"], star: true },
    { id: "s_rainbow", name: "무지개 별 장갑", min: 2000, rb: true, star: true },
    { id: "champion", name: "챔피언 장갑", min: Infinity, gold: true, champ: true }   // [추가 12-15] 👑 반 1등 + 무지개 별 장갑 이상 (점수로는 안 나와요)
  ];
  const LAST = TIERS.length - 2;   // 점수로 오르는 마지막 장갑 (무지개 별)
  const TOP_SPAN = 300;   // 마지막 장갑(2000점~)은 300점을 3등분 (2000 · 2100 · 2200)
  function idxOf(score) { let i = 0; TIERS.forEach((t, k) => { if (k <= LAST && score >= t.min) i = k; }); return i; }
  function span(i) { return i < LAST ? TIERS[i + 1].min - TIERS[i].min : TOP_SPAN; }
  function tierOf(score) {
    score = Number(score) || 0;
    const gi = idxOf(score), t = TIERS[gi], sp = span(gi), third = sp / 3;
    const step = Math.max(0, Math.min(2, Math.floor((Math.max(score, t.min) - t.min) / third)));
    const f = 3 - step;   // [변경 12-15] 손가락 수 (3 → 2(브이) → 1)
    const stepMin = Math.round(t.min + third * step), nextMin = step < 2 ? Math.round(t.min + third * (step + 1)) : (gi < LAST ? TIERS[gi + 1].min : null);
    return { gi, f, id: t.id, name: T(t.name), min: t.min, stepMin, nextMin, nextGlove: gi < LAST ? T(TIERS[gi + 1].name) : null, nextGloveMin: gi < LAST ? TIERS[gi + 1].min : null, top: gi === LAST && step === 2 };
  }
  function champ() { const gi = TIERS.length - 1; return { gi, f: 0, id: "champion", name: T(TIERS[gi].name), champ: true, min: TIERS[LAST].min, stepMin: 0, nextMin: null, nextGlove: null }; }
  // ---- 그림 ----
  const INK = "#26201b";
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function fillOf(c, t, x0, x1) {
    if (t.gold) { const g = c.createLinearGradient(x0, 0, x1, 30); g.addColorStop(0, "#fff6c2"); g.addColorStop(.35, "#ffd23f"); g.addColorStop(.7, "#f0a500"); g.addColorStop(1, "#b86e00"); return g; }
    if (t.rb) { const g = c.createLinearGradient(x0, 0, x1, 0); ["#ff4040", "#ff9a1f", "#ffe03a", "#3fd45a", "#3b9bff", "#8b5cf6"].forEach((col, k, a) => g.addColorStop(k / (a.length - 1), col)); return g; }
    const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, t.c[0]); g.addColorStop(.62, t.c[0]); g.addColorStop(1, t.c[1]); return g;
  }
  function star(c, x, y, r) {
    c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr2 = k % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } c.closePath();
  }
  function draw(c, gi, f, S) {   // S = 그림 크기(px). 100×100 기준으로 그려요
    const t = TIERS[gi] || TIERS[0]; c.save(); c.scale(S / 100, S / 100); c.lineJoin = "round"; c.lineCap = "round";
    const fill = fillOf(c, t, 18, 82), lw = 4.2, dark = t.id === "black" || t.id === "s_black"; if (t.champ) f = 3;
    const ol = () => { c.strokeStyle = INK; c.lineWidth = lw; c.stroke(); };
    // [변경 12-15] 엄지 없이 · 3개 = 검지·중지·약지 / 2개 = 검지·중지 브이(김치~) / 1개 = 검지
    const xs = [36, 48, 60, 71], H0 = [10, 6, 10, 20];
    const up = f >= 3 ? [0, 1, 2] : f === 2 ? [0, 1] : [0], rot = [0, 0, 0];   // [변경 12-15] 2개도 붙여서 (벌리지 않아요)
    const finger = (k, j, hl) => { const x = xs[k], top = H0[k]; c.save(); c.translate(x, 46); c.rotate(rot[j] || 0); rr(c, -6.2, top - 46, 12.4, 50 - top, 6.2);
      if (hl) { c.strokeStyle = dark ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.75)"; c.lineWidth = 3; c.beginPath(); c.moveTo(-2.6, top - 40); c.lineTo(-2.6, top - 31); c.stroke(); } else { c.fillStyle = fill; c.fill(); ol(); } c.restore(); };
    up.forEach((k, j) => finger(k, j, false));
    // 손등
    c.beginPath(); c.moveTo(26, 44); c.quadraticCurveTo(26, 36, 34, 36); c.lineTo(72, 36); c.quadraticCurveTo(80, 36, 80, 46); c.lineTo(78, 76); c.quadraticCurveTo(77, 82, 70, 82); c.lineTo(32, 82); c.quadraticCurveTo(25, 82, 24, 74); c.closePath();
    c.fillStyle = fill; c.fill(); ol();
    // 접은 손가락 (손등 위쪽 마디)
    for (let k = 0; k < 4; k++) { if (up.includes(k)) continue; const x = xs[k]; c.beginPath(); c.arc(x, 40, 6.2, Math.PI * 1.02, Math.PI * 1.98); c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = lw * .8; c.stroke(); c.beginPath(); c.moveTo(x - 5, 44.5); c.lineTo(x + 5, 44.5); c.strokeStyle = "rgba(38,32,27,.45)"; c.lineWidth = 2.4; c.stroke(); }
    // 반짝 하이라이트
    c.strokeStyle = dark ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.75)"; c.lineWidth = 3; c.beginPath(); c.moveTo(31, 50); c.quadraticCurveTo(31, 44, 36, 43); c.stroke();
    up.forEach((k, j) => finger(k, j, true));
    // 별
    if (t.star) { star(c, 52, 61, 13.5); c.fillStyle = "#ffffff"; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.4; c.stroke(); star(c, 52, 61, 7); c.fillStyle = "rgba(255,230,120,.55)"; c.fill(); }
    if (t.champ) {   // 👑 챔피언: 손등에 왕관 · 반짝이
      c.beginPath(); c.moveTo(36, 70); c.lineTo(36, 55); c.lineTo(43, 62); c.lineTo(52, 50); c.lineTo(61, 62); c.lineTo(68, 55); c.lineTo(68, 70); c.closePath();
      c.fillStyle = "#ffffff"; c.fill(); c.strokeStyle = INK; c.lineWidth = 3.2; c.stroke();
      c.fillStyle = "#ef4444"; c.beginPath(); c.arc(52, 64, 3.2, 0, 7); c.fill(); c.fillStyle = "#3b82f6"; c.beginPath(); c.arc(42.5, 66, 2.3, 0, 7); c.fill(); c.beginPath(); c.arc(61.5, 66, 2.3, 0, 7); c.fill();
      c.fillStyle = "#fff"; for (const [sx, sy, r] of [[84, 22, 5], [16, 30, 4], [88, 60, 3.5]]) { star(c, sx, sy, r); c.fill(); c.strokeStyle = "#b86e00"; c.lineWidth = 1.2; c.stroke(); }
    }
    // 손목 밴드
    rr(c, 29, 79, 44, 15, 5); c.fillStyle = t.champ ? "#7c2d12" : t.rb ? "#f8fafc" : dark ? "#2b2f36" : t.id === "white" ? "#e5e7eb" : t.c[1]; c.fill(); ol();
    c.strokeStyle = t.champ ? "#ffd23f" : t.rb ? "#8b5cf6" : dark ? "#6b7280" : "rgba(255,255,255,.55)"; c.lineWidth = 2.4; c.beginPath(); c.moveTo(33, 86.5); c.lineTo(69, 86.5); c.stroke();
    c.restore();
  }
  const cache = {};
  function url(gi, f, S = 96) {
    const key = gi + ":" + f + ":" + S; if (cache[key]) return cache[key];
    const cv = document.createElement("canvas"); cv.width = cv.height = S; draw(cv.getContext("2d"), gi, f, S);
    return (cache[key] = cv.toDataURL("image/png"));
  }
  function svg(gi, f, cls = "emb") { return `<svg class="${cls} glove-emb" viewBox="0 0 48 48" aria-hidden="true"><image href="${url(gi, f)}" x="0" y="0" width="48" height="48"/></svg>`; }
  window.Glove = { TIERS, LAST, tierOf, champ, draw, url, svg, span, START: 500 };
})();
