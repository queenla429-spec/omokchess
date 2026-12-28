/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
// [추가 12-21] 🎄 크리스마스 도트 테마
//  - 화면 전체에 도트(픽셀) 눈이 내려요 (작은 캔버스를 크게 늘려 그려서 가볍고 네모난 눈송이)
//  - 도트 그림: 산타 모자 · 트리 · 선물 상자 · 반짝이는 전구 줄 · 하늘을 나는 산타 썰매와 루돌프
//  - 왼쪽 아래 🎄 버튼으로 이 기기에서 켜고 끌 수 있어요 (기본: 켜짐)
(function () {
  "use strict";
  const KEY = "arena_xmas_off";
  let off = false; try { off = localStorage.getItem(KEY) === "1"; } catch (e) {}

  // ---- 도트 그림 만들기: 글자 지도 → PNG 주소 ----
  function sprite(rows, pal, sc) {
    const h = rows.length, w = Math.max(...rows.map(r => r.length)), c = document.createElement("canvas");
    c.width = w * sc; c.height = h * sc; const g = c.getContext("2d");
    rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = pal[ch]; if (col) { g.fillStyle = col; g.fillRect(x * sc, y * sc, sc, sc); } }));
    return c;
  }
  const P = { r: "#d62828", R: "#9b1c1c", w: "#ffffff", W: "#dbe7f3", g: "#2e9e4f", G: "#1d6b35", y: "#ffd23f", Y: "#e0a400", b: "#3b82f6", t: "#7a4a22", k: "#1a1a1a", s: "#ffd6b0", p: "#ff6fb5", a: "#8a5a2b", n: "#9a5b2e", d: "#5b3416", o: "#ff2a2a" };

  const HAT = [
    "........ww..",
    ".......wwww.",
    "......rR.ww.",
    ".....rrrR...",
    "....rrrrrR..",
    "...rrrrrrR..",
    "..rrrrrrrrR.",
    ".rrrrrrrrrR.",
    "wwwwwwwwwwww",
    "WwwwWwwwWwwW"];
  function treeRows() {   // 층층이 쌓인 도트 트리 + 장식 구슬
    const W = 17, rows = [], put = (s) => rows.push(s.padEnd(W, "."));
    put("........y"); put(".......yyy"); put("........y");
    const layers = [[1, 3], [2, 5], [3, 7], [2, 7], [3, 9], [4, 11], [3, 11], [4, 13], [5, 15], [6, 17]];
    const orn = "rbypr"; let n = 0;
    for (const [, wd] of layers) { const pad = (W - wd) >> 1; let row = ".".repeat(pad); for (let i = 0; i < wd; i++) { const edge = i === 0 || i === wd - 1; row += edge ? "G" : ((i + n) % 5 === 2 && wd > 3) ? orn[(n + i) % orn.length] : "g"; } put(row); n++; }
    put(".......ttt"); put(".......ttt"); put("......RRRRR");
    return rows;
  }
  const GIFT = [
    "...y..y...",
    "....yy....",
    "rrrryyrrrr",
    "rrrryyrrrr",
    "yyyyyyyyyy",
    "rrrryyrrrr",
    "RrrryyrrrR",
    "RRRRyyRRRR"];
  const GIFT2 = GIFT.map(r => r.replace(/r/g, "b").replace(/R/g, "k").replace(/y/g, "w"));
  // 전구 줄: 2장(켜짐 · 바뀜)을 위아래로 붙여 깜빡이게
  function garland(frame) {
    const cols = frame ? ["y", "o", "b", "g"] : ["o", "g", "y", "b"];
    return [
      "GG....GGGG....GG".replace(/\./g, "."),
      "..GGGG....GGGG..",
      "...." + cols[0] + "......." + cols[1] + "....",
      "..." + cols[0] + cols[0] + cols[0] + "....." + cols[1] + cols[1] + cols[1] + "...",
      "..." + cols[0] + cols[0] + cols[0] + "....." + cols[1] + cols[1] + cols[1] + "...",
      "...." + cols[0] + "......." + cols[1] + "....",
      "................",
      "................"].map(r => r.slice(0, 16).padEnd(16, "."));
  }
  const FLAKE = [   // 배경 눈송이 무늬
    "................................",
    "....W...........................",
    "...WWW..................W.......",
    "....W..................WWW......",
    "........................W.......",
    "................................",
    "................................",
    "..........W.....................",
    ".........W.W....................",
    "..........W.....................",
    "................................",
    "......................W.........",
    "................................",
    "...W............................",
    "................................",
    "...............W................",
    "..............WWW...............",
    "...............W................"];
  const DEER = [
    "........a.a.",
    "........aa..",
    "........nnn.",
    ".......nnkno",
    "nnnnnnnnnn..",
    "dnnnnnnnn...",
    ".n.n...n.n..",
    ".d.d...d.d.."];
  const DEER2 = DEER.slice(0, 6).concat(["n...n.n...n.", "d....dd....d"]);
  const SLEIGH = [
    "......ww........",
    ".....rrRw.......",
    "....rrrrR.......",
    "....sssss.......",
    "...wwwwwww......",
    "rr.rrwwwrrr.rR..",
    "rrrrrrrrrrrrrr..",
    ".rrryyyyyyrrr...",
    "..rrrrrrrrrr....",
    "y..........y....",
    ".yyyyyyyyyyyy..."];

  function url(c) { try { return c.toDataURL("image/png"); } catch (e) { return ""; } }
  function build() {
    const root = document.documentElement.style;
    root.setProperty("--x-hat", `url(${url(sprite(HAT, P, 1))})`);
    root.setProperty("--x-tree", `url(${url(sprite(treeRows(), P, 1))})`);
    root.setProperty("--x-gift", `url(${url(sprite(GIFT, P, 1))})`);
    root.setProperty("--x-gift2", `url(${url(sprite(GIFT2, P, 1))})`);
    root.setProperty("--x-flake", `url(${url(sprite(FLAKE, P, 1))})`);
    root.setProperty("--x-garland", `url(${url(sprite(garland(0).concat(garland(1)), P, 1))})`);
    // 하늘을 나는 산타: 썰매 + 루돌프 두 마리 (다리 2장)
    for (const fr of [0, 1]) {
      const d = fr ? DEER2 : DEER, c = document.createElement("canvas"); c.width = 58; c.height = 13; const g = c.getContext("2d");
      g.drawImage(sprite(SLEIGH, P, 1), 0, 2); g.fillStyle = "#7a4a22"; g.fillRect(14, 8, 32, 1);
      g.drawImage(sprite(d, P, 1), 20, 3); g.drawImage(sprite(d, P, 1), 33, 3);
      g.fillStyle = "#ff2a2a"; g.fillRect(44, 6, 1, 1);
      root.setProperty("--x-santa" + fr, `url(${url(c)})`);
    }
  }

  // ---- 도트 눈 ----
  let cv = null, ctx = null, flakes = [], raf = 0, last = 0, PX = 3;
  function resize() {
    if (!cv) return; const w = Math.ceil(innerWidth / PX), h = Math.ceil(innerHeight / PX);
    if (cv.width === w && cv.height === h) return; cv.width = w; cv.height = h;
    const n = Math.round(w * h / 2400);   /* [변경 12-24] 눈송이 수 줄임 */ while (flakes.length < n) flakes.push(newFlake(w, h, true)); flakes.length = n;
  }
  function newFlake(w, h, any) { return { x: Math.random() * w, y: any ? Math.random() * h : -2, v: 6 + Math.random() * 12, s: Math.random() < .25 ? 2 : 1, ph: Math.random() * 6.28, sw: .3 + Math.random() * .7 }; }
  function inGame() { const g = document.getElementById("view-game"); return !!(g && !g.classList.contains("hidden")); }
  function tick(t) {
    const game = inGame();
    if (game || document.hidden) { ctx.clearRect(0, 0, cv.width, cv.height); raf = 0; return; }   // [변경 12-24] ⚡ 게임 화면 · 숨긴 창에서는 눈 그리기를 완전히 멈춰요 (아래 감시가 다시 켜요)
    raf = requestAnimationFrame(tick);
    if (t - last < 50) return;   // [변경 12-24] ⚡ 렉 줄이기: 초당 20장
    const dt = Math.min(.12, (t - last) / 1000); last = t;
    const w = cv.width, h = cv.height; ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff"; ctx.globalAlpha = game ? .55 : .9;
    const lim = game ? Math.ceil(flakes.length * .45) : flakes.length;   // 게임 중에는 눈을 줄여요 (판이 잘 보이게)
    for (let i = 0; i < flakes.length; i++) { const f = flakes[i];
      f.y += f.v * dt; f.ph += dt * 1.6; f.x += Math.sin(f.ph) * f.sw * dt * 8;
      if (f.y > h + 2) Object.assign(f, newFlake(w, h, false)); if (f.x < -2) f.x = w + 1; else if (f.x > w + 2) f.x = -1;
      if (i < lim) ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s); }
  }

  setInterval(() => { if (!off && cv && !raf && !document.hidden && !inGame()) { last = performance.now(); raf = requestAnimationFrame(tick); } }, 1000);   // [추가 12-24] 게임에서 나오면 눈을 다시 내려요
  // [추가 12-24] ⚡ 전구 반짝임: CSS 무한 애니메이션 대신 1.2초마다 클래스만 바꿔요 (화면을 매 프레임 다시 계산하지 않게)
  setInterval(() => { if (document.hidden || off) return; document.querySelectorAll(".topbar").forEach(t => t.classList.toggle("xb")); }, 1200);
  // ---- 하늘을 나는 산타 (로비 · 고르기 화면에서 가끔) ----
  let flyT = 0;
  function fly() {
    clearTimeout(flyT); flyT = setTimeout(fly, 60000 + Math.random() * 40000);   /* [변경 12-24] ⚡ 산타는 1~1분 40초에 한 번 */
    if (off || inGame() || document.hidden) return;
    const el = document.createElement("div"); el.className = "x-fly"; el.style.top = (64 + Math.random() * 90) + "px";
    document.body.appendChild(el); setTimeout(() => el.remove(), 9000);
  }

  function apply() {
    document.body.classList.toggle("xmas", !off);
    const b = document.getElementById("x-tg"); if (b) { b.classList.toggle("off", off); b.title = off ? "크리스마스 테마 켜기" : "크리스마스 테마 끄기"; }
    if (!off && !cv) { cv = document.createElement("canvas"); cv.id = "x-snow"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv); ctx = cv.getContext("2d"); resize(); addEventListener("resize", resize); raf = requestAnimationFrame(tick); }
    if (cv) cv.style.display = off ? "none" : "";
    if (off) { cancelAnimationFrame(raf); raf = 0; } else if (!raf && cv) raf = requestAnimationFrame(tick);
  }
  function init() {
    build();
    const b = document.createElement("button"); b.type = "button"; b.id = "x-tg"; b.textContent = "🎄";
    b.addEventListener("click", () => { off = !off; try { localStorage.setItem(KEY, off ? "1" : "0"); } catch (e) {} apply(); });
    document.body.appendChild(b);
    apply(); flyT = setTimeout(fly, 4000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.Xmas = { on: () => !off };   // [변경 12-22] 캐롤(음악)은 모두 뺐어요
})();
