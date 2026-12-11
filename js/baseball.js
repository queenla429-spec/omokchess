/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* ===== ⚾ 1:1 투타 대결 (야구) =====
   - 원정(흑 = 먼저 공격) vs 홈(백). 최대 3이닝(설정 1~3), 연장 없이 동점이면 무승부.
   - 투수: 구종을 고르고, 존 판(가운데 = 스트라이크 존) 아무 곳이나 눌러 ⚾ 공 표시를 놓고 던져요. (칸이 아니라 자유 조준)
   - 타자: 존 위의 🏏 배트 표시를 공이 올 곳에 맞추고, 타이밍에 맞춰 휘둘러요(클릭·탭·스페이스). 안 치면 그냥 보내요.
   - 한 이닝(초·말)에 정해진 점수(기본 5점)가 나면 바로 공수 교대 (수업 시간 맞추기, 0이면 제한 없음)
   - 기록(moves)은 공 하나마다 { t: 구종, z: 코스 칸, x·y: 공 위치(칸 단위 0~5), s: 친 칸(-1=안 침), sx·sy: 배트 위치, te: 타이밍 차이(ms), r: 결과 }
   - 규칙은 경기마다 g.bb = { inn, cap } 로 저장돼서 두 사람 화면이 똑같이 계산해요. */
