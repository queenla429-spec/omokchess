/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== ⚽ 1:1 승부차기 =====
   - 두 사람이 번갈아 키커·골키퍼를 해요. 기본 5번씩 차고(설정), 동점이면 서든데스(최대 5번 더), 그래도 같으면 무승부.
   - 키커: 슛 종류(강슛·감아차기·칩슛)를 고르고 [변경] 골대 안 아무 곳이나 탭해서 겨눈 뒤, 힘 게이지를 멈춰서 차요.
     힘이 셀수록 빠르지만 겨눈 곳에서 더 많이 빗나가요 → 골대 밖에 떨어지면 실축!
   - 골키퍼: 공을 차는 순간부터 골대 안 원하는 곳을 탭하면 그쪽으로 다이빙! (키보드 ← → 다이빙, ↑/↓ 누르고 있으면 위/아래, 스페이스 = 점프)
   - [변경] 판정: 공이 골라인에 닿는 순간 골키퍼 몸(몸통·팔·다리)에 맞으면 선방, 아니면 골. 일찍 뛸수록 멀리까지 닿아요.
   - 기록(moves)은 한 번 찰 때마다 { t, z, pw, miss, kx: 차기 전 골키퍼 자리, ox·oy: 칸 안에서 공이 가는 자리, dx·dy: 다이빙한 곳(없으면 null), te: 다이빙 시각 − 공 도착 시각(ms), r: G/S/M }
   - 규칙은 경기마다 g.pk = { rounds } 로 저장돼요. */
