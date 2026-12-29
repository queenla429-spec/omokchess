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
    ch: { name: "체인지업", icon: "🐢", ms: 1070, brk: [.25, -.55], desc: "느려져요" },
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
  const MIS_PW = .95;   // [추가 12-14] 파워 100% (게이지 꼭대기)로 던지면 실투!
  const pwPct = v => v >= MIS_PW ? 100 : Math.floor(v / MIS_PW * 100);
  const pwOf = p => p && p.pw != null && isFinite(p.pw) ? Math.max(0, Math.min(1, +p.pw)) : .75;
  const pwEff = p => p && p.mis ? .45 : pwOf(p);   // 실투는 힘없이 가운데로 (느려요)
  const durOf = p => Math.round((P[p && p.t] || P.fb).ms * (1.2 - .35 * pwEff(p)));
  const kmhOf = p => Math.round((KMH[p && p.t] || 140) * (.82 + .24 * pwEff(p)) + (lvP(p) - 1));   // 파워 75% · Lv1 직구 = 145km/h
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
  const LABEL = { BF: "번트 파울", BU: "번트!", BP: "번트 뜬공", SAC: "희생 번트!", BH: "번트 안타!", B: "볼", CS: "스트라이크!", SW: "헛스윙!", F: "파울", GO: "땅볼 아웃", FO: "뜬공 아웃", "1B": "안타!", "2B": "2루타!", "3B": "3루타!!", HR: "홈런!!!", DP: "병살타!!", WP: "폭투!", FC: "야수 선택", IS: "내야 안타!", TO: "주루사!", IHR: "그라운드 홈런!!!" };
  // [추가] 자유 조준: 공 위치(x, y)와 배트 위치(sx, sy)를 칸 단위(0~5)로 받아요
  const hasPt = p => p && p.x != null && p.y != null && isFinite(p.x) && isFinite(p.y);
  const inZoneXY = (x, y) => x >= 1 && x <= 4 && y >= 1 && y <= 4;
  const MEET = .35, REACH = 1.1, MEET0 = MEET, REACH0 = REACH;
  const clampAb = v => Math.max(1, Math.min(10, Math.round(Number(v) || 5)));   // 이 거리(칸)까지는 정확히 맞힘 · 이보다 멀면 헛스윙
  //  [변경] 존 밖 공을 치면 대부분 아웃 · 배트 가운데에서 먼 곳에 맞으면 안타가 잘 안 나와요 · 홈런은 줄였어요
  //  [추가 12-13] ab: 타자 능력치 { ct 컨택, pw 파워, sp 스피드, rn 주루 } (1~10, 5가 보통)
  function resolve(p, sw, te, rnd = Math.random, sp, ab) {
    const pt = hasPt(p), inZ = pt ? inZoneXY(p.x, p.y) : isS(p.z);
    if (sw == null || sw < 0) return inZ ? "CS" : "B";
    const CT = ab ? .85 + .03 * clampAb(ab.ct) : 1, PW = ab ? clampAb(ab.pw) : 5;
    const MEET = MEET0 * CT, REACH = REACH0 * CT, WIN = 260 * CT;
    const at = Math.abs(te || 0) * 260 / WIN;
    let close, off = 0;   // off: 0(배트 한가운데) ~ 1(배트 끝)
    if (pt && hasPt(sp)) { const d = Math.hypot(sp.x - p.x, sp.y - p.y); if (d > REACH) return "SW"; off = d <= MEET ? 0 : (d - MEET) / (REACH - MEET); close = 1 - .75 * off; }
    else { const d = cheb(sw, p.z); if (d >= 2) return "SW"; close = d === 0 ? 1 : .4; off = d === 0 ? 0 : .7; }
    if (at > 260) return "SW";
    if (p.t === "sw" && off > 0) { off = Math.min(1, off + .15); close = 1 - .75 * off; }   // 스위퍼: 배트 끝에 맞기 쉬워요
    const pow = (1 - .04 * (lvP(p) - 1)) * (p.t === "kn" ? .9 : 1);   // 숙련도 · 너클
    const q = Math.min(1, (1 - at / 260) * close * (inZ ? 1 : .6) * (p.mis ? 1.3 : 1) * pow), r = rnd();   // 실투는 치기 좋아요
    let out;
    if (q < .2) out = "F";
    else if (q < .42) out = r < .4 ? "GO" : r < .85 ? "FO" : r < .95 ? "F" : "1B";   // [변경 12-14] 뜬공 아웃이 더 잘 나와요
    else if (q < .65) out = r < .18 ? "GO" : r < .56 ? "FO" : r < .9 ? "1B" : "2B";
    else if (q < .85) out = r < .26 ? "FO" : r < .62 ? "1B" : r < .87 ? "2B" : r < .94 ? "3B" : "HR";
    else out = r < .3 ? "1B" : r < .72 ? "2B" : r < .82 ? "3B" : "HR";
    const hit = out === "1B" || out === "2B" || out === "3B" || out === "HR";
    if (hit) {
      const r2 = rnd(), pOut = 1 - (1 - (inZ ? 0 : .75)) * (1 - .6 * off);   // 존 밖: 75% 아웃 · 배트 끝: 최대 60% 아웃
      if (r2 < pOut) return r2 < pOut * .4 ? "GO" : "FO";
      if (p.t === "ts" && rnd() < .15) return "GO";   // 투심: 땅볼
      if (PW > 5 && rnd() < (PW - 5) * .05) out = { "1B": "2B", "2B": rnd() < .5 ? "3B" : "HR", "3B": "HR", HR: "HR" }[out];   // [추가] 파워: 더 멀리
      else if (PW < 5 && rnd() < (5 - PW) * .06) out = { HR: "2B", "3B": "2B", "2B": "1B", "1B": "1B" }[out];
    }
    return out;
  }

  // [추가 12-14] 🏏 번트: 배트를 내밀어 공을 맞히기만 하면 돼요 (넓게 · 넉넉하게) → BU 굴린 번트 · BP 번트 뜬공 · BF 번트 파울 · SW 헛스윙(못 댐)
  function resolveBunt(p, sw, te, rnd = Math.random, sp, ab) {
    const pt = hasPt(p), inZ = pt ? inZoneXY(p.x, p.y) : isS(p.z);
    if (sw == null || sw < 0) return inZ ? "CS" : "B";
    const CT = ab ? .85 + .03 * clampAb(ab.ct) : 1, at = Math.abs(te || 0);
    let d = 0; if (pt && hasPt(sp)) d = Math.hypot(sp.x - p.x, sp.y - p.y); else d = cheb(sw, p.z) * .9;
    // [변경 12-14] 번트는 무조건 맞아요 (헛스윙 없음) — 배트를 짧게 잡고 공에 대기만 하면 돼요. 커서 · 타이밍이 좋을수록 잘 굴러가요
    const q = Math.max(0, 1 - d / (REACH0 * 2.5 * CT)) * Math.max(0, 1 - at / (600 * CT)), r = rnd();
    if (r < .1 - q * .06) return "BF";   // 가끔 파울
    if (r < .18 - q * .1) return "BP";   // 가끔 살짝 떠요
    return "BU";
  }
  // ---- 경기 상태: 기록을 처음부터 다시 계산 ----
  function fresh(rules) { const R = rulesOf(rules); return { R, inn: 1, half: 0, outs: 0, b: 0, s: 0, bases: [0, 0, 0], sc: [0, 0], hr: 0, over: false, winner: null, n: 0, ev: null, line: [[0], []], hits: [0, 0], ks: [0, 0], pa: [0, 0] }; }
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
    else if (r === "BF") { st.s++; if (st.s >= 3) { ev = "K"; out = true; endPA = true; st.ks[1 - bat]++; } }   // [추가 12-14] 번트 파울: 2스트라이크면 삼진
    else if (r === "GO" || r === "FO") { out = true; endPA = true; }
    else if (r === "DP") { out = true; endPA = true; const b = st.bases; st.outs++; if (st.outs + 1 < 3 && b[2]) runs++; st.bases = [0, 0, b[1]]; }   // [추가] 병살타: 타자 + 1루 주자 아웃
    else if (r === "1B" || r === "2B" || r === "3B" || r === "HR") { adv({ "1B": 1, "2B": 2, "3B": 3, HR: 4 }[r]); endPA = true; st.hits[bat]++; }
    else if (r === "IP" && m.ip) {   // [추가] 인플레이 (야구장 화면에서 주루 · 송구로 정해진 결과)
      const ip = m.ip; endPA = true; runs = Math.max(0, ip.runs | 0); ev = ip.lab || "IP";
      st.bases = [ip.b && ip.b[0] ? 1 : 0, ip.b && ip.b[1] ? 1 : 0, ip.b && ip.b[2] ? 1 : 0];
      st.outs += Math.max(0, (ip.outs | 0) - 1); if (ip.outs > 0) out = true;
      if (ip.hit) st.hits[bat]++;
    }
    if (endPA) { st.b = 0; st.s = 0; st.pa = st.pa || [0, 0]; st.pa[bat]++; }   // [추가 12-13] 팀별 타석 수 → 다음 타순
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
    const pw = Math.min(.93, level === "easy" ? .3 + rnd() * .7 : level === "hard" ? .72 + rnd() * .28 : .58 + rnd() * .42);   // AI는 100%(실투)로 던지지 않아요   // [추가] AI 투구 파워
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
  // [추가 12-13] ⚾ 타순 1~9번: 이름 · 등번호 · 좌우타 · 능력치(컨택 ct · 파워 pw · 스피드 sp · 주루 rn, 각 1~10 · 합계 24까지)
  const AB_KEYS = ["ct", "pw", "sp", "rn"], AB_MAX = 24;
  function lineupOf(raw, k, d) {
    const arr = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? Object.keys(raw).sort((a, b) => a - b).map(i => raw[i]) : [];
    const out = [];
    for (const r of arr.slice(0, 9)) {
      if (!r) continue;
      const ab = AB_KEYS.map(x => clampAb(r[x])); let tot = ab.reduce((a, b) => a + b, 0);
      while (tot > AB_MAX) { const i = ab.indexOf(Math.max(...ab)); ab[i]--; tot--; }
      const n = Math.round(Number(r.num));
      out.push({ name: cleanName(r.name) || `${out.length + 1}번 타자`, num: Number.isFinite(n) && n >= 0 && n <= 99 ? n : out.length + 1, bat: r.bat === "L" ? "L" : "R", ct: ab[0], pw: ab[1], sp: ab[2], rn: ab[3] });
    }
    if (!out.length) out.push({ name: cleanName(k && k.name) || "", num: Number.isFinite(Math.round(Number(k && k.num))) ? Math.round(Number(k.num)) : (d ? d.num : 7), bat: k && k.bat === "L" ? "L" : "R", ct: 5, pw: 5, sp: 5, rn: 5, solo: true });
    return out;
  }
  function batterOf(kit, st) {   // 지금 타석에 서는 선수 (팀이 친 타석 수로 1~9번이 돌아가요)
    const L = (kit && kit.lineup) || [], i = st && st.pa ? st.pa[st.half] || 0 : 0;
    if (!L.length) return { name: kit && kit.name, num: kit && kit.num, bat: kit && kit.bat, ct: 5, pw: 5, sp: 5, rn: 5, idx: 0 };
    const b = L[i % L.length]; return Object.assign({ idx: i % L.length }, b, { name: b.name || (kit && kit.name) || "" });
  }
  function kitOf(raw, side) {
    const d = DEFKIT[side] || DEFKIT[1], k = raw || {};
    const pick = (v, f) => COLORS.includes(v) ? v : f;
    const n = Math.round(Number(k.num));
    return { lineup: lineupOf(k.lineup, k, d), park: String(k.park || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 12), name: cleanName(k.name), team: cleanName(k.team), num: Number.isFinite(n) && n >= 0 && n <= 99 ? n : d.num, cap: pick(k.cap, d.cap), top: pick(k.top, d.top), pants: pick(k.pants, d.pants), gold: !!k.gold, vic: !!k.vic, mound: !!k.mound, bat: k.bat === "L" ? "L" : "R", ars: arsOf(k.ars) };   // [추가] 좌타(L) · 우타(R)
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
  const GRID = { cx: .5, cy: .655, c: .06 };   // 5×5 코스 판 (가운데 3×3 = 스트라이크 존) — [변경 12-13] 타자 뒤에서 보는 구도에 맞춰 조금 작게 · 아래로
  const TOP_H = .165, PANEL_Y = .822;
  const BASES = { home: [.5, .865], first: [.905, .575], second: [.5, .452], third: [.095, .575] };   // [변경] 타자 뒤에서 본 원근 구도
  const PK = .0019, MOUND = [.5, .552], REL = [.5 + 14 * PK, .552 - 77 * PK];   // [변경 12-14] 투수를 크게 · 존 바로 뒤에 (발 · 공을 놓는 곳)
  const BUNT_BTN = { cx: .715, cy: .895, r: .066 };   // [추가 12-14] 번트 버튼 (스윙 버튼 왼쪽)
  // [추가 12-14] 🔵 타격 · 번트 버튼 (둥근 파란 유리 버튼 + 나무 배트 그림)
  function glassBtn(ctx, x, y, r, on, dis) {
    ctx.save();
    if (on) { ctx.fillStyle = "rgba(253,224,71,.28)"; ctx.beginPath(); ctx.arc(x, y, r * 1.22, 0, 7); ctx.fill(); } else { ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.arc(x, y + r * .06, r * 1.04, 0, 7); ctx.fill(); }   // [변경 12-14] 렉 줄이기: 흐림 그림자 대신 가벼운 원
    ctx.fillStyle = dis ? "rgba(148,163,184,.55)" : on ? "rgba(253,230,138,.75)" : "rgba(147,206,255,.55)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.restore();
    const g = ctx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r * .86);
    if (dis) { g.addColorStop(0, "#94a3b8"); g.addColorStop(1, "#475569"); }
    else if (on) { g.addColorStop(0, "#fde68a"); g.addColorStop(.6, "#f59e0b"); g.addColorStop(1, "#b45309"); }
    else { g.addColorStop(0, "#5fb0ff"); g.addColorStop(.6, "#1f6fe0"); g.addColorStop(1, "#0c3f9e"); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * .84, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = r * .05; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r * .84, 0, 7); ctx.clip();
    const gl = ctx.createLinearGradient(0, y - r * .84, 0, y); gl.addColorStop(0, "rgba(255,255,255,.55)"); gl.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gl; ctx.beginPath(); ctx.ellipse(x, y - r * .42, r * .7, r * .42, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  // 굵고 짧은 나무 배트 (손잡이 0 → 끝 L) · 가로 방향으로 그려요
  function woodBat(ctx, L, W) {
    const path = () => { ctx.beginPath(); ctx.moveTo(0, -W * .2); ctx.lineTo(L * .42, -W * .26); ctx.quadraticCurveTo(L * .8, -W * .55, L * .97, -W * .42); ctx.quadraticCurveTo(L * 1.03, 0, L * .97, W * .42); ctx.quadraticCurveTo(L * .8, W * .55, L * .42, W * .26); ctx.lineTo(0, W * .2); ctx.closePath(); };
    const g = ctx.createLinearGradient(0, -W * .5, 0, W * .5); g.addColorStop(0, "#ffe3a8"); g.addColorStop(.45, "#f2a64a"); g.addColorStop(1, "#b8661c");
    ctx.lineJoin = "round"; ctx.strokeStyle = "#6b3410"; ctx.lineWidth = W * .16; path(); ctx.stroke(); ctx.fillStyle = g; path(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(L * .68, -W * .2, L * .22, W * .07, -.03, 0, 7); ctx.fill();
    ctx.fillStyle = "#6b3410"; ctx.beginPath(); ctx.ellipse(-W * .02, 0, W * .12, W * .3, 0, 0, 7); ctx.fill();   // 손잡이 끝 (노브)
    ctx.fillStyle = "#3b4a6b"; ctx.fillRect(L * .04, -W * .23, L * .16, W * .46);   // 그립 테이프
  }
  function ballIcon(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(1, "#d6dbe4");
    ctx.fillStyle = g; ctx.strokeStyle = "#5b6475"; ctx.lineWidth = r * .14; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#e11d48"; ctx.lineWidth = r * .14; ctx.beginPath(); ctx.arc(x - r * 1.25, y, r * .95, -.6, .6); ctx.stroke(); ctx.beginPath(); ctx.arc(x + r * 1.25, y, r * .95, Math.PI - .6, Math.PI + .6); ctx.stroke();
  }
  function swingIcon(ctx, x, y, r) {   // 비스듬한 배트 + 맞는 공 + 바람 자국
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.72); ctx.translate(-r * .8, r * .06); woodBat(ctx, r * 1.6, r * .5); ctx.restore();
    ballIcon(ctx, x + r * .62, y - r * .62, r * .2);
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineCap = "round"; ctx.lineWidth = r * .06;
    for (const [a, l] of [[0, .24], [.3, .18]]) { ctx.beginPath(); ctx.moveTo(x + r * (.3 + a * .2), y - r * (.9 - a * .1)); ctx.lineTo(x + r * (.3 + a * .2 - l), y - r * (.9 - a * .1 - l * .6)); ctx.stroke(); }
  }
  function buntIcon(ctx, x, y, r) {   // 거의 눕힌 배트 + 앞에 공
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.14); ctx.translate(-r * .78, 0); woodBat(ctx, r * 1.56, r * .46); ctx.restore();
  }
  const BIG_BTN = (() => { const cx = .875, cy = .885, r = .082; return { cx, cy, r, x: cx - r, y: cy - r, w: r * 2, h: r * 2 }; })();   // 오른쪽 아래 큰 동그라미 (던지기 · 스윙)
  const unitXY = (ux, uy, S) => { const c = GRID.c * S; return { x: GRID.cx * S - c * 2.5 + ux * c, y: GRID.cy * S - c * 2.5 + uy * c }; };   // [추가] 칸 단위 → 화면
  const cellRect = (z, S) => { const c = GRID.c * S, x0 = GRID.cx * S - c * 2.5, y0 = GRID.cy * S - c * 2.5; return { x: x0 + zx(z) * c, y: y0 + zy(z) * c, w: c, h: c, cx: x0 + (zx(z) + .5) * c, cy: y0 + (zy(z) + .5) * c }; };
  const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

  // [추가 12-13] 🔊 타격음 "딱!" (짧은 나무 소리 · 파일 없이 만들어요)
  let AC = null;
  function sfxCrack(v) {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume();
      const t = AC.currentTime, len = .13, buf = AC.createBuffer(1, Math.round(AC.sampleRate * len), AC.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 7);
      const src = AC.createBufferSource(); src.buffer = buf; const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1700 + v * 1500; bp.Q.value = 1.1;
      const g = AC.createGain(); g.gain.setValueAtTime(.6 * v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); src.connect(bp).connect(g).connect(AC.destination); src.start(t);
      const o = AC.createOscillator(), og = AC.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(950 + v * 500, t); o.frequency.exponentialRampToValueAtTime(240, t + .08);
      og.gain.setValueAtTime(.28 * v, t); og.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(og).connect(AC.destination); o.start(t); o.stop(t + .1);
    } catch (_) {}
  }
  const HIT_R = ["F", "GO", "FO", "1B", "2B", "3B", "HR", "DP", "IS", "BU", "BP", "BF"];
  // [추가 12-13] 🎆 "HOME RUN" 큰 글자 연출 (글자가 하나씩 쾅쾅 · 금빛 → 주황 → 빨강 · 꽃가루) — 공 화면 · 야구장 화면 함께 써요
  function drawHomeRun(ctx, S, t, small, sub) {
    if (t < 0 || t > 1) return;
    const word = "HOMERUN", gap = [0, 0, 0, 0, .35, 0, 0], cy = S * .45, fs = S * .13, fade = t > .85 ? (1 - t) / .15 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, fade);
    const bg = ctx.createLinearGradient(0, cy - fs, 0, cy + fs); bg.addColorStop(0, "rgba(0,0,0,0)"); bg.addColorStop(.5, "rgba(0,0,0,.45)"); bg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = bg; ctx.fillRect(0, cy - fs * 1.1, S, fs * 2.2);
    ctx.font = `900 ${Math.round(fs)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const ws = [...word].map(ch => ctx.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) + fs * .35 + fs * .02 * 6;
    let x = S / 2 - tot / 2;
    [...word].forEach((ch, i) => {
      x += gap[i] * fs; const t0 = .05 + i * .045, q = Math.max(0, Math.min(1, (t - t0) / .09));
      if (q > 0) {
        const sc = 1 + (1 - q) * .9, wob = Math.sin(t * 22 + i) * S * .004 * (t < .5 ? 1 : 0);
        ctx.save(); ctx.translate(x + ws[i] / 2, cy + wob); ctx.scale(sc, sc); ctx.globalAlpha = Math.max(0, fade) * q;
        ctx.lineWidth = fs * .22; ctx.strokeStyle = "#3b0a0a"; ctx.strokeText(ch, 0, 0);
        ctx.lineWidth = fs * .11; ctx.strokeStyle = "#fff"; ctx.strokeText(ch, 0, 0);
        const g = ctx.createLinearGradient(0, -fs * .45, 0, fs * .45); if (ch === "R" && i === 4) { g.addColorStop(0, "#fff"); g.addColorStop(1, "#fde047"); } else { g.addColorStop(0, "#fff3a0"); g.addColorStop(.45, "#ff9a1f"); g.addColorStop(1, "#e11d48"); }
        ctx.fillStyle = g; ctx.fillText(ch, 0, 0); ctx.restore();
      }
      x += ws[i] + fs * .02;
    });
    if (small) { ctx.font = `900 ${Math.round(S * .03)}px ${FONT}`; ctx.fillStyle = "#fde047"; ctx.lineWidth = S * .006; ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.strokeText(small, S / 2, cy - fs * .78); ctx.fillText(small, S / 2, cy - fs * .78); }
    if (sub) { ctx.font = `800 ${Math.round(S * .024)}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.lineWidth = S * .005; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(sub, S / 2, cy + fs * .78); ctx.fillText(sub, S / 2, cy + fs * .78); }
    const cols = ["#fde047", "#f472b6", "#60a5fa", "#4ade80", "#fb923c", "#fff"];   // 꽃가루
    for (let i = 0; i < 70; i++) { const a = i * 2.399, sp = .25 + (i % 7) * .07, k = Math.min(1, t * 1.6); const px = S * (.5 + Math.cos(a) * sp * k), py = S * (.47 + Math.sin(a) * sp * k * .8) + S * .3 * t * t; ctx.fillStyle = cols[i % cols.length]; ctx.save(); ctx.translate(px, py); ctx.rotate(a + t * 8); ctx.fillRect(-S * .006, -S * .003, S * .012, S * .006); ctx.restore(); }
    ctx.restore();
  }
  function paintStadium(ctx, S, theme) {
    const gold = theme === "victory", s0 = theme === "s0", nite = gold || s0, X = v => v * S;
    // 하늘
    const sky = ctx.createLinearGradient(0, X(TOP_H), 0, X(.36));
    if (gold) { sky.addColorStop(0, "#070d2e"); sky.addColorStop(1, "#2b3f86"); } else if (s0) { sky.addColorStop(0, "#2a0f45"); sky.addColorStop(1, "#7a3fa6"); } else { sky.addColorStop(0, "#4fb3f2"); sky.addColorStop(1, "#c9ecff"); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, S, X(.37));
    if (!nite) { ctx.fillStyle = "rgba(255,255,255,.85)"; for (const [cx, cy, w] of [[.2, .19, .09], [.72, .185, .12], [.48, .175, .07]]) { ctx.beginPath(); ctx.ellipse(X(cx), X(cy), X(w), X(w * .22), 0, 0, 7); ctx.ellipse(X(cx + w * .4), X(cy - .008), X(w * .55), X(w * .2), 0, 0, 7); ctx.fill(); } }
    else { ctx.fillStyle = "rgba(255,255,255,.8)"; for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc(X(((i * 53) % 100) / 100), X(TOP_H + ((i * 29) % 9) / 100), X(.0016), 0, 7); ctx.fill(); } }
    // 조명탑
    for (const x of [.07, .93]) {
      ctx.fillStyle = nite ? "#475569" : "#64748b"; ctx.fillRect(X(x - .005), X(.19), X(.01), X(.14));
      ctx.fillStyle = "#1f2937"; ctx.fillRect(X(x - .045), X(.172), X(.09), X(.04));
      for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { ctx.fillStyle = nite ? "#fffbe6" : "#e2e8f0"; ctx.fillRect(X(x - .04 + k * .017), X(.177 + r * .017), X(.013), X(.012)); }
      if (nite) { const lg = ctx.createRadialGradient(X(x), X(.19), 0, X(x), X(.19), X(.2)); lg.addColorStop(0, s0 ? "rgba(255,170,255,.55)" : "rgba(255,236,170,.6)"); lg.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = lg; ctx.fillRect(X(x - .2), X(.0), X(.4), X(.4)); }
    }
    // 2층 관중석 (가운데로 갈수록 낮아져요)
    const stand = (sgn) => {
      const xo = v => .5 + sgn * v;
      const tiers = [[.5, .215, .36, .245, nite ? "#2b2f4a" : "#55607a"], [.5, .255, .36, .29, nite ? "#353a5c" : "#6b7690"], [.5, .292, .36, .33, nite ? "#2b2f4a" : "#55607a"]];
      for (const [xa, ya, xb, yb, col] of tiers) {   // 바깥(xa) → 전광판 옆(xb)
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X(xo(xa)), X(ya)); ctx.lineTo(X(xo(.15)), X(ya + .01)); ctx.lineTo(X(xo(.15)), X(yb)); ctx.lineTo(X(xo(xa)), X(yb - .006)); ctx.closePath(); ctx.fill();
        const cols = ["#f87171", "#fbbf24", "#60a5fa", "#f9fafb", "#34d399", "#f472b6", "#a78bfa"];
        for (let i = 0; i < 120; i++) { const u = ((i * 37) % 100) / 100, v = ((i * 61) % 100) / 100; const xx = .15 + u * (xa - .15), yy = ya + .006 + v * (yb - ya - .014); ctx.fillStyle = cols[(i + (sgn > 0 ? 3 : 0)) % cols.length]; ctx.beginPath(); ctx.arc(X(xo(xx)), X(yy), X(.0033), 0, 7); ctx.fill(); }
        ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(Math.min(X(xo(xa)), X(xo(.15))), X(yb - .004), Math.abs(X(xo(xa)) - X(xo(.15))), X(.003));
      }
    };
    stand(-1); stand(1);
    // 가운데 큰 전광판은 매 화면 따로 그려요 (구장 이름 · 지금 타자) → bigBoard()
    ctx.fillStyle = "#334155"; ctx.fillRect(X(.47), X(.3), X(.06), X(.04));
    // 외야 펜스 (광고판 대신 이 앱 문구)
    ctx.fillStyle = gold ? "#0c4a2b" : "#14532d"; ctx.fillRect(0, X(.33), S, X(.035));
    ctx.fillStyle = gold ? "#ffd166" : "#fde047"; ctx.fillRect(0, X(.33), S, X(.004));
    ctx.font = `900 ${Math.round(X(.016))}px ${FONT}`; ctx.fillStyle = "rgba(255,255,255,.85)";
    for (let k = 0; k < 4; k++) ctx.fillText(["⚾ BALL PARK", "HOME RUN!", "⚾ ARENA", "PLAY BALL"][k], X(.125 + k * .25), X(.349));
    // 잔디 (원근 줄무늬: 앞쪽일수록 두꺼워요)
    const gr = ctx.createLinearGradient(0, X(.365), 0, S); gr.addColorStop(0, nite ? "#1b6e36" : "#3fa64f"); gr.addColorStop(1, nite ? "#14582b" : "#2f8f40");
    ctx.fillStyle = gr; ctx.fillRect(0, X(.365), S, S);
    ctx.fillStyle = "rgba(255,255,255,.07)"; for (let k = 0; k < 12; k += 2) { const y1 = .365 + Math.pow(k / 12, 1.7) * .64, y2 = .365 + Math.pow((k + 1) / 12, 1.7) * .64; ctx.fillRect(0, X(y1), S, X(y2 - y1)); }
    // 내야 흙
    const dirt = nite ? "#a86e3a" : "#c98b4f", dirtD = nite ? "#93602f" : "#b67a42", B = BASES;
    ctx.fillStyle = dirt; ctx.beginPath(); ctx.ellipse(X(.5), X(.6), X(.62), X(.175), 0, Math.PI, 0); ctx.lineTo(X(1.2), X(.72)); ctx.lineTo(X(-.2), X(.72)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = nite ? "#1d7239" : "#43aa53"; ctx.beginPath(); ctx.moveTo(X(B.home[0]), X(B.home[1] - .07)); ctx.lineTo(X(B.first[0] - .07), X(B.first[1] + .004)); ctx.lineTo(X(B.second[0]), X(B.second[1] + .022)); ctx.lineTo(X(B.third[0] + .07), X(B.third[1] + .004)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.06)"; for (let k = 0; k < 6; k += 2) { const y1 = .48 + k * .055, y2 = y1 + .055; ctx.save(); ctx.beginPath(); ctx.moveTo(X(B.home[0]), X(B.home[1] - .07)); ctx.lineTo(X(B.first[0] - .07), X(B.first[1])); ctx.lineTo(X(B.second[0]), X(B.second[1] + .022)); ctx.lineTo(X(B.third[0] + .07), X(B.third[1])); ctx.closePath(); ctx.clip(); ctx.fillRect(0, X(y1), S, X(y2 - y1)); ctx.restore(); }
    // 파울 라인
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = X(.004);
    ctx.beginPath(); ctx.moveTo(X(B.home[0]), X(B.home[1])); ctx.lineTo(X(1.15), X(.48)); ctx.moveTo(X(B.home[0]), X(B.home[1])); ctx.lineTo(X(-.15), X(.48)); ctx.stroke();
    // 마운드
    ctx.fillStyle = dirtD; ctx.beginPath(); ctx.ellipse(X(MOUND[0]), X(MOUND[1] - .006), X(.12), X(.03), 0, 0, 7); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillRect(X(.478), X(MOUND[1] - .01), X(.044), X(.006));
    // 베이스 (멀리 있을수록 작게)
    for (const [b, k] of [[B.first, 1], [B.second, .7], [B.third, 1]]) { ctx.save(); ctx.translate(X(b[0]), X(b[1])); ctx.scale(k, k * .45); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#fff"; ctx.strokeStyle = "rgba(0,0,0,.25)"; ctx.lineWidth = X(.002); ctx.fillRect(-X(.014), -X(.014), X(.028), X(.028)); ctx.strokeRect(-X(.014), -X(.014), X(.028), X(.028)); ctx.restore(); }
    // 홈 근처 흙 · 타석 · 홈플레이트
    ctx.fillStyle = dirt; ctx.beginPath(); ctx.ellipse(X(.5), X(.9), X(.42), X(.1), 0, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = X(.003);
    ctx.beginPath(); ctx.moveTo(X(.36), X(.835)); ctx.lineTo(X(.44), X(.835)); ctx.lineTo(X(.43), X(.905)); ctx.lineTo(X(.33), X(.905)); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(.56), X(.835)); ctx.lineTo(X(.64), X(.835)); ctx.lineTo(X(.67), X(.905)); ctx.lineTo(X(.57), X(.905)); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(X(.465), X(.855)); ctx.lineTo(X(.535), X(.855)); ctx.lineTo(X(.538), X(.868)); ctx.lineTo(X(.5), X(.88)); ctx.lineTo(X(.462), X(.868)); ctx.closePath(); ctx.fill();
  }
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
        this.anim = { n: pitch.n, t: pitch.t, z: pitch.z, x: pitch.x, y: pitch.y, t0: performance.now(), dur: durOf(pitch), weak: !!pitch.mis || pwOf(pitch) >= MIS_PW, kmh: kmhOf(pitch), lv: lvP(pitch), swung: false, done: false };
        this.swing = null; this.fly = null; this.gauge = null;
      }
      if (this.state.play && (!this._playKey || this._playKey !== this.state.play.at)) { this._playKey = this.state.play.at; this.playSel = []; }
      { const pl = this.state.play; if (pl && pl.rec && pl.n === moves.length && this.anim && this.anim.n === pl.n) this.contact(pl.rec.r, pl.n); }   // [추가] 상대 화면에서도 맞는 순간 효과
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
        if (m && this.anim && this.anim.n === moves.length - 1) this.contact(m.r, moves.length - 1);
        this.pendingRes = { st, m, n: moves.length };
        this.seenN = moves.length;
        if (!this.anim || this.anim.n !== moves.length - 1) this.showRes();
      } else if (moves.length < this.seenN) this.seenN = moves.length;
      if (pitch == null && this.anim && this.anim.n !== moves.length - 1 && this.anim.n !== moves.length) this.anim = null;
      this.loop();
    }
    // [추가 12-13] ⚡ 배트에 맞는 순간: 결과를 기다리지 않고 바로 "딱!" · 번쩍 · 화면 흔들림 · 소리, 그리고 공 화면을 곧바로 끝내요 (딜레이 줄이기)
    contact(r, n) {
      if (!HIT_R.includes(r) || this._cN === n) return;
      this._cN = n;
      const a = this.anim, now = performance.now(), sw = this.swing, tc = sw ? Math.max(now, sw.t0 + 90) : now;
      const pt = a && a.x != null ? unitXY(a.x, a.y, 1) : sw && sw.sx != null ? unitXY(sw.sx, sw.sy, 1) : { x: .5, y: GRID.cy };
      const big = r === "HR" || r === "2B" || r === "3B", foul = r === "F" || r === "BF", weak = r === "GO" || r === "FO" || r === "DP" || r === "BU" || r === "BP";
      const lefty = this.batter().bat === "L", dir = (((sw && sw.te) || 0) < 0 ? -1 : 1) * (lefty ? -1 : 1);
      this.hitFx = { x: pt.x, y: pt.y, t0: tc, big, foul, weak, r, n, dir, word: "", hr: r === "HR" };   // [변경 12-13] 글자 없이 번쩍 + 튕겨 나가는 공 (홈런은 금빛 특별 효과)
      this.shake = { t0: tc, amp: r === "HR" ? .02 : big ? .01 : foul ? .003 : weak ? .005 : .007 };
      if (a) a.cut = tc + (r === "HR" ? 520 : foul ? 380 : 300);
      setTimeout(() => sfxCrack(r === "HR" ? 1 : big ? .9 : foul ? .35 : weak ? .55 : .75), Math.max(0, tc - now));
      this.loop();
    }
    // [추가] 홈런 더비처럼 기록 없이 결과만 보여 줄 때
    showLocal(o) {
      this.res = { text: o.text, sub: o.sub || "", kind: o.kind || "mid", t0: performance.now(), pitch: o.pitch || "" };
      if (o.fly && o.pt) { const q = unitXY(o.pt.x, o.pt.y, 1); this.fly = { r: o.fly, x0: q.x, y0: q.y, t0: performance.now(), dir: o.dir || 1 }; }
      this.loop();
    }
    showRes() {
      const p = this.pendingRes; if (!p) return; this.pendingRes = null;
      const ev = p.st.ev || {}, m = p.m || {};
      const lbl = ev.ev === "K" ? "삼진 아웃!" : ev.ev === "BB" ? "볼넷!" : (LABEL[ev.r] || "");
      const good = ["1B", "2B", "3B", "HR", "IS", "IHR", "BH", "SAC"].includes(ev.r) || ev.ev === "BB";
      const sub = [];
      if (m.s >= 0 && m.s != null) {
        const at = Math.abs(m.te || 0), far = hasPt(m) && m.sx != null ? Math.hypot(m.sx - m.x, m.sy - m.y) > REACH : cheb(m.s, m.z) >= 2;
        sub.push(far ? "배트 위치가 빗나갔어요" : at <= 40 ? "타이밍 완벽!" : at <= 110 ? (m.te < 0 ? "살짝 빨랐어요" : "살짝 늦었어요") : (m.te < 0 ? "너무 빨랐어요" : "너무 늦었어요"));
      }
      if (ev.runs) sub.push(`${ev.runs}점!`);
      if (ev.walkoff) sub.push("끝내기!");
      else if (ev.cap) sub.push(`이번 이닝 ${p.st.R.cap}점 — 공수 교대`);
      else if (ev.change && !p.st.over) sub.push("3아웃 — 공수 교대");
      this.res = { text: lbl, sub: sub.join(" · "), kind: ev.r === "HR" || ev.r === "IHR" ? "hr" : good || ev.r === "WP" ? "good" : ev.r === "B" || ev.r === "F" || ev.r === "BF" ? "mid" : "bad", t0: performance.now(), pitch: `${(P[m.t] || {}).name || ""} ${kmhOf(m)}km/h · ${zoneName(m.z)}${m.mis ? " · 실투!" : ""}` };
      if (!ev.ip && ["1B", "2B", "3B", "HR", "FO", "GO", "DP", "F", "BF"].includes(ev.r)) {
        const c = hasPt(m) ? (q => ({ cx: q.x, cy: q.y }))(unitXY(m.x, m.y, 1)) : cellRect(m.z, 1);
        this.fly = { r: ev.r, x0: c.cx, y0: c.cy, t0: performance.now(), dir: ((m.te || 0) < 0 ? -1 : 1) * (this.kit(ev.half === 0 ? 1 : 2).bat === "L" ? -1 : 1) };   // 좌타자는 당겨 친 공이 반대쪽으로
        if (this._cN !== p.n - 1) this.hitFx = { x: c.cx, y: c.cy, t0: performance.now(), big: ev.r === "HR" || ev.r === "3B" || ev.r === "2B", foul: ev.r === "F" || ev.r === "BF" };   // [추가] 배트에 맞은 순간 폭발 모양 (맞는 순간에 이미 보여 줬으면 생략)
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
          if (now > Math.min(arr + 380, a.cut || Infinity)) {   // [변경] 맞았으면 0.3초 만에 다음 화면으로
            a.done = true;
            if (!a.swung && this.state.role === "bat" && this.state.canAct && this.opts.onSwing && this.state.pitch && this.state.pitch.n === a.n) { a.swung = true; this.opts.onSwing({ sw: -1, te: 0 }); }
            this.anim = null; this.bunt = false;   // [추가] 번트는 공 하나마다 다시 골라요
            if (this.pendingRes) this.showRes();
          }
        }
        const active = (this.state.play && !this.state.mini) || this.anim || (this.res && now - this.res.t0 < 2300) || (this.swing && now - this.swing.t0 < 2300) || (this.takeEnd && now - this.takeEnd < 700) || (this.fly && now - this.fly.t0 < 1850) || (this.hitFx && now - this.hitFx.t0 < 900) || this.gauge || (this.state.derby && this.state.canAct) || (this.state.role === "pitch" && this.state.canAct);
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
    btns() {   // [변경 12-13] 투수 버튼: 존 오른쪽에 둥근 호(arc)로 4개 + 오른쪽 아래 큰 [던지기]
      const st = this.calc(), pit = st.half === 0 ? 2 : 1, list = ["fb"].concat(((this.state.ars || {})[pit]) || this.kit(pit).ars);
      const r = .05, R = .245, out = list.map((t, i) => { const a = (-60 + i * 40) * Math.PI / 180, cx = GRID.cx + Math.cos(a) * R, cy = GRID.cy + Math.sin(a) * R; return { id: t, cx, cy, r, x: cx - r, y: cy - r, w: r * 2, h: r * 2 }; });
      return out;   // [변경 12-14] [던지기] 버튼 없이: 구종 공을 누르면 바로 파워 게이지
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
          this.sel.t = b.id;   // [변경 12-14] ① 구종 먼저 고르고
          this.draw(); return;
        }
        const q = this.ptAt(x, y);   // ② 던질 곳을 누르면 바로 파워 게이지
        if (q) { this.sel.x = q.x; this.sel.y = q.y; this.sel.z = Math.floor(q.y) * ZN + Math.floor(q.x); this.startGauge(); this.draw(); }
        return;
      }
      if (st.role === "bat" && !st.mini && !st.derby && Math.hypot(x - BUNT_BTN.cx, y - BUNT_BTN.cy) <= BUNT_BTN.r) { if (!this.swing || performance.now() - this.swing.t0 > 1500) { this.bunt = !this.bunt; this.draw(); } return; }   // [추가 12-14] 번트 켜기/끄기
      if (st.role === "bat" && st.canAct) {
        if (Math.hypot(x - BIG_BTN.cx, y - BIG_BTN.cy) <= BIG_BTN.r) { this.trySwing(); return; }   // [추가] 🏏 스윙 버튼
        const q = this.ptAt(x, y); if (q) this.aim = q; this.trySwing();
      }
    }
    // [추가] ⚾ 투구 파워 게이지 (알까기처럼 빠르게 오르내려요) — 50% 아래면 실투가 잘 나와요
    startGauge() {   // 코스를 아직 안 정했으면 가운데로
      if (!this.opts.onPitch) return;
      if (this.sel.z < 0 || this.sel.x == null) { this.sel.x = 2.5; this.sel.y = 2.5; this.sel.z = 12; }
      this.gauge = { t0: performance.now() }; this.loop();
    }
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
      if (!st0.mini && st0.role === "pitch" && st0.canAct && !this.anim && !this.gauge) {   // [추가 12-13] 게임빌식 조작: 숫자 1~4 = 구종 · 방향키 = 코스 조준
        const dg = /^(Digit|Numpad)([1-4])$/.exec(e.code);
        if (dg) { const b = this.btns()[+dg[2] - 1]; if (b) { e.preventDefault(); this.sel.t = b.id; this.draw(); } return; }
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
        if (mv) { e.preventDefault(); const x0 = this.sel.x == null ? 2.5 : this.sel.x, y0 = this.sel.y == null ? 2.5 : this.sel.y, st = this.sel.x == null ? 0 : .25;
          this.sel.x = +Math.max(0, Math.min(4.99, x0 + mv[0] * st)).toFixed(2); this.sel.y = +Math.max(0, Math.min(4.99, y0 + mv[1] * st)).toFixed(2); this.sel.z = Math.floor(this.sel.y) * ZN + Math.floor(this.sel.x); this.draw(); return; }
      }
      if (!st0.mini && st0.role === "bat" && st0.canAct) {   // [추가] 방향키로 미트 커서 옮기기
        const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
        if (mv) { e.preventDefault(); this.aim = { x: +Math.max(0, Math.min(4.99, this.aim.x + mv[0] * .2)).toFixed(2), y: +Math.max(0, Math.min(4.99, this.aim.y + mv[1] * .2)).toFixed(2) }; if (!this.raf) this.draw(); return; }
      }
      if (!st0.mini && st0.role === "pitch" && st0.canAct && !this.anim && e.code === "Space") { e.preventDefault(); if (this.gauge) this.lockGauge(); else this.startGauge(); return; }
      const st = this.state; if (st.mini || st.role !== "bat") return;
      if (e.code === "KeyB" && !st.derby) { e.preventDefault(); if (!this.swing || performance.now() - this.swing.t0 > 1500) { this.bunt = !this.bunt; this.draw(); } return; }   // [추가] 번트 (공 오기 전에도 미리)
      if (!st.canAct) return;
      if (e.code === "Space") { e.preventDefault(); this.trySwing(); }   // 배트 표시가 있는 곳으로 휘둘러요
    }
    trySwing() {
      const a = this.anim; if (!a || a.swung || a.done) return;
      const now = performance.now(), rel = a.t0 + WINDUP;
      if (now < rel) return;   // 아직 공을 안 던졌어요
      a.swung = true;
      const sx = this.aim.x, sy = this.aim.y, z = Math.floor(sy) * ZN + Math.floor(sx);
      const te = Math.round(now - (rel + a.dur));
      const bunt = !!this.bunt && !this.state.derby;
      this.swing = { t0: now - 90, z, sx, sy, te, bunt };   // 누른 순간이 '맞히는 순간'이 되게
      this.opts.onSwing && this.opts.onSwing(bunt ? { sw: z, sx, sy, te, bunt: 1 } : { sw: z, sx, sy, te });
      this.loop();
    }
    kit(side) { return kitOf((this.state.kits || {})[side], side); }
    batter(st) { st = st || this.calc(); if (this.state.derby) st = Object.assign({}, st, { half: 0, pa: [this.state.derby.pa || 0, 0] }); if (this.state.mini) return { name: "", num: 7, bat: "R", ct: 5, pw: 5, sp: 5, rn: 5, idx: 0 }; return batterOf(this.kit(st.half === 0 ? 1 : 2), st); }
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
      { const a = this.anim;   // [추가 12-14] 🏏 번트 자세면 공이 올 때 저절로 배트를 대요 (무조건 맞아요)
        if (this.bunt && a && !a.swung && !a.done && state.role === "bat" && state.canAct && !state.derby && performance.now() >= a.t0 + WINDUP + a.dur - 40) this.trySwing(); }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const S = Math.max(160, Math.round((canvas.clientWidth || 320) * dpr));
      if (canvas.width !== S || canvas.height !== S) canvas.width = canvas.height = S;
      const now = performance.now();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (this.playOn()) { this.playBtns = window.BBPlay.draw(ctx, S, state.play, this.opts.now ? this.opts.now() : Date.now(), state.playMe, this.playKits(), { night: state.theme === "victory" || state.theme === "s0", sel: state.playMe === "off" ? this.playSel : null, run: this.playRun || (this.playRun = {}) }); return; }   // [추가] 야구장 전체 화면
      { const sh = this.shake; if (sh && now >= sh.t0 && now - sh.t0 < 240) { const k = 1 - (now - sh.t0) / 240; ctx.setTransform(1, 0, 0, 1, (Math.random() - .5) * 2 * sh.amp * S * k, (Math.random() - .5) * 2 * sh.amp * S * k); } }   // [추가] 맞는 순간 화면 흔들림
      const st = state.mini ? Object.assign(fresh(), { inn: 3, half: 1, sc: [2, 3], bases: [1, 0, 1], b: 2, s: 2, outs: 2, line: [[0, 1, 1], [2, 0, 1]], hits: [5, 6] }) : this.calc();
      const batSide = st.half === 0 ? 1 : 2, pitSide = 3 - batSide;
      this.field(ctx, S, state.theme);
      this.bigBoard(ctx, S, st, state, now);   // [추가 12-13] 큰 전광판
      // 주자
      const F = window.SportFigure;
      // [변경 12-14] 루상 주자는 야구장 위에 띄우지 않고, 왼쪽 「주자 창」에 꼬마 선수로 보여 줘요 (hud에서 그려요)
      // 투수
      const a = this.anim, wind = a ? Math.min(1, (now - a.t0) / WINDUP) : state.mini ? .95 : 0;
      if (window.Chibi && window.Chibi.drawPitcherC) window.Chibi.drawPitcherC(ctx, S * MOUND[0], S * MOUND[1], S * PK, { kit: this.kit(pitSide), w: state.mini ? .2 : wind });   // [변경 12-14] 꼬마 투수 (타자와 같은 그림체)
      else F.draw(ctx, S * MOUND[0], S * MOUND[1], S * PK, { kit: this.kit(pitSide), sport: "bb", pose: F.pitchPose(state.mini ? .2 : wind), glove: true });
      if (a && a.weak && now - a.t0 < WINDUP + a.dur + 600) {   // [추가] 힘 빠진 공: 투수 머리 위에 느낌표
        const bob = Math.sin(now / 90) * S * .004, ex = S * .5, ey = S * (MOUND[1] - 112 * PK) + bob;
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
        this.aimFx(ctx, S, q, now);
      }
      // 타자
      const bp = this.batPhase(now, a, state);
      const curB = this.batter(st), lefty = curB.bat === "L";   // [추가] 좌타자는 반대쪽 타석에 서요 · [변경 12-13] 타순의 지금 타자
      if (lefty) { ctx.save(); ctx.translate(S, 0); ctx.scale(-1, 1); }
      (window.Chibi && window.Chibi.drawBatterBack ? window.Chibi.drawBatterBack : (F.drawBatterBack || F.drawBatterSide))(ctx, S * (window.Chibi ? .225 : .27), S * .985, S * (window.Chibi ? .0049 : .0056), {   // [변경 12-14] 큰 헬멧 꼬마 타자 (뒷모습)   // [변경 12-14] 타자를 가운데 쪽으로 · 조금 더 크게   // [변경 12-13] 타자 뒤 구도: 크게 · 무릎 아래는 조작판에 가려요   // [변경 12-11] 뒷모습 타자 (등 · 헬멧 뒤 · 얼굴 옆 두 손)
         kit: Object.assign({}, this.kit(batSide), { num: curB.num }), t: (this.swing && this.swing.bunt) || (this.bunt && state.role === "bat") ? .25 : bp.t, mix: bp.mix, waggle: this.bunt ? 0 : bp.waggle, bunt: (this.swing && this.swing.bunt && now - this.swing.t0 < 1400) || (this.bunt && state.role === "bat") ? 1 : 0, bat: (state.gear || {})[batSide] ? "vic" : null, mirror: lefty });
      if (lefty) ctx.restore();
      // 이름표
      // [변경 12-13] 이름표 대신 선수 카드 (hud)
      // [추가] 🏏 배트 표시: 내가 칠 차례면 늘 보여요 · 휘두른 곳도 잠깐 보여 줘요
      if (state.role === "bat" && state.canAct && !(this.swing && now - this.swing.t0 < 900)) this.batMark(ctx, S, this.aim.x, this.aim.y, a && now > a.t0 + WINDUP ? 1 : .7, now);
      if (this.swing && this.swing.sx != null && now - this.swing.t0 < 1100 && now >= this.swing.t0) this.batMark(ctx, S, this.swing.sx, this.swing.sy, 1 - (now - this.swing.t0) / 1100, now, true);
      if (a) this.ball(ctx, S, a, now);
      if (a && now > a.t0 + WINDUP && now < a.t0 + WINDUP + a.dur + 1800) {   // [추가] 🚀 구속 전광판
        const pt = P[a.t] || P.fb, bx = S * .84, by = S * .185, bw = S * .27, bh = S * .072;
        ctx.save(); ctx.fillStyle = "rgba(2,6,23,.82)"; rr(ctx, bx - bw / 2, by, bw, bh, S * .012); ctx.fill(); ctx.strokeStyle = "#facc15"; ctx.lineWidth = S * .003; ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fde047"; ctx.font = `900 ${Math.round(S * .036)}px ${FONT}`; ctx.fillText(`${a.kmh}km/h`, bx, by + bh * .42);
        ctx.fillStyle = "#cbd5e1"; ctx.font = `700 ${Math.round(S * .015)}px ${FONT}`; ctx.fillText(`${pt.name} · Lv${a.lv || 1}`, bx, by + bh * .84); ctx.restore();
      }
      if (state.mini) this.ballAt(ctx, S, .53 * S, .5 * S, S * .02);
      if (!a && this.lastTrail && this.res && now - this.res.t0 < 2300) this.drawTrail(ctx, S, this.lastTrail, Math.max(0, 1 - (now - this.res.t0) / 2300), "255,255,255", true);   // 방금 공이 온 길
      if (this.hitFx && now >= this.hitFx.t0 && now - this.hitFx.t0 < 820) this.hitBurst(ctx, S, now);
      if (!state.derby && !state.mini) this.runnerBox(ctx, S, st, batSide, now);   // [추가 12-14] 🏃 주자 창
      this.hud(ctx, S, st, state, now);   // [변경 12-13] 게임빌식 화면: 위 점수 막대 · 오른쪽 위 B/S/O 다이아 · 선수 카드 · 동그란 버튼
      if (this.res && now - this.res.t0 < 2300) this.banner(ctx, S, now);
      if (this.fly) this.flyBall(ctx, S, now);   // [수정 12-15] 친 공이 전광판 · 「홈런」 글자 뒤로 숨던 문제 → 맨 위에 그려요
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const hf = this.hitFx; if (hf && (hf.big || hf.r === "1B") && now >= hf.t0 && now - hf.t0 < (hf.hr ? 260 : 160)) { const d = hf.hr ? 260 : 160; ctx.fillStyle = hf.hr ? `rgba(255,226,120,${.7 * (1 - (now - hf.t0) / d)})` : `rgba(255,255,255,${(hf.big ? .55 : .3) * (1 - (now - hf.t0) / d)})`; ctx.fillRect(0, 0, S, S); }   // [추가] 번쩍! (홈런은 금빛)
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
    // [변경 12-13] 🏟️ 타자 뒤에서 투수 쪽을 바라보는 구도: 하늘 · 2층 관중석 · 가운데 큰 전광판 · 조명탑 · 외야 펜스 · 원근 잔디 · 내야 흙 · 홈플레이트
    //  (그림은 매번 다시 그리지 않고 크기 · 테마마다 한 번만 그려 두고 붙여요)
    field(ctx, S, theme) {
      const key = S + ":" + (theme || "");
      if (!BaseballBoardView._bg || BaseballBoardView._bgKey !== key) {
        const c = document.createElement("canvas"); c.width = c.height = S;
        paintStadium(c.getContext("2d"), S, theme); BaseballBoardView._bg = c; BaseballBoardView._bgKey = key;
      }
      ctx.drawImage(BaseballBoardView._bg, 0, 0);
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
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = S * .002; ctx.strokeRect(x0 + c, y0 + c, c * 3, c * 3);
      // [변경 12-13] 스트라이크 존: 네 귀퉁이 꺾쇠 (게임빌 느낌)
      ctx.lineCap = "round";
      const zx0 = x0 + c, zy0 = y0 + c, zw = c * 3, L = c * .55, corners = new Path2D();
      for (const [px, py, dx, dy] of [[zx0, zy0, 1, 1], [zx0 + zw, zy0, -1, 1], [zx0, zy0 + zw, 1, -1], [zx0 + zw, zy0 + zw, -1, -1]]) { corners.moveTo(px + dx * L, py); corners.lineTo(px, py); corners.lineTo(px, py + dy * L); }
      ctx.strokeStyle = gold ? "rgba(255,207,51,.35)" : "rgba(255,138,61,.35)"; ctx.lineWidth = S * .016; ctx.stroke(corners);   // [변경 12-14] 렉 줄이기: 흐림(shadowBlur) 대신 넓은 반투명 선
      ctx.strokeStyle = gold ? "#ffd166" : "#ff8a3d"; ctx.lineWidth = S * .006; ctx.stroke(corners);
      ctx.restore();
    }
    // [추가 12-13] 게임빌식 투구 조준: 고른 구종이 어느 쪽에서 휘어 들어오는지 화살표 + 던질 때 줄었다 커지는 '제구 링'
    aimFx(ctx, S, q, now) {
      const pt = P[this.sel.t] || P.fb, c = GRID.c * S;
      ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
      // [변경 12-13] 화살표 · 그림 표시 없이 제구 링만
      if (this.gauge) {   // 제구 링: 작을 때 누르면 정확하게!
        const v = this.gaugeVal(now), mis = v >= MIS_PW, rMin = c * .2, rMax = c * 1.15, r = rMin + (1 - Math.min(v, MIS_PW) / MIS_PW) * (rMax - rMin), good = v >= .5, top = v >= .8 && !mis;
        ctx.strokeStyle = mis ? "#ff2d55" : top ? "#22c55e" : good ? "#facc15" : "#ef4444"; ctx.lineWidth = S * (top ? .009 : .006);
        ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.globalAlpha = .3; const lw0 = ctx.lineWidth; ctx.lineWidth = lw0 * 3; ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = lw0; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = S * .002; ctx.beginPath(); ctx.arc(q.x, q.y, rMin, 0, 7); ctx.stroke();
        ctx.font = `900 ${Math.round(S * .026)}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineWidth = S * .006; ctx.strokeStyle = "rgba(0,0,0,.7)";
        const t = mis ? "100% 실투 위험!" : top ? "지금!" : good ? "좋아요" : "흔들려요"; ctx.strokeText(t, q.x, q.y - rMax - S * .02); ctx.fillStyle = mis ? "#ff8fa3" : top ? "#86efac" : good ? "#fde68a" : "#fca5a5"; ctx.fillText(t, q.x, q.y - rMax - S * .02);
      }
      ctx.restore();
    }
    batMark(ctx, S, ux, uy, alpha, now, swung) {   // [변경 12-13] 게임빌식 '미트 커서': 노란 타원 가운데에 맞으면 정타 · 바깥 점선 안이면 맞히기는 해요
      const q = unitXY(ux, uy, S), c = GRID.c * S, gold = (this.state.gear || {})[this.calc().half === 0 ? 1 : 2];
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const col = gold ? "#f5c542" : "#ffd84d", pulse = swung ? 1 : 1 + Math.sin(now / 200) * .04;
      ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = S * .0025; ctx.setLineDash([S * .006, S * .006]);
      ctx.beginPath(); ctx.ellipse(q.x, q.y, c * REACH * 1.0, c * REACH * .78, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = swung ? "rgba(255,216,77,.38)" : "rgba(255,216,77,.16)"; ctx.strokeStyle = col; ctx.lineWidth = S * (swung ? .007 : .005);
      ctx.beginPath(); ctx.ellipse(q.x, q.y, c * MEET * 1.45 * pulse, c * MEET * 1.05 * pulse, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = S * .0025;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.beginPath(); ctx.moveTo(q.x + dx * c * .2, q.y + dy * c * .2); ctx.lineTo(q.x + dx * c * .62, q.y + dy * c * .62); ctx.stroke(); }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(q.x, q.y, S * .004, 0, 7); ctx.fill();
      ctx.restore();
    }
    ballAt(ctx, S, x, y, r) {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(x, y, r * 1.55, 0, 7); ctx.fill();   // [추가 12-14] 공이 잘 보이게: 하얀 빛 + 진한 테두리
      ctx.fillStyle = "rgba(15,23,42,.85)"; ctx.beginPath(); ctx.arc(x, y, r + Math.max(1.2, r * .16), 0, 7); ctx.fill();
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
      if (this.hitFx && this.hitFx.n === a.n && now >= this.hitFx.t0) return;   // 맞은 뒤에는 튕겨 나가는 공(hitBurst)만 보여요
      const pt = P[a.t] || P.fb;
      // [변경 12-13] 실제 야구처럼: 원근(멀리선 천천히 · 가까이 오면 확 빨라져요) + 구종마다 꺾이는 때와 크기가 달라요
      let p = (now - rel) / a.dur;
      if (a.t === "ch" || a.t === "cc") p = p < .55 ? p * 1.15 : .6325 + (p - .55) * .817;   // 체인지업: 팔은 빠른데 공은 늦게 와요
      const end = a.x != null ? (q => ({ cx: q.x, cy: q.y }))(unitXY(a.x, a.y, S)) : cellRect(a.z, S), sx = S * REL[0], sy = S * REL[1];
      const bm = 1 + .1 * ((a.lv || 1) - 1), c = GRID.c * S, B = [pt.brk[0] * bm * c * 1.9, pt.brk[1] * bm * c * 1.9];   // 화면에서 잘 보이게 조금 크게
      const PROF = { fb: [0, .18], ts: [2, .14], sl: [3, .22], cv: [1.7, .95], ch: [2.4, .32], fk: [4.2, .2], kn: [0, .38], cc: [2.2, .34], sw: [2.1, .24] }[a.t] || [2, .2];
      const D = .75, persp = q => { q = Math.max(0, Math.min(1.15, q)); return q <= 1 ? (1 / (D + 1 - q) - 1 / (D + 1)) / (1 / D - 1 / (D + 1)) : 1 + (q - 1) * 3; };
      const at = q => {
        const sp = persp(q), qq = Math.min(1, Math.max(0, q)), g = PROF[0] ? Math.pow(qq, PROF[0]) : 1;
        const tx = end.cx + B[0] * (1 - g), ty = end.cy + B[1] * (1 - g);
        const fl = a.t === "kn" ? Math.sin(qq * 15 + (a.n || 0) * 1.7) * c * .28 * qq * (1 - Math.max(0, qq - .92) * 12) : 0;   // 너클: 흔들흔들
        return [sx + (tx - sx) * sp + fl, sy + (ty - sy) * sp - PROF[1] * c * Math.sin(Math.PI * Math.min(1, sp)) + (a.t === "kn" ? Math.cos(qq * 11 + (a.n || 0)) * c * .16 * qq : 0), sp];
      };
      const [x, y, spn] = at(p), q = Math.min(p, 1.15);
      const r = S * (.0085 + .017 * Math.pow(Math.min(spn, 1), 1.25));   // [변경 12-14] 멀리서도 잘 보이게 공을 더 크게
      if (p > .12 && p <= 1) { const [x2, y2] = at(Math.max(0, p - .05)); ctx.save(); ctx.globalAlpha = .25; this.ballAt(ctx, S, x2, y2, r * .85); ctx.restore(); }   // 잔상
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
      const f = this.hitFx, k0 = (now - f.t0) / 820;
      if (f.r) {   // [추가] 튕겨 나가는 공 + "딱!" 글자
        const up = f.foul ? [f.dir * 1, -.25] : f.r === "GO" || f.r === "DP" ? [f.dir * .35, .35] : [f.dir * .32, -1], sp = f.big ? 1.25 : f.weak ? .7 : .95, q = Math.min(1, k0 * 2.2);
        const bx = (f.x + up[0] * sp * .55 * q) * S, by = (f.y + up[1] * sp * .55 * q) * S;
        if (q < 1) { ctx.save(); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = S * .008 * (1 - q); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(f.x * S, f.y * S); ctx.lineTo(bx, by); ctx.stroke(); ctx.restore(); this.ballAt(ctx, S, bx, by, S * (.018 - .01 * q)); }
        if (f.hr) {   // 🌟 홈런: 금빛 빛줄기가 돌고 충격파 고리가 두 번 퍼져요
          const X0 = f.x * S, Y0 = f.y * S; ctx.save(); ctx.globalCompositeOperation = "lighter";
          const fa = Math.max(0, 1 - k0); ctx.globalAlpha = fa;
          for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 + k0 * 2.2, L = S * (.22 + (i % 2) * .1) * Math.min(1, k0 * 3); const g = ctx.createLinearGradient(X0, Y0, X0 + Math.cos(a) * L, Y0 + Math.sin(a) * L); g.addColorStop(0, "rgba(255,240,170,.95)"); g.addColorStop(1, "rgba(255,180,0,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X0 + Math.cos(a - .06) * L, Y0 + Math.sin(a - .06) * L); ctx.lineTo(X0 + Math.cos(a + .06) * L, Y0 + Math.sin(a + .06) * L); ctx.closePath(); ctx.fill(); }
          for (const dl of [0, .18]) { const q2 = Math.max(0, k0 - dl) * 1.6; if (q2 > 0 && q2 < 1) { ctx.strokeStyle = `rgba(255,220,90,${1 - q2})`; ctx.lineWidth = S * .012 * (1 - q2); ctx.beginPath(); ctx.arc(X0, Y0, S * (.03 + q2 * .3), 0, 7); ctx.stroke(); } }
          ctx.restore();
        }
      }
      if (k0 > .64) return;
      const k = (now - f.t0) / 520, X = f.x * S, Y = f.y * S, base = S * (f.big ? .06 : f.foul ? .032 : .045), R = base * (.55 + k * .75);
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
      const f = this.fly, t = (now - f.t0) / 1600; if (t > 1.15) return;   // [변경 12-15] 조금 더 천천히 날아가요
      const far = { HR: [.5 + f.dir * .16, .2], "3B": [.5 + f.dir * .38, .37], "2B": [.5 - f.dir * .3, .38], "1B": [.5 - f.dir * .16, .44], FO: [.5 + f.dir * .05, .4], GO: [.5 + f.dir * .14, .52], DP: [.5 + f.dir * .06, .5], F: [f.dir < 0 ? -.05 : 1.05, .45], BF: [f.dir < 0 ? .12 : .88, .7] }[f.r] || [.5, .4];
      const x = (f.x0 + (far[0] - f.x0) * Math.min(1, t)) * S;
      const lift = f.r === "GO" || f.r === "DP" ? 0 : Math.sin(Math.min(1, t) * Math.PI) * (f.r === "HR" ? .2 : .13);
      const y = (f.y0 + (far[1] - f.y0) * Math.min(1, t) - lift) * S;
      const r = S * (.024 - .015 * Math.min(1, t));
      if (!f.trail) f.trail = [];
      if (t <= 1) this.trailPush(f.trail, x, y, S);
      this.drawTrail(ctx, S, f.trail.slice(-30), Math.max(0, 1.1 - t * .6), "255,240,200");
      this.ballAt(ctx, S, x, y, r);
      if (f.r === "HR" && t > .65) {
        ctx.save(); ctx.globalAlpha = Math.max(0, 1 - (t - .65) / .5);
        for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = S * .07 * (t - .55) * 3; ctx.fillStyle = ["#ffd700", "#ff5fbf", "#5fd3ff", "#7CFC00"][i % 4]; ctx.beginPath(); ctx.arc(S * far[0] + Math.cos(a) * d, S * .24 + Math.sin(a) * d, S * .008, 0, 7); ctx.fill(); }
        ctx.restore();
      }
    }
    // [추가 12-13] 🏟️ 큰 전광판: 위 = 구장 이름 (학생이 직접 지어요) · 가운데 = 지금 타자 · 아래 = 능력치 막대
    bigBoard(ctx, S, st, state, now) {
      const X = v => v * S, gold = state.theme === "victory", x0 = .25, y0 = .1, w = .5, h = .235;
      const k1 = this.kit(1), k2 = this.kit(2), park = state.mini ? "BALL PARK" : (state.park || k2.park || k1.park || "BALL PARK");
      ctx.save();
      ctx.fillStyle = "#1e293b"; rr(ctx, X(x0 - .008), X(y0 - .008), X(w + .016), X(h + .016), X(.016)); ctx.fill();
      ctx.strokeStyle = gold ? "#ffd166" : "#94a3b8"; ctx.lineWidth = X(.004); ctx.stroke();
      const sg = ctx.createLinearGradient(0, X(y0), 0, X(y0 + h)); sg.addColorStop(0, gold ? "#3b2a05" : "#0b3a66"); sg.addColorStop(1, gold ? "#120c02" : "#04182e");
      ctx.fillStyle = sg; rr(ctx, X(x0), X(y0), X(w), X(h), X(.01)); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.04)"; for (let yy = y0; yy < y0 + h; yy += .006) ctx.fillRect(X(x0), X(yy), X(w), X(.0025));   // 전광판 줄무늬
      // 구장 이름
      const pg = ctx.createLinearGradient(0, X(y0), 0, X(y0 + .055)); pg.addColorStop(0, gold ? "#fff3b0" : "#fde047"); pg.addColorStop(1, gold ? "#d4a017" : "#f59e0b");
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `900 ${Math.round(X(park.length > 9 ? .03 : .036))}px ${FONT}`; ctx.fillStyle = pg; ctx.fillText(park, X(.5), X(y0 + .032));
      ctx.fillStyle = gold ? "#ffd166" : "#38bdf8"; ctx.fillRect(X(x0 + .02), X(y0 + .06), X(w - .04), X(.003));
      if (state.mini) { ctx.restore(); return; }
      const b = this.batter(st), bk = this.kit(st.half === 0 ? 1 : 2), nm = b.name || bk.name || String((state.names || [])[st.half] || "");
      ctx.font = `800 ${Math.round(X(.015))}px ${FONT}`; ctx.fillStyle = "#93c5fd"; ctx.textAlign = "left"; ctx.fillText("NOW BATTING", X(x0 + .02), X(y0 + .083));
      ctx.textAlign = "right"; ctx.fillStyle = "#fde68a"; ctx.fillText(b.bat === "L" ? "좌타" : "우타", X(x0 + w - .02), X(y0 + .083));
      ctx.textAlign = "center"; ctx.font = `900 ${Math.round(X(.034))}px ${FONT}`; ctx.fillStyle = "#fff";
      ctx.fillText(`${b.solo ? "" : (b.idx + 1) + "번  "}#${b.num}  ${nm.length > 7 ? nm.slice(0, 7) + "…" : nm}`, X(.5), X(y0 + .12));
      const AB = [["컨택", b.ct, "#4ade80"], ["파워", b.pw, "#f87171"], ["스피드", b.sp, "#60a5fa"], ["주루", b.rn, "#facc15"]];
      AB.forEach(([l, v, c], i) => {
        const cx = x0 + .02 + (i % 2) * (w / 2 - .01), cy = y0 + .158 + Math.floor(i / 2) * .036, bw = w / 2 - .09;
        ctx.textAlign = "left"; ctx.font = `800 ${Math.round(X(.015))}px ${FONT}`; ctx.fillStyle = "#cbd5e1"; ctx.fillText(l, X(cx), X(cy));
        ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(X(cx + .048), X(cy - .008), X(bw), X(.016));
        ctx.fillStyle = c; ctx.fillRect(X(cx + .048), X(cy - .008), X(bw * (v || 5) / 10), X(.016));
        ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(X(.014))}px ${FONT}`; ctx.textAlign = "right"; ctx.fillText(String(v || 5), X(cx + .048 + bw + .028), X(cy));
      });
      ctx.restore();
    }
    // [추가 12-13] 이번 경기 기록 (팀별 안타 · 홈런 · 삼진 · 투구수) — 기록이 바뀔 때만 다시 세요
    stats() {
      const mv = this.state.moves || []; if (this._stN === mv.length && this._st) return this._st;
      const o = { 1: { h: 0, hr: 0, k: 0, pc: 0, kp: 0 }, 2: { h: 0, hr: 0, k: 0, pc: 0, kp: 0 } };
      let st = fresh(this.state.rules);
      for (const m of mv) {
        const bat = st.half === 0 ? 1 : 2, pit = 3 - bat; o[pit].pc++;
        try { apply(st, m); } catch (_) { break; }
        const ev = st.ev || {};
        if (["1B", "2B", "3B", "HR", "IS", "IHR", "BH"].includes(ev.r)) o[bat].h++;
        if (ev.r === "HR" || ev.r === "IHR") o[bat].hr++;
        if (ev.ev === "K") { o[bat].k++; o[pit].kp++; }
      }
      this._stN = mv.length; this._st = o; return o;
    }
    hud(ctx, S, st, state, now) {
      const X = v => v * S, batSide = st.half === 0 ? 1 : 2, pitSide = 3 - batSide, nm = state.names || ["원정", "홈"];
      const pill = (x, y, w, h, fill, stroke) => { ctx.fillStyle = fill; rr(ctx, X(x), X(y), X(w), X(h), X(h) / 2.4); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = X(.003); ctx.stroke(); } };
      ctx.save(); ctx.textBaseline = "middle";
      // ① 위 왼쪽: 점수 막대 (이닝 · 두 팀 점수)
      if (state.derby) this.derbyBoard(ctx, S, state.derby, now);
      else {
        pill(.02, .02, .6, .075, "rgba(8,20,48,.88)", "rgba(255,255,255,.35)");
        pill(.025, .027, .11, .061, "#facc15");
        ctx.fillStyle = "#1f2937"; ctx.textAlign = "center"; ctx.font = `900 ${Math.round(X(.026))}px ${FONT}`; ctx.fillText(st.over ? "경기끝" : `${st.inn}회${st.half ? "말" : "초"}`, X(.08), X(.058));
        const team = t => { const k = this.kit(t); let l = k.team || k.name || String(nm[t - 1] || ""); if (l.length > 5) l = l.slice(0, 5) + "…"; return { l, c: k.gold || k.vic ? "#f5c542" : k.top, k }; };
        const A1 = team(1), A2 = team(2);
        for (const [t, x, al] of [[1, .15, "left"], [2, .605, "right"]]) {
          const T = t === 1 ? A1 : A2, on = st.half === t - 1 && !st.over, cx = t === 1 ? .155 : .59;
          ctx.fillStyle = T.c; ctx.beginPath(); ctx.arc(X(cx), X(.0575), X(.016), 0, 7); ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = X(.003); ctx.stroke();
          ctx.textAlign = al; ctx.font = `800 ${Math.round(X(.021))}px ${FONT}`; ctx.fillStyle = on ? "#fde047" : "#fff"; ctx.fillText((on && t === 1 ? "▶" : "") + T.l + (on && t === 2 ? "◀" : ""), X(t === 1 ? .178 : .567), X(.058));
        }
        ctx.textAlign = "center"; ctx.font = `900 ${Math.round(X(.04))}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText(`${st.sc[0]} : ${st.sc[1]}`, X(.37), X(.058));
      }
      // ② 위 오른쪽: B · S · O + 루 다이아몬드
      if (!state.derby) { const x0 = .72, y0 = .02; pill(x0, y0, .26, .15, "rgba(8,20,48,.86)", "rgba(255,255,255,.35)");
        const dots = (lb, n, max, col, y) => { ctx.textAlign = "left"; ctx.font = `900 ${Math.round(X(.02))}px ${FONT}`; ctx.fillStyle = col; ctx.fillText(lb, X(x0 + .02), X(y)); for (let i = 0; i < max; i++) { ctx.fillStyle = i < n ? col : "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(X(x0 + .055 + i * .027), X(y), X(.0095), 0, 7); ctx.fill(); } };
        dots("B", st.b, 3, "#4ade80", y0 + .035); dots("S", st.s, 2, "#facc15", y0 + .075); dots("O", st.outs, 2, "#f87171", y0 + .115);
        const dc = [x0 + .2, y0 + .075], d = .028;
        for (const [i, dx, dy] of [[1, 0, -1], [2, -1, 0], [0, 1, 0]]) { ctx.save(); ctx.translate(X(dc[0] + dx * d), X(dc[1] + dy * d)); ctx.rotate(Math.PI / 4); ctx.fillStyle = st.bases[i] ? "#facc15" : "rgba(255,255,255,.2)"; ctx.strokeStyle = "#fff"; ctx.lineWidth = X(.002); ctx.fillRect(-X(.014), -X(.014), X(.028), X(.028)); ctx.strokeRect(-X(.014), -X(.014), X(.028), X(.028)); ctx.restore(); }
        ctx.save(); ctx.translate(X(dc[0]), X(dc[1] + d)); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#fff"; ctx.fillRect(-X(.008), -X(.008), X(.016), X(.016)); ctx.restore(); }
      if (state.mini) { ctx.restore(); return; }
      const SX = this.stats(), choosing = state.role === "pitch" && state.canAct && !this.anim;
      // ③ 선수 카드: 타자(왼쪽 아래) · 투수(오른쪽)
      const card = (x, y, w, title, sub, tag, rows, col) => {
        const h = .048 + rows.length * .036;
        ctx.fillStyle = "rgba(255,255,255,.94)"; rr(ctx, X(x), X(y), X(w), X(h), X(.012)); ctx.fill();
        ctx.fillStyle = col; rr(ctx, X(x), X(y), X(w), X(.042), X(.012)); ctx.fill(); ctx.fillRect(X(x), X(y + .025), X(w), X(.017));
        ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(X(.021))}px ${FONT}`; ctx.fillText(title, X(x + .012), X(y + .022));
        ctx.textAlign = "right"; ctx.font = `800 ${Math.round(X(.016))}px ${FONT}`; ctx.fillText(tag, X(x + w - .012), X(y + .022));
        rows.forEach(([a, b, c, d2], i) => { const yy = y + .062 + i * .036; ctx.textAlign = "left"; ctx.font = `800 ${Math.round(X(.017))}px ${FONT}`; ctx.fillStyle = "#334155"; ctx.fillText(a, X(x + .012), X(yy));
          ctx.fillStyle = "#0f172a"; ctx.font = `900 ${Math.round(X(.019))}px ${FONT}`; ctx.fillText(b, X(x + .07), X(yy));
          if (c) { ctx.fillStyle = "#334155"; ctx.font = `800 ${Math.round(X(.017))}px ${FONT}`; ctx.fillText(c, X(x + w * .52), X(yy)); ctx.fillStyle = "#0f172a"; ctx.font = `900 ${Math.round(X(.019))}px ${FONT}`; ctx.fillText(d2, X(x + w * .52 + .058), X(yy)); } });
      };
      const kB = this.kit(batSide), kP = this.kit(pitSide), nmOf = (k, t) => { const v = k.name || String(nm[t - 1] || ""); return v.length > 6 ? v.slice(0, 6) + "…" : v; };
      const cb = this.batter(st), cbn = (cb.name || nmOf(kB, batSide)), cbName = cbn.length > 6 ? cbn.slice(0, 6) + "…" : cbn;
      if (!state.derby && !(state.role === "pitch" && choosing)) card(cb.bat === "L" ? .015 : .665, .54, .32, `${cb.solo ? "" : (cb.idx + 1) + "번 "}#${cb.num} ${cbName}`, "", cb.bat === "L" ? "좌타" : "우타", [["컨택", String(cb.ct), "파워", String(cb.pw)], ["스피드", String(cb.sp), "주루", String(cb.rn)], ["안타", String(SX[batSide].h), "홈런", String(SX[batSide].hr)]], "#1d4ed8");
      if (!choosing && !state.derby) card(.66, .28, .32, `${kP.num} ${nmOf(kP, pitSide)}`, "", "투수", [["투구수", String(SX[pitSide].pc), "삼진", String(SX[pitSide].kp)]], "#b91c1c");
      // ④ 조작: 투수 = 구종 동그라미(호) + 던지기 / 타자 = 스윙 버튼
      const big = (fill1, fill2, l1, l2, dis) => { const b = BIG_BTN; if (l1 === "BAT") { glassBtn(ctx, X(b.cx), X(b.cy), X(b.r * .86), false, dis); swingIcon(ctx, X(b.cx), X(b.cy), X(b.r * .86 * .8)); return; } const g = ctx.createRadialGradient(X(b.cx - b.r * .3), X(b.cy - b.r * .3), X(b.r * .1), X(b.cx), X(b.cy), X(b.r)); g.addColorStop(0, dis ? "#64748b" : fill1); g.addColorStop(1, dis ? "#334155" : fill2);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(b.cx), X(b.cy), X(b.r), 0, 7); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = X(.005); ctx.stroke();
        ctx.textAlign = "center"; ctx.fillStyle = "#fff";
        if (l1 === "BAT") { swingIcon(ctx, X(b.cx), X(b.cy), X(b.r * .8)); }   // [변경 12-14] 둥근 파란 버튼 + 비스듬한 배트
        else if (l1 === "BALL") { this.ballAt(ctx, S, X(b.cx), X(b.cy - (l2 ? .012 : 0)), X(.024)); }
        else { ctx.font = `900 ${Math.round(X(l2 ? .03 : .026))}px ${FONT}`; ctx.fillText(l1, X(b.cx), X(b.cy - (l2 ? .016 : 0))); }
        if (l2) { ctx.fillStyle = "#fff"; ctx.font = `800 ${Math.round(X(.016))}px ${FONT}`; ctx.fillText(l2, X(b.cx), X(b.cy + .03)); } };
      const hint = (t, col) => { ctx.font = `800 ${Math.round(X(.019))}px ${FONT}`; const w = ctx.measureText(t).width / S + .04, hc = state.role === "bat" && !state.derby ? Math.min(.53, .64 - w / 2) : .53; pill(hc - w / 2, .945, w, .042, "rgba(8,20,48,.82)"); ctx.textAlign = "center"; ctx.fillStyle = col || "#fff"; ctx.fillText(t, X(hc), X(.967)); };   // 타자일 땐 번트 버튼을 가리지 않게
      if (state.over) hint("경기 끝!", "#fde047");
      else if (choosing) {
        ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = X(.06); ctx.beginPath(); ctx.arc(X(GRID.cx), X(GRID.cy), X(.245), -75 * Math.PI / 180, 75 * Math.PI / 180); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = X(.003); ctx.beginPath(); ctx.arc(X(GRID.cx), X(GRID.cy), X(.215), -75 * Math.PI / 180, 75 * Math.PI / 180); ctx.stroke(); ctx.beginPath(); ctx.arc(X(GRID.cx), X(GRID.cy), X(.275), -75 * Math.PI / 180, 75 * Math.PI / 180); ctx.stroke();
        const lvOf = t => ((state.mast || {})[pitSide] || {})[t] || 1;
        this.btns().forEach((b, i) => {
          if (b.id === "throw") return;
          const p = P[b.id], on = b.id === this.sel.t, g = ctx.createRadialGradient(X(b.cx - b.r * .35), X(b.cy - b.r * .35), X(b.r * .1), X(b.cx), X(b.cy), X(b.r));
          g.addColorStop(0, "#ffffff"); g.addColorStop(1, on ? "#fde68a" : "#e2e8f0");   // [변경 12-14] 불투명한 흰 바탕 + 진한 글자 (고른 구종은 노란빛 · 금 테두리)
          ctx.save(); ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.beginPath(); ctx.arc(X(b.cx), X(b.cy + .003), X(b.r * 1.03), 0, 7); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(b.cx), X(b.cy), X(b.r), 0, 7); ctx.fill(); ctx.restore();
          ctx.strokeStyle = on ? "#f59e0b" : "rgba(15,23,42,.25)"; ctx.lineWidth = X(on ? .007 : .003); ctx.beginPath(); ctx.arc(X(b.cx), X(b.cy), X(b.r) - ctx.lineWidth / 2, 0, 7); ctx.stroke();
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `900 ${Math.round(X(p.name.length > 4 ? .015 : .019))}px ${FONT}`; ctx.fillStyle = on ? "#7c2d12" : "#0f172a"; ctx.fillText(p.name, X(b.cx), X(b.cy + .002));
          ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(X(b.cx - b.r * .72), X(b.cy - b.r * .72), X(.012), 0, 7); ctx.fill(); ctx.fillStyle = "#fde047"; ctx.font = `900 ${Math.round(X(.014))}px ${FONT}`; ctx.fillText(String(i + 1), X(b.cx - b.r * .72), X(b.cy - b.r * .72));
          const lv = lvOf(b.id); if (lv > 1) { ctx.fillStyle = lv >= 5 ? "#f59e0b" : "#38bdf8"; ctx.font = `900 ${Math.round(X(.012))}px ${FONT}`; ctx.fillText(`Lv${lv}`, X(b.cx + b.r * .6), X(b.cy - b.r * .78)); }
        });
        if (this.gauge) {   // [변경 12-14] 💪 파워 게이지 (던지기 버튼 없이) — 100%면 실투!
          const v = this.gaugeVal(now), pc = pwPct(v), bx = .035, bw = .42, by = .9, bh = .03;
          ctx.fillStyle = "rgba(8,20,48,.86)"; rr(ctx, X(bx - .015), X(by - .045), X(bw + .03), X(bh + .06), X(.016)); ctx.fill();
          ctx.fillStyle = "#0b1224"; rr(ctx, X(bx), X(by), X(bw), X(bh), X(bh / 2)); ctx.fill();
          const gg = ctx.createLinearGradient(X(bx), 0, X(bx + bw), 0); gg.addColorStop(0, "#facc15"); gg.addColorStop(.8, "#22c55e"); gg.addColorStop(.94, "#16a34a"); gg.addColorStop(.97, "#ff2d55"); gg.addColorStop(1, "#ff2d55");
          ctx.save(); rr(ctx, X(bx), X(by), X(bw), X(bh), X(bh / 2)); ctx.clip(); ctx.fillStyle = gg; ctx.fillRect(X(bx), X(by), X(bw * pc / 100), X(bh));
          ctx.fillStyle = "rgba(255,45,85,.35)"; ctx.fillRect(X(bx + bw * .97), X(by), X(bw * .03), X(bh)); ctx.restore();
          ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = X(.002); rr(ctx, X(bx), X(by), X(bw), X(bh), X(bh / 2)); ctx.stroke();
          ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.font = `900 ${Math.round(X(.02))}px ${FONT}`; ctx.fillStyle = pc >= 100 ? "#ff8fa3" : "#fff"; ctx.fillText(`💪 파워 ${pc}%`, X(bx), X(by - .02));
          ctx.textAlign = "right"; ctx.font = `800 ${Math.round(X(.015))}px ${FONT}`; ctx.fillStyle = "#fca5a5"; ctx.fillText("100% = 실투!", X(bx + bw), X(by - .02));
        }
        if (!this.gauge) hint("① 구종 고르기 (숫자 1~4) → ② 던질 곳 누르기 → 파워!", "#fff");
      } else if (state.role === "bat" && state.canAct) {
        const live = this.anim && now > this.anim.t0 + WINDUP;
        big("#fdba74", "#c2410c", "BAT", "", !this.anim);
        hint(this.bunt ? (live ? "번트! 커서를 공에 대요 (클릭 · Space)" : "번트 자세 — 공에 배트만 대면 돼요 (B키로 끄기)") : live ? "지금! 커서를 공에 맞추고 스윙 (클릭 · Space)" : "노란 미트 커서를 옮겨 두세요 (마우스 · 방향키 · B키 = 번트)", live || this.bunt ? "#fde047" : "#fff");
      } else if (state.role === "pitch") hint(this.anim ? "공이 날아가요!" : "타자의 결과를 기다려요…");
      else if (state.role === "bat") hint(this.bunt ? "번트 자세로 기다려요 (B키로 끄기)" : "투수가 공을 고르는 중… (B키 = 번트 준비)");
      else hint(this.anim ? "투구!" : "관전 중");
      if (state.role === "bat" && !state.mini && !state.canAct && !state.over && !this.playOn()) big("", "", "BAT", "", false);   // 투수가 고르는 동안에도 타격 버튼을 보여 줘요
      if (state.role === "bat" && !state.mini) this.buntBtn(ctx, X, state);
      ctx.restore();
    }
    buntBtn(ctx, X, state) {   // [변경 12-14] 🏏 번트 버튼 (B키): 타격 버튼과 같은 둥근 파란 버튼 + 눕힌 배트
      if (state.derby) return;
      const bb = BUNT_BTN, on = !!this.bunt, x = X(bb.cx), y = X(bb.cy), r = X(bb.r);
      glassBtn(ctx, x, y, r, on, false); buntIcon(ctx, x, y - r * .1, r * .8 * .84);
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `900 ${Math.round(X(.0135))}px ${FONT}`; ctx.lineWidth = X(.004); ctx.strokeStyle = on ? "#7c2d12" : "#0c3f9e"; ctx.strokeText(on ? "번트 ON" : "번트", x, y + r * .5); ctx.fillStyle = "#fff"; ctx.fillText(on ? "번트 ON" : "번트", x, y + r * .5);
    }
    // [추가 12-14] 🏃 주자 창: 작은 다이아몬드 위에 꼬마 주자 (흰 베이스 · 주자 있는 베이스는 노랗게)
    runnerBox(ctx, S, st, batSide, now) {
      const x0 = S * .79, y0 = S * .385, w = S * .19, h = S * .145, C = window.Chibi;
      ctx.save();
      ctx.fillStyle = "rgba(8,20,48,.82)"; rr(ctx, x0, y0, w, h, S * .014); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = S * .002; ctx.stroke();
      ctx.fillStyle = "#cbd5e1"; ctx.font = `800 ${Math.round(S * .014)}px ${FONT}`; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText("주자", x0 + S * .012, y0 + S * .016);
      const cx = x0 + w / 2, cy = y0 + h * .6, d = h * .33;
      const P = { 0: [cx, cy + d], 1: [cx + d * 1.25, cy], 2: [cx, cy - d], 3: [cx - d * 1.25, cy] };
      ctx.fillStyle = "#3f9b48"; ctx.beginPath(); ctx.moveTo(...P[0]); ctx.lineTo(...P[1]); ctx.lineTo(...P[2]); ctx.lineTo(...P[3]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = S * .003; ctx.stroke();
      for (const k of [1, 2, 3]) { const [bx, by] = P[k], on = st.bases[k - 1]; ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.PI / 4); ctx.fillStyle = on ? "#facc15" : "#fff"; ctx.fillRect(-S * .007, -S * .007, S * .014, S * .014); ctx.restore(); }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(P[0][0] - S * .007, P[0][1] - S * .004); ctx.lineTo(P[0][0] + S * .007, P[0][1] - S * .004); ctx.lineTo(P[0][0] + S * .007, P[0][1] + S * .002); ctx.lineTo(P[0][0], P[0][1] + S * .007); ctx.lineTo(P[0][0] - S * .007, P[0][1] + S * .002); ctx.closePath(); ctx.fill();
      if (C) for (const k of [1, 2, 3]) if (st.bases[k - 1]) { const [bx, by] = P[k]; C.drawField(ctx, bx, by - S * .002, S * .0005, { kit: this.kit(batSide), face: 1, helmet: true, glove: false, run: Math.sin(now / 500 + k) > .6 ? now / 90 : null }); }
      if (!st.bases.some(Boolean)) { ctx.fillStyle = "rgba(203,213,225,.7)"; ctx.font = `700 ${Math.round(S * .012)}px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("주자 없음", cx, y0 + h - S * .012); }
      ctx.restore();
    }
    // [추가 12-13] 🏟️ 홈런 더비 전광판
    derbyBoard(ctx, S, d, now) {
      const h = S * TOP_H; ctx.save();
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#1e1b4b"); g.addColorStop(1, "#0b1030"); ctx.fillStyle = g; ctx.fillRect(0, 0, S, h);
      ctx.fillStyle = "#facc15"; ctx.fillRect(0, h - S * .004, S, S * .004);
      ctx.textBaseline = "middle"; ctx.textAlign = "left"; ctx.font = `900 ${Math.round(S * .03)}px ${FONT}`; ctx.fillStyle = "#fde047"; ctx.fillText("🏟️ HOME RUN DERBY", S * .03, h * .3);
      ctx.font = `700 ${Math.round(S * .018)}px ${FONT}`; ctx.fillStyle = "#c7d2fe"; ctx.fillText(`최고 기록 ${d.best || 0}개`, S * .03, h * .62);
      ctx.textAlign = "center"; ctx.font = `900 ${Math.round(S * .085)}px ${FONT}`; ctx.lineWidth = S * .008; ctx.strokeStyle = "#7c2d12"; const pop = d.popAt && now - d.popAt < 400 ? 1 + .25 * (1 - (now - d.popAt) / 400) : 1;
      ctx.save(); ctx.translate(S * .56, h * .5); ctx.scale(pop, pop); ctx.strokeText(String(d.hr), 0, 0); ctx.fillStyle = "#ffd000"; ctx.fillText(String(d.hr), 0, 0); ctx.restore();
      ctx.font = `800 ${Math.round(S * .018)}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText("홈런", S * .56, h * .9);
      ctx.textAlign = "right"; ctx.font = `800 ${Math.round(S * .018)}px ${FONT}`; ctx.fillStyle = "#fecaca"; ctx.fillText(`아웃 ${d.outs} / ${d.max}`, S * .97, h * .28);
      for (let i = 0; i < d.max; i++) { const cx = S * .97 - (d.max - 1 - i) * S * .03 - S * .008, cy = h * .62; ctx.fillStyle = i < d.outs ? "#ef4444" : "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(cx, cy, S * .011, 0, 7); ctx.fill(); }
      ctx.restore();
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
        for (let i = 0; i < max; i++) { ctx.fillStyle = i < n ? col : "rgba(255,255,255,.14)"; ctx.beginPath(); ctx.arc(bx + S * (.035 + i * .028), y, S * .0095, 0, 7); ctx.fill(); if (i < n) { ctx.save(); ctx.globalAlpha = .3; ctx.beginPath(); ctx.arc(bx + S * (.035 + i * .028), y, S * .015, 0, 7); ctx.fill(); ctx.restore(); } }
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
            ctx.fillStyle = "#fff"; ctx.font = `900 ${Math.round(S * .02)}px ${FONT}`; ctx.fillText(`🎯 제구 ${Math.round(v * 100)}%`, x + w / 2, y + h * .2);
            ctx.fillStyle = v < .5 ? "#fca5a5" : "#bbf7d0"; ctx.font = `700 ${Math.round(S * .0145)}px ${FONT}`; ctx.fillText(v < .5 ? "링이 크면 실투 위험!" : "링이 작을 때 한 번 더! (스페이스)", x + w / 2, y + h * .89);
          } else if (b.id === "throw") {
            const tg = ctx.createLinearGradient(0, y, 0, y + h); tg.addColorStop(0, dis ? "rgba(255,255,255,.14)" : "#f43f5e"); tg.addColorStop(1, dis ? "rgba(255,255,255,.08)" : "#be123c");
            ctx.fillStyle = tg; rr(ctx, x, y, w, h, h * .22); ctx.fill();
            if (!dis) { ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = S * .003; ctx.stroke(); }
            ctx.fillStyle = dis ? "rgba(255,255,255,.6)" : "#fff";
            ctx.font = `900 ${Math.round(S * (dis ? .022 : .034))}px ${FONT}`;
            if (dis) { ctx.fillText("① 구종 (숫자 1~4)", x + w / 2, y + h * .33); ctx.fillText("② 코스 (클릭 · 방향키)", x + w / 2, y + h * .67); }
            else ctx.fillText("⚾ 던지기!", x + w / 2, y + h / 2);
          } else {
            const p = P[b.id];
            ctx.fillStyle = on ? "#fde68a" : "rgba(255,255,255,.1)"; rr(ctx, x, y, w, h, h * .18); ctx.fill();
            ctx.strokeStyle = on ? "#f59e0b" : "rgba(255,255,255,.22)"; ctx.lineWidth = S * (on ? .004 : .002); ctx.stroke();
            ctx.font = `${Math.round(S * .036)}px ${FONT}`; ctx.fillText(p.icon, x + w / 2, y + h * .3);
            { const idx = this.btns().findIndex(o => o.id === b.id) + 1, bx2 = x + S * .014, by2 = y + S * .014;   // [추가] 숫자키 · 휘는 방향
              ctx.fillStyle = on ? "#1f2937" : "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(bx2, by2, S * .01, 0, 7); ctx.fill(); ctx.fillStyle = on ? "#fde68a" : "#0f172a"; ctx.font = `900 ${Math.round(S * .013)}px ${FONT}`; ctx.fillText(String(idx), bx2, by2 + S * .0005);
              const bk = p.brk, L2 = Math.hypot(bk[0], bk[1]), ax = x + w * .82, ay = y + h * .34;
              if (L2 > .01) { const ux2 = -bk[0] / L2, uy2 = -bk[1] / L2, ln = S * .013; ctx.strokeStyle = on ? "#b45309" : "#fde047"; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = S * .003; ctx.beginPath(); ctx.moveTo(ax - ux2 * ln, ay - uy2 * ln); ctx.lineTo(ax + ux2 * ln, ay + uy2 * ln); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ax + ux2 * ln * 1.5, ay + uy2 * ln * 1.5); ctx.lineTo(ax + ux2 * ln * .5 - uy2 * ln * .55, ay + uy2 * ln * .5 + ux2 * ln * .55); ctx.lineTo(ax + ux2 * ln * .5 + uy2 * ln * .55, ay + uy2 * ln * .5 - ux2 * ln * .55); ctx.closePath(); ctx.fill(); } }
            ctx.fillStyle = on ? "#1f2937" : "#fff"; ctx.font = `900 ${Math.round(S * .019)}px ${FONT}`; ctx.fillText(p.name, x + w / 2, y + h * .62);
            ctx.fillStyle = on ? "#374151" : "#cbd5e1"; ctx.font = `600 ${Math.round(S * .0135)}px ${FONT}`; ctx.fillText(p.desc, x + w / 2, y + h * .84);
            { const lv = ((state.mast || {})[st.half === 0 ? 2 : 1] || {})[b.id] || 1; ctx.fillStyle = lv >= 5 ? "#f59e0b" : lv >= 3 ? "#38bdf8" : "rgba(255,255,255,.55)"; ctx.font = `900 ${Math.round(S * .0125)}px ${FONT}`; ctx.textAlign = "right"; ctx.fillText(`Lv${lv}`, x + w - S * .006, y + h * .12); ctx.textAlign = "center"; }
          }
        }
      } else if (state.role === "bat" && state.canAct) {
        const live = this.anim && now > this.anim.t0 + WINDUP;
        msg(live ? "지금이야! 공이 올 곳에 커서를 맞추고 휘둘러!" : this.anim ? "투수가 와인드업… 노란 미트 커서를 옮겨 두세요" : "공을 기다려요… 노란 미트 커서를 옮겨 보세요", y0 + S * .065, .03, live ? "#ffd84d" : "#fff", 900);
        msg("마우스 · 방향키로 커서 이동 → 클릭 · 스페이스바로 스윙 · 태블릿은 공이 올 곳을 탭 · 안 치면 그냥 보내요", y0 + S * .125, .017, "#cbd5e1", 600);
      } else if (state.role === "pitch") {
        msg(this.anim ? "공이 날아가요!" : "타자의 결과를 기다려요…", y0 + S * .075, .03);
      } else if (state.role === "bat") {
        msg("투수가 공을 고르는 중…", y0 + S * .065, .03);
        msg("공이 오면 노란 미트 커서를 공 위치에 맞추고 타이밍 맞춰 휘둘러요!", y0 + S * .12, .019, "#cbd5e1", 600);
      } else {
        msg(this.anim ? "투구!" : "관전 중", y0 + S * .085, .03);
      }
      ctx.restore();
    }
    banner(ctx, S, now) {
      if (this.res.kind === "hr" && /홈런!!!/.test(this.res.text)) { drawHomeRun(ctx, S, (now - this.res.t0) / 2300, this.res.text.includes("그라운드") ? "INSIDE-PARK" : "", [this.res.pitch, this.res.sub].filter(Boolean).join("  ·  ")); return; }
      const r = this.res, t = (now - r.t0) / 2300, a = t < .08 ? t / .08 : t > .8 ? (1 - t) / .2 : 1;
      const col = { hr: "#ffd700", good: "#4ade80", mid: "#e5e7eb", bad: "#f87171" }[r.kind];
      ctx.save(); ctx.globalAlpha = Math.max(0, a); ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const y = S * .44, sc = 1 + (t < .1 ? (1 - t / .1) * .3 : 0);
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

  window.Baseball = { resolveBunt, lineupOf, batterOf, AB_KEYS, AB_MAX, drawHomeRun, UNLOCK, durOf, kmhOf, pwOf, wildOut, EXTRA, DEF_ARS, AI_ARS, arsOf, LV_AT, lvOf, P, TYPES, ZN, WINDUP, COLORS, DEFKIT, isS, cheb, resolve, state: calc, turn, rulesOf, aiPitch, aiSwing, zoneName, LABEL, kitOf, cleanName, drawPlayer };
  window.BaseballBoardView = BaseballBoardView;
})();