(function () {
  const ZN = 5, EXT = 0;   // [변경] 연장 없음 — 3회까지만
  const P = {
    fb: { name: "직구", icon: "🔥", ms: 700, brk: [0, 0], desc: "빠르고 곧게" },
    sl: { name: "슬라이더", icon: "↪️", ms: 840, brk: [-1.3, 0], desc: "끝에서 옆으로" },
    cv: { name: "커브", icon: "🌙", ms: 980, brk: [0, -1.5], desc: "뚝 떨어져요" },
    ch: { name: "체인지업", icon: "🐢", ms: 1070, brk: [0, .35], desc: "느려져요" },
    fk: { name: "포크", icon: "🍴", ms: 860, brk: [0, -1.6], desc: "끝에서 뚝!" },   // [추가] 직구처럼 오다가 마지막에 갑자기 떨어져요
    // [추가] 새 구종 4개
    kn: { name: "너클", icon: "🦋", ms: 1150, brk: [0, 0], desc: "흔들흔들" },              // 회전 없이 나비처럼 흔들려요 · 어디로 갈지 몰라요
    cc: { name: "서클체인지", icon: "⭕", ms: 1040, brk: [1, -.7], desc: "느리게 휘며 떨어져요" },
    ts: { name: "투심", icon: "🌀", ms: 730, brk: [.6, -.45], desc: "빠르게 살짝 가라앉아요" },   // 땅볼이 잘 나와요
    sw: { name: "스위퍼", icon: "🧹", ms: 900, brk: [-2.1, .1], desc: "옆으로 크게 쓸어요" }
  };
  const TYPES = ["fb", "sl", "cv", "ch", "fk", "kn", "cc", "ts", "sw"];
  const EXTRA = TYPES.filter(t => t !== "fb"), DEF_ARS = ["sl", "cv", "ch"];
  const UNLOCK = { kn: 300, sw: 50, cc: 70, fk: 100 };   // [추가] 야구를 이만큼(판) 해야 열리는 구종   // [추가] 직구 + 학생이 고른 3개 구종
  const arsOf = a => { const v = (Array.isArray(a) ? a : String(a || "").split(",")).filter((t, i, l) => EXTRA.includes(t) && l.indexOf(t) === i).slice(0, 3); return v.length === 3 ? v : DEF_ARS.slice(); };
  // [추가] 숙련도: 던진 공 수로 Lv1~5. 레벨이 오를수록 더 휘고 · 조금 더 빠르고 · 치기 어려워져요
  const LV_AT = [0, 20, 60, 120, 200];
  const lvOf = n => { let l = 1; LV_AT.forEach((m, i) => { if ((n || 0) >= m) l = i + 1; }); return l; };
  const lvP = p => Math.max(1, Math.min(5, Math.round(Number(p && p.lv) || 1)));
  // [추가] 투구 파워(0~1): 셀수록 빨라요. 50% 아래로 던지면 실투(가운데로 몰림)가 잘 나와요
  const KMH = { fb: 145, sl: 133, cv: 118, ch: 126, fk: 138, kn: 108, cc: 127, ts: 143, sw: 131 };
  const pwOf = p => p && p.pw != null && isFinite(p.pw) ? Math.max(0, Math.min(1, +p.pw)) : .75;
  const durOf = p => Math.round((P[p && p.t] || P.fb).ms * (1.2 - .35 * pwOf(p)));
  const kmhOf = p => Math.round((KMH[p && p.t] || 140) * (.82 + .24 * pwOf(p)) + (lvP(p) - 1));   // 파워 75% · Lv1 직구 = 145km/h
  const wildOut = p => p && p.x != null && (p.x < .45 || p.x > 4.55 || p.y < .45 || p.y > 4.55);   // 존에서 너무 멀리 빠진 공
  const zx = z => z % ZN, zy = z => Math.floor(z / ZN);
  const isS = z => zx(z) >= 1 && zx(z) <= 3 && zy(z) >= 1 && zy(z) <= 3;
  const cheb = (a, b) => Math.max(Math.abs(zx(a) - zx(b)), Math.abs(zy(a) - zy(b)));
  const WINDUP = 900;   // 투구 동작 (ms)
  const rulesOf = r => {
    const inn = Math.max(1, Math.min(3, Math.round(Number(r && r.inn) || 3)));
    const c = r && r.cap != null ? Math.round(Number(r.cap)) : 5;
    return { inn, max: inn + EXT, cap: c > 0 ? Math.min(30, c) : 0 };
  };

  // ---- 판정: 한 공의 결과 ----
  const LABEL = { B: "볼", CS: "스트라이크!", SW: "헛스윙!", F: "파울", GO: "땅볼 아웃", FO: "뜬공 아웃", "1B": "안타!", "2B": "2루타!", "3B": "3루타!!", HR: "홈런!!!", DP: "병살타!!", WP: "폭투!", FC: "야수 선택", IS: "내야 안타!", TO: "주루사!", IHR: "그라운드 홈런!!!" };
  // [추가] 자유 조준: 공 위치(x, y)와 배트 위치(sx, sy)를 칸 단위(0~5)로 받아요
  const hasPt = p => p && p.x != null && p.y != null && isFinite(p.x) && isFinite(p.y);
  const inZoneXY = (x, y) => x >= 1 && x <= 4 && y >= 1 && y <= 4;
  const MEET = .35, REACH = 1.1;   // 이 거리(칸)까지는 정확히 맞힘 · 이보다 멀면 헛스윙
  //  [변경] 존 밖 공을 치면 대부분 아웃 · 배트 가운데에서 먼 곳에 맞으면 안타가 잘 안 나와요 · 홈런은 줄였어요
  function resolve(p, sw, te, rnd = Math.random, sp) {
    const pt = hasPt(p), inZ = pt ? inZoneXY(p.x, p.y) : isS(p.z);
    if (sw == null || sw < 0) return inZ ? "CS" : "B";
    const at = Math.abs(te || 0);
    let close, off = 0;   // off: 0(배트 한가운데) ~ 1(배트 끝)
    if (pt && hasPt(sp)) { const d = Math.hypot(sp.x - p.x, sp.y - p.y); if (d > REACH) return "SW"; off = d <= MEET ? 0 : (d - MEET) / (REACH - MEET); close = 1 - .75 * off; }
    else { const d = cheb(sw, p.z); if (d >= 2) return "SW"; close = d === 0 ? 1 : .4; off = d === 0 ? 0 : .7; }
    if (at > 260) return "SW";
    if (p.t === "sw" && off > 0) { off = Math.min(1, off + .15); close = 1 - .75 * off; }   // 스위퍼: 배트 끝에 맞기 쉬워요
    const pow = (1 - .04 * (lvP(p) - 1)) * (p.t === "kn" ? .9 : 1);   // 숙련도 · 너클
    const q = Math.min(1, (1 - at / 260) * close * (inZ ? 1 : .6) * (p.mis ? 1.3 : 1) * pow), r = rnd();   // 실투는 치기 좋아요
    let out;
    if (q < .2) out = "F";
    else if (q < .42) out = r < .48 ? "GO" : r < .8 ? "FO" : r < .92 ? "F" : "1B";
    else if (q < .65) out = r < .2 ? "GO" : r < .38 ? "FO" : r < .86 ? "1B" : "2B";
    else if (q < .85) out = r < .18 ? "FO" : r < .6 ? "1B" : r < .87 ? "2B" : r < .95 ? "3B" : "HR";
    else out = r < .3 ? "1B" : r < .72 ? "2B" : r < .82 ? "3B" : "HR";
    const hit = out === "1B" || out === "2B" || out === "3B" || out === "HR";
    if (hit) {
      const r2 = rnd(), pOut = 1 - (1 - (inZ ? 0 : .75)) * (1 - .6 * off);   // 존 밖: 75% 아웃 · 배트 끝: 최대 60% 아웃
      if (r2 < pOut) return r2 < pOut * .5 ? "GO" : "FO";
      if (p.t === "ts" && rnd() < .15) return "GO";   // 투심: 땅볼
    }
    return out;
  }

  // ---- 경기 상태: 기록을 처음부터 다시 계산 ----
  function fresh(rules) { const R = rulesOf(rules); return { R, inn: 1, half: 0, outs: 0, b: 0, s: 0, bases: [0, 0, 0], sc: [0, 0], hr: 0, over: false, winner: null, n: 0, ev: null, line: [[0], []], hits: [0, 0], ks: [0, 0] }; }
  function calc(moves, rules) {
    const st = fresh(rules);
    for (const m of moves || []) { if (st.over) break; apply(st, m); }
    return st;
  }
  function apply(st, m) {
    const R = st.R, bat = st.half, r = m && m.r;
    let ev = r, runs = 0, out = false, endPA = false;
    const adv = n => {
      const b = st.bases;
      if (n === 1) { runs += b[1] + b[2]; st.bases = [1, b[0], 0]; }
      else if (n === 2) { runs += b[1] + b[2]; st.bases = [0, 1, b[0]]; }
      else if (n === 3) { runs += b[0] + b[1] + b[2]; st.bases = [0, 0, 1]; }
      else { runs += b[0] + b[1] + b[2] + 1; st.bases = [0, 0, 0]; }
    };
    if (r === "WP") {   // [추가] 폭투: 볼 하나 + 주자가 한 베이스씩
      const b = st.bases; runs += b[2]; st.bases = [0, b[0], b[1]]; st.b++;
      if (st.b >= 4) { ev = "BB"; endPA = true; const c = st.bases; st.bases = [1, c[0] ? 1 : c[1], c[0] && c[1] ? 1 : c[2]]; if (c[0] && c[1] && c[2]) runs++; }
    } else if (r === "B") {
      st.b++;
      if (st.b >= 4) { ev = "BB"; endPA = true; const b = st.bases; if (b[0] && b[1] && b[2]) runs++; st.bases = [1, b[0] ? 1 : b[1], b[0] && b[1] ? 1 : b[2]]; }
    } else if (r === "CS" || r === "SW") {
      st.s++; if (st.s >= 3) { ev = "K"; out = true; endPA = true; st.ks[1 - bat]++; }
    } else if (r === "F") { if (st.s < 2) st.s++; }
    else if (r === "GO" || r === "FO") { out = true; endPA = true; }
    else if (r === "DP") { out = true; endPA = true; const b = st.bases; st.outs++; if (st.outs + 1 < 3 && b[2]) runs++; st.bases = [0, 0, b[1]]; }   // [추가] 병살타: 타자 + 1루 주자 아웃
    else if (r === "1B" || r === "2B" || r === "3B" || r === "HR") { adv({ "1B": 1, "2B": 2, "3B": 3, HR: 4 }[r]); endPA = true; st.hits[bat]++; }
    else if (r === "IP" && m.ip) {   // [추가] 인플레이 (야구장 화면에서 주루 · 송구로 정해진 결과)
      const ip = m.ip; endPA = true; runs = Math.max(0, ip.runs | 0); ev = ip.lab || "IP";
      st.bases = [ip.b && ip.b[0] ? 1 : 0, ip.b && ip.b[1] ? 1 : 0, ip.b && ip.b[2] ? 1 : 0];
      st.outs += Math.max(0, (ip.outs | 0) - 1); if (ip.outs > 0) out = true;
      if (ip.hit) st.hits[bat]++;
    }
    if (endPA) { st.b = 0; st.s = 0; }
    if (out) st.outs++;
    st.sc[bat] += runs; st.hr += runs;
    const L = st.line[bat]; L[st.inn - 1] = (L[st.inn - 1] || 0) + runs;
    st.n++;
    st.ev = { r: r === "IP" ? ev : r, ip: r === "IP", ev, runs, half: st.half, inn: st.inn, t: m && m.t, z: m && m.z, te: m && m.te, s: m && m.s, cap: false, change: false };
    // 끝내기: 말 공격(홈)이 마지막 회 이후 앞서면 바로 끝
    if (st.half === 1 && st.inn >= R.inn && st.sc[1] > st.sc[0]) { st.over = true; st.winner = 2; st.ev.walkoff = true; return st; }
    if (st.outs >= 3 || (R.cap && st.hr >= R.cap)) {
      st.ev.change = true; st.ev.cap = st.outs < 3;
      if (st.half === 0) {
        if (st.inn >= R.inn && st.sc[1] > st.sc[0]) { st.over = true; st.winner = 2; return st; }
        st.half = 1;
      } else {
        if (st.inn >= R.inn && st.sc[0] !== st.sc[1]) { st.over = true; st.winner = st.sc[0] > st.sc[1] ? 1 : 2; return st; }
        if (st.inn >= R.max) { st.over = true; st.winner = 0; return st; }
        st.inn++; st.half = 0;
      }
      st.outs = 0; st.b = 0; st.s = 0; st.bases = [0, 0, 0]; st.hr = 0;
      st.line[st.half][st.inn - 1] = st.line[st.half][st.inn - 1] || 0;
    }
    return st;
  }
  // 지금 누구 차례? 1=흑(원정) 2=백(홈). 투수 차례인지 타자 차례인지도 알려줘요.
  function turn(g) {
    const moves = (g && g.moves) || [], st = calc(moves, g && g.bb);
    const pitched = !!(g && g.pitch && g.pitch.n === moves.length);
    const batColor = st.half === 0 ? 1 : 2, pitColor = 3 - batColor;
    if (g && g.play && g.play.n === moves.length) return { st, pitched, batColor, pitColor, color: 0, phase: "play" };   // [추가] 야구장 화면 (주루 · 송구)
    return { st, pitched, batColor, pitColor, color: pitched ? batColor : pitColor, phase: pitched ? "bat" : "pitch" };
  }

  // ---- AI ----
  function gauss(rnd) { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function pickW(list, rnd) { const t = list.reduce((a, x) => a + x[1], 0); let r = rnd() * t; for (const [k, w] of list) { if ((r -= w) <= 0) return k; } return list[list.length - 1][0]; }
  const AI_ARS = { easy: ["sl", "cv", "ch"], normal: ["sl", "fk", "ts"], hard: ["sw", "fk", "cc"] };
  function aiPitch(st, level = "normal", rnd = Math.random, ars) {
    const A = arsOf(ars || AI_ARS[level] || AI_ARS.normal), fw = level === "easy" ? 66 : level === "hard" ? 30 : 40;
    const t = pickW([["fb", fw]].concat(A.map(x => [x, (100 - fw) / 3])), rnd);
    const inner = [], edge = [], outer = [];
    for (let z = 0; z < ZN * ZN; z++) { if (!isS(z)) outer.push(z); else if (z === 12) inner.push(z); else edge.push(z); }
    const anyOf = a => a[Math.floor(rnd() * a.length)];
    const needStrike = st && st.b >= 3;
    let z;
    if (level === "easy") z = rnd() < .5 ? 12 : rnd() < .85 || needStrike ? anyOf(edge) : anyOf(outer);
    else if (level === "hard") { const r = rnd(); z = needStrike ? (r < .85 ? anyOf(edge) : 12) : r < .05 ? 12 : r < .75 ? anyOf(edge) : anyOf(outer); }   // [변경] 50% 더 어렵게: 가운데는 거의 안 던져요
    else { const r = rnd(); z = needStrike ? (r < .75 ? anyOf(edge) : 12) : r < .12 ? 12 : r < .75 ? anyOf(edge) : anyOf(outer); }
    const pw = level === "easy" ? .3 + rnd() * .7 : level === "hard" ? .72 + rnd() * .28 : .58 + rnd() * .42;   // [추가] AI 투구 파워
    let x = zx(z) + .15 + rnd() * .7, y = zy(z) + .15 + rnd() * .7;
    if (level !== "easy" && z !== 12) {   // [추가] 보통 · 어려움: 존 경계선 근처(구석)를 노려서 치기 어렵게
      const k = level === "hard" ? .6 : .4, edgeTo = v => { const b = Math.abs(v - 1) < Math.abs(v - 4) ? 1 : 4; return v + (b + (v < b ? -.08 : .08) - v) * k; };
      if (zx(z) !== 2) x = edgeTo(x); if (zy(z) !== 2) y = edgeTo(y);
    }
    return { t, z, x: +Math.max(.05, Math.min(4.95, x)).toFixed(2), y: +Math.max(.05, Math.min(4.95, y)).toFixed(2), pw: +pw.toFixed(2), lv: level === "hard" ? 4 : level === "normal" ? 2 : 1 };
  }
  function aiSwing(p, st, level = "normal", rnd = Math.random) {
    if (hasPt(p)) {   // [추가] 자유 조준 공: 공 위치 근처를 노려요
      const inZ = inZoneXY(p.x, p.y), two = st && st.s >= 2;
      const sp = level === "easy" ? (inZ ? .72 : .45) : level === "hard" ? (inZ ? .92 : .13) : (inZ ? .84 : .25);   // [변경] 보통 · 어려움 50% 더 어렵게: 나쁜 공에 덜 속고 더 정확히 맞혀요
      if (rnd() > Math.min(.97, sp + (two ? .1 : 0))) return { sw: -1, te: 0 };
      const er = level === "easy" ? .7 : level === "hard" ? .3 : .44;
      const sx = Math.max(0, Math.min(4.99, p.x + gauss(rnd) * er)), sy = Math.max(0, Math.min(4.99, p.y + gauss(rnd) * er));
      const fast = 1 + (pwOf(p) - .75) * .6;   // 빠른 공일수록 타이밍이 조금 흔들려요
      const sd = (level === "easy" ? 190 : level === "hard" ? 74 : 110) * fast, bias = ["ch", "cv", "kn", "cc"].includes(p.t) ? (level === "hard" ? -10 : -37) : 0;
      const fy = p.t === "fk" ? (level === "hard" ? -.17 : -.37) : 0;   // 포크: 떨어지기 전 높이를 노리다 위로 헛치기 쉬워요
      return { sw: Math.floor(Math.max(0, sy + fy)) * ZN + Math.floor(sx), sx: +sx.toFixed(2), sy: +Math.max(0, sy + fy).toFixed(2), te: Math.round(gauss(rnd) * sd + bias) };
    }
    const inZ = isS(p.z), two = st && st.s >= 2;
    const sp = level === "easy" ? (inZ ? .72 : .45) : level === "hard" ? (inZ ? .88 : .22) : (inZ ? .8 : .32);
    if (rnd() > Math.min(.97, sp + (two ? .1 : 0))) return { sw: -1, te: 0 };
    const acc = level === "easy" ? .35 : level === "hard" ? .62 : .5;
    let sw = p.z;
    if (rnd() > acc) {
      const nb = []; for (let z = 0; z < ZN * ZN; z++) if (cheb(z, p.z) === 1) nb.push(z);
      sw = nb[Math.floor(rnd() * nb.length)];
    }
    const sd = level === "easy" ? 190 : level === "hard" ? 105 : 140;
    const bias = ["ch", "cv", "kn", "cc"].includes(p.t) ? (level === "hard" ? -15 : -55) : 0;   // 느린 공에 속아 빨리 휘둘러요
    return { sw, te: Math.round(gauss(rnd) * sd + bias) };
  }

  // ---- 코스 이름 ----
  function zoneName(z) {
    if (z == null || z < 0) return "";
    const x = zx(z), y = zy(z);
    const v = y === 0 ? "아주 높게" : y === 1 ? "높게" : y === 2 ? "가운데" : y === 3 ? "낮게" : "아주 낮게";
    const h = x === 0 ? "왼쪽 빠짐" : x === 1 ? "왼쪽" : x === 2 ? "가운데" : x === 3 ? "오른쪽" : "오른쪽 빠짐";
    return y === 2 && x === 2 ? "한가운데" : `${v} · ${h}`;
  }

  // =====================================================================
  //  선수 꾸미기 (이름 · 등번호 · 모자 · 상의 · 바지 색, 선생님이 주는 황금 유니폼)
  // =====================================================================
  const COLORS = ["#dc2626", "#f97316", "#16a34a", "#14b8a6", "#38bdf8", "#2563eb", "#1e3a8a", "#7c3aed", "#ec4899"];   // [변경] 검정·흰색·노랑은 승리의 유니폼 전용
  const DEFKIT = { 1: { cap: "#1e3a8a", top: "#bfdbfe", pants: "#1e3a8a", num: 7 }, 2: { cap: "#dc2626", top: "#d1d5db", pants: "#6b7280", num: 10 } };
  const cleanName = s => String(s || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 8);
  function kitOf(raw, side) {
    const d = DEFKIT[side] || DEFKIT[1], k = raw || {};
    const pick = (v, f) => COLORS.includes(v) ? v : f;
    const n = Math.round(Number(k.num));
    return { name: cleanName(k.name), team: cleanName(k.team), num: Number.isFinite(n) && n >= 0 && n <= 99 ? n : d.num, cap: pick(k.cap, d.cap), top: pick(k.top, d.top), pants: pick(k.pants, d.pants), gold: !!k.gold, vic: !!k.vic, bat: k.bat === "L" ? "L" : "R", ars: arsOf(k.ars) };   // [추가] 좌타(L) · 우타(R)
  }
  const shade = (hex, f) => { const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255; r = Math.round(Math.max(0, Math.min(255, r * f))); g = Math.round(Math.max(0, Math.min(255, g * f))); b = Math.round(Math.max(0, Math.min(255, b * f))); return `rgb(${r},${g},${b})`; };
  const light = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) > 150; };
  const GOLD = ["#fff3b0", "#f5c542", "#b8860b"];
  // 선수 그리기: x,y = 발 위치, k = 크기, pose: bat(방망이 각도 sw 0~1) / pitch(팔 w 0~1) / stand
  function drawPlayer(ctx, x, y, k, kitIn, pose = "stand", t = 0, face = 1) {
    const kit = kitIn || kitOf(null, 1), gold = kit.gold;
    const fillG = (x0, y0, x1, y1, base) => { if (!gold) return base; const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, GOLD[0]); g.addColorStop(.5, GOLD[1]); g.addColorStop(1, GOLD[2]); return g; };
    ctx.save(); ctx.translate(x, y); ctx.scale(face, 1);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.ellipse(0, 0, 15 * k, 3.6 * k, 0, 0, 7); ctx.fill();
    // 다리 (바지)
    const pants = gold ? "#fbf3d5" : kit.pants;
    ctx.strokeStyle = pants; ctx.lineWidth = 6.5 * k;
    const lStride = pose === "pitch" ? (t > .6 ? 8 : 3) : pose === "bat" ? 6 : 3;
    ctx.beginPath(); ctx.moveTo(-3.5 * k, -24 * k); ctx.lineTo(-lStride * k, -3 * k); ctx.moveTo(3.5 * k, -24 * k); ctx.lineTo(lStride * k + 2 * k, -3 * k); ctx.stroke();
    ctx.strokeStyle = "#111827"; ctx.lineWidth = 6 * k;   // 신발
    ctx.beginPath(); ctx.moveTo(-lStride * k - 2 * k, -2 * k); ctx.lineTo(-lStride * k + 2.5 * k, -2 * k); ctx.moveTo(lStride * k + 1 * k, -2 * k); ctx.lineTo(lStride * k + 5.5 * k, -2 * k); ctx.stroke();
    // 몸 (상의)
    const top = fillG(-9 * k, -50 * k, 9 * k, -22 * k, kit.top);
    ctx.fillStyle = top; ctx.strokeStyle = gold ? "#8a6a00" : shade(kit.top, .7); ctx.lineWidth = 1.2 * k;
    ctx.beginPath(); ctx.moveTo(-9 * k, -48 * k); ctx.quadraticCurveTo(0, -52 * k, 9 * k, -48 * k); ctx.lineTo(8 * k, -23 * k); ctx.lineTo(-8 * k, -23 * k); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = gold ? "#8a6a00" : kit.cap; ctx.fillRect(-8 * k, -26 * k, 16 * k, 3 * k);   // 벨트
    // 등번호
    ctx.fillStyle = gold ? "#5c3d00" : light(kit.top) ? (light(kit.cap) ? "#1f2937" : kit.cap) : "#ffffff";
    ctx.font = `900 ${Math.round(11 * k)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.save(); ctx.scale(face, 1); ctx.fillText(String(kit.num), 0, -36 * k); ctx.restore();
    // 팔
    ctx.strokeStyle = top; ctx.lineWidth = 5 * k;
    const skin = "#f2c39a";
    if (pose === "pitch") {
      const ang = t < .55 ? -Math.PI / 2 - t * 3 : t < .85 ? -2.2 + (t - .55) / .3 * 3.6 : 1.4;
      ctx.beginPath(); ctx.moveTo(7 * k, -45 * k); ctx.lineTo(7 * k + Math.cos(ang) * 15 * k, -45 * k + Math.sin(ang) * 15 * k); ctx.stroke();
      ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(7 * k + Math.cos(ang) * 16 * k, -45 * k + Math.sin(ang) * 16 * k, 2.6 * k, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-7 * k, -45 * k); ctx.lineTo(-13 * k, -35 * k); ctx.stroke();
      ctx.fillStyle = "#8b5a2b"; ctx.beginPath(); ctx.arc(-14 * k, -33 * k, 4.6 * k, 0, 7); ctx.fill();   // 글러브
    } else if (pose === "bat") {
      const ang = -2.35 + t * 3.3;
      ctx.beginPath(); ctx.moveTo(-6 * k, -45 * k); ctx.lineTo(3 * k, -40 * k); ctx.moveTo(6 * k, -45 * k); ctx.lineTo(4 * k, -40 * k); ctx.stroke();
      ctx.save(); ctx.translate(4 * k, -40 * k); ctx.rotate(ang);
      const bg = ctx.createLinearGradient(0, 0, 44 * k, 0); bg.addColorStop(0, "#6b3b14"); bg.addColorStop(.35, "#b97935"); bg.addColorStop(1, "#e2b072");
      ctx.strokeStyle = "#1f2937"; ctx.lineWidth = 3.4 * k; ctx.beginPath(); ctx.moveTo(-3 * k, 0); ctx.lineTo(10 * k, 0); ctx.stroke();
      ctx.strokeStyle = bg; ctx.lineWidth = 4.2 * k; ctx.beginPath(); ctx.moveTo(8 * k, 0); ctx.lineTo(44 * k, 0); ctx.stroke();
      ctx.lineWidth = 6 * k; ctx.beginPath(); ctx.moveTo(30 * k, 0); ctx.lineTo(44 * k, 0); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = gold ? "#fff3b0" : shade(kit.cap, .85); ctx.beginPath(); ctx.arc(4 * k, -40 * k, 3 * k, 0, 7); ctx.fill();   // 장갑
    } else {
      ctx.beginPath(); ctx.moveTo(-8 * k, -45 * k); ctx.lineTo(-11 * k, -31 * k); ctx.moveTo(8 * k, -45 * k); ctx.lineTo(11 * k, -31 * k); ctx.stroke();
    }
    // 머리 + 모자 (타자는 헬멧)
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -58 * k, 7.5 * k, 0, 7); ctx.fill();
    const capC = fillG(-9 * k, -70 * k, 9 * k, -56 * k, kit.cap);
    ctx.fillStyle = capC;
    if (pose === "bat") { ctx.beginPath(); ctx.arc(0, -59 * k, 8.8 * k, Math.PI * .92, Math.PI * 2.1); ctx.fill(); ctx.beginPath(); ctx.ellipse(-7.5 * k, -57 * k, 3.4 * k, 4.5 * k, 0, 0, 7); ctx.fill(); ctx.fillRect(2 * k, -61 * k, 11 * k, 3 * k); }
    else { ctx.beginPath(); ctx.arc(0, -60 * k, 7.9 * k, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -61 * k, 12 * k, 2.6 * k); }
    if (gold) {   // 황금 유니폼 반짝이
      ctx.fillStyle = "#fffbe6";
      for (const [sx, sy, sr] of [[-5, -44, 1.6], [6, -30, 1.3], [-3, -63, 1.2]]) { ctx.beginPath(); ctx.moveTo(sx * k, (sy - sr * 2) * k); ctx.lineTo((sx + sr * .5) * k, sy * k); ctx.lineTo(sx * k, (sy + sr * 2) * k); ctx.lineTo((sx - sr * .5) * k, sy * k); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }

  // =====================================================================
  //  화면 (포수 시점) — 다른 게임 판처럼 set / destroy, onPitch / onSwing 으로 전달
  // =====================================================================
  const FONT = "system-ui, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  const GRID = { cx: .5, cy: .615, c: .072 };   // 5×5 코스 판 (가운데 3×3 = 스트라이크 존)
  const TOP_H = .165, PANEL_Y = .822;
  const BASES = { home: [.5, .9], first: [.84, .5], second: [.5, .315], third: [.16, .5] };
  const unitXY = (ux, uy, S) => { const c = GRID.c * S; return { x: GRID.cx * S - c * 2.5 + ux * c, y: GRID.cy * S - c * 2.5 + uy * c }; };   // [추가] 칸 단위 → 화면
  const cellRect = (z, S) => { const c = GRID.c * S, x0 = GRID.cx * S - c * 2.5, y0 = GRID.cy * S - c * 2.5; return { x: x0 + zx(z) * c, y: y0 + zy(z) * c, w: c, h: c, cx: x0 + (zx(z) + .5) * c, cy: y0 + (zy(z) + .5) * c }; };
  const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

  class BaseballBoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.opts = opts;
      this.state = { moves: [], pitch: null, role: "watch", canAct: false, names: ["원정", "홈"], theme: null, kits: {}, rules: null };
      this.sel = { t: "fb", z: -1, x: null, y: null }; if (opts.interactive) window.__bbView = this;   // (테스트용)
      this.aim = { x: 2.5, y: 2.5 };   // [추가] 🏏 배트 표시 위치 (칸 단위)
      this.anim = null; this.res = null; this.swing = null; this.fly = null;
      this.seenN = null; cancelAnimationFrame(this.raf); this.raf = 0;
      this._ro = new ResizeObserver(() => this.draw()); this._ro.observe(canvas);
      if (opts.interactive) {
        this._down = e => this.onDown(e);
        canvas.addEventListener("pointerdown", this._down);
        this._move = e => this.onMove(e);
        canvas.addEventListener("pointermove", this._move);
        this._key = e => this.onKey(e);
        window.addEventListener("keydown", this._key);
      }
      this.draw();
    }
    destroy() {
      this._ro && this._ro.disconnect();
      this._down && this.canvas.removeEventListener("pointerdown", this._down);
      this._move && this.canvas.removeEventListener("pointermove", this._move);
      this._key && window.removeEventListener("keydown", this._key);
      clearTimeout(this._endT);
      cancelAnimationFrame(this.raf); this.dead = true;
    }
    get busy() { return !!(this.anim || this.pendingRes || (this.res && performance.now() - this.res.t0 < 1600)); }
    calc() { return calc(this.state.moves, this.state.rules); }
    playOn() { const p = this.state.play; return !!(p && window.BBPlay && !this.state.mini && p.n === (this.state.moves || []).length && !(this.anim && !this.anim.done)); }
    playKits() { const st = this.calc(), off = st.half === 0 ? 1 : 2; return { off: this.kit(off), def: this.kit(3 - off) }; }
    set(next) {
      Object.assign(this.state, next || {});
      const moves = this.state.moves || [], pitch = this.state.pitch;
      const pKey = pitch ? [pitch.n, pitch.t, pitch.z, pitch.x, pitch.y, pitch.pw].join(":") : "";
      if (pitch && pitch.n === moves.length && (!this.anim || this.anim.n !== pitch.n) && this._animKey !== pKey && !this.state.mini) {   // [수정] 같은 공은 한 번만 날아가요 (인플레이 중 다시 재생 X)
        this._animKey = pKey;
        this.anim = { n: pitch.n, t: pitch.t, z: pitch.z, x: pitch.x, y: pitch.y, t0: performance.now(), dur: durOf(pitch), weak: pwOf(pitch) < .5, kmh: kmhOf(pitch), lv: lvP(pitch), swung: false, done: false };
        this.swing = null; this.fly = null; this.gauge = null;
      }
      if (this.state.play && (!this._playKey || this._playKey !== this.state.play.at)) { this._playKey = this.state.play.at; this.playSel = []; }
      // [추가] AI 타자가 휘두를 때도 같은 타이밍에 스윙 모션
      const ai = this.state.aiSwing, a0 = this.anim;
      if (ai && a0 && ai.n === a0.n && !this.swing && ai.sw >= 0) this.swing = { t0: a0.t0 + WINDUP + a0.dur + (ai.te || 0), z: ai.sw, sx: ai.sx, sy: ai.sy, te: ai.te || 0 };
      if (this.seenN == null) this.seenN = moves.length;
      if (moves.length > this.seenN) {
        const st = this.calc(), m = moves[moves.length - 1];
        // [추가] 투수·관전 화면: 타자가 휘둘렀으면 그 타이밍에 스윙 모션을 보여 줘요
        if (m && m.s >= 0 && !this.swing && this.anim && this.anim.n === moves.length - 1) {
          const want = this.anim.t0 + WINDUP + this.anim.dur + (Number(m.te) || 0) - 90, now = performance.now();
          this.swing = { t0: now - want > 120 ? now - 40 : want, z: m.s, sx: m.sx, sy: m.sy, te: m.te || 0 };
        }
        this.pendingRes = { st, m, n: moves.length };
        this.seenN = moves.length;
        if (!this.anim || this.anim.n !== moves.length - 1) this.showRes();
      } else if (moves.length < this.seenN) this.seenN = moves.length;
      if (pitch == null && this.anim && this.anim.n !== moves.length - 1 && this.anim.n !== moves.length) this.anim = null;
      this.loop();
    }
    showRes() {
      const p = this.pendingRes; if (!p) return; this.pendingRes = null;
      const ev = p.st.ev || {}, m = p.m || {};
      const lbl = ev.ev === "K" ? "삼진 아웃!" : ev.ev === "BB" ? "볼넷!" : (LABEL[ev.r] || "");
      const good = ["1B", "2B", "3B", "HR", "IS", "IHR"].includes(ev.r) || ev.ev === "BB";
      const sub = [];
      if (m.s >= 0 && m.s != null) {
        const at = Math.abs(m.te || 0), far = hasPt(m) && m.sx != null ? Math.hypot(m.sx - m.x, m.sy - m.y) > REACH : cheb(m.s, m.z) >= 2;
        sub.push(far ? "배트 위치가 빗나갔어요" : at <= 40 ? "타이밍 완벽!" : at <= 110 ? (m.te < 0 ? "살짝 빨랐어요" : "살짝 늦었어요") : (m.te < 0 ? "너무 빨랐어요" : "너무 늦었어요"));
      }
      if (ev.runs) sub.push(`${ev.runs}점!`);
      if (ev.walkoff) sub.push("끝내기!");
      else if (ev.cap) sub.push(`이번 이닝 ${p.st.R.cap}점 — 공수 교대`);
      else if (ev.change && !p.st.over) sub.push("3아웃 — 공수 교대");
      this.res = { text: lbl, sub: sub.join(" · "), kind: ev.r === "HR" || ev.r === "IHR" ? "hr" : good || ev.r === "WP" ? "good" : ev.r === "B" || ev.r === "F" ? "mid" : "bad", t0: performance.now(), pitch: `${(P[m.t] || {}).icon || ""} ${(P[m.t] || {}).name || ""} ${kmhOf(m)}km/h · ${zoneName(m.z)}${m.mis ? " · 실투!" : ""}` };
      if (!ev.ip && ["1B", "2B", "3B", "HR", "FO", "GO", "DP", "F"].includes(ev.r)) {
        const c = hasPt(m) ? (q => ({ cx: q.x, cy: q.y }))(unitXY(m.x, m.y, 1)) : cellRect(m.z, 1);
        this.fly = { r: ev.r, x0: c.cx, y0: c.cy, t0: performance.now(), dir: ((m.te || 0) < 0 ? -1 : 1) * (this.kit(ev.half === 0 ? 1 : 2).bat === "L" ? -1 : 1) };   // 좌타자는 당겨 친 공이 반대쪽으로
        this.hitFx = { x: c.cx, y: c.cy, t0: performance.now(), big: ev.r === "HR" || ev.r === "3B" || ev.r === "2B", foul: ev.r === "F" };   // [추가] 배트에 맞은 순간 폭발 모양
      }
      clearTimeout(this._endT); this._endT = setTimeout(() => this.opts.onAnimEnd && this.opts.onAnimEnd(), 1700);   // 결과 창은 배너를 보고 나서
      this.loop();
    }
    loop() {
      if (this.raf || this.dead) return;
      const tick = () => {
        this.draw();
        const now = performance.now();
        if (this.anim && !this.anim.done) {
          const a = this.anim, arr = a.t0 + WINDUP + a.dur;
          if (now > arr + 380) {
            a.done = true;
            if (!a.swung && this.state.role === "bat" && this.state.canAct && this.opts.onSwing && this.state.pitch && this.state.pitch.n === a.n) { a.swung = true; this.opts.onSwing({ sw: -1, te: 0 }); }
            this.anim = null;
            if (this.pendingRes) this.showRes();
          }
        }
        const active = (this.state.play && !this.state.mini) || this.anim || (this.res && now - this.res.t0 < 2300) || (this.swing && now - this.swing.t0 < 2300) || (this.takeEnd && now - this.takeEnd < 700) || (this.fly && now - this.fly.t0 < 1500) || (this.state.role === "pitch" && this.state.canAct);
        this.raf = active ? requestAnimationFrame(tick) : 0;   // [수정] 반복이 겹치지 않게
      };
      this.raf = requestAnimationFrame(tick);
    }
    // ---- 입력 ----
    pt(e) { const r = this.canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
    // [추가] 화면 좌표(0~1) → 존 판 위치(칸 단위 0~5). 판 밖이면 null (살짝 바깥은 가장자리로)
    ptAt(x, y) {
      const c = GRID.c, ux = (x - (GRID.cx - c * 2.5)) / c, uy = (y - (GRID.cy - c * 2.5)) / c;
      if (ux < -.3 || uy < -.3 || ux > 5.3 || uy > 5.3) return null;
      return { x: +Math.max(0, Math.min(4.99, ux)).toFixed(2), y: +Math.max(0, Math.min(4.99, uy)).toFixed(2) };
    }
    onMove(e) {
      const st = this.state; if (st.mini || st.role !== "bat" || !st.canAct) return;
      const q = this.ptAt(...Object.values(this.pt(e))); if (q) { this.aim = q; if (!this.raf) this.draw(); }
    }
    zoneAt(x, y) {
      const c = GRID.c, x0 = GRID.cx - c * 2.5, y0 = GRID.cy - c * 2.5;
      const gx = Math.floor((x - x0) / c), gy = Math.floor((y - y0) / c);
      if (gx < 0 || gy < 0 || gx >= ZN || gy >= ZN) return -1;
      return gy * ZN + gx;
    }
    btns() {   // 투수 버튼 위치 (0~1 좌표)
      const st = this.calc(), pit = st.half === 0 ? 2 : 1, list = ["fb"].concat(((this.state.ars || {})[pit]) || this.kit(pit).ars);   // [변경] 직구 + 내가 고른 3개
      const out = list.map((t, i) => ({ id: t, x: .035 + i * .1475, y: PANEL_Y + .03, w: .135, h: .13 }));
      out.push({ id: "throw", x: .64, y: PANEL_Y + .03, w: .325, h: .13 });
      return out;
    }
    onDown(e) {
      const st = this.state; if (st.mini) return;
      const { x, y } = this.pt(e);
      if (this.playOn()) {   // [추가] 주루 · 송구 버튼
        for (const b of this.playBtns || []) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.base != null) this.playKey(b.base);
          else if (b.id === "go") this.playGo();
          else if (this.opts.onPlayDef) this.opts.onPlayDef(b.id);
          this.draw(); return;
        }
        return;
      }
      if (st.role === "pitch" && st.canAct && !this.anim) {
        if (this.gauge) { this.lockGauge(); return; }   // [추가] 게이지가 움직이는 중이면 어디를 눌러도 그 힘으로 던져요
        for (const b of this.btns()) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.id === "throw") { if (this.sel.z >= 0 && this.opts.onPitch) { this.gauge = { t0: performance.now() }; this.loop(); } }
          else this.sel.t = b.id;
          this.draw(); return;
        }
        const q = this.ptAt(x, y);   // [변경] 칸이 아니라 존 판 아무 곳이나
        if (q) { this.sel.x = q.x; this.sel.y = q.y; this.sel.z = Math.floor(q.y) * ZN + Math.floor(q.x); this.draw(); }
        return;
      }
      if (st.role === "bat" && st.canAct) { const q = this.ptAt(x, y); if (q) this.aim = q; this.trySwing(); }
    }
    // [추가] ⚾ 투구 파워 게이지 (알까기처럼 빠르게 오르내려요) — 50% 아래면 실투가 잘 나와요
    gaugeVal(now) { if (!this.gauge) return 0; const t = (now - this.gauge.t0) / 430; return 1 - Math.abs((t % 2) - 1); }
    lockGauge() {
      if (!this.gauge || this.sel.z < 0 || !this.opts.onPitch) { this.gauge = null; return; }
      const pw = +this.gaugeVal(performance.now()).toFixed(2); this.gauge = null;
      this.opts.onPitch({ t: this.sel.t, z: this.sel.z, x: this.sel.x, y: this.sel.y, pw }); this.sel.z = -1; this.sel.x = this.sel.y = null; this.draw();
    }
    // [추가] 주루: 방향키 ↑ 2루 · ← 3루 · ↓ 홈 / Space·Enter 결정
    playKey(base) { const pl = this.state.play; if (!pl || pl.off) return; const n = window.BBPlay.keyAct(pl.h, this.playSel || [], base); if (!n) return; this.playSel = n; this.opts.onPlaySel && this.opts.onPlaySel(n.slice()); this.draw(); }
    playToggle(k) { this.playSel = this.playSel || []; this.playSel[k] = this.playSel[k] ? 0 : 1; const x = []; for (let i = 0; i < 4; i++) x[i] = this.playSel[i] ? 1 : 0; this.opts.onPlaySel && this.opts.onPlaySel(x); this.draw(); }
    playGo() { const x = []; for (let i = 0; i < 4; i++) x[i] = (this.playSel || [])[i] ? 1 : 0; this.opts.onPlayOff && this.opts.onPlayOff(x); }
    onKey(e) {
      const st0 = this.state;
      if (this.playOn() && st0.playMe === "off" && window.BBPlay.stageOf(st0.play, this.opts.now ? this.opts.now() : Date.now()) === "off") {
        const base = { ArrowUp: 2, ArrowLeft: 3, ArrowDown: 4, ArrowRight: 1 }[e.code];
        if (base) { e.preventDefault(); this.playKey(base); return; }
        if (e.code === "Space" || e.code === "Enter") { e.preventDefault(); this.playGo(); return; }
      }
      if (!st0.mini && st0.role === "pitch" && st0.canAct && !this.anim && e.code === "Space") { e.preventDefault(); if (this.gauge) this.lockGauge(); else if (this.sel.z >= 0) { this.gauge = { t0: performance.now() }; this.loop(); } return; }
      const st = this.state; if (st.mini || st.role !== "bat" || !st.canAct) return;
      if (e.code === "Space") { e.preventDefault(); this.trySwing(); }   // 배트 표시가 있는 곳으로 휘둘러요
    }
    trySwing() {
      const a = this.anim; if (!a || a.swung || a.done) return;
      const now = performance.now(), rel = a.t0 + WINDUP;
      if (now < rel) return;   // 아직 공을 안 던졌어요
      a.swung = true;
      const sx = this.aim.x, sy = this.aim.y, z = Math.floor(sy) * ZN + Math.floor(sx);
      const te = Math.round(now - (rel + a.dur));
      this.swing = { t0: now - 90, z, sx, sy, te };   // 누른 순간이 '맞히는 순간'이 되게
      this.opts.onSwing && this.opts.onSwing({ sw: z, sx, sy, te });
      this.loop();
    }
    kit(side) { return kitOf((this.state.kits || {})[side], side); }
    // [추가] 타자 동작 단계: 준비(까딱) → 투수 와인드업에 맞춰 다리 들기 → 내딛기 → (휘두르면) 스윙 → 피니시 → 천천히 준비 자세로
    batPhase(now, a, state) {
      if (state.mini) return { t: 0, mix: 0, waggle: 0 };
      const sw = this.swing;
      if (sw) {
        const d = now - sw.t0;
        if (d >= 0) {
          const t = d < 90 ? .25 + .25 * d / 90 : .5 + .5 * Math.min(1, (d - 90) / 300);   // 90ms에 맞히고, 0.3초 동안 감아 돌려요
          return { t, mix: d > 1400 ? (d - 1400) / 500 : 0, waggle: 0 };
        }
      }
      if (a || sw) {   // 공이 날아오는 중 (안 휘두름 또는 휘두르기 전)
        const p = a || {}, e = now - (p.t0 || now), arr = WINDUP + (p.dur || 0);
        if (!a) { const back = this.takeEnd ? (now - this.takeEnd) / 450 : 1; return { t: .25, mix: back, waggle: 0 }; }
        let t = e < 380 ? 0 : e < 720 ? .12 * (e - 380) / 340 : e < WINDUP + 90 ? .12 + .13 * (e - 720) / (WINDUP + 90 - 720) : .25;
        this.takeEnd = now;
        const mix = e > arr + 220 ? (e - arr - 220) / 450 : 0;   // 그냥 보냈으면 다시 준비 자세로
        return { t, mix, waggle: e < 380 ? Math.sin(now / 160) * .08 : 0 };
      }
      if (this.takeEnd && now - this.takeEnd < 700) return { t: .25, mix: Math.min(1, (now - this.takeEnd) / 450 + .5), waggle: 0 };
      return { t: 0, mix: 0, waggle: Math.sin(now / 320) * .07 };
    }
    // ---- 그리기 ----
    draw() {
      const { canvas, ctx, state } = this;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const S = Math.max(160, Math.round((canvas.clientWidth || 320) * dpr));
      if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
      const now = performance.now();
      if (this.playOn()) { this.playBtns = window.BBPlay.draw(ctx, S, state.play, this.opts.now ? this.opts.now() : Date.now(), state.playMe, this.playKits(), { night: state.theme === "victory" || state.theme === "s0", sel: state.playMe === "off" ? this.playSel : null, run: this.playRun || (this.playRun = {}) }); return; }   // [추가] 야구장 전체 화면
      const st = state.mini ? Object.assign(fresh(), { inn: 3, half: 1, sc: [2, 3], bases: [1, 0, 1], b: 2, s: 2, outs: 2, line: [[0, 1, 1], [2, 0, 1]], hits: [5, 6] }) : this.calc();
      const batSide = st.half === 0 ? 1 : 2, pitSide = 3 - batSide;
      this.field(ctx, S, state.theme);
      // 주자
      const F = window.SportFigure;
      [["first", 0], ["second", 1], ["third", 2]].forEach(([b, i]) => { if (st.bases[i]) { const [bx, by] = BASES[b]; F.draw(ctx, bx * S, by * S + S * .004, S * .00056, { kit: this.kit(batSide), sport: "bb", pose: "lead" }); } });
      // 투수
      const a = this.anim, wind = a ? Math.min(1, (now - a.t0) / WINDUP) : state.mini ? .95 : 0;
      F.draw(ctx, S * .5, S * .405, S * .00086, { kit: this.kit(pitSide), sport: "bb", pose: F.pitchPose(state.mini ? .2 : wind), glove: true });
      if (a && a.weak && now - a.t0 < WINDUP + a.dur + 600) {   // [추가] 힘 빠진 공: 투수 머리 위에 느낌표
        const bob = Math.sin(now / 90) * S * .004, ex = S * .5, ey = S * .292 + bob;
        ctx.save(); ctx.fillStyle = "#fde047"; ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = S * .003; ctx.beginPath(); ctx.arc(ex, ey, S * .022, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#b91c1c"; ctx.font = `900 ${Math.round(S * .032)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", ex, ey + S * .002); ctx.restore();
      }
      this.grid(ctx, S, state.theme);
      // 투수가 고른 칸 (내 투구 차례에만 보여요)
      if (state.role === "pitch" && state.canAct && !a && this.sel.z >= 0) {   // [변경] ⚾ 공 표시 (자유 조준)
        const q = this.sel.x != null ? unitXY(this.sel.x, this.sel.y, S) : (c => ({ x: c.cx, y: c.cy }))(cellRect(this.sel.z, S)), pulse = .5 + Math.sin(now / 180) * .5;
        ctx.save(); ctx.strokeStyle = `rgba(255,216,77,${.5 + pulse * .4})`; ctx.lineWidth = S * .004; ctx.setLineDash([S * .008, S * .006]);
        ctx.beginPath(); ctx.arc(q.x, q.y, S * (.032 + pulse * .006), 0, 7); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.globalAlpha = .9; this.ballAt(ctx, S, q.x, q.y, S * .022); ctx.restore();
      }
      // 타자
      const bp = this.batPhase(now, a, state);
      const lefty = this.kit(batSide).bat === "L";   // [추가] 좌타자는 반대쪽 타석에 서요
      if (lefty) { ctx.save(); ctx.translate(S, 0); ctx.scale(-1, 1); }
      (F.drawBatterBack || F.drawBatterSide)(ctx, S * .2, S * .815, S * .0034, {   // [변경 12-11] 뒷모습 타자 (등 · 헬멧 뒤 · 얼굴 옆 두 손)
         kit: this.kit(batSide), t: bp.t, mix: bp.mix, waggle: bp.waggle, bat: (state.gear || {})[batSide] ? "vic" : null, mirror: lefty });
      if (lefty) ctx.restore();
      // 이름표
      this.tag(ctx, S, lefty ? S * .88 : S * .12, S * .375, this.kit(batSide), state.names[batSide - 1], lefty ? "좌타" : "우타");
      this.tag(ctx, S, S * .5, S * .405 + S * .004, this.kit(pitSide), state.names[pitSide - 1], "투수", true);
      // [추가] 🏏 배트 표시: 내가 칠 차례면 늘 보여요 · 휘두른 곳도 잠깐 보여 줘요
      if (state.role === "bat" && state.canAct && !(this.swing && now - this.swing.t0 < 900)) this.batMark(ctx, S, this.aim.x, this.aim.y, a && now > a.t0 + WINDUP ? 1 : .7, now);
      if (this.swing && this.swing.sx != null && now - this.swing.t0 < 1100 && now >= this.swing.t0) this.batMark(ctx, S, this.swing.sx, this.swing.sy, 1 - (now - this.swing.t0) / 1100, now, true);
      if (a) this.ball(ctx, S, a, now);
      if (a && now > a.t0 + WINDUP && now < a.t0 + WINDUP + a.dur + 1800) {   // [추가] 🚀 구속 전광판
        const pt = P[a.t] || P.fb, bx = S * .835, by = S * .215, bw = S * .27, bh = S * .072;
        ctx.save(); ctx.fillStyle = "rgba(2,6,23,.82)"; rr(ctx, bx - bw / 2, by, bw, bh, S * .012); ctx.fill(); ctx.strokeStyle = "#facc15"; ctx.lineWidth = S * .003; ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fde047"; ctx.font = `900 ${Math.round(S * .036)}px ${FONT}`; ctx.fillText(`${a.kmh}km/h`, bx, by + bh * .42);
        ctx.fillStyle = "#cbd5e1"; ctx.font = `700 ${Math.round(S * .015)}px ${FONT}`; ctx.fillText(`${pt.icon} ${pt.name} · Lv${a.lv || 1}`, bx, by + bh * .84); ctx.restore();
      }
      if (state.mini) this.ballAt(ctx, S, .53 * S, .5 * S, S * .02);
      if (!a && this.lastTrail && this.res && now - this.res.t0 < 2300) this.drawTrail(ctx, S, this.lastTrail, Math.max(0, 1 - (now - this.res.t0) / 2300), "255,255,255", true);   // 방금 공이 온 길
      if (this.fly) this.flyBall(ctx, S, now);
      if (this.hitFx && now - this.hitFx.t0 < 520) this.hitBurst(ctx, S, now);
      this.board(ctx, S, st, state);
      this.panel(ctx, S, st, state, now);
      if (this.res && now - this.res.t0 < 2300) this.banner(ctx, S, now);
    }
    tag(ctx, S, x, y, kit, fallback, role, small) {
      if (this.state.mini) return;
      const nm = kit.name || String(fallback || "").slice(0, 6);
      const txt = `#${kit.num} ${nm}` + (role === "좌타" || role === "우타" ? ` · ${role}` : "");
      ctx.save(); ctx.font = `800 ${Math.round(S * (small ? .017 : .021))}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const w = ctx.measureText(txt).width + S * .03, h = S * (small ? .028 : .034);
      ctx.fillStyle = kit.gold ? "rgba(120,86,0,.88)" : "rgba(15,23,42,.78)"; rr(ctx, x - w / 2, y, w, h, h / 2); ctx.fill();
      ctx.strokeStyle = kit.gold ? "#ffd84d" : kit.cap; ctx.lineWidth = S * .003; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillText(txt, x, y + h / 2 + 1);
      ctx.restore();
    }
    field(ctx, S, theme) {
      const night = theme === "victory", s0 = theme === "s0";
      // 하늘 · 관중석 · 펜스
      const sky = ctx.createLinearGradient(0, S * TOP_H, 0, S * .27);
      if (night) { sky.addColorStop(0, "#070d2e"); sky.addColorStop(1, "#1f3570"); }
      else if (s0) { sky.addColorStop(0, "#2a0f45"); sky.addColorStop(1, "#6d3796"); }
      else { sky.addColorStop(0, "#6cc3f7"); sky.addColorStop(1, "#bfe7ff"); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, S, S * .27);
      ctx.fillStyle = night ? "#20253f" : s0 ? "#34204d" : "#5b6474"; ctx.fillRect(0, S * .195, S, S * .065);
      for (let i = 0; i < 90; i++) { ctx.fillStyle = ["#f87171", "#fbbf24", "#60a5fa", "#f9fafb", "#34d399", "#f472b6"][i % 6]; const x = ((i * 37) % 101) / 100, y = .2 + ((i * 13) % 6) / 100; ctx.beginPath(); ctx.arc(x * S, y * S, S * .0045, 0, 7); ctx.fill(); }
      if (night || s0) {
        for (const x of [.08, .92]) {
          const lg = ctx.createRadialGradient(x * S, S * .2, 0, x * S, S * .2, S * .16);
          lg.addColorStop(0, night ? "rgba(255,236,170,.9)" : "rgba(255,170,255,.85)"); lg.addColorStop(1, "rgba(255,230,150,0)");
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x * S, S * .2, S * .16, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = night ? "#0c4a2b" : "#13693f"; ctx.fillRect(0, S * .258, S, S * .022);
      ctx.fillStyle = night ? "#ffd166" : "#ffe066"; ctx.fillRect(0, S * .258, S, S * .0035);
      // 잔디 (줄무늬)
      const gr = ctx.createLinearGradient(0, S * .28, 0, S);
      gr.addColorStop(0, night ? "#1b6e36" : "#46b357"); gr.addColorStop(1, night ? "#0f4f25" : "#2a8a3b");
      ctx.fillStyle = gr; ctx.fillRect(0, S * .28, S, S * .72);
      ctx.save(); ctx.globalAlpha = .1; ctx.fillStyle = "#fff";
      for (let i = 0; i < 9; i++) if (i % 2) { const a = i / 9, b = (i + 1) / 9; ctx.beginPath(); ctx.moveTo(S * a, S * .28); ctx.lineTo(S * b, S * .28); ctx.lineTo(S * (b * 2.4 - .7), S); ctx.lineTo(S * (a * 2.4 - .7), S); ctx.fill(); }
      ctx.restore();
      // 내야 흙 (다이아몬드) + 잔디 + 베이스 라인
      const B = BASES, P_ = ([x, y]) => [x * S, y * S];
      const dirt = night ? "#a86e3a" : "#c98b4f", dirtD = night ? "#93602f" : "#b67a42";
      ctx.fillStyle = dirt; ctx.beginPath();
      const [hx, hy] = P_(B.home), [fx, fy] = P_(B.first), [sx, sy] = P_(B.second), [tx, ty] = P_(B.third);
      ctx.moveTo(hx, hy + S * .05); ctx.lineTo(fx + S * .09, fy); ctx.quadraticCurveTo(S * .5, sy - S * .09, tx - S * .09, ty); ctx.closePath(); ctx.fill();
      ctx.fillStyle = night ? "#1d7239" : "#3fa850";
      ctx.beginPath(); ctx.moveTo(hx, hy - S * .07); ctx.lineTo(fx - S * .06, fy + S * .005); ctx.lineTo(sx, sy + S * .04); ctx.lineTo(tx + S * .06, ty + S * .005); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = S * .004;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(S * 1.08, S * .31); ctx.moveTo(hx, hy); ctx.lineTo(-S * .08, S * .31); ctx.stroke();
      // 마운드
      ctx.fillStyle = dirtD; ctx.beginPath(); ctx.ellipse(S * .5, S * .405, S * .055, S * .017, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(S * .487, S * .401, S * .026, S * .004);
      // 베이스
      for (const [x, y] of [B.first, B.second, B.third]) {
        ctx.save(); ctx.translate(x * S, y * S); ctx.scale(1, .55); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = S * .002; ctx.fillRect(-S * .012, -S * .012, S * .024, S * .024); ctx.strokeRect(-S * .012, -S * .012, S * .024, S * .024); ctx.restore();
      }
      // 타석 흙
      ctx.fillStyle = dirt; ctx.beginPath(); ctx.ellipse(S * .5, S * .86, S * .36, S * .11, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = S * .003;
      ctx.strokeRect(S * .15, S * .76, S * .14, S * .07);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(S * .46, S * .81); ctx.lineTo(S * .54, S * .81); ctx.lineTo(S * .54, S * .822); ctx.lineTo(S * .5, S * .835); ctx.lineTo(S * .46, S * .822); ctx.closePath(); ctx.fill();
    }
    grid(ctx, S, theme) {
      const c = GRID.c * S, x0 = GRID.cx * S - c * 2.5, y0 = GRID.cy * S - c * 2.5;
      const gold = theme === "victory";
      ctx.save();
      ctx.fillStyle = "rgba(10,20,40,.16)"; rr(ctx, x0 - S * .006, y0 - S * .006, c * 5 + S * .012, c * 5 + S * .012, S * .014); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = Math.max(1, S * .0018); ctx.setLineDash([S * .006, S * .007]);
      rr(ctx, x0, y0, c * 5, c * 5, S * .01); ctx.stroke();   // [변경] 칸 줄 없이 판 테두리만 (자유 조준)
      ctx.setLineDash([]);
      const zg = ctx.createLinearGradient(0, y0 + c, 0, y0 + c * 4); zg.addColorStop(0, "rgba(255,255,255,.2)"); zg.addColorStop(1, "rgba(255,255,255,.08)");
      ctx.fillStyle = zg; ctx.fillRect(x0 + c, y0 + c, c * 3, c * 3);
      ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = Math.max(1, S * .0022);
      ctx.strokeStyle = gold ? "#ffd166" : "#ffffff"; ctx.lineWidth = S * .0065;
      ctx.shadowColor = gold ? "#ffcf33" : "rgba(255,255,255,.6)"; ctx.shadowBlur = S * .015;
      rr(ctx, x0 + c, y0 + c, c * 3, c * 3, S * .006); ctx.stroke();
      ctx.restore();
    }
    batMark(ctx, S, ux, uy, alpha, now, swung) {   // 배트 모양 표시 (가운데 동그라미 = 맞는 자리)
      const q = unitXY(ux, uy, S), c = GRID.c * S, gold = (this.state.gear || {})[this.calc().half === 0 ? 1 : 2];
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.strokeStyle = swung ? "rgba(255,216,77,.95)" : "rgba(255,255,255,.85)"; ctx.lineWidth = S * .0035; ctx.setLineDash(swung ? [] : [S * .007, S * .006]);
      ctx.beginPath(); ctx.arc(q.x, q.y, c * MEET, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.translate(q.x, q.y); ctx.rotate(swung ? -.15 : -.62 + Math.sin(now / 260) * .04);
      const L = c * 1.9; ctx.translate(-L * .3, 0);   // 배트 굵은 부분(맞는 자리)이 동그라미에 오게
      const wood = gold ? ["#1e3a8a", "#d4a017"] : ["#d8a464", "#a86b32"];
      const g = ctx.createLinearGradient(0, -c * .14, 0, c * .14); g.addColorStop(0, wood[0]); g.addColorStop(1, wood[1]);
      ctx.fillStyle = g; ctx.strokeStyle = "rgba(60,30,10,.7)"; ctx.lineWidth = S * .002;
      ctx.beginPath(); ctx.moveTo(-L * .62, -c * .05); ctx.quadraticCurveTo(-L * .1, -c * .07, L * .1, -c * .15); ctx.lineTo(L * .36, -c * .16);
      ctx.arc(L * .36, 0, c * .16, -Math.PI / 2, Math.PI / 2); ctx.lineTo(L * .1, c * .15); ctx.quadraticCurveTo(-L * .1, c * .07, -L * .62, c * .05); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = gold ? "#f5c542" : "#3f2a14"; ctx.beginPath(); ctx.ellipse(-L * .64, 0, c * .05, c * .08, 0, 0, 7); ctx.fill();   // 손잡이 끝
      ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(0, 0, S * .005, 0, 7); ctx.fill();
      ctx.restore();
    }
    ballAt(ctx, S, x, y, r) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(x, y + r * 1.6, r * .9, r * .3, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(1, "#d9d6cf");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = "#e11d48"; ctx.lineWidth = Math.max(1, r * .14);
      ctx.beginPath(); ctx.arc(x - r * 1.05, y, r * .8, -.9, .9); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + r * 1.05, y, r * .8, Math.PI - .9, Math.PI + .9); ctx.stroke();
      ctx.restore();
    }
    // [추가] 공 궤적: 날아온 길을 꼬리처럼 그려요 (끝난 뒤에도 잠깐 점선으로 남아요)
    trailPush(list, x, y, S) { const L = list[list.length - 1]; if (!L || Math.hypot(L[0] - x / S, L[1] - y / S) > .004) list.push([x / S, y / S]); if (list.length > 80) list.shift(); }
    drawTrail(ctx, S, list, alpha = 1, col = "255,255,255", dashed = false) {
      if (!list || list.length < 2) return;
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (dashed) { ctx.setLineDash([S * .012, S * .012]); ctx.strokeStyle = `rgba(${col},${.55 * alpha})`; ctx.lineWidth = S * .005; ctx.beginPath(); list.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x * S, y * S)); ctx.stroke(); ctx.restore(); return; }
      const n = list.length;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        ctx.strokeStyle = `rgba(255,214,77,${.15 * alpha * t})`; ctx.lineWidth = S * (.004 + .03 * t); ctx.beginPath(); ctx.moveTo(list[i - 1][0] * S, list[i - 1][1] * S); ctx.lineTo(list[i][0] * S, list[i][1] * S); ctx.stroke();
        ctx.strokeStyle = `rgba(${col},${.85 * alpha * t})`; ctx.lineWidth = S * (.002 + .012 * t); ctx.beginPath(); ctx.moveTo(list[i - 1][0] * S, list[i - 1][1] * S); ctx.lineTo(list[i][0] * S, list[i][1] * S); ctx.stroke();
      }
      ctx.restore();
    }
    ball(ctx, S, a, now) {
      const rel = a.t0 + WINDUP; if (now < rel) return;
      const pt = P[a.t] || P.fb;
      let p = (now - rel) / a.dur;
      if (a.t === "ch" || a.t === "cc") p = p < .5 ? p * 1.3 : .65 + (p - .5) * .7;   // 체인지업: 빠르게 오다 느려져요
      const end = a.x != null ? (q => ({ cx: q.x, cy: q.y }))(unitXY(a.x, a.y, S)) : cellRect(a.z, S), sx = S * .51, sy = S * .345;
      const bm = 1 + .1 * ((a.lv || 1) - 1);   // 숙련도가 높을수록 더 휘어요
      const fx = end.cx + pt.brk[0] * bm * GRID.c * S, fy = end.cy + pt.brk[1] * bm * GRID.c * S;
      const q = Math.min(p, 1.15), b = ease(a.t === "fk" ? .8 : .6, 1, q);   // 포크는 늦게 · 갑자기 떨어져요
      const wob = (qq, k) => a.t === "kn" ? Math.sin(qq * 17 + (a.n || 0) * 1.7 + k) * GRID.c * S * .22 * Math.min(1, qq) * (1 - Math.max(0, qq - .95) * 20) : 0;   // 너클: 흔들흔들
      const x = sx + (fx - sx) * Math.min(q, 1) + (end.cx - fx) * b + wob(q, 0);
      const y = sy + (fy - sy) * Math.min(q, 1) + (end.cy - fy) * b + wob(q * 1.3, 2) * .7;
      const r = S * (.005 + .018 * Math.pow(Math.min(q, 1), 2.2));   // [변경] 공을 더 작게
      if (p > .15 && p <= 1) {   // 잔상
        ctx.save(); ctx.globalAlpha = .25;
        const q2 = Math.max(0, q - .06), b2 = ease(a.t === "fk" ? .8 : .6, 1, q2);
        this.ballAt(ctx, S, sx + (fx - sx) * q2 + (end.cx - fx) * b2, sy + (fy - sy) * q2 + (end.cy - fy) * b2, r * .85);
        ctx.restore();
      }
      if (!a.trail) a.trail = [];
      if (p <= 1.05) this.trailPush(a.trail, x, y, S);
      this.lastTrail = a.trail;
      this.drawTrail(ctx, S, a.trail.slice(-26), 1);
      if (p <= 1.12) this.ballAt(ctx, S, x, y, r);
      if (p > .98 && p < 1.3 && !this.swing) {   // 포수 미트에 '퍽'
        ctx.save(); ctx.globalAlpha = 1 - (p - .98) / .32; ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .004;
        ctx.beginPath(); ctx.arc(end.cx, end.cy, S * .04 * (1 + (p - .98) * 3), 0, 7); ctx.stroke(); ctx.restore();
      }
    }
    // [추가] 공이 배트에 맞은 순간: 폭발 모양 (장타는 크게 · 파울은 작게)
    hitBurst(ctx, S, now) {
      const f = this.hitFx, k = (now - f.t0) / 520, X = f.x * S, Y = f.y * S, base = S * (f.big ? .06 : f.foul ? .032 : .045), R = base * (.55 + k * .75);
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k * k);
      for (const [rr, col, n, rot] of [[1, "#f97316", 14, 0], [.72, "#fde047", 14, .22], [.4, "#ffffff", 10, .1]]) {
        ctx.fillStyle = col; ctx.beginPath();
        for (let i = 0; i < n * 2; i++) { const ang = i / (n * 2) * Math.PI * 2 + rot + k * .6, r2 = (i % 2 ? .48 : 1) * R * rr * (i % 4 === 0 ? 1.12 : 1); ctx.lineTo(X + Math.cos(ang) * r2, Y + Math.sin(ang) * r2); }
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = S * .004; ctx.lineCap = "round";
      for (let i = 0; i < 8; i++) { const ang = i / 8 * Math.PI * 2 + .3, r1 = R * 1.05, r2 = R * (1.25 + k * .5); ctx.beginPath(); ctx.moveTo(X + Math.cos(ang) * r1, Y + Math.sin(ang) * r1); ctx.lineTo(X + Math.cos(ang) * r2, Y + Math.sin(ang) * r2); ctx.stroke(); }
      ctx.restore();
    }
    flyBall(ctx, S, now) {
      const f = this.fly, t = (now - f.t0) / 1300; if (t > 1.15) return;
      const far = { HR: [.5 + f.dir * .18, .05], "3B": [.5 + f.dir * .36, .3], "2B": [.5 - f.dir * .3, .32], "1B": [.5 - f.dir * .14, .4], FO: [.5 + f.dir * .05, .3], GO: [.5 + f.dir * .16, .48], DP: [.5 + f.dir * .08, .45], F: [f.dir < 0 ? -.05 : 1.05, .55] }[f.r] || [.5, .3];
      const x = (f.x0 + (far[0] - f.x0) * Math.min(1, t)) * S;
      const lift = f.r === "GO" || f.r === "DP" ? 0 : Math.sin(Math.min(1, t) * Math.PI) * (f.r === "HR" ? .2 : .13);
      const y = (f.y0 + (far[1] - f.y0) * Math.min(1, t) - lift) * S;
      const r = S * (.02 - .014 * Math.min(1, t));
      if (!f.trail) f.trail = [];
      if (t <= 1) this.trailPush(f.trail, x, y, S);
      this.drawTrail(ctx, S, f.trail.slice(-30), Math.max(0, 1.1 - t * .6), "255,240,200");
      this.ballAt(ctx, S, x, y, r);
      if (f.r === "HR" && t > .65) {
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - (t - .65) / .5);
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = S * .07 * (t - .55) * 3; ctx.fillStyle = ["#ffd700", "#ff5fbf", "#5fd3ff", "#7CFC00"][i % 4]; ctx.beginPath(); ctx.arc(S * far[0] + Math.cos(a) * d, S * .2 + Math.sin(a) * d, S * .008, 0, 7); ctx.fill(); }
        ctx.restore();
      }
    }
    board(ctx, S, st, state) {   // 위쪽 전광판 (이닝별 점수 · R · H · B/S/O)
      const h = S * TOP_H;
      ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#0b2a1c"); g.addColorStop(1, "#0f3a26");
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, h);
      ctx.fillStyle = "#ffd84d"; ctx.fillRect(0, h - S * .004, S, S * .004);
      ctx.textBaseline = "middle";
      const R = st.R || rulesOf(null), cols = Math.max(R.inn, st.inn);
      const nameW = S * .25, cw = Math.min(S * .055, (S * .43) / cols), x0 = S * .03 + nameW, rowY = [h * .48, h * .8], headY = h * .18;
      // 머리줄
      ctx.font = `700 ${Math.round(S * .019)}px ${FONT}`; ctx.fillStyle = "#9fd3b4"; ctx.textAlign = "center";
      for (let i = 0; i < cols; i++) ctx.fillText(String(i + 1), x0 + cw * (i + .5), headY);
      const rx = x0 + cw * cols + S * .012;
      ctx.fillStyle = "#ffd84d"; ctx.fillText("R", rx + S * .03, headY); ctx.fillStyle = "#9fd3b4"; ctx.fillText("H", rx + S * .085, headY);
      // 팀 줄
      const nm = state.names || ["원정", "홈"];
      for (let t = 0; t < 2; t++) {
        const y = rowY[t], kit = this.kit(t + 1), on = st.half === t && !st.over;
        if (on) { ctx.fillStyle = "rgba(255,216,77,.12)"; ctx.fillRect(S * .015, y - h * .15, rx + S * .115 - S * .015, h * .3); }
        ctx.fillStyle = kit.gold || kit.vic ? "#f5c542" : kit.top; rr(ctx, S * .03, y - S * .012, S * .024, S * .024, S * .005); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = S * .0015; ctx.stroke();
        ctx.textAlign = "left"; ctx.font = `800 ${Math.round(S * .024)}px ${FONT}`; ctx.fillStyle = on ? "#ffd84d" : "#fff";
        let label = kit.team || kit.name || String(nm[t] || ""); if (label.length > 7) label = label.slice(0, 7) + "…";   // [변경] 팀 이름이 있으면 전광판에 팀 이름
        ctx.fillText(`${on ? "▶ " : ""}${label}`, S * .065, y);
        ctx.textAlign = "center"; ctx.font = `700 ${Math.round(S * .024)}px ${FONT}`;
        for (let i = 0; i < cols; i++) {
          const v = st.line[t] && st.line[t][i];
          const played = v != null && (i < st.inn - 1 || (i === st.inn - 1 && (t < st.half || st.half === t || st.over)));
          ctx.fillStyle = played ? "#fff" : "rgba(255,255,255,.25)"; ctx.fillText(played ? String(v || 0) : "-", x0 + cw * (i + .5), y);
        }
        ctx.font = `900 ${Math.round(S * .03)}px ${FONT}`; ctx.fillStyle = "#ffd84d"; ctx.fillText(String(st.sc[t]), rx + S * .03, y);
        ctx.font = `700 ${Math.round(S * .024)}px ${FONT}`; ctx.fillStyle = "#d1fae5"; ctx.fillText(String(st.hits[t]), rx + S * .085, y);
      }
      // 이닝 · B S O
      const bx = S * .8;
      ctx.fillStyle = "rgba(0,0,0,.25)"; rr(ctx, bx - S * .015, S * .012, S * .2, h - S * .028, S * .012); ctx.fill();
      ctx.textAlign = "left"; ctx.font = `900 ${Math.round(S * .026)}px ${FONT}`; ctx.fillStyle = "#fff";
      ctx.fillText(st.over ? "경기 끝" : `${st.inn}회 ${st.half ? "말" : "초"}`, bx, h * .2);
      const dots = (lbl, n, max, col, y) => {
        ctx.font = `800 ${Math.round(S * .019)}px ${FONT}`; ctx.fillStyle = "#9fd3b4"; ctx.fillText(lbl, bx, y);
        for (let i = 0; i < max; i++) { ctx.fillStyle = i < n ? col : "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(bx + S * (.035 + i * .028), y, S * .0095, 0, 7); ctx.fill(); if (i < n) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = S * .01; ctx.fill(); ctx.restore(); } }
      };
      dots("B", st.b, 3, "#34d399", h * .45); dots("S", st.s, 2, "#fbbf24", h * .66); dots("O", st.outs, 2, "#f87171", h * .87);
      ctx.restore();
    }
    panel(ctx, S, st, state, now) {   // 아래쪽 조작판
      if (state.mini) return;
      const y0 = S * PANEL_Y;
      ctx.save();
      const pg = ctx.createLinearGradient(0, y0, 0, S); pg.addColorStop(0, "#0a1430"); pg.addColorStop(1, "#050a18");
      ctx.fillStyle = pg; ctx.fillRect(0, y0, S, S - y0);
      ctx.fillStyle = "rgba(255,216,77,.6)"; ctx.fillRect(0, y0, S, S * .003);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const msg = (t, y, sz = .028, col = "#fff", w = 800) => { ctx.font = `${w} ${Math.round(S * sz)}px ${FONT}`; ctx.fillStyle = col; ctx.fillText(t, S * .5, y); };
      if (state.over) { msg("경기 끝!", y0 + S * .09, .04, "#ffd84d", 900); ctx.restore(); return; }
      if (state.role === "pitch" && state.canAct && !this.anim) {
        for (const b of this.btns()) {
          const x = b.x * S, y = b.y * S, w = b.w * S, h = b.h * S, on = b.id === this.sel.t;
          const dis = b.id === "throw" && this.sel.z < 0;
          if (b.id === "throw" && this.gauge) {   // 파워 게이지
            const v = this.gaugeVal(now), pad = h * .12, bx = x + pad, bw = w - pad * 2, by = y + h * .42, bh = h * .32;
            ctx.fillStyle = "rgba(255,255,255,.1)"; rr(ctx, x, y, w, h, h * .22); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = S * .003; ctx.stroke();
            ctx.fillStyle = "#0b1224"; rr(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
            const gg = ctx.createLinearGradient(bx, 0, bx + bw, 0); gg.addColorStop(0, "#ef4444"); gg.addColorStop(.49, "#f97316"); gg.addColorStop(.51, "#facc15"); gg.addColorStop(1, "#22c55e");
            ctx.save(); rr(ctx, bx, by, bw, bh, bh / 2); ctx.clip(); ctx.fillStyle = gg; ctx.fillRect(bx, by, bw * v, bh); ctx.restore();
            ctx.strokeStyle = "#fff"; ctx.lineWidth = S * .003; ctx.beginPath(); ctx.moveTo(bx + bw * .5, by - h * .05); ctx.lineTo(bx + bw * .5, by + bh + h * .05); ctx.stroke();
            ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .02)}px ${FONT}`; ctx.fillText(`💪 파워 ${Math.round(v * 100)}%`, x + w / 2, y + h * .2);
            ctx.fillStyle = v < .5 ? "#fca5a5" : "#bbf7d0"; ctx.font = `700 ${Math.round(S * .0145)}px ${FONT}`; ctx.fillText(v < .5 ? "50% 아래는 실투 위험!" : "한 번 더 눌러 던지기 (스페이스)", x + w / 2, y + h * .89);
          } else if (b.id === "throw") {
            const tg = ctx.createLinearGradient(0, y, 0, y + h); tg.addColorStop(0, dis ? "rgba(255,255,255,.14)" : "#f43f5e"); tg.addColorStop(1, dis ? "rgba(255,255,255,.08)" : "#be123c");
            ctx.fillStyle = tg; rr(ctx, x, y, w, h, h * .22); ctx.fill();
            if (!dis) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = S * .003; ctx.stroke(); }
            ctx.fillStyle = dis ? "rgba(255,255,255,.6)" : "#fff";
            ctx.font = `900 ${Math.round(S * (dis ? .022 : .034))}px ${FONT}`;
            if (dis) { ctx.fillText("① 구종을 고르고", x + w / 2, y + h * .33); ctx.fillText("② 존에 ⚾를 놓아요", x + w / 2, y + h * .67); }
            else ctx.fillText("⚾ 던지기!", x + w / 2, y + h / 2);
          } else {
            const p = P[b.id];
            ctx.fillStyle = on ? "#fde68a" : "rgba(255,255,255,.1)"; rr(ctx, x, y, w, h, h * .18); ctx.fill();
            ctx.strokeStyle = on ? "#f59e0b" : "rgba(255,255,255,.22)"; ctx.lineWidth = S * (on ? .004 : .002); ctx.stroke();
            ctx.font = `${Math.round(S * .036)}px ${FONT}`; ctx.fillText(p.icon, x + w / 2, y + h * .3);
            ctx.fillStyle = on ? "#1f2937" : "#fff"; ctx.font = `900 ${Math.round(S * .019)}px ${FONT}`; ctx.fillText(p.name, x + w / 2, y + h * .62);
            ctx.fillStyle = on ? "#374151" : "#cbd5e1"; ctx.font = `600 ${Math.round(S * .0135)}px ${FONT}`; ctx.fillText(p.desc, x + w / 2, y + h * .84);
            { const lv = ((state.mast || {})[st.half === 0 ? 2 : 1] || {})[b.id] || 1; ctx.fillStyle = lv >= 5 ? "#f59e0b" : lv >= 3 ? "#38bdf8" : "rgba(255,255,255,.55)"; ctx.font = `900 ${Math.round(S * .0125)}px ${FONT}`; ctx.textAlign = "right"; ctx.fillText(`Lv${lv}`, x + w - S * .006, y + h * .12); ctx.textAlign = "center"; }
          }
        }
      } else if (state.role === "bat" && state.canAct) {
        const live = this.anim && now > this.anim.t0 + WINDUP;
        msg(live ? "지금이야! 공이 올 곳을 눌러 휘둘러!" : this.anim ? "투수가 와인드업… 🏏를 옮겨 두세요" : "공을 기다려요… 🏏 배트 표시를 옮겨 보세요", y0 + S * .065, .03, live ? "#ffd84d" : "#fff", 900);
        msg("마우스로 🏏 옮기고 클릭(또는 스페이스바) · 태블릿은 공이 올 곳을 탭 · 안 치면 그냥 보내요", y0 + S * .125, .017, "#cbd5e1", 600);
      } else if (state.role === "pitch") {
        msg(this.anim ? "공이 날아가요!" : "타자의 결과를 기다려요…", y0 + S * .075, .03);
      } else if (state.role === "bat") {
        msg("투수가 공을 고르는 중…", y0 + S * .065, .03);
        msg("공이 오면 🏏를 공 위치에 맞추고 타이밍 맞춰 휘둘러요!", y0 + S * .12, .019, "#cbd5e1", 600);
      } else {
        msg(this.anim ? "투구!" : "관전 중", y0 + S * .085, .03);
      }
      ctx.restore();
    }
    banner(ctx, S, now) {
      const r = this.res, t = (now - r.t0) / 2300, a = t < .08 ? t / .08 : t > .8 ? (1 - t) / .2 : 1;
      const col = { hr: "#ffd700", good: "#4ade80", mid: "#e5e7eb", bad: "#f87171" }[r.kind];
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const y = S * .27, sc = 1 + (t < .1 ? (1 - t / .1) * .3 : 0);
      const bg = ctx.createLinearGradient(0, 0, S, 0); bg.addColorStop(0, "rgba(0,0,0,0)"); bg.addColorStop(.2, "rgba(0,0,0,.6)"); bg.addColorStop(.8, "rgba(0,0,0,.6)"); bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg; ctx.fillRect(0, y - S * .07, S, S * .15);
      ctx.font = `900 ${Math.round(S * .08 * sc)}px ${FONT}`; ctx.lineWidth = S * .012; ctx.strokeStyle = "rgba(0,0,0,.75)";
      ctx.strokeText(r.text, S * .5, y - S * .012);
      if (r.kind === "hr") { const hg = ctx.createLinearGradient(0, y - S * .05, 0, y + S * .03); hg.addColorStop(0, "#fff7b0"); hg.addColorStop(1, "#ffb300"); ctx.fillStyle = hg; } else ctx.fillStyle = col;
      ctx.fillText(r.text, S * .5, y - S * .012);
      ctx.font = `700 ${Math.round(S * .024)}px ${FONT}`; ctx.fillStyle = "#fff";
      ctx.fillText([r.pitch, r.sub].filter(Boolean).join("  ·  "), S * .5, y + S * .05);
      ctx.restore();
    }
  }

  window.Baseball = { UNLOCK, durOf, kmhOf, pwOf, wildOut, EXTRA, DEF_ARS, AI_ARS, arsOf, LV_AT, lvOf, P, TYPES, ZN, WINDUP, COLORS, DEFKIT, isS, cheb, resolve, state: calc, turn, rulesOf, aiPitch, aiSwing, zoneName, LABEL, kitOf, cleanName, drawPlayer };
  window.BaseballBoardView = BaseballBoardView;
})();