(function () {
  const SHOTS = {
    st: { name: "강슛", icon: "💥", desc: "빠르고 곧게" },
    cv: { name: "감아차기", icon: "🌀", desc: "휘어 들어가요" },
    ch: { name: "칩슛", icon: "🪶", desc: "느리게 띄워요" }
  };
  const TYPES = ["st", "cv", "ch"];
  const RUN = 780;   // 달려와서 차는 시간 (ms)
  const col = z => z % 3, row = z => Math.floor(z / 3);
  const rulesOf = r => ({ rounds: Math.max(1, Math.min(10, Math.round(Number(r && r.rounds) || 5))), sd: 5 });
  const dur = (t, pw) => t === "ch" ? 1150 : Math.round((t === "cv" ? 150 : 0) + 900 - Math.max(0, Math.min(100, pw)) * 4.6);
  function missChance(t, z, pw) {
    if (t === "ch") return 0;
    let m = row(z) === 0 ? (pw > 82 ? (pw - 82) / 18 * .65 : 0) : (pw > 92 ? (pw - 92) / 8 * .35 : 0);
    if (t === "cv" && pw > 70) m += .05;
    return Math.min(.8, m);
  }
  const LABEL = { G: "골!!!", S: "선방!!", M: "실축!" };
  // ---- [추가] 골대 · 골키퍼 몸 (화면 비율 좌표, 두 화면이 똑같이 계산해요) ----
  const GOAL = { x0: .1, x1: .9, y0: .29, y1: .64 };   // [변경] 골대를 더 크게
  const KS = .0025, KXR = .21, DIVE_MS = 450, BALL_R = 4.5, MAXSH = 88;   // 골키퍼 크기 · 좌우 이동 폭 · 다이빙 시간 · 공 반지름(몸 단위)
  const zoneRect = z => { const w = (GOAL.x1 - GOAL.x0) / 3, h = (GOAL.y1 - GOAL.y0) / 2; return { x: GOAL.x0 + col(z) * w, y: GOAL.y0 + row(z) * h, w, h, cx: GOAL.x0 + (col(z) + .5) * w, cy: GOAL.y0 + (row(z) + .5) * h }; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const diveEase = u => { u = clamp(u, 0, 1); return 1 - (1 - u) * (1 - u); };
  // [추가] 자유 조준: 겨눈 곳(x, y) → 힘·슛 종류만큼 흩어져서 실제 도착점(ax, ay). 골대 밖이면 실축
  const POST = .007;   // 공 반지름만큼 안쪽까지만 골
  const aimClamp = (x, y) => [Math.round(clamp(x, GOAL.x0 + .012, GOAL.x1 - .012) * 1000) / 1000, Math.round(clamp(y, GOAL.y0 + .012, GOAL.y1 - .014) * 1000) / 1000];
  const pointZone = (x, y) => clamp(Math.floor((x - GOAL.x0) / ((GOAL.x1 - GOAL.x0) / 3)), 0, 2) + (y < (GOAL.y0 + GOAL.y1) / 2 ? 0 : 3);
  function spread(t, pw) { const h = Math.max(0, (clamp(pw, 0, 100) - 35) / 65); return t === "ch" ? .008 : .009 + .03 * h * h + (t === "cv" ? .004 : 0); }
  function kickLand(t, x, y, pw, rnd = Math.random) {
    const [cx, cy] = aimClamp(x, y), sd = spread(t, pw), g = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const ax = Math.round((cx + g() * sd) * 1000) / 1000, ay = Math.round(Math.min(GOAL.y1 - .01, cy + g() * sd * .8) * 1000) / 1000;
    const miss = ax < GOAL.x0 + POST || ax > GOAL.x1 - POST || ay < GOAL.y0 + POST;
    return { x: cx, y: cy, ax, ay, miss, z: pointZone(clamp(ax, GOAL.x0, GOAL.x1), clamp(ay, GOAL.y0, GOAL.y1)) };
  }
  const missKind = m => m.ax == null ? (row(m.z) === 0 && col(m.z) === 1 ? "크로스바 위로!" : "골대 밖으로!")
    : (Math.min(Math.abs(m.ax - GOAL.x0), Math.abs(m.ax - GOAL.x1), Math.abs(m.ay - GOAL.y0)) < .016 ? "골대를 맞고 나갔어요!" : m.ay < GOAL.y0 + POST ? "크로스바 위로!" : "골대 밖으로!");
  function aimName(m) {
    const x = m.ax != null ? m.ax : null, y = m.ay != null ? m.ay : null; if (x == null) return zoneName(m.z);
    const w = (GOAL.x1 - GOAL.x0), h = GOAL.y1 - GOAL.y0, rx = (x - GOAL.x0) / w, ry = (y - GOAL.y0) / h;
    const lr = rx < .3 ? "왼쪽" : rx > .7 ? "오른쪽" : "가운데", ud = ry < .4 ? "위" : ry > .65 ? "아래" : "";
    const corner = (rx < .15 || rx > .85) && (ry < .25 || ry > .8);
    return `${lr}${ud ? " " + ud : ""}${corner ? " 구석" : ""}`;
  }
  function ballPoint(kick) {   // 공이 골라인을 지나는 곳
    if (kick.ax != null && kick.ay != null) return [Number(kick.ax), Number(kick.ay)];
    const r = zoneRect(kick.z), ox = clamp(Number(kick.ox) || 0, -.4, .4), oy = clamp(Number(kick.oy) || 0, -.4, .4);
    if (kick.t === "ch") return [.5 + ox * r.w * .6, GOAL.y0 + (GOAL.y1 - GOAL.y0) * .42 + oy * r.h * .4];
    return [r.cx + ox * r.w, r.cy + oy * r.h];
  }
  function keeperAt(kx, dive, e) {   // 골키퍼 자세 + 몸 판정선 [[A, B, 두께], ...]
    const O = [.5 + clamp(Number(kx) || 0, -1, 1) * KXR, GOAL.y1 + .005], P = (x, y) => [O[0] + x * KS, O[1] + y * KS];
    const READY = window.SportFigure && window.SportFigure.POSES ? window.SportFigure.POSES.gkReady : null;
    if (!dive || e <= 0) return { O, pose: READY || "ready", segs: [[P(0, -3), P(0, -92), 13], [P(-40, -58), P(40, -58), 6]] };
    const t = [(dive.x - O[0]) / KS, (dive.y - O[1]) / KS];
    if (t[1] > -40 && Math.abs(t[0]) < 26) {   // 가운데 아래 → 주저앉아 막기
      const w = 10 + 14 * e;
      return { O, pose: Object.assign({}, window.SportFigure ? window.SportFigure.divePose(0, false, e) : {}), segs: [[P(0, -4), P(0, -88 + 10 * e), 12], [P(-w - 6, -24), P(w + 6, -24), 8]] };
    }
    let th = clamp(Math.atan2(t[0], -(t[1] + 45)), -1.72, 1.72);
    const H = [t[0] - 67 * Math.sin(th), t[1] + 67 * Math.cos(th)];
    const sh = [clamp(H[0], -MAXSH, MAXSH), clamp(H[1] + 45, -55, 30)];
    const rot = th * e, s2 = [sh[0] * e, sh[1] * e], c = Math.cos(rot), sn = Math.sin(rot);
    const tr = (x, y) => { const dx = x, dy = y + 45; return P(s2[0] + dx * c - dy * sn, s2[1] - 45 + dx * sn + dy * c); };
    const L2 = (a, b) => [a[0] + (b[0] - a[0]) * Math.min(1, e * 1.6), a[1] + (b[1] - a[1]) * Math.min(1, e * 1.6)];   // 준비 자세 → 쭉 뻗은 자세
    const R0 = READY || { hip: [0, 11], footL: [-18, 0], footR: [18, 0], handL: [-36, -58], handR: [36, -58] };
    const pose = { hip: L2(R0.hip, [0, 5]), footL: L2(R0.footL, [-6, -4]), footR: L2(R0.footR, [5, 0]), handL: L2(R0.handL, [-6, -110]), handR: L2(R0.handR, [6, -110]), bendArmL: -1, bendArmR: 1, rot, shift: s2 };
    const segs = [[tr(0, -2), tr(0, -116), 11]];
    if (e < .4) segs.push([tr(-40 * (1 - e * 2.5), -58 - 40 * e), tr(40 * (1 - e * 2.5), -58 - 40 * e), 6]);   // 막 뛰기 시작할 때는 벌린 팔도 판정
    return { O, pose, segs };
  }
  function segDist(p, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy || 1e-9, u = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L, 0, 1); return Math.hypot(p[0] - a[0] - vx * u, p[1] - a[1] - vy * u); }
  function bodyHit(kick, dive) {   // 공이 도착할 때 골키퍼 몸에 맞았나?
    const e = dive ? diveEase(-Number(dive.te || 0) / DIVE_MS) : 0;
    const K = keeperAt(kick.kx, dive, e), b = ballPoint(kick);
    return K.segs.some(([A, B2, r]) => segDist(b, A, B2) <= (r + BALL_R) * KS);
  }
  function resolve(kick, dive) {
    if (kick.miss) return "M";
    return bodyHit(kick, dive && dive.dx != null ? { x: dive.dx, y: dive.dy, te: dive.te } : null) ? "S" : "G";
  }


  // ---- 상태 ----
  function calc(moves, rules) {
    const R = rulesOf(rules), st = { R, res: [[], []], goals: [0, 0], over: false, winner: null, n: 0, sd: false, last: null };
    for (const m of moves || []) {
      if (st.over) break;
      const side = st.n % 2;   // 0 = 흑(먼저 차요), 1 = 백
      st.res[side].push(m.r); if (m.r === "G") st.goals[side]++;
      st.n++; st.last = { side, m };
      const t1 = st.res[0].length, t2 = st.res[1].length, g1 = st.goals[0], g2 = st.goals[1];
      if (t1 <= R.rounds && t2 <= R.rounds) {
        if (g1 > g2 + (R.rounds - t2)) { st.over = true; st.winner = 1; }
        else if (g2 > g1 + (R.rounds - t1)) { st.over = true; st.winner = 2; }
      } else if (t1 === t2) {
        if (g1 !== g2) { st.over = true; st.winner = g1 > g2 ? 1 : 2; }
        else if (t1 >= R.rounds + R.sd) { st.over = true; st.winner = 0; }
      }
    }
    st.sd = st.res[0].length >= st.R.rounds && st.res[1].length >= st.R.rounds;
    st.shooter = st.n % 2 === 0 ? 1 : 2;
    st.round = Math.floor(st.n / 2) + 1;
    return st;
  }
  function turn(g) {
    const moves = (g && g.moves) || [], st = calc(moves, g && g.pk);
    const kicked = !!(g && g.kick && g.kick.n === moves.length);
    const shooter = st.shooter, keeper = 3 - shooter;
    return { st, kicked, shooter, keeper, color: kicked ? keeper : shooter, phase: kicked ? "keep" : "kick" };
  }

  // ---- AI ----
  function gauss(rnd) { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function pickW(list, rnd) { const t = list.reduce((a, x) => a + x[1], 0); let r = rnd() * t; for (const [k, w] of list) { if ((r -= w) <= 0) return k; } return list[list.length - 1][0]; }
  function aiKick(level = "normal", rnd = Math.random) {
    const t = pickW(level === "easy" ? [["st", 80], ["cv", 15], ["ch", 5]] : level === "hard" ? [["st", 55], ["cv", 35], ["ch", 10]] : [["st", 65], ["cv", 28], ["ch", 7]], rnd);
    let z;
    if (t === "ch") z = 1;
    else if (level === "hard") z = rnd() < .8 ? [0, 2, 3, 5][Math.floor(rnd() * 4)] : Math.floor(rnd() * 6);
    else if (level === "easy") z = rnd() < .35 ? (rnd() < .5 ? 1 : 4) : Math.floor(rnd() * 6);
    else z = Math.floor(rnd() * 6);
    const [lo, hi] = level === "easy" ? [35, 100] : level === "hard" ? [58, 84] : [48, 90];
    const r = zoneRect(z), m = level === "hard" ? .3 : level === "easy" ? .15 : .25;   // 칸 안에서 바깥쪽으로 얼마나 치우쳐 겨누나
    const x = r.cx + (col(z) - 1) * r.w * m + (rnd() - .5) * r.w * .3, y = t === "ch" ? GOAL.y0 + (GOAL.y1 - GOAL.y0) * .45 : r.cy + (row(z) ? .15 : -.2) * r.h + (rnd() - .5) * r.h * .3;
    return { t, z, x, y, pw: Math.round(lo + rnd() * (hi - lo)) };
  }
  function aiKeep(kick, level = "normal", rnd = Math.random) {
    const d = dur(kick.t, kick.pw);
    if (kick.t === "ch" && level === "hard" && rnd() < .4) return { dx: null, te: 0 };
    if (rnd() < .07) return { dx: null, te: 0 };
    const read = level === "easy" ? .3 : level === "hard" ? .55 : .42;
    let [x, y] = ballPoint(kick);
    if (rnd() > read) { const z = Math.floor(rnd() * 6), r = zoneRect(z); x = r.cx + (rnd() - .5) * r.w * .6; y = r.cy + (rnd() - .5) * r.h * .6; }
    else { x += gauss(rnd) * .03; y += gauss(rnd) * .025; }
    const [m, sd] = level === "easy" ? [330, 110] : level === "hard" ? [200, 70] : [260, 90];
    const react = Math.max(90, m + gauss(rnd) * sd);
    return { dx: Math.round(x * 1000) / 1000, dy: Math.round(y * 1000) / 1000, te: Math.round(react - d) };
  }
  const zoneName = z => z == null || z < 0 ? "" : `${["왼쪽", "가운데", "오른쪽"][col(z)]} ${row(z) ? "아래" : "위"}`;

  // ---- 선수 유니폼 ----
  const COLORS = ["#dc2626", "#f97316", "#16a34a", "#14b8a6", "#38bdf8", "#2563eb", "#1e3a8a", "#7c3aed", "#ec4899"];   // [변경] 검정·흰색·노랑은 승리의 유니폼 전용
  const DEFKIT = { 1: { top: "#2563eb", pants: "#1e3a8a", cap: "#2563eb", num: 9 }, 2: { top: "#dc2626", pants: "#7f1d1d", cap: "#dc2626", num: 7 } };
  const cleanName = s => String(s || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 8);
  function kitOf(raw, side) {
    const d = DEFKIT[side] || DEFKIT[1], k = raw || {};
    const pick = (v, f) => COLORS.includes(v) ? v : f, n = Math.round(Number(k.num));
    return { name: cleanName(k.name), team: cleanName(k.team), num: Number.isFinite(n) && n >= 0 && n <= 99 ? n : d.num, top: pick(k.top, d.top), pants: pick(k.pants, d.pants), cap: pick(k.cap, d.cap), gold: !!k.gold, vic: !!k.vic };
  }

  // ---- 공 그리기: 기본 / 🏆 승리의 축구공 (흰 바탕 + 파랑·금색 곡선 패널, 깔끔하게) ----
  function drawBall(ctx, x, y, r, skin) {
    if (skin === "vic") return vicBall(ctx, x, y, r);
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, y + r * 1.1, r * .9, r * .3, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(1, "#cfcfcf");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.fillStyle = "#1f2937";
      const pent = (px, py, s) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + i * 2 * Math.PI / 5; ctx[i ? "lineTo" : "moveTo"](px + Math.cos(an) * s, py + Math.sin(an) * s); } ctx.closePath(); ctx.fill(); };
      pent(x, y, r * .36); for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + i * 2 * Math.PI / 5; pent(x + Math.cos(an) * r * .82, y + Math.sin(an) * r * .82, r * .2); }
      ctx.restore();
  }
  function vicBall(ctx, x, y, r) {   // 깔끔한 흰 공 + 날렵한 파랑 초승달 패널 2장 + 가는 금색 선
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(x, y + r * 1.1, r * .9, r * .3, 0, 0, 7); ctx.fill();
    ctx.shadowColor = "rgba(255,214,110,.7)"; ctx.shadowBlur = r * .5;
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, "#ffffff"); g.addColorStop(.7, "#f4f6fb"); g.addColorStop(1, "#cfd6e4");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.shadowColor = "transparent";
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * .99, 0, 7); ctx.clip();
    ctx.lineCap = "round";
    for (const [dy, w] of [[-.42, .13], [.05, .17], [.5, .13]]) {   // 매끈한 물결 띠 3줄 (파랑 + 금색 가는 선)
      const wave = off => { ctx.beginPath(); ctx.moveTo(x - r * 1.1, y + (dy + off) * r + r * .18); ctx.bezierCurveTo(x - r * .4, y + (dy + off) * r - r * .32, x + r * .4, y + (dy + off) * r + r * .32, x + r * 1.1, y + (dy + off) * r - r * .18); };
      const bg = ctx.createLinearGradient(x - r, 0, x + r, 0); bg.addColorStop(0, "#16348a"); bg.addColorStop(.5, "#2f63e0"); bg.addColorStop(1, "#16348a");
      ctx.strokeStyle = bg; ctx.lineWidth = r * w; wave(0); ctx.stroke();
      ctx.strokeStyle = "#e3b131"; ctx.lineWidth = Math.max(.6, r * .035); wave(w * .5 + .05); ctx.stroke();
    }
    ctx.restore();
    const hl = ctx.createRadialGradient(x - r * .45, y - r * .5, 0, x - r * .45, y - r * .5, r * .42); hl.addColorStop(0, "rgba(255,255,255,.75)"); hl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = hl; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(201,151,28,.7)"; ctx.lineWidth = Math.max(.5, r * .035); ctx.beginPath(); ctx.arc(x, y, r * .98, 0, 7); ctx.stroke();
    ctx.restore();
  }


  // =====================================================================
  //  화면 (키커 뒤쪽 시점)
  // =====================================================================
  const FONT = "system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  const TOP_H = .15, PANEL_Y = .845;
  const SPOT = [.5, .79];
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const easeIO = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const GAUGE_MS = 1100;

  class PenaltyBoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.opts = opts;
      this.state = { moves: [], kick: null, role: "watch", canAct: false, names: ["선축", "후축"], kits: {}, rules: null, theme: null };
      this.sel = { t: "st", x: null, y: null }; this.gauge = null; if (opts.interactive) window.__pkView = this;   // (테스트용)
      this.kx = 0; this.mv = 0; this.lastT = 0; this.sentKx = 0; this.sendAt = 0;   // [추가] 골키퍼 좌우 이동 (−1 ~ 1)
      this.anim = null; this.dive = null; this.res = null; this.seenN = null; cancelAnimationFrame(this.raf); this.raf = 0;
      this._ro = new ResizeObserver(() => this.draw()); this._ro.observe(canvas);
      if (opts.interactive) {
        this._down = e => this.onDown(e); canvas.addEventListener("pointerdown", this._down);
        this._key = e => this.onKey(e); window.addEventListener("keydown", this._key);
        this._keyUp = e => { if (e.code === "ArrowUp") this.vUp = false; if (e.code === "ArrowDown") this.vDown = false; if ((e.code === "ArrowLeft" && this.mv < 0) || (e.code === "ArrowRight" && this.mv > 0)) this.mv = 0; }; window.addEventListener("keyup", this._keyUp);
        this._up = () => { if (this.mvBtn) { this.mvBtn = false; this.mv = 0; } }; window.addEventListener("pointerup", this._up); window.addEventListener("pointercancel", this._up);
      }
      this.draw();
    }
    destroy() { this._ro && this._ro.disconnect(); this._down && this.canvas.removeEventListener("pointerdown", this._down); this._key && window.removeEventListener("keydown", this._key); this._keyUp && window.removeEventListener("keyup", this._keyUp); this._up && (window.removeEventListener("pointerup", this._up), window.removeEventListener("pointercancel", this._up)); clearTimeout(this._endT); cancelAnimationFrame(this.raf); this.dead = true; }
    get busy() { return !!(this.anim || this.pendingRes || (this.res && performance.now() - this.res.t0 < 1600)); }
    calc() { return calc(this.state.moves, this.state.rules); }
    kit(side) { return kitOf((this.state.kits || {})[side], side); }
    set(next) {
      Object.assign(this.state, next || {});
      const moves = this.state.moves || [], kick = this.state.kick;
      if (kick && kick.n === moves.length && (!this.anim || this.anim.n !== kick.n) && !this.state.mini) {
        this.anim = { gear: ((this.state.gear || {})[this.calc().shooter]) ? "vic" : null, n: kick.n, t: kick.t, z: kick.z, pw: kick.pw, ox: kick.ox || 0, oy: kick.oy || 0, ax: kick.ax, ay: kick.ay, miss: !!kick.miss, kx: kick.kx != null ? kick.kx : this.state.role === "keep" ? this.kx : (this.kxShown || 0), t0: performance.now(), dur: dur(kick.t, kick.pw), done: false, kept: false };
        this.mv = 0;
        this.dive = null; this.gauge = null;
      }
      if (this.state.aiDive && this.anim && this.state.aiDive.n === this.anim.n && !this.dive) {
        const a = this.anim, d = this.state.aiDive;
        if (d.dx != null) this.dive = { x: d.dx, y: d.dy, t0: a.t0 + RUN + a.dur + d.te };
      }
      if (this.seenN == null) this.seenN = moves.length;
      if (moves.length > this.seenN) {
        const st = this.calc(), m = moves[moves.length - 1];
        this.pendingRes = { st, m, n: moves.length }; this.seenN = moves.length;
        if (this.anim && this.anim.n === moves.length - 1) { if (!this.dive && m.dx != null) this.dive = { x: m.dx, y: m.dy, t0: this.anim.t0 + RUN + this.anim.dur + (Number(m.te) || 0) }; }
        else this.showRes();
      } else if (moves.length < this.seenN) this.seenN = moves.length;
      if (kick == null && this.anim && this.anim.n !== moves.length - 1 && this.anim.n !== moves.length) this.anim = null;
      this.loop();
    }
    showRes() {
      const p = this.pendingRes; if (!p) return; this.pendingRes = null;
      const m = p.m || {}, side = p.st.last ? p.st.last.side : 0;
      const info = `${(SHOTS[m.t] || {}).icon || ""} ${(SHOTS[m.t] || {}).name || ""} · ${aimName(m)} · 힘 ${m.pw}%`;
      const dove = m.dx != null, bp = ballPoint(m), opp = dove && (m.dx - .5) * (bp[0] - .5) < 0 && Math.abs(bp[0] - .5) > .08;
      const sub = m.r === "M" ? missKind(m) : m.r === "S" ? (dove ? "몸을 날려 막았어요!" : "골키퍼 몸에 맞았어요!") : (opp ? "반대로 다이빙!" : dove ? (m.te > 0 ? "다이빙이 늦었어요!" : "아슬아슬하게 골!") : m.t === "ch" ? "칩슛 성공!" : "골키퍼가 못 움직였어요");
      this.res = { text: LABEL[m.r] || "", sub, info, kind: m.r === "G" ? "goal" : m.r === "S" ? "save" : "miss", side, t0: performance.now() };
      clearTimeout(this._endT); this._endT = setTimeout(() => this.opts.onAnimEnd && this.opts.onAnimEnd(), 1800);
      this.loop();
    }
    loop() {
      if (this.raf || this.dead) return;
      const tick = () => {
        const now = performance.now();
        const dt = Math.min(50, now - (this.lastT || now)); this.lastT = now;
        if (this.mv && this.canMove()) {
          this.kx = Math.max(-1, Math.min(1, this.kx + this.mv * dt / 650));
          if (this.opts.onKeeperMove && (now - this.sendAt > 180) && Math.abs(this.kx - this.sentKx) > .02) { this.sendAt = now; this.sentKx = this.kx; this.opts.onKeeperMove(Math.round(this.kx * 100) / 100); }
        } else if (!this.mv && this.opts.onKeeperMove && this.canMove() && Math.abs(this.kx - this.sentKx) > .005) { this.sentKx = this.kx; this.opts.onKeeperMove(Math.round(this.kx * 100) / 100); }
        this.draw();
        if (this.anim && !this.anim.done) {
          const a = this.anim, arr = a.t0 + RUN + a.dur;
          if (now > Math.max(arr + 420, a.rebAt ? a.rebAt + 760 : 0)) {
            a.done = true;
            if (!a.kept && this.state.role === "keep" && this.state.canAct && this.opts.onKeep && this.state.kick && this.state.kick.n === a.n) { a.kept = true; this.opts.onKeep({ dx: null, te: 0 }); }
            this.anim = null;
            if (this.pendingRes) this.showRes();
          }
        }
        const active = this.anim || this.gauge || this.mv || (this.res && now - this.res.t0 < 2400) || (this.state.role === "kick" && this.state.canAct) || (this.state.kpos && this.state.role !== "keep" && Math.abs((this.kxShown || 0) - this.state.kpos.x) > .01);
        this.raf = active ? requestAnimationFrame(tick) : 0;   // [수정] 반복이 겹치지 않게
      };
      this.raf = requestAnimationFrame(tick);
    }
    // ---- 입력 ----
    pt(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
    zoneAt(x, y) {
      const pad = .04;
      if (x < GOAL.x0 - pad || x > GOAL.x1 + pad || y < GOAL.y0 - pad || y > GOAL.y1 + pad) return -1;
      const c = Math.max(0, Math.min(2, Math.floor((x - GOAL.x0) / ((GOAL.x1 - GOAL.x0) / 3))));
      const r = y < (GOAL.y0 + GOAL.y1) / 2 ? 0 : 1;
      return r * 3 + c;
    }
    btns() {
      const out = TYPES.map((t, i) => ({ id: t, x: .03 + i * .155, y: PANEL_Y + .025, w: .145, h: .12 }));
      out.push({ id: "shoot", x: .505, y: PANEL_Y + .025, w: .465, h: .12 });
      return out;
    }
    gaugeVal(now) { const g = this.gauge; if (!g) return 0; const ph = ((now - g.t0) % GAUGE_MS) / GAUGE_MS; return Math.round((ph < .5 ? ph * 2 : 2 - ph * 2) * 100); }
    onDown(e) {
      const st = this.state; if (st.mini) return;
      const { x, y } = this.pt(e), now = performance.now();
      if (st.role === "kick" && st.canAct && !this.anim) {
        for (const b of this.btns()) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.id === "shoot") {
            if (this.sel.x == null) return;
            if (!this.gauge) { this.gauge = { t0: now }; this.loop(); }
            else { const pw = this.gaugeVal(now); this.gauge = null; this.opts.onKick && this.opts.onKick({ t: this.sel.t, x: this.sel.x, y: this.sel.y, pw }); this.sel.x = this.sel.y = null; }
          } else { this.sel.t = b.id; }
          this.draw(); return;
        }
        if (this.gauge) { const pw = this.gaugeVal(now); this.gauge = null; this.opts.onKick && this.opts.onKick({ t: this.sel.t, x: this.sel.x, y: this.sel.y, pw }); this.sel.x = this.sel.y = null; return; }
        if (x >= GOAL.x0 - .03 && x <= GOAL.x1 + .03 && y >= GOAL.y0 - .03 && y <= GOAL.y1 + .02) { [this.sel.x, this.sel.y] = aimClamp(x, y); this.draw(); }   // [변경] 골대 아무 곳이나
        return;
      }
      if (st.role === "keep" && this.canMove() && y > PANEL_Y) {   // ◀ ▶ 버튼 (누르고 있으면 움직여요)
        if (x < .2) { this.mv = -1; this.mvBtn = true; this.loop(); return; }
        if (x > .8) { this.mv = 1; this.mvBtn = true; this.loop(); return; }
      }
      if (st.role === "keep" && st.canAct && this.live() && y > PANEL_Y) {   // [추가] 패널 다이빙 버튼
        if (x < .2) return this.diveSide(-1);
        if (x > .8) return this.diveSide(1);
        return;
      }
      if (st.role === "keep" && st.canAct) this.tryKeep(x, y);
    }
    live() { const a = this.anim; return !!(a && !a.kept && !a.done && performance.now() >= a.t0 + 120); }   // [변경] 달려오는 동안에도 (예측 다이빙)
    diveSide(d, h) {   // d: −1 왼쪽 · 0 가운데 · 1 오른쪽 / h: −1 위 · 0 가운데 · 1 아래
      if (h == null) h = this.vUp ? -1 : this.vDown ? 1 : 0;
      const x = d === 0 ? .5 : zoneRect(d < 0 ? 0 : 2).cx, y = h < 0 ? zoneRect(0).cy : h > 0 ? zoneRect(3).cy : (GOAL.y0 + GOAL.y1) / 2;
      this.tryKeep(x, d === 0 && h < 0 ? GOAL.y0 + .04 : y);
    }
    canMove() { const st = this.state; return !st.mini && st.role === "keep" && st.canMove && !this.dive && !this.anim; }   // [변경] 키커가 차기 시작하면 ← → 는 다이빙
    onKey(e) {
      const st = this.state; if (st.mini) return;
      if (e.code === "ArrowUp" && st.role === "keep") { this.vUp = true; e.preventDefault(); }
      if (e.code === "ArrowDown" && st.role === "keep") { this.vDown = true; e.preventDefault(); }
      if ((e.code === "ArrowLeft" || e.code === "ArrowRight") && this.canMove()) { e.preventDefault(); this.mv = e.code === "ArrowLeft" ? -1 : 1; this.loop(); return; }
      if (!st.canAct) return;
      if (st.role === "keep" && this.live() && !e.repeat) {   // [추가] 키보드 다이빙
        if (e.code === "ArrowLeft" || e.code === "ArrowRight") { e.preventDefault(); this.diveSide(e.code === "ArrowLeft" ? -1 : 1); return; }
        if (e.code === "Space") { e.preventDefault(); this.diveSide(0, this.vDown ? 1 : -1); return; }
      }
      if (st.role === "kick" && e.code === "Space" && this.sel.x != null && !this.anim) {
        e.preventDefault(); const now = performance.now();
        if (!this.gauge) { this.gauge = { t0: now }; this.loop(); }
        else { const pw = this.gaugeVal(now); this.gauge = null; this.opts.onKick && this.opts.onKick({ t: this.sel.t, x: this.sel.x, y: this.sel.y, pw }); this.sel.x = this.sel.y = null; }
      }
    }
    tryKeep(x, y) {
      const a = this.anim; if (!a || a.kept || a.done) return;
      const now = performance.now(), contact = a.t0 + RUN, pad = .06;
      if (now < a.t0 + 120) return;   // [변경] 키커가 달려오기 시작하면 다이빙 가능 (일찍 뛰면 예측, 늦으면 반응)
      if (x < GOAL.x0 - pad || x > GOAL.x1 + pad || y < GOAL.y0 - pad || y > GOAL.y1 + pad) return;
      const dx = Math.round(clamp(x, GOAL.x0, GOAL.x1) * 1000) / 1000, dy = Math.round(clamp(y, GOAL.y0, GOAL.y1) * 1000) / 1000;
      a.kept = true;
      this.dive = { x: dx, y: dy, t0: now };
      const te = Math.round(now - (contact + a.dur));
      this.opts.onKeep && this.opts.onKeep({ dx, dy, te });
      this.loop();
    }
    // ---- 그리기 ----
    draw() {
      const { canvas, ctx, state } = this;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const S = Math.max(160, Math.round((canvas.clientWidth || 320) * dpr));
      if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
      const now = performance.now(), F = window.SportFigure;
      const st = state.mini ? Object.assign(calc([]), { res: [["G", "S", "G"], ["G", "G"]], goals: [2, 2], shooter: 2, n: 5 }) : this.calc();
      const shooter = st.shooter, keeper = 3 - shooter;
      const a = this.anim;
      this.field(ctx, S, state.theme);
      this.goal(ctx, S, now);
      // 내가 고른 칸 (키커만 보여요)
      if (state.role === "kick" && state.canAct && !a && this.sel.x != null) {   // [변경] 겨눈 곳: 반투명 공 + 빗나갈 수 있는 범위(힘 게이지에 따라 커져요)
        const X = this.sel.x * S, Y = this.sel.y * S, pulse = .5 + Math.sin(now / 170) * .5;
        const sd = spread(this.sel.t, this.gauge ? this.gaugeVal(now) : 50) * S * 1.6;
        ctx.save();
        ctx.fillStyle = `rgba(255,230,120,${.12 + pulse * .08})`; ctx.beginPath(); ctx.ellipse(X, Y, sd, sd * .8, 0, 0, 7); ctx.fill();
        ctx.setLineDash([S * .006, S * .005]); ctx.strokeStyle = "rgba(255,240,170,.8)"; ctx.lineWidth = S * .0025; ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = `rgba(255,255,255,${.35 + pulse * .45})`; ctx.lineWidth = S * .004; ctx.beginPath(); ctx.arc(X, Y, S * (.021 + pulse * .004), 0, 7); ctx.stroke();
        ctx.globalAlpha = .92; this.ball(ctx, X, Y, S * .017, (state.gear || {})[shooter] ? "vic" : null); ctx.restore();
      }
      // 골키퍼
      if (!a && this.dive && !this.pendingRes && (!this.res || now - this.res.t0 > 1700)) { this.dive = null; this.kx = 0; this.kxShown = 0; this.sentKx = 9; }   // 다음 차기 전에 제자리로
      // 골키퍼 위치: 내가 골키퍼면 내가 움직인 값, 아니면 서버에 올라온 값
      const kpx = a ? (a.kx != null ? a.kx : this.kxShown || 0) : state.role === "keep" ? this.kx : (state.kpos ? state.kpos.x : 0);
      if (!this.dive) this.kxShown = (this.kxShown || 0) + (kpx - (this.kxShown || 0)) * (state.role === "keep" ? 1 : .25);
      let kpose = F.POSES.gkReady || "ready", kx = .5 + (this.kxShown || 0) * KXR, ky = GOAL.y1 + .005;
      if (this.mv && this.canMove()) { const ph = now / 110; kpose = { hip: [0, 11], footL: [-18 + Math.sin(ph) * 4, Math.min(0, Math.sin(ph) * 5)], footR: [18 + Math.sin(ph) * 4, Math.min(0, -Math.sin(ph) * 5)], handL: [-36, -58], handR: [36, -58], bendArmL: 1, bendArmR: -1 }; }
      else if (!this.dive && !state.mini) { const b = Math.sin(now / 260); kpose = { hip: [0, 11 + b * 1.5], footL: [-18, 0], footR: [18, 0], handL: [-36, -58 + b * 2], handR: [36, -58 - b * 2], bendArmL: 1, bendArmR: -1 }; }   // 숨 쉬듯 들썩
      if (this.dive) {   // [변경] 판정과 똑같은 몸 위치로 그려요
        const u = (now - this.dive.t0) / DIVE_MS;
        if (u > 0) { const K = keeperAt(a ? a.kx : (this.kxShown || 0), this.dive, diveEase(u)); kpose = K.pose; kx = K.O[0]; }
      } else if (state.mini) kpose = F.divePose(1, true, .7);
      const ballP = a ? this.ballPos(a, now, S) : null;
      if (ballP && ballP.p > 0) { if (!a.trail) a.trail = []; if (ballP.p <= 1.2) this.trailPush(a.trail, ballP.x, ballP.y, S); this.lastTrail = a.trail; this.drawTrail(ctx, S, a.trail.slice(-30), 1); }
      else if (!a && this.lastTrail && this.res && now - this.res.t0 < 2400) this.drawTrail(ctx, S, this.lastTrail, Math.max(0, 1 - (now - this.res.t0) / 2400), true);
      const ballBehindKeeper = ballP && ballP.p > .92 && !ballP.reb;
      if (ballBehindKeeper) this.ball(ctx, ballP.x, ballP.y, ballP.r, a.gear);
      F.draw(ctx, kx * S, ky * S, S * KS, { kit: this.kit(keeper), sport: "pk", pose: kpose, keeper: true, look: 0 });
      // 공 (발 앞)
      if (!a && !state.over) this.ball(ctx, SPOT[0] * S, SPOT[1] * S, S * .022, (state.gear || {})[shooter] ? "vic" : null);
      if (state.mini) this.ball(ctx, .58 * S, .5 * S, S * .016);
      if (ballP && !ballBehindKeeper) this.ball(ctx, ballP.x, ballP.y, ballP.r, a.gear);
      if (ballP && ballP.reb && ballP.o < .45) {   // 막는 순간 터지는 모양
        const k = ballP.o / .45, [tx2, ty2] = ballPoint(a), X = tx2 * S, Y = ty2 * S, R = S * (.03 + k * .05);
        ctx.save(); ctx.globalAlpha = 1 - k; ctx.fillStyle = "#fff7c2"; ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = S * .004; ctx.beginPath();
        for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2, rr = i % 2 ? R * .45 : R; ctx.lineTo(X + Math.cos(ang) * rr, Y + Math.sin(ang) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // 키커 (뒷모습)
      let spose = "stand", sx = .4, sy = .845;
      if (a) {
        const u = Math.min(1, (now - a.t0) / RUN);
        spose = F.kickPose(u); sx = .32 + .11 * Math.min(1, u / .75); sy = .87 - .045 * Math.min(1, u / .75);
        if (u >= 1) { spose = F.kickPose(1); sx = .43; sy = .825; }
      } else if (this.res && now - this.res.t0 < 2400) {
        const shSide = this.res.side + 1;
        if (shSide === shooter) { /* 다음 키커 준비 */ }
      }
      if (!state.mini) F.draw(ctx, sx * S, sy * S, S * .0028, { kit: this.kit(a ? shooter : shooter), sport: "pk", pose: spose, back: true });
      this.board(ctx, S, st, state);
      this.panel(ctx, S, st, state, now);
      if (this.res && now - this.res.t0 < 2400) this.banner(ctx, S, now);
    }
    ballPos(a, now, S) {
      const contact = a.t0 + RUN; if (now < contact) return { x: SPOT[0] * S, y: SPOT[1] * S, r: S * .022, p: 0 };
      let p = Math.min(1.25, (now - contact) / a.dur);
      const z = zoneRect(a.z);
      let [tx, ty] = ballPoint(a);
      if (a.miss && a.ax == null) { if (row(a.z) === 0) { ty = GOAL.y0 - .07; tx = z.cx + (col(a.z) - 1) * .05; } else { tx = col(a.z) === 0 ? GOAL.x0 - .07 : col(a.z) === 2 ? GOAL.x1 + .07 : GOAL.x0 - .07; } }
      // [변경] 막았으면 골키퍼에 맞는 순간 바로 튕겨 나가요
      const saved = this.savedNow(a);
      const sx = SPOT[0], sy = SPOT[1];
      let cx = (sx + tx) / 2, cy = (sy + ty) / 2 - .04;
      if (a.t === "cv") cx += (tx < .43 ? .2 : tx > .57 ? -.2 : .16);
      if (a.t === "ch") cy = GOAL.y0 - .2;
      const q = Math.min(1, p), u = 1 - q;
      let x = u * u * sx + 2 * u * q * cx + q * q * tx, y = u * u * sy + 2 * u * q * cy + q * q * ty;
      if (p >= 1 && saved && !a.rebAt) a.rebAt = Math.max(contact + a.dur, Math.min(now, performance.now()));
      if (a.rebAt) {   // 튕겨 나오기: 위로 살짝 떴다가 골대 밖 · 앞쪽으로
        const o = Math.min(1.5, Math.max(0, (now - a.rebAt) / 520)), dir = Math.abs(tx - .5) < .04 ? (a.t0 % 2 ? 1 : -1) : tx < .5 ? -1 : 1;
        x = tx + dir * o * .2; y = ty - Math.sin(Math.min(o, 1) * Math.PI) * .1 + o * .2;
        return { x: x * S, y: y * S, r: S * (.011 + .008 * Math.min(1, o)), p, reb: true, o };
      }
      if (p > 1) {
        const o = p - 1;
        if (saved === null && !a.miss) { x = tx; y = ty; }   // 결과를 기다리는 동안은 그 자리에
        else if (!a.miss) { y += o * .02; }
        else { x += (tx - .5) * o * .4; y -= o * .1; }
      }
      return { x: x * S, y: y * S, r: S * (.022 - .011 * q), p };
    }
    // [추가] 막혔는지: 결과가 왔으면 그대로, 아직이면 골키퍼 다이빙으로 바로 계산 (판정과 같은 계산), 모르면 null
    savedNow(a) {
      const pr = this.pendingRes; if (pr && pr.m && pr.n === a.n + 1) return pr.m.r === "S";
      const mv = (this.state.moves || [])[a.n]; if (mv) return mv.r === "S";
      if (a.miss) return false;
      if (this.dive) return resolve(a, { dx: this.dive.x, dy: this.dive.y, te: this.dive.t0 - (a.t0 + RUN + a.dur) }) === "S";
      return null;
    }
    trailPush(list, x, y, S) { const L = list[list.length - 1]; if (!L || Math.hypot(L[0] - x / S, L[1] - y / S) > .004) list.push([x / S, y / S]); if (list.length > 90) list.shift(); }
    drawTrail(ctx, S, list, alpha = 1, dashed = false) {
      if (!list || list.length < 2) return;
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (dashed) { ctx.setLineDash([S * .012, S * .012]); ctx.strokeStyle = `rgba(255,255,255,${.6 * alpha})`; ctx.lineWidth = S * .005; ctx.beginPath(); list.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x * S, y * S)); ctx.stroke(); ctx.restore(); return; }
      const n = list.length;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        ctx.strokeStyle = `rgba(56,189,248,${.18 * alpha * t})`; ctx.lineWidth = S * (.005 + .03 * t); ctx.beginPath(); ctx.moveTo(list[i - 1][0] * S, list[i - 1][1] * S); ctx.lineTo(list[i][0] * S, list[i][1] * S); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${.9 * alpha * t})`; ctx.lineWidth = S * (.002 + .012 * t); ctx.beginPath(); ctx.moveTo(list[i - 1][0] * S, list[i - 1][1] * S); ctx.lineTo(list[i][0] * S, list[i][1] * S); ctx.stroke();
      }
      ctx.restore();
    }
    ball(ctx, x, y, r, skin) { drawBall(ctx, x, y, r, skin); }
    field(ctx, S, theme) {
      const night = theme === "victory", s0 = theme === "s0";
      const sky = ctx.createLinearGradient(0, S * TOP_H, 0, S * .26);
      if (night) { sky.addColorStop(0, "#060b28"); sky.addColorStop(1, "#1a2b63"); } else if (s0) { sky.addColorStop(0, "#2a0f45"); sky.addColorStop(1, "#6d3796"); } else { sky.addColorStop(0, "#5fb6ee"); sky.addColorStop(1, "#bfe4fb"); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, S, S * .27);
      // 관중석
      const sg = ctx.createLinearGradient(0, S * .17, 0, S * .255); sg.addColorStop(0, night ? "#1d2240" : s0 ? "#2f1b47" : "#4b5563"); sg.addColorStop(1, night ? "#2a3157" : s0 ? "#3f2560" : "#6b7280");
      ctx.fillStyle = sg; ctx.fillRect(0, S * .17, S, S * .085);
      for (let i = 0; i < 150; i++) { ctx.fillStyle = ["#f87171", "#fbbf24", "#60a5fa", "#f9fafb", "#34d399", "#f472b6", "#a78bfa"][i % 7]; const x = ((i * 37) % 103) / 100, y = .175 + ((i * 17) % 10) / 130; ctx.beginPath(); ctx.arc(x * S, y * S, S * .004, 0, 7); ctx.fill(); }
      if (night || s0) for (const x of [.06, .94]) { const lg = ctx.createRadialGradient(x * S, S * .18, 0, x * S, S * .18, S * .17); lg.addColorStop(0, night ? "rgba(255,240,190,.9)" : "rgba(255,170,255,.85)"); lg.addColorStop(1, "rgba(255,240,190,0)"); ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x * S, S * .18, S * .17, 0, 7); ctx.fill(); }
      // 광고판
      const ads = ["⚽ ARENA CUP", "교실 리그", "FAIR PLAY", "⭐ 승부차기"];
      for (let i = 0; i < 4; i++) { ctx.fillStyle = ["#1d4ed8", "#dc2626", "#16a34a", "#7c3aed"][i]; ctx.fillRect(i * S / 4, S * .255, S / 4, S * .032); ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(S * .02)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ads[i], (i + .5) * S / 4, S * .271); }
      // 잔디
      const gr = ctx.createLinearGradient(0, S * .287, 0, S); gr.addColorStop(0, night ? "#1c7036" : "#3aa64b"); gr.addColorStop(1, night ? "#0f4d24" : "#23803a");
      ctx.fillStyle = gr; ctx.fillRect(0, S * .287, S, S * .713);
      ctx.save(); ctx.globalAlpha = .1; ctx.fillStyle = "#fff";
      let y = .287; for (let i = 0; i < 9; i++) { const h = .03 + i * .014; if (i % 2) ctx.fillRect(0, y * S, S, h * S); y += h; }
      ctx.restore();
      // 골 에어리어 · 페널티 박스 선
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = S * .004;
      ctx.beginPath(); ctx.moveTo(0, GOAL.y1 * S); ctx.lineTo(S, GOAL.y1 * S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(S * .05, GOAL.y1 * S); ctx.lineTo(S * .02, S * .7); ctx.lineTo(S * .98, S * .7); ctx.lineTo(S * .95, GOAL.y1 * S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-S * .05, S * .76); ctx.lineTo(S * 1.05, S * .76); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(SPOT[0] * S, SPOT[1] * S + S * .006, S * .012, S * .005, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(S * .5, S * .76, S * .16, S * .04, 0, 0, Math.PI); ctx.stroke();
    }
    goal(ctx, S, now) {
      const { x0, x1, y0, y1 } = GOAL, bx0 = x0 + .035, bx1 = x1 - .035, by0 = y0 + .03;
      ctx.save();
      // 그물 (뒤쪽)
      ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(bx0 * S, by0 * S, (bx1 - bx0) * S, (y1 - by0) * S);
      ctx.strokeStyle = "rgba(255,255,255,.42)"; ctx.lineWidth = Math.max(1, S * .0014);
      const ripple = this.res && this.res.kind === "goal" ? Math.max(0, 1 - (now - this.res.t0) / 900) : 0;
      for (let i = 0; i <= 18; i++) { const x = bx0 + (bx1 - bx0) * i / 18; ctx.beginPath(); ctx.moveTo(x * S, by0 * S); ctx.lineTo((x + Math.sin(i + now / 60) * ripple * .006) * S, y1 * S); ctx.stroke(); }
      for (let j = 0; j <= 9; j++) { const y = by0 + (y1 - by0) * j / 9; ctx.beginPath(); ctx.moveTo(bx0 * S, y * S); ctx.lineTo(bx1 * S, y * S); ctx.stroke(); }
      // 옆·위 그물
      ctx.beginPath(); ctx.moveTo(x0 * S, y0 * S); ctx.lineTo(bx0 * S, by0 * S); ctx.lineTo(bx0 * S, y1 * S); ctx.moveTo(x1 * S, y0 * S); ctx.lineTo(bx1 * S, by0 * S); ctx.lineTo(bx1 * S, y1 * S); ctx.stroke();
      for (let i = 1; i < 6; i++) { const t = i / 6; ctx.beginPath(); ctx.moveTo((x0 + (bx0 - x0) * t) * S, (y0 + (by0 - y0) * t) * S); ctx.lineTo((x0 + (bx0 - x0) * t) * S, y1 * S); ctx.moveTo((x1 + (bx1 - x1) * t) * S, (y0 + (by0 - y0) * t) * S); ctx.lineTo((x1 + (bx1 - x1) * t) * S, y1 * S); ctx.stroke(); }
      // 골대
      const pw = S * .011, pg = ctx.createLinearGradient(0, 0, pw * 2, 0);
      ctx.fillStyle = "#f8fafc"; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = S * .006;
      ctx.fillRect(x0 * S - pw, y0 * S - pw, pw * 1.6, (y1 - y0) * S + pw); ctx.fillRect(x1 * S - pw * .6, y0 * S - pw, pw * 1.6, (y1 - y0) * S + pw); ctx.fillRect(x0 * S - pw, y0 * S - pw, (x1 - x0) * S + pw * 2, pw * 1.6);
      ctx.restore();
    }
    board(ctx, S, st, state) {
      const h = S * TOP_H; ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0b1a3a"); g.addColorStop(1, "#13285a");
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, h); ctx.fillStyle = "#38bdf8"; ctx.fillRect(0, h - S * .004, S, S * .004);
      ctx.textBaseline = "middle";
      const R = st.R.rounds, nm = state.names || [];
      const n = Math.max(R, st.res[0].length, st.res[1].length), show = Math.min(n, 8), from = Math.max(0, n - show);
      for (let t = 0; t < 2; t++) {
        const y = h * (t ? .72 : .32), kit = this.kit(t + 1), on = !st.over && st.shooter === t + 1;
        if (on) { ctx.fillStyle = "rgba(56,189,248,.14)"; ctx.fillRect(S * .015, y - h * .19, S * .74, h * .38); }
        ctx.fillStyle = kit.gold || kit.vic ? "#f5c542" : kit.top; rr(ctx, S * .03, y - S * .013, S * .026, S * .026, S * .006); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = S * .0015; ctx.stroke();
        ctx.textAlign = "left"; ctx.font = `800 ${Math.round(S * .025)}px ${FONT}`; ctx.fillStyle = on ? "#7dd3fc" : "#fff";
        let label = kit.team || kit.name || String(nm[t] || ""); if (label.length > 7) label = label.slice(0, 7) + "…";   // [변경] 팀 이름이 있으면 전광판에 팀 이름
        ctx.fillText(`${on ? "▶ " : ""}${label}`, S * .067, y);
        for (let i = 0; i < show; i++) {
          const v = st.res[t][from + i], cx = S * (.31 + i * .052);
          ctx.beginPath(); ctx.arc(cx, y, S * .016, 0, 7);
          if (v === "G") { ctx.fillStyle = "#22c55e"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .004; ctx.beginPath(); ctx.moveTo(cx - S * .007, y); ctx.lineTo(cx - S * .002, y + S * .006); ctx.lineTo(cx + S * .008, y - S * .006); ctx.stroke(); }
          else if (v) { ctx.fillStyle = "#ef4444"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .004; ctx.beginPath(); ctx.moveTo(cx - S * .006, y - S * .006); ctx.lineTo(cx + S * .006, y + S * .006); ctx.moveTo(cx + S * .006, y - S * .006); ctx.lineTo(cx - S * .006, y + S * .006); ctx.stroke(); }
          else { ctx.strokeStyle = from + i >= R ? "rgba(251,191,36,.6)" : "rgba(255,255,255,.35)"; ctx.lineWidth = S * .003; ctx.stroke(); }
        }
        ctx.textAlign = "center"; ctx.font = `900 ${Math.round(S * .04)}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText(String(st.goals[t]), S * .78, y);
      }
      ctx.fillStyle = "rgba(0,0,0,.25)"; rr(ctx, S * .83, S * .015, S * .155, h - S * .03, S * .012); ctx.fill();
      ctx.textAlign = "center"; ctx.fillStyle = st.sd ? "#fbbf24" : "#7dd3fc"; ctx.font = `900 ${Math.round(S * .022)}px ${FONT}`;
      ctx.fillText(st.over ? "경기 끝" : st.sd ? "서든데스" : "승부차기", S * .9075, h * .36);
      ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(S * .02)}px ${FONT}`; ctx.fillText(st.over ? "" : `${Math.min(st.round, 99)}번째 키커`, S * .9075, h * .68);
      ctx.restore();
    }
    panel(ctx, S, st, state, now) {
      if (state.mini) return;
      const y0 = S * PANEL_Y; ctx.save();
      const pg = ctx.createLinearGradient(0, y0, 0, S); pg.addColorStop(0, "#0a1430"); pg.addColorStop(1, "#050a18");
      ctx.fillStyle = pg; ctx.fillRect(0, y0, S, S - y0); ctx.fillStyle = "rgba(56,189,248,.7)"; ctx.fillRect(0, y0, S, S * .003);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const msg = (t, y, sz = .028, c = "#fff", w = 800) => { ctx.font = `${w} ${Math.round(S * sz)}px ${FONT}`; ctx.fillStyle = c; ctx.fillText(t, S * .5, y); };
      if (state.over) { msg("경기 끝!", y0 + S * .08, .04, "#7dd3fc", 900); ctx.restore(); return; }
      if (state.role === "kick" && state.canAct && !this.anim) {
        for (const b of this.btns()) {
          const x = b.x * S, y = b.y * S, w = b.w * S, h = b.h * S;
          if (b.id === "shoot") {
            const dis = this.sel.x == null;
            const tg = ctx.createLinearGradient(0, y, 0, y + h); tg.addColorStop(0, dis ? "rgba(255,255,255,.14)" : "#0ea5e9"); tg.addColorStop(1, dis ? "rgba(255,255,255,.08)" : "#0369a1");
            ctx.fillStyle = tg; rr(ctx, x, y, w, h, h * .2); ctx.fill();
            if (dis) { ctx.fillStyle = "rgba(255,255,255,.65)"; ctx.font = `800 ${Math.round(S * .022)}px ${FONT}`; ctx.fillText("① 슛 종류를 고르고", x + w / 2, y + h * .33); ctx.fillText("② 골대 아무 곳이나 탭!", x + w / 2, y + h * .67); }
            else if (!this.gauge) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = S * .003; ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .032)}px ${FONT}`; ctx.fillText("⚽ 슛! (힘 게이지 시작)", x + w / 2, y + h / 2); }
            else {
              const v = this.gaugeVal(now), gx = x + w * .06, gw = w * .88, gy = y + h * .55, gh = h * .28;
              ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .024)}px ${FONT}`; ctx.fillText("한 번 더 눌러서 차요!", x + w / 2, y + h * .26);
              const segs = [[0, 55, "#64748b"], [55, 82, "#22c55e"], [82, 100, "#ef4444"]];
              for (const [a, b2, c] of segs) { ctx.fillStyle = c; ctx.fillRect(gx + gw * a / 100, gy, gw * (b2 - a) / 100, gh); }
              ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .002; ctx.strokeRect(gx, gy, gw, gh);
              ctx.fillStyle = "#fff"; ctx.fillRect(gx + gw * v / 100 - S * .003, gy - S * .008, S * .006, gh + S * .016);
            }
          } else {
            const on = b.id === this.sel.t, p = SHOTS[b.id];
            ctx.fillStyle = on ? "#bae6fd" : "rgba(255,255,255,.1)"; rr(ctx, x, y, w, h, h * .18); ctx.fill();
            ctx.strokeStyle = on ? "#0284c7" : "rgba(255,255,255,.22)"; ctx.lineWidth = S * (on ? .004 : .002); ctx.stroke();
            ctx.font = `${Math.round(S * .034)}px ${FONT}`; ctx.fillText(p.icon, x + w / 2, y + h * .3);
            ctx.fillStyle = on ? "#0c4a6e" : "#fff"; ctx.font = `900 ${Math.round(S * .021)}px ${FONT}`; ctx.fillText(p.name, x + w / 2, y + h * .62);
            ctx.fillStyle = on ? "#075985" : "#cbd5e1"; ctx.font = `600 ${Math.round(S * .015)}px ${FONT}`; ctx.fillText(p.desc, x + w / 2, y + h * .84);
          }
        }
      } else if (state.role === "keep" && state.canAct) {
        const live = this.live(), kicked = this.anim && now > this.anim.t0 + RUN;
        msg(kicked && live ? "지금! 공이 오는 곳을 탭해서 다이빙!" : live ? "키커가 달려와요! 미리 뛰어도 돼요" : this.anim ? "다이빙!" : "키커가 준비 중…", y0 + S * .06, .03, live ? "#7dd3fc" : "#fff", 900);
        msg(live ? "골대를 탭하거나 ◀ ▶ 다이빙 · 키보드 ← → (↑/↓ 누르고 있으면 위/아래) · 스페이스 점프" : "몸 어디든 맞으면 막아요", y0 + S * .115, .017, "#cbd5e1", 600);
        if (live && this.anim && !this.anim.kept) for (const [x, d] of [[.025, -1], [.825, 1]]) {   // [추가] 다이빙 버튼
          ctx.fillStyle = "#0ea5e9"; rr(ctx, x * S, y0 + S * .02, S * .15, S * .115, S * .02); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .003; ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .03)}px ${FONT}`; ctx.fillText(d < 0 ? "◀" : "▶", (x + .075) * S, y0 + S * .06); ctx.font = `800 ${Math.round(S * .019)}px ${FONT}`; ctx.fillText("다이빙", (x + .075) * S, y0 + S * .1);
        }
      } else if (state.role === "kick") msg(this.anim ? "슛!" : "골키퍼를 기다려요…", y0 + S * .075, .03);
      else if (state.role === "keep") { msg("키커가 준비 중… 좌우로 움직여 보세요", y0 + S * .06, .026); msg("◀ ▶ 를 누르고 있거나 키보드 ← → · 공을 차면 탭해서 다이빙!", y0 + S * .115, .017, "#cbd5e1", 600); }
      else msg(this.anim ? "슛!" : "관전 중", y0 + S * .075, .03);
      if (this.canMove() && !state.over) {   // ◀ ▶ 이동 버튼
        for (const [x, d] of [[.025, -1], [.825, 1]]) {
          const on = this.mv === d; ctx.fillStyle = on ? "#38bdf8" : "rgba(255,255,255,.14)"; rr(ctx, x * S, y0 + S * .02, S * .15, S * .115, S * .02); ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = S * .003; ctx.stroke();
          ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .05)}px ${FONT}`; ctx.fillText(d < 0 ? "◀" : "▶", (x + .075) * S, y0 + S * .078);
        }
      }
      ctx.restore();
    }
    banner(ctx, S, now) {
      const r = this.res, t = (now - r.t0) / 2400, a = t < .08 ? t / .08 : t > .8 ? (1 - t) / .2 : 1;
      const col = { goal: "#4ade80", save: "#7dd3fc", miss: "#f87171" }[r.kind];
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const y = S * .245, sc = 1 + (t < .1 ? (1 - t / .1) * .3 : 0);
      const bg = ctx.createLinearGradient(0, 0, S, 0); bg.addColorStop(0, "rgba(0,0,0,0)"); bg.addColorStop(.2, "rgba(0,0,0,.6)"); bg.addColorStop(.8, "rgba(0,0,0,.6)"); bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg; ctx.fillRect(0, y - S * .07, S, S * .15);
      ctx.font = `900 ${Math.round(S * .085 * sc)}px ${FONT}`; ctx.lineWidth = S * .012; ctx.strokeStyle = "rgba(0,0,0,.75)";
      ctx.strokeText(r.text, S * .5, y - S * .012); ctx.fillStyle = col; ctx.fillText(r.text, S * .5, y - S * .012);
      ctx.font = `700 ${Math.round(S * .022)}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText([r.info, r.sub].filter(Boolean).join("  ·  "), S * .5, y + S * .05);
      if (r.kind === "goal" && t < .6) { for (let i = 0; i < 18; i++) { const an = i / 18 * Math.PI * 2, d = S * .25 * t; ctx.fillStyle = ["#fde047", "#4ade80", "#60a5fa", "#f472b6"][i % 4]; ctx.fillRect(S * .5 + Math.cos(an) * d, S * .48 + Math.sin(an) * d * .6, S * .01, S * .01); } }
      ctx.restore();
    }
  }

  window.Penalty = { drawBall, GOAL, ballPoint, kickLand, aimClamp, spread, keeperAt, bodyHit, DIVE_MS, SHOTS, TYPES, RUN, COLORS, DEFKIT, dur, missChance, resolve, state: calc, turn, rulesOf, aiKick, aiKeep, zoneName, kitOf, cleanName, LABEL };
  window.PenaltyBoardView = PenaltyBoardView;
})();
