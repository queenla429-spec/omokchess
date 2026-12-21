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
    const n = Math.round(w * h / 1500); while (flakes.length < n) flakes.push(newFlake(w, h, true)); flakes.length = n;
  }
  function newFlake(w, h, any) { return { x: Math.random() * w, y: any ? Math.random() * h : -2, v: 6 + Math.random() * 12, s: Math.random() < .25 ? 2 : 1, ph: Math.random() * 6.28, sw: .3 + Math.random() * .7 }; }
  function inGame() { const g = document.getElementById("view-game"); return !!(g && !g.classList.contains("hidden")); }
  function tick(t) {
    raf = requestAnimationFrame(tick);
    if (t - last < 33 || document.hidden) return;   // 초당 30장이면 충분해요
    const dt = Math.min(.1, (t - last) / 1000); last = t;
    const w = cv.width, h = cv.height, game = inGame(); ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff"; ctx.globalAlpha = game ? .55 : .9;
    const lim = game ? Math.ceil(flakes.length * .45) : flakes.length;   // 게임 중에는 눈을 줄여요 (판이 잘 보이게)
    for (let i = 0; i < flakes.length; i++) { const f = flakes[i];
      f.y += f.v * dt; f.ph += dt * 1.6; f.x += Math.sin(f.ph) * f.sw * dt * 8;
      if (f.y > h + 2) Object.assign(f, newFlake(w, h, false)); if (f.x < -2) f.x = w + 1; else if (f.x > w + 2) f.x = -1;
      if (i < lim) ctx.fillRect(Math.round(f.x), Math.round(f.y), f.s, f.s); }
  }

  // ---- 하늘을 나는 산타 (로비 · 고르기 화면에서 가끔) ----
  let flyT = 0;
  function fly() {
    clearTimeout(flyT); flyT = setTimeout(fly, 26000 + Math.random() * 20000);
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
  // ===== [추가 12-21] 🎵 8비트 크리스마스 캐롤 (게임 고르기 · 로비 화면에서만) =====
  //  저작권이 끝난 옛 캐롤만: 징글벨(1857) · 우리 모두 즐거운 크리스마스(영국 전래) · 고요한 밤 거룩한 밤(1818) · 기쁘다 구주 오셨네(1719 · 1839) · 덱 더 홀스(웨일스 전래)
  //  음원 파일 없이 브라우저가 직접 네모파(삐요삐요 소리)로 연주해요 · 왼쪽 아래 🔊 버튼으로 끄고 켜요
  const MKEY = "arena_xmas_music_off";
  let mOff = false; try { mOff = localStorage.getItem(MKEY) === "1"; } catch (e) {}
  const NOTE = n => { const m = /^([A-G])(#?)(\d)$/.exec(n); const i = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0); return 440 * Math.pow(2, (i + (+m[3] + 1) * 12 - 69) / 12); };
  const seq = t => t.trim().split(/\s+/).map(x => { const [n, d] = x.split(":"); return [n, +d]; });
  const JB_A = "E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5";
  const SONGS = [
    { name: "징글벨", bpm: 152, bar: 4, mel: seq(JB_A + " E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 " + JB_A + " G4:1 G4:1 F4:1 D4:1 C4:4"), bass: "C C C C F C D G C C C C F C G C" },
    { name: "우리 모두 즐거운 크리스마스", bpm: 150, bar: 3, pick: 1, mel: seq("G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:2 R:1"), bass: "C F D G E F G C" },
    // [추가 12-21] 고요한 밤 거룩한 밤(1818 · 8분음표 단위 6/8) · 기쁘다 구주 오셨네(1719 · 1839, 2/4)
    { name: "고요한 밤 거룩한 밤", bpm: 160, bar: 6, mel: seq("G4:3 A4:1 G4:2 E4:6 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 B4:6 C5:4 C5:2 G4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 A4:4 A4:2 C5:3 B4:1 A4:2 G4:3 A4:1 G4:2 E4:6 D5:4 D5:2 F5:3 D5:1 B4:2 C5:6 E5:6 C5:3 G4:1 E4:2 G4:3 F4:1 D4:2 C4:6 R:6"), bass: "C C C C G G C C F F C C F F C C G G C C C G C C" },
    { name: "기쁘다 구주 오셨네", bpm: 112, bar: 2, mel: seq("C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 E4:1 D4:1 C4:1.5 G4:.5 A4:1.5 A4:.5 B4:1.5 B4:.5 C5:1.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1.5 F4:.25 E4:.25 D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1.5 E4:.25 D4:.25 C4:.5 C5:1 A4:.5 G4:.75 F4:.25 E4:.5 F4:.5 E4:1 D4:1 C4:2"), bass: "C C G C F G C C C C C C C G G F C G C" },
    { name: "덱 더 홀스", bpm: 132, bar: 4, mel: seq("G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2"), bass: "C C G C C C G C G C D G C C F C" }];
  function autoBass(sg) {   // 마디마다 멜로디에 가장 잘 맞는 화음(C · F · G · Am · Dm)의 뿌리음을 골라요
    const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, CH = [["C", [0, 4, 7], .3], ["F", [5, 9, 0], .2], ["G", [7, 11, 2], .2], ["A", [9, 0, 4], 0], ["D", [2, 5, 9], 0]];
    const bars = []; let t = -(sg.pick || 0);
    for (const [n, d] of sg.mel) { if (n !== "R") { const pc = (PC[n[0]] + (n[1] === "#" ? 1 : 0)) % 12; for (let x = t; x < t + d - 1e-6; x += .25) { const bi = Math.floor(x / sg.bar + 1e-9); if (bi < 0) continue; (bars[bi] = bars[bi] || {})[pc] = (bars[bi][pc] || 0) + .25 * (Math.abs(x - bi * sg.bar) < 1e-6 ? 2 : 1); } } t += d; }
    return bars.map((w, i) => { if (!w) return "C"; let best = "C", bs = -1; for (const [nm, tones, bonus] of CH) { let sc = bonus; for (const k in w) sc += tones.includes(+k) ? w[k] : -w[k] * .5; if (i === bars.length - 1 && nm === "C") sc += 2; if (sc > bs) { bs = sc; best = nm; } } return best; });
  }
  let ac = null, master = null, songI = 0, noteI = 0, tNext = 0, schT = 0, playing = false;
  function blip(type, f, t0, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; o.connect(g); g.connect(master);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .008); g.gain.setValueAtTime(vol * .8, t0 + dur * .55); g.gain.linearRampToValueAtTime(0, t0 + dur * .92);
    o.start(t0); o.stop(t0 + dur);
  }
  function schedSong(sg, t0) {   // 한 곡 전체를 미리 넣어요 (곡이 끝나기 조금 전에 다음 곡)
    const q = 60 / sg.bpm; let t = t0;
    for (const [n, d] of sg.mel) { if (n !== "R") blip("square", NOTE(n), t, d * q, .07); t += d * q; }
    const roots = sg.bass === "auto" ? autoBass(sg) : sg.bass.split(" "), off = (sg.pick || 0) * q;   // 베이스: 마디 첫 박에 뿌리음 · 가운데에 5도
    const half = sg.bar === 3 ? 1 : sg.bar / 2, d1 = sg.bar === 3 ? q : q * half * .8, d2 = sg.bar === 3 ? q * 1.6 : q * half * .8;
    roots.forEach((r, i) => { const b = t0 + off + i * sg.bar * q, f = NOTE(r + "2"); blip("triangle", f, b, d1, .16); blip("triangle", f * 1.5, b + q * half, d2, .12); });
    return t + q * 2;   // 곡 사이 쉼
  }
  function pump() {
    if (!playing || !ac) return;
    while (tNext < ac.currentTime + 1.5) { tNext = schedSong(SONGS[songI % SONGS.length], Math.max(tNext, ac.currentTime + .05)); songI++; }
    schT = setTimeout(pump, 500);
  }
  function wantMusic() {
    if (mOff || document.hidden) return false;
    const vis = id => { const v = document.getElementById(id); return !!(v && !v.classList.contains("hidden")); };
    return vis("view-pick") || vis("view-student");   // 메인(게임 고르기) · 로비에서만 · 게임 중 · 선생님 화면에서는 안 나와요
  }
  function musicSync() {
    const want = wantMusic();
    const b = document.getElementById("x-mu"); if (b) { b.textContent = mOff ? "🔇" : "🔊"; b.title = mOff ? "캐롤 켜기" : "캐롤 끄기"; b.classList.toggle("off", mOff); }
    if (want && !playing) {
      if (!ac) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); }
      if (ac.state === "suspended") ac.resume().catch(() => {});
      if (ac.state !== "running") return;   // 아직 화면을 한 번도 안 눌렀으면 (브라우저 규칙) 첫 클릭 때 시작
      playing = true; master.gain.cancelScheduledValues(ac.currentTime); master.gain.setValueAtTime(.55, ac.currentTime); tNext = ac.currentTime + .1; pump();
    } else if (!want && playing) {
      playing = false; clearTimeout(schT);
      const t = ac.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + .25);
      const old = master; setTimeout(() => { try { old.disconnect(); } catch (e) {} }, 400);
      master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); tNext = 0;   // 이미 넣어 둔 음은 옛 볼륨에 남아 조용히 사라져요
    }
  }
  function musicInit() {
    const b = document.createElement("button"); b.type = "button"; b.id = "x-mu";
    b.addEventListener("click", ev => { ev.stopPropagation(); mOff = !mOff; try { localStorage.setItem(MKEY, mOff ? "1" : "0"); } catch (e) {} musicSync(); });
    document.body.appendChild(b);
    ["pointerdown", "keydown"].forEach(k => addEventListener(k, () => { if (!playing) setTimeout(musicSync, 0); }, true));
    document.addEventListener("visibilitychange", musicSync);
    setInterval(musicSync, 700); musicSync();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", musicInit); else musicInit();
  window.Xmas = { on: () => !off, music: () => playing };
})();
