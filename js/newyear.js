/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
// [추가 12-29] 🎆 HAPPY NEW YEAR 테마 (크리스마스 테마를 대신해요)
//  - 밤하늘 불꽃놀이: 로비 · 고르기 화면 위로 금빛 · 분홍 · 하늘색 불꽃이 터져요 (경기 화면 · 숨긴 창에서는 멈춰요 · 초당 24장)
//  - 위쪽 막대 아래 「✦ HAPPY NEW YEAR 2027 ✦」 띠 · 게임 중 가끔 나오는 🧧 새해 복주머니(누르면 포인트)
//  - 왼쪽 아래 🎆 버튼으로 이 기기에서 켜고 끌 수 있어요 (기본: 켜짐)
(function () {
  "use strict";
  const KEY = "arena_ny_off";
  let off = false; try { off = localStorage.getItem(KEY) === "1"; } catch (e) {}
  const COLS = [["#fde68a", "#f59e0b"], ["#f9a8d4", "#ec4899"], ["#a5f3fc", "#06b6d4"], ["#ddd6fe", "#8b5cf6"], ["#ffffff", "#facc15"]];
  const inGame = () => { const g = document.getElementById("view-game"); return !!(g && !g.classList.contains("hidden")); };
  // 🧧 복주머니 그림 (선물 이벤트용)
  function pouch() {
    const c = document.createElement("canvas"); c.width = 160; c.height = 160; const g = c.getContext("2d");
    g.fillStyle = "#b91c1c"; g.beginPath(); g.moveTo(80, 52); g.bezierCurveTo(20, 60, 18, 150, 80, 150); g.bezierCurveTo(142, 150, 140, 60, 80, 52); g.fill();
    const gr = g.createLinearGradient(30, 60, 130, 150); gr.addColorStop(0, "#ef4444"); gr.addColorStop(1, "#991b1b"); g.fillStyle = gr; g.beginPath(); g.moveTo(80, 56); g.bezierCurveTo(26, 64, 24, 146, 80, 146); g.bezierCurveTo(136, 146, 134, 64, 80, 56); g.fill();
    g.fillStyle = "#b91c1c"; g.beginPath(); g.moveTo(56, 58); g.quadraticCurveTo(80, 20, 104, 58); g.quadraticCurveTo(80, 44, 56, 58); g.fill();   // 주름 입구
    g.strokeStyle = "#facc15"; g.lineWidth = 7; g.beginPath(); g.moveTo(52, 60); g.quadraticCurveTo(80, 70, 108, 60); g.stroke();   // 금빛 끈
    g.fillStyle = "#facc15"; g.beginPath(); g.arc(80, 64, 7, 0, 7); g.fill();
    g.strokeStyle = "#facc15"; g.lineWidth = 3; g.beginPath(); g.moveTo(76, 70); g.lineTo(66, 92); g.moveTo(84, 70); g.lineTo(94, 92); g.stroke();
    g.fillStyle = "#fde68a"; g.beginPath(); g.arc(80, 112, 24, 0, 7); g.fill(); g.fillStyle = "#b91c1c"; g.font = "900 28px 'Pretendard Variable', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("복", 80, 113);
    return c.toDataURL("image/png");
  }
  // ---- 불꽃놀이 ----
  let cv = null, ctx = null, raf = 0, last = 0, nextBurst = 0, P = [], R = [];
  const SC = .5;   // 반 크기 캔버스를 늘려서 그려요 (가볍게)
  function resize() { if (!cv) return; cv.width = Math.ceil(innerWidth * SC); cv.height = Math.ceil(innerHeight * SC); }
  function launch(w, h) { const c = COLS[Math.floor(Math.random() * COLS.length)]; R.push({ x: w * (.12 + Math.random() * .76), y: h + 4, vy: -(h * (.9 + Math.random() * .35)), ty: h * (.12 + Math.random() * .3), c }); }
  function burst(x, y, c) {
    const n = 46 + Math.floor(Math.random() * 20), sp = 70 + Math.random() * 50, ring = Math.random() < .35;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * .1, v = sp * (ring ? 1 : .35 + Math.random() * .75); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: .55 + Math.random() * .35, c: Math.random() < .5 ? c[0] : c[1] }); }
    if (P.length > 700) P.splice(0, P.length - 700);
  }
  function tick(t) {
    if (off || document.hidden || inGame()) { if (ctx) ctx.clearRect(0, 0, cv.width, cv.height); P = []; R = []; raf = 0; return; }
    raf = requestAnimationFrame(tick);
    if (t - last < 42) return;   // 초당 24장
    const dt = Math.min(.08, (t - last) / 1000); last = t;
    const w = cv.width, h = cv.height;
    if (t > nextBurst) { launch(w, h); nextBurst = t + 700 + Math.random() * 1100; }
    ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = document.querySelector("#view-pick:not(.hidden), #view-auth:not(.hidden)") ? "lighter" : "source-over";   // 밝은 화면에서는 색이 날아가지 않게
    for (let i = R.length - 1; i >= 0; i--) { const r = R[i]; r.y += r.vy * dt * .5; ctx.fillStyle = r.c[0]; ctx.fillRect(r.x - 1, r.y, 2, 6); ctx.fillStyle = "rgba(255,220,150,.35)"; ctx.fillRect(r.x - .5, r.y + 6, 1, 14); if (r.y <= r.ty) { burst(r.x, r.y, r.c); R.splice(i, 1); } }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.vy += 38 * dt; p.vx *= .985; p.vy *= .985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt / p.d * .5;
      if (p.life <= 0) { P.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 1.4); ctx.fillStyle = p.c; const s = 1 + p.life * 1.6; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
  setInterval(() => { if (!off && cv && !raf && !document.hidden && !inGame()) { last = performance.now(); raf = requestAnimationFrame(tick); } }, 1000);   // 경기에서 나오면 다시 켜요
  function apply() {
    document.body.classList.toggle("ny", !off);
    const b = document.getElementById("ny-tg"); if (b) { b.classList.toggle("off", off); b.title = off ? "새해 테마 켜기" : "새해 테마 끄기"; b.setAttribute("aria-label", b.title); }
    if (!off && !cv) { cv = document.createElement("canvas"); cv.id = "ny-fw"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv); ctx = cv.getContext("2d"); resize(); addEventListener("resize", resize); }
    if (cv) cv.style.display = off ? "none" : "";
    if (off) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && cv && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) raf = requestAnimationFrame(tick);
  }
  function init() {
    try { document.documentElement.style.setProperty("--ny-pouch", `url(${pouch()})`); } catch (e) {}
    const b = document.createElement("button"); b.type = "button"; b.id = "ny-tg"; b.textContent = "🎆";
    b.addEventListener("click", () => { off = !off; try { localStorage.setItem(KEY, off ? "1" : "0"); } catch (e) {} apply(); });
    document.body.appendChild(b); apply();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.NewYear = { on: () => !off };
})();
