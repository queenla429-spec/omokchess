/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 — 체스 이식판 */
(function(){
  const e = window.T;
  const B = window.Backend;
  const R = window.Rating;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  const CODE_RE = /^[a-z0-9][a-z0-9-]{1,11}$/;
  const accountKey = (cid, loginId) => `${String(cid).trim().toLowerCase()}.${String(loginId).trim().toLowerCase()}`;

  const AI_NAMES = { easy: e("쉬움"), normal: e("보통"), hard: e("어려움") };
  const MATCH_NAMES = { random: e("랜덤 매치"), select: e("1:1 선택 매치"), assigned: e("선생님 배정"), ai: e("AI 대전") };
  const REASON_NAMES = {
    checkmate: e("체크메이트"), stalemate: e("스테일메이트"), repetition: e("3회 동형 반복"),
    insufficient: e("기물 부족"), fifty: e("50수 규칙"), resign: e("기권"), timeout: e("시간 초과"),
    cancel: e("취소"), draw: e("무승부"), bb: e("경기 끝 — 점수가 높은 쪽 승리"), bb_walkoff: e("끝내기!"), bb_draw: e("3회까지 동점"),
    five: e("오목 완성"), six: e("오목 완성"), foul: e("금수 반칙"), full: e("판이 가득 참"), void: e("선생님 무효 처리"), selfdrop: e("고의 낙구 반복 — 두 사람 모두 −50점"), out: e("모든 알 탈락"), limit: e("수 제한 (남은 알이 많은 쪽 승리)"),
   
    draw_end: e("모든 라운드 끝 (점수가 높은 순)")
  };
  const STATUS_KO = { game: e("경기 중"), queue: e("매칭 중"), idle: e("접속 중"), away: e("다른 게임 접속"), off: e("오프라인") };
  const GAME_KO = { alkkagi: e("알까기"), omok: e("오목"), draw: e("그림 맞히기"), baseball: e("야구"), kart: e("카트"), pick: e("게임 고르는 중"), base: e("게임 고르는 중") };

  const S = {
    view: "connect", uid: null, cid: null, isSuper: false, isMaster: false, masterName: e("선생님"),
    loginKey: "", classList: {}, classMeta: {}, users: {}, active: {}, presence: {}, queue: {},
    seasons: {}, settingsRaw: {}, champion: null, stuSideTab: "rank",
    curGameId: null, curGame: null, spectate: false,
    selSq: -1, ghost: null, showNumbers: false
  };

  let classUnsubs = [];
  let gameUnsub = null;
  let inviteUnsub = null;
  let userGamesUnsub = null;
  let userGames = {};
  let boardView = null;
  let boardKind = null;
  let timerInterval = null;
  let queueInterval = null;
  let aiTimeout = null;
  let handledInviteId = null;
  let lastGloveDiv = null;
  let lastKnownTier = null;
  let lastPromoKey = undefined;   // [추가] 승급전 시작 알림용
  let registering = false;   // [수정] 처음 설정·새 반 만들기 진행 중 표시

  // [수정] 이전 시도에서 계정만 만들어지고 멈춘 경우, 같은 비밀번호로 이어서 진행
  async function signUpOrIn(key, pw) {
    try { return await B.signUpSelf(key, pw); }
    catch (err) {
      if (!err || err.kind !== "exists") throw err;
      try { return await B.signIn(key, pw); }
      catch { throw new Error(`이미 만들어진 계정이 있어요. 처음 만들 때 입력한 비밀번호를 그대로 넣으면 이어서 진행돼요. 비밀번호가 기억나지 않으면 Firebase 콘솔 → Authentication → 사용자에서 ${String(key).toLowerCase()}@omok.example.com 계정을 삭제한 뒤 다시 시도하세요.`); }
    }
  }
  const friendlyErr = err => /PERMISSION_DENIED|permission/i.test(String((err && (err.code || err.message)) || err))
    ? "Firebase 규칙이 최신이 아니에요. Firebase 콘솔 → Realtime Database → 규칙 탭에 새 규칙을 붙여넣고 [게시]한 뒤 다시 시도하세요. (" + ((err && err.message) || err) + ")"
    : ((err && err.message) || String(err));

  const settings = () => R.mergeSettings(S.settingsRaw);
  // ===== [추가 12-18] 📅 하루 게임 수 제한 (모든 게임 합계 · AI 대전 · 랭크전 · 타임 어택 포함 / 선생님이 여는 토너먼트 · 이벤트 매치는 빼요) =====
  //  설정: gcfg/dayGames (반 전체 · 모든 게임 공통, 기본 10 · 0이면 제한 없음) · 기록: gday/<학생> = { d: "YYYY-MM-DD", n, g: { 경기id: 1 } }
  //  경기가 실제로 시작(진행 중)되면 그 학생 화면에서 1판을 세요. 다 쓰면 게임 시작 칸이 회색으로 잠겨요.
  const DAY_EXEMPT = new Set(["tourney", "ktour", "event"]);
  // [추가 12-21] 🕊️ 「정상을 향하여」: 하루에 할 수 있는 게임(기본 10판)을 모두 하고, 그 판을 모두 승리(1:1) 또는 1등(카트 · 그림 등)한 학생에게 자동으로 (한 번 받으면 계속 가져요)
  //  gday/<학생>/g/<경기id> : 1 = 세었음(아직 결과 모름) · "w" = 승리/1등 · "l" = 아님
  const BEVIC_MIN = 10, BEVIC_TITLE = { name: "정상을 향하여", cls: "bevic", icon: "🕊️" };   // [변경 12-21] 이름 「정상을 향하여」 · 글씨는 다른 칭호와 같은 기본 글씨
  function dayResult(g) {
    if (!g || S.isMaster || S.spectate || !S.uid || g.status !== "finished" || !g.result) return;
    const r0 = (S.gday || {})[S.uid]; if (!(r0 && r0.d === gDay() && r0.g && r0.g[g.id] === 1)) return;
    if (dayResult.busy === g.id) return; dayResult.busy = g.id;
    const go = () => { const won = g.result.winner === S.uid && (g.mode !== "ta" || (g.result.times || {})[S.uid] != null), q = won && bevicQual(g);
    D.tx(`gday/${S.uid}`, cur => { if (!cur || cur.d !== gDay() || !cur.g || cur.g[g.id] !== 1) return; cur.g[g.id] = q ? "W" : won ? "w" : "l"; return cur; })
      .then(() => bevicCheck()).catch(() => {}).finally(() => { dayResult.busy = null; }); };
    go();
  }
  // [변경 12-21] 「정상을 향하여」에 들어가는 승리: AI는 「어려움」만 · 사람 상대는 모든 상대가 나와 티어(카트는 장갑)가 같거나 한 칸 차이일 때만 · 타임 어택(혼자)은 안 들어가요
  //  "W" = 조건에 맞는 승리 · "w" = 이겼지만 조건에 안 맞음(AI 쉬움/보통, 티어 차이 큼, 타임 어택) · "l" = 승리 아님
  function bevicLv(u) {
    const sc = (S.users[u] || {}).score;
    if (game() === "kart") { const G = window.Glove, t = G && G.tierOf(sc ?? kStartScore()); return G && t ? G.TIERS.findIndex(x => x.id === t.id) : 0; }
    return tierRank(R.tierOf(sc ?? R.START_SCORE).id);
  }
  function bevicQual(g) {
    if (!g || g.mode === "ta") return false;
    const isAi = u => typeof u === "string" && (u.startsWith("ai:") || u.startsWith("ai_") || u === "ai");
    const pl = (g.players || [g.black, g.white]).filter(Boolean), opp = pl.filter(u => u !== S.uid), hum = opp.filter(u => !isAi(u) && S.users[u]);
    const hasAi = g.matchType === "ai" || opp.some(isAi) || hum.length < opp.length;
    if (hasAi && g.aiLevel !== "hard") return false;   // AI 쉬움 · 보통은 안 돼요
    if (!hasAi && !hum.length) return false;
    const me = bevicLv(S.uid); return hum.every(u => Math.abs(bevicLv(u) - me) <= 1);   // 사람 상대는 티어 · 장갑이 비슷해야 해요
  }
  const BEVIC_OLD_BEFORE = Date.UTC(2026, 11, 21, 15, 0);   // 2026-12-22 00:00 (한국) 전에 예전 조건으로 받은 것만 돌려받아요
  function bevicRevoke() { clearTimeout(bevicRevoke.t); bevicRevoke.t = setTimeout(bevicRevokeNow, 2500); }   // 칭호와 표시가 조금 늦게 도착해도 잘못 빼앗지 않게 잠깐 기다려요
  function bevicRevokeNow() {   // [추가 12-21] 예전 조건(AI 보통 등)으로 받은 「정상을 향하여」는 빼앗아요 — 내 것은 내 화면에서, 선생님 화면에서는 반 전체
    if (!S.bevic2Ok || !S.atitles) return;
    const us = S.isMaster ? Object.keys(S.atitles) : S.uid ? [S.uid] : [], up = {};
    for (const u of us) { const ts = (S.atitles[u] || {}).bevic; if (ts && !(S.bevic2 || {})[u] && Number(ts) < BEVIC_OLD_BEFORE) up[`atitles/${u}/bevic`] = null; }
    const ks = Object.keys(up).filter(k => !bevicRevoke.sent.has(k)); if (!ks.length) return; ks.forEach(k => bevicRevoke.sent.add(k));
    D.update("", Object.fromEntries(ks.map(k => [k, null]))).then(() => { if (!S.isMaster && ks.includes(`atitles/${S.uid}/bevic`)) toast(e("🕊️ 「정상을 향하여」 받는 조건이 바뀌어서 칭호를 돌려받았어요. AI 어려움이나 비슷한 티어 친구를 상대로 10판을 모두 이기면 다시 받아요!"), ""); }).catch(() => ks.forEach(k => bevicRevoke.sent.delete(k)));
  }
  bevicRevoke.sent = new Set();
  function bevicCheck() {
    if (!S.uid || S.isMaster || ((S.atitles || {})[S.uid] || {}).bevic) return;
    const r = (S.gday || {})[S.uid], lim = dayLimOf(S.uid); if (!r || r.d !== gDay()) return;
    const need = Math.max(BEVIC_MIN, lim > 0 ? lim : 0);   // [변경 12-21] 최소 10판 · 선생님이 하루 판 수를 10보다 줄이면 그날은 받을 수 없어요 (늘리면 그만큼 다 이겨야 해요)
    const vals = Object.values(r.g || {}), w = vals.filter(v => v === "W").length;
    if ((r.n || 0) >= need && vals.length >= need && w >= need && vals.every(v => v === "W")) {
      if (bevicCheck.sent) return; bevicCheck.sent = true;
      (S.bevic2 = S.bevic2 || {})[S.uid] = B.now();
      D.update("", { [`atitles/${S.uid}/bevic`]: B.now(), [`bevic2/${S.uid}`]: B.now() }).then(() => toast(e("🕊️ 오늘 {0}판을 모두 이겼어요! 칭호 「정상을 향하여」를 얻었어요", need), "good")).catch(() => { bevicCheck.sent = false; });
    }
  }
  const gDay = () => new Date(B.now() + 9 * 3600e3).toISOString().slice(0, 10);
  // [추가 12-22] 🔥 하이퍼 버닝 (선생님 [보상]에서 켜요): 랜덤박스 반값 · 오늘 게임 판수 2배 · 전설 · 특별 · 사황 확률 2배 · 화면 맨 위 띠
  //  gcfg/hyper = { on: true, at, until(없으면 끌 때까지) }
  const hyperOn = () => { const h = (S.gcfg || {}).hyper; return !!(h && h.on && (!h.until || B.now() < h.until)); };
  const dayLim0 = () => { const v = Number((S.gcfg || {}).dayGames); return S.gcfg && S.gcfg.dayGames != null && isFinite(v) && v >= 0 ? Math.round(v) : 10; };
  const dayLim = () => { const v = dayLim0(); return hyperOn() && v > 0 ? v * 2 : v; };
  const dayUsed = u => { const r = (S.gday || {})[u]; return r && r.d === gDay() ? (r.n || 0) : 0; };
  const dayLimOf = u => { const r = (S.gday || {})[u]; return r && r.d === gDay() && r.lim != null && isFinite(Number(r.lim)) ? Math.max(0, Math.round(Number(r.lim))) * (hyperOn() ? 2 : 1) : dayLim(); };   // [추가 12-18] 선생님이 [📅 횟수]에서 오늘만 따로 정한 학생
  const dayFree = u => { const r = (S.gday || {})[u]; return !!(r && r.d === gDay() && r.lim != null && Number(r.lim) < 0); };
  const dayOut = () => !S.isMaster && !!S.uid && !dayFree(S.uid) && dayLimOf(S.uid) > 0 && dayUsed(S.uid) >= dayLimOf(S.uid);
  function dayGuard(players, matchType) {   // 시작하려는 학생이 오늘 다 했으면 막아요
    if (S.isMaster || DAY_EXEMPT.has(matchType)) return;
    if ((players || [S.uid]).includes(S.uid) && dayOut()) throw new Error(e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", dayLimOf(S.uid)));
    const o = (players || []).find(u => u && u !== S.uid && !String(u).startsWith("ai:") && !dayFree(u) && dayLimOf(u) > 0 && dayUsed(u) >= dayLimOf(u));
    if (o) throw new Error(e("{0} 학생은 오늘 게임을 모두 했어요.", nameOf(o)));
  }
  function dayMark(g) {   // 내가 들어간 경기가 시작되면 1판 세기 (같은 경기는 한 번만)
    if (!g || S.isMaster || S.spectate || !S.uid || DAY_EXEMPT.has(g.matchType) || g.status !== "active") return;
    const pl = g.players || [g.black, g.white]; if (!pl.includes(S.uid)) return;
    const r0 = (S.gday || {})[S.uid]; if (r0 && r0.d === gDay() && r0.g && r0.g[g.id]) return;
    if (dayMark.busy === g.id) return; dayMark.busy = g.id;
    D.tx(`gday/${S.uid}`, cur => { const d = gDay(), c = cur && cur.d === d ? cur : { d, n: 0, g: {} }; c.g = c.g || {}; if (c.g[g.id]) return; c.g[g.id] = 1; c.n = (c.n || 0) + 1; return c; }).catch(() => {}).finally(() => { dayMark.busy = null; });
  }
  function dayCfgHtml() {   // 선생님 설정 화면 맨 위 (모든 게임 공통)
    const v = S.gcfg && S.gcfg.dayGames != null ? S.gcfg.dayGames : 10;
    return `${noticeCfgHtml()}${seasonEndCfgHtml()}<div class="panel day-cfg"><h3>📅 ${e("하루 게임 수 (모든 게임 합계)")}</h3><div class="day-cfg-row"><label>${e("학생 한 명이 하루에 할 수 있는 게임 수")}<input type="number" id="dg-n" min="0" step="1" value="${esc(String(v))}"></label><button type="button" class="btn primary" id="dg-save">${e("저장")}</button></div>
      <small class="muted">${e("오목 · 체스 · 알까기 · 야구 · 카트 · 그림 맞히기를 모두 합친 수예요. AI 대전 · 랭크전 · 일반전 · 타임 어택도 1판으로 세요 (선생님이 여는 토너먼트 · 이벤트 매치는 빼요). 0이면 제한 없음 · 기본 10판 · 한국 시간 자정에 다시 0부터.")}</small></div>
      ${idleCfgHtml()}`;
  }
  function hyperCfgHtml() {   // [추가 12-22] 🔥 선생님 [보상] 맨 위: 하이퍼 버닝
    const h = (S.gcfg || {}).hyper || {}, on = hyperOn(), left = on && h.until ? Math.max(0, Math.round((h.until - B.now()) / 60000)) : null;
    return `<div class="panel hy-cfg${on ? " on" : ""}"><h3>🔥 ${e("하이퍼 버닝")} ${on ? `<span class="hy-live">${e("진행 중")}${left != null ? " · " + e("{0}분 남음", left) : ""}</span>` : ""}</h3>
      <p class="muted" style="margin:0 0 8px">${e("켜면 모든 학생에게: 🎁 랜덤박스 반값(30 → 15) · 🎮 오늘 할 수 있는 게임 판수 2배(10 → 20판) · 🍀 랜덤박스 전설 · 특별 · 사황 확률 2배 · 화면 맨 위에 「지금은 하이퍼 버닝 타임」 띠")}</p>
      <div class="foot" style="justify-content:flex-start;gap:8px;flex-wrap:wrap">${on ? `<button type="button" class="btn" data-hy="off">⏹ ${e("끄기")}</button>` : `<button type="button" class="btn primary" data-hy="60">🔥 ${e("1시간 켜기")}</button><button type="button" class="btn" data-hy="day">${e("오늘 자정까지")}</button><button type="button" class="btn" data-hy="inf">${e("끌 때까지")}</button>`}</div></div>`;
  }
  // ===== [추가 12-24] 📢 전체 공지 (선생님 [설정] 맨 위 → 모든 화면 맨 위 띠) =====
  const NOTICE_H = [1, 2, 3, 6, 12, 24];
  const noticeNow = () => { const n = (S.gcfg || {}).notice; return n && n.text && (!n.until || B.now() < n.until) ? n : null; };
  function noticeCfgHtml() {
    const n = noticeNow(), left = n && n.until ? Math.max(0, Math.ceil((n.until - B.now()) / 60000)) : null, lt = left == null ? "" : left >= 60 ? e("{0}시간 {1}분 남음", Math.floor(left / 60), left % 60) : e("{0}분 남음", left);
    return `<div class="panel day-cfg nt-cfg${n ? " on" : ""}"><h3>📢 ${e("전체 공지")} ${n ? `<span class="hy-live">${e("올라가 있어요")} · ${lt}</span>` : ""}</h3>
      ${n ? `<p class="nt-cur">📢 ${esc(n.text)}</p>` : ""}
      <textarea id="nt-text" rows="2" maxlength="200" placeholder="${e("모두에게 보여 줄 공지를 적어 주세요 (200자까지)")}" aria-label="${e("공지 내용")}"></textarea>
      <div class="day-cfg-row" style="flex-wrap:wrap;gap:8px"><label>${e("보여 줄 시간")} <select id="nt-h" aria-label="${e("공지를 보여 줄 시간")}">${NOTICE_H.map(h => `<option value="${h}" ${h === 1 ? "selected" : ""}>${e("{0}시간", h)}</option>`).join("")}<option value="day">${e("오늘 자정까지")}</option></select></label>
        <button type="button" class="btn primary" data-nt="post">📢 ${n ? e("새 공지로 바꾸기") : e("공지 올리기")}</button>${n ? `<button type="button" class="btn" data-nt="off">⏹ ${e("공지 내리기")}</button>` : ""}</div>
      <small class="muted">${e("학생 · 선생님 모든 화면 맨 위에 떠요. 기본 1시간 · 시간이 지나면 저절로 사라져요. 학생은 ✕로 자기 화면에서만 닫을 수 있어요.")}</small></div>`;
  }
  function noticeBar() {
    const n = noticeNow(); let hid = ""; try { hid = localStorage.getItem("arena-notice-x") || ""; } catch (err) {}
    const show = n && hid !== String(n.at); let el = document.getElementById("notice-bar");
    if (!show) { if (el) el.remove(); document.body.classList.remove("notice"); return; }
    if (!el) { el = document.createElement("div"); el.id = "notice-bar"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.prepend(el); }
    const html = `<b class="nb-ic" aria-hidden="true">📢</b><span class="nb-tx">${esc(n.text)}</span><button type="button" class="nb-x" data-nt="hide" aria-label="${e("공지 닫기")}">✕</button>`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
    document.body.classList.add("notice"); document.body.style.setProperty("--nb", el.offsetHeight + "px");
  }
  window.addEventListener("resize", () => { try { const el = document.getElementById("notice-bar"); if (el) document.body.style.setProperty("--nb", el.offsetHeight + "px"); } catch (err) {} });
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-nt]"); if (!b) return; const k = b.dataset.nt;
    if (k === "hide") { try { localStorage.setItem("arena-notice-x", String((noticeNow() || {}).at || "")); } catch (err) {} noticeBar(); return; }
    if (!S.isMaster) return;
    if (k === "off") { try { await D.update("", { "gcfg/notice": null }); toast(e("공지를 내렸어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); } return; }
    const text = (($("#nt-text") || {}).value || "").trim().slice(0, 200), hv = ($("#nt-h") || {}).value || "1";
    if (!text) return toast(e("공지 내용을 적어 주세요"), "bad");
    const until = hv === "day" ? (() => { const d = new Date(B.now() + 9 * 3600e3); d.setUTCHours(24, 0, 0, 0); return d.getTime() - 9 * 3600e3; })() : B.now() + (Number(hv) || 1) * 3600e3;
    try { await D.update("", { "gcfg/notice": { text, at: B.now(), until, by: S.uid } }); toast(e("📢 공지를 올렸어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  // ===== [추가 12-24] 🏆 시즌 보상 포인트 (알까기 · 오목 · 야구): 시즌 종료 때 끝난 티어에 맞춰 상점 포인트 지급 =====
  const SEASON_PTS = { challenger: 2000, master: 1700, diamond: 1500, platinum: 1200, gold: 1000, silver: 800, bronze: 600, placement: 300 };
  const SEASON_PTS_GAMES = ["alkkagi", "omok", "baseball"];
  const SEASON_TNAME = { challenger: "챌린저", master: "마스터", diamond: "다이아", platinum: "플래티넘", gold: "골드", silver: "실버", bronze: "브론즈", placement: "언랭크" };
  const SEASON_TORDER = ["challenger", "master", "diamond", "platinum", "gold", "silver", "bronze", "placement"];
  const seasonPts = t => { const v = Number(((S.gcfg || {}).srewPts || {})[t]); return isFinite(v) && v >= 0 && ((S.gcfg || {}).srewPts || {})[t] != null ? Math.round(v) : SEASON_PTS[t]; };   // [추가 12-24] 선생님이 [보상]에서 바꿀 수 있어요
  const seasonPtsText = () => SEASON_TORDER.map(t => e(SEASON_TNAME[t]) + " " + seasonPts(t).toLocaleString()).join(" · ");
  function srewCfgHtml() {   // 선생님 [보상] 탭: 시즌 보상 포인트 정하기
    return `<div class="panel day-cfg srew-cfg"><h3>🏆 ${e("시즌 보상 포인트 (알까기 · 오목 · 야구)")}</h3><p class="muted" style="margin:0 0 8px;font-size:.88em">${e("시즌을 종료할 때 끝난 티어에 맞춰 이만큼 상점 포인트를 줘요. 챔피언은 챌린저와 같아요.")}</p>
      <div class="srew-grid">${SEASON_TORDER.map(t => `<label><span>${e(SEASON_TNAME[t])}</span><input type="number" min="0" max="100000" step="10" data-srew="${t}" value="${seasonPts(t)}"></label>`).join("")}</div>
      <div class="foot" style="justify-content:flex-start;gap:8px"><button type="button" class="btn primary" data-srewsave="1">${e("저장")}</button><button type="button" class="btn" data-srewsave="reset">${e("기본값으로")}</button></div></div>`;
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-srewsave]"); if (!b || !S.isMaster) return;
    let v = null; if (b.dataset.srewsave !== "reset") { v = {}; for (const inp of document.querySelectorAll("[data-srew]")) { const n = Math.round(Number(inp.value)); if (!isFinite(n) || n < 0 || n > 100000) return toast(e("0 ~ 100,000 사이로 적어 주세요"), "bad"); v[inp.dataset.srew] = n; } }
    try { await D.update("", { "gcfg/srewPts": v }); toast(e("시즌 보상 포인트를 저장했어요"), "good"); const c = $(".srew-cfg"); if (c) setTimeout(() => { const c2 = $(".srew-cfg"); if (c2) c2.outerHTML = srewCfgHtml(); }, 300); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  // ===== [추가 12-24] ⏳ 시즌 종료 날짜 (선생님 [설정] → 학생 화면에 남은 시간) =====
  const GNAME = { alkkagi: "알까기", omok: "오목", baseball: "야구", kart: "카트", draw: "그림 맞히기", base: "체스" };
  const seasonEndAt = () => { const v = Number((((S.gcfg || {}).seasonEnd) || {})[game()]); return isFinite(v) && v > 0 ? v : 0; };
  function seasonLeftText(at) { const ms = at - B.now(); if (ms <= 0) return e("곧 시즌이 끝나요!"); const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4); return d ? e("{0}일 {1}시간 남음", d, h) : h ? e("{0}시간 {1}분 남음", h, m) : e("{0}분 남음", Math.max(1, m)); }
  function seasonCdHtml() { const at = seasonEndAt(); if (!at) return ""; const d = new Date(at + 9 * 36e5); return `<div class="season-cd" role="status"><span class="sc-ic" aria-hidden="true">⏳</span><div><b>${e("이번 시즌 종료까지")}</b> <span class="sc-left" data-sc="${at}">${seasonLeftText(at)}</span><small class="muted">${e("{0}월 {1}일 {2}시 {3}분에 끝나요", d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), String(d.getUTCMinutes()).padStart(2, "0"))}</small></div></div>`; }
  function seasonEndCfgHtml() {
    const at = seasonEndAt(), iso = at ? new Date(at + 9 * 36e5).toISOString().slice(0, 16) : "";
    return `<div class="panel day-cfg se-cfg"><h3>⏳ ${e("{0} 시즌 종료 날짜", e(GNAME[game()] || ""))}</h3>
      <div class="day-cfg-row" style="flex-wrap:wrap;gap:8px"><label>${e("끝나는 날짜 · 시간")} <input type="datetime-local" id="se-at" value="${iso}"></label><button type="button" class="btn primary" data-seat="save">${e("저장")}</button>${at ? `<button type="button" class="btn" data-seat="off">${e("지우기")}</button>` : ""}</div>
      <small class="muted">${at ? e("학생 화면에 「이번 시즌 종료까지 {0}」가 보여요.", seasonLeftText(at)) + " " : ""}${e("학생 화면(바둑돌 · 스킨 고르기 위)에 남은 날짜 · 시간이 떠요. 날짜가 되어도 시즌이 저절로 끝나지는 않아요 — 아래 「시즌 종료」 버튼을 눌러 주세요.")}</small></div>`;
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-seat]"); if (!b || !S.isMaster) return;
    let v = null; if (b.dataset.seat === "save") { const raw = ($("#se-at") || {}).value || ""; const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if (!m) return toast(e("날짜와 시간을 골라 주세요"), "bad"); v = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 9 * 36e5; if (v <= B.now()) return toast(e("지금보다 나중 날짜를 골라 주세요"), "bad"); }
    try { await D.update("", { [`gcfg/seasonEnd/${game()}`]: v }); toast(v ? e("시즌 종료 날짜를 저장했어요") : e("시즌 종료 날짜를 지웠어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  function seasonRewardMap(placed, champ) {   // 시즌을 끝내기 직전(점수 초기화 전)에 불러요
    if (!SEASON_PTS_GAMES.includes(game())) return null;
    const P = placed || [], out = {};
    for (const u of Object.keys(S.users || {})) { const usr = S.users[u]; if (!usr) continue;
      let t = "placement"; if (P.includes(u)) { const id = u === champ ? "challenger" : (tierOfUid(u) || {}).id; t = id === "champion" ? "challenger" : SEASON_PTS[id] ? id : "placement"; }
      out[u] = { t, pts: seasonPts(t) }; }
    return out;
  }
  async function paySeasonRewards(map, name) {
    if (!map) return 0; const at = B.now(), g = game(); let n = 0;
    for (const [u, r] of Object.entries(map)) { try { await D.tx(`shop/${u}`, cur => { const c = cur || {}; c.pts = (c.pts || 0) + r.pts; return c; }); await D.update("", { [`users/${u}/srew`]: { pts: r.pts, t: r.t, season: name || "", g, at } }); n++; } catch (err) {} }
    return n;
  }
  // 시즌 보상 창: 끝난 티어의 엠블럼(직접 그린 방패 · 날개 · 보석) + 「시즌 보상으로 N포인트를 받았어요」
  const TCOL = { challenger: ["#2c4fa8", "#f5c542"], master: ["#7e22ce", "#e9d5ff"], diamond: ["#0ea5e9", "#e0f2fe"], platinum: ["#14b8a6", "#ccfbf1"], gold: ["#d4a017", "#fff3b0"], silver: ["#94a3b8", "#f1f5f9"], bronze: ["#b4713d", "#f0c08a"], placement: ["#6b7280", "#e5e7eb"] };
  function drawEmblem(cv, t, tt) {
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height, [c0, c1] = TCOL[t] || TCOL.placement, rank = Math.max(0, 7 - SEASON_TORDER.indexOf(t)), cx = W / 2, cy = H * .52, R0 = W * .2;
    ctx.clearRect(0, 0, W, H); ctx.save();
    const gl = ctx.createRadialGradient(cx, cy, 4, cx, cy, W * .48); gl.addColorStop(0, c1 + "cc"); gl.addColorStop(.4, c0 + "55"); gl.addColorStop(1, c0 + "00"); ctx.globalAlpha = .75 + .25 * Math.sin(tt * 2.2); ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(tt * .25); ctx.strokeStyle = c1 + "66"; ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(R0 * 1.55, 0); ctx.lineTo(R0 * 2.15, 0); ctx.stroke(); } ctx.restore();   // 빛살
    const nW = Math.min(5, 1 + Math.ceil(rank * .7));   // 높은 티어일수록 날개 깃이 많아요
    for (const sd of [-1, 1]) for (let i = nW - 1; i >= 0; i--) { const L = R0 * (1.25 + i * .22), a = -.45 + i * .3; ctx.save(); ctx.translate(cx + sd * R0 * .55, cy - R0 * .1); ctx.scale(sd, 1); ctx.rotate(a); const wg = ctx.createLinearGradient(0, 0, L, 0); wg.addColorStop(0, c0); wg.addColorStop(1, c1); ctx.fillStyle = wg; ctx.strokeStyle = "rgba(0,0,0,.35)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -6); ctx.quadraticCurveTo(L * .6, -R0 * .22, L, 0); ctx.quadraticCurveTo(L * .6, R0 * .12, 0, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    ctx.beginPath(); ctx.moveTo(cx, cy - R0 * 1.15); ctx.lineTo(cx + R0 * .95, cy - R0 * .7); ctx.lineTo(cx + R0 * .85, cy + R0 * .45); ctx.quadraticCurveTo(cx + R0 * .5, cy + R0 * 1.05, cx, cy + R0 * 1.3); ctx.quadraticCurveTo(cx - R0 * .5, cy + R0 * 1.05, cx - R0 * .85, cy + R0 * .45); ctx.lineTo(cx - R0 * .95, cy - R0 * .7); ctx.closePath();   // 방패
    const sg = ctx.createLinearGradient(cx - R0, cy - R0, cx + R0, cy + R0); sg.addColorStop(0, c1); sg.addColorStop(.35, c0); sg.addColorStop(1, "#111827"); ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = c1; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.stroke();
    const gr = R0 * .38, gg = ctx.createRadialGradient(cx - gr * .3, cy - gr * .3, 1, cx, cy, gr); gg.addColorStop(0, "#fff"); gg.addColorStop(.35, c1); gg.addColorStop(1, c0); ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(cx, cy - gr * 1.2); ctx.lineTo(cx + gr, cy); ctx.lineTo(cx, cy + gr * 1.2); ctx.lineTo(cx - gr, cy); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.5; ctx.stroke();   // 가운데 보석
    if (rank >= 6) { ctx.fillStyle = "#f5c542"; ctx.strokeStyle = "#7a5200"; ctx.lineWidth = 1.5; const y0 = cy - R0 * 1.2; ctx.beginPath(); ctx.moveTo(cx - R0 * .55, y0); ctx.lineTo(cx - R0 * .6, y0 - R0 * .45); ctx.lineTo(cx - R0 * .28, y0 - R0 * .2); ctx.lineTo(cx, y0 - R0 * .6); ctx.lineTo(cx + R0 * .28, y0 - R0 * .2); ctx.lineTo(cx + R0 * .6, y0 - R0 * .45); ctx.lineTo(cx + R0 * .55, y0); ctx.closePath(); ctx.fill(); ctx.stroke(); }   // 마스터 · 챌린저 왕관
    ctx.restore();
  }
  function seasonRewardModal(r, gname) {
    const m = modal(`<div class="srew-modal"><p class="srm-top">🏆 ${esc(gname)} ${esc(r.season || e("시즌"))} · ${e("시즌 보상")}</p><canvas class="srm-em" width="300" height="300" aria-hidden="true"></canvas>
      <b class="srm-tier" style="color:${(TCOL[r.t] || TCOL.placement)[1]}">${esc(e(SEASON_TNAME[r.t] || r.t))}</b><p class="srm-pts">${e("시즌 보상으로 ⭐ {0}포인트를 받았어요", Number(r.pts).toLocaleString())}</p>
      <button type="button" class="btn primary lg" data-close>${e("확인")}</button></div>`);
    m.el.classList.add("srew-bg"); const cv = m.el.querySelector(".srm-em"), t0 = performance.now();
    const loop = () => { if (!cv.isConnected) return; drawEmblem(cv, r.t, (performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop();
  }
  function seasonRewardPop() {   // 학생: 받은 시즌 보상을 한 번 알려 줘요
    const r = S.uid && S.users && S.users[S.uid] && S.users[S.uid].srew; if (!r || !r.at) return;
    const key = "arena-srew-" + r.g + "-" + r.at; if (seasonRewardPop._s === key) return; seasonRewardPop._s = key; try { if (localStorage.getItem(key)) return; } catch (err) {}
    const GN = { alkkagi: "알까기", omok: "오목", baseball: "야구" };
    setTimeout(() => { try { localStorage.setItem(key, "1"); } catch (err) {} seasonRewardModal(r, e(GN[r.g] || "")); }, 1200);   // 로그인 직후 다른 알림(칭호 등)에 가려지지 않게 조금 늦게
  }
  // ===== [추가 12-29] 📜 패치 노트: 새 파일을 올린 뒤 처음 누군가 접속한 때부터 1시간 동안만 떠요 · ✕를 누르면 이 기기에서는 다시 안 떠요 =====
  //   (패치를 올릴 때마다 PATCH.id 와 내용만 바꿔 주면 돼요)
  const BUILD = (() => { try { const sc = document.querySelector('script[src*="js/app.js"]'), m = sc && /[?&]v=(\d+)/.exec(sc.getAttribute("src")); if (m) return +m[1]; } catch (err) {} return 202612301010; })();   // [변경 12-30] index.html의 ?v= 번호를 그대로 써요
  // [변경 12-30] 📜 패치 노트는 「파일을 새로 올릴 때마다」 1시간 동안 떠요 (index.html의 ?v= 번호가 바뀌면 새 패치로 봐요)
  const PATCH = { id: "b" + BUILD, ver: "패치 26.25", date: "2026년 12월 29일 ~ 30일",
    sec: [
      { k: "new", h: "새로 추가", items: [
        ["🍀", "행운 상자 (12월 30일 하루만!)", "오늘 하루 동안 화면에 가끔 황금 행운 상자가 떠요 · 누르면 ⭐ 2027포인트 (하루 1번)"],
        ["✍️", "기린 그림 글자 신고", "그림 대신 글자를 쓰면 맞히는 친구들이 신고! 절반 이상 신고하면 그린 친구 -5점, 다음 문제로"],
        ["🎶", "새 카트 맵 「라라랜드」", "학생이 그린 선 모양 그대로 · 보랏빛 밤하늘 · 학생이 그린 신호등 라쀼 · 토너먼트 전용 · 1바퀴"],
        ["👑", "새 카트 맵 「챔피언의 섬」", "황금 길 · 왕관 가득 · 학생이 그린 대장 캐릭터(표정 6가지) · 토너먼트 전용 · 1바퀴"],
        ["🐠", "새 카트 맵 「째아랜드」", "물속 맵 · 학생이 그린 물고기 · 불가사리 · 해초 · 토너먼트 전용 · 1바퀴"],
        ["🏆", "토너먼트 포인트", "기린 그림 이벤트 매치(제3회부터) 1~23등, 카트 토너먼트(제6회부터) 결선 진출자에게 등수별 포인트"],
        ["🎰", "칭호 「나는 뽑는다 고로 존재한다」", "랜덤박스 500번 뽑으면 받는 아주 화려한 칭호"],
        ["⚡", "재조합 자동 고르기", "낮은 등급부터 10개를 한 번에 골라요"],
        ["🦒", "기린 그림 단어 300개", "캐치마인드처럼 재미있는 단어가 더 많아졌어요"]] },
      { k: "chg", h: "변경", items: [
        ["💥", "카트 토너먼트 대포", "꼴찌만이 아니라 현재 2등부터 나와요 (뒤로 갈수록 더 자주)", "up"],
        ["➡️", "카트 방향 화살표", "길이 엇갈리는 고리 · 머리핀 커브에 큰 화살표가 생겼어요 (모든 맵)", "up"],
        ["🎬", "전설 · 특별 등장 장면", "처음 뽑는 것일 때만 나와요 (이미 가진 것은 알림만)"],
        ["🦒", "기린 그림 2바퀴째", "2바퀴째부터는 글자 수 힌트가 안 보여요", "down"],
        ["🏷️", "칭호 「뽑기왕」 · 「화려한 콜렉터」", "조금 차분한 모양으로 바뀌었어요"]] },
      { k: "fix", h: "고침", items: [
        ["🗺️", "학생마다 다른 맵이 뜨던 문제", "이제 모두 같은 맵에서 달려요 · 옛날 화면은 자동으로 새로고침돼요"],
        ["👀", "관전할 때 카트가 맵 밖으로 보이던 문제", "다른 친구 카트가 늘 길 위에 보여요"],
        ["📜", "패치 노트가 잘 안 뜨던 문제", "새 파일을 올리면 1시간 동안 꼭 떠요"],
        ["🏆", "칭호 「승리의 스킨 보유자」가 너무 크던 문제", "다른 칭호와 비슷한 크기로 줄였어요"],
        ["🏁", "카트 토너먼트 맵을 바꿔도 학생에게 다른 맵이 뜨던 문제", "선생님이 고른 맵 그대로 모두 같은 맵에서 달려요"]] }] };
  const pnKey = "arena-pn-x-" + PATCH.id;
  // [고침 12-29] 🗺️ 카트 맵 찾기: 이름(id)이 있으면 이름으로 (맵 번호가 밀려도 모두 같은 맵) · 내 화면에 없는 맵이면 옛날 파일이라 새로고침
  function kMap(g) {
    if (g && g.mapId) { const i = KT().TRACK_DEFS.findIndex(d => d.id === g.mapId); if (i >= 0) return i; needReload(); }
    return (g && g.map) || 0;
  }
  // [고침 12-29] 🔄 옛날 파일로 접속한 학생은 자동으로 새로고침 (새 파일을 올리면 첫 접속자가 번호를 올려 두고, 그보다 낮은 화면은 새로고침)
  let reloadAsked = false;
  function needReload() {
    if (reloadAsked) return; reloadAsked = true;
    toast(e("🔄 새 버전이 나왔어요! 잠깐 새로고침할게요"), "good");
    setTimeout(() => { try { location.reload(); } catch (err) {} }, 1800);
  }
  function buildCheck() {
    const b = +((S.gcfg || {}).build || 0);
    if (b > BUILD) { if (!S.curGame || S.spectate) needReload(); else S.reloadAfter = true; }
    else if (b < BUILD) setTimeout(() => { D.tx("gcfg/build", c => (+c || 0) < BUILD ? BUILD : undefined).catch(() => {}); }, 50);
  }
  function patchNoteCheck() {
    if (!S.uid || !S.gcfg) return;
    let hid = false; try { hid = !!localStorage.getItem(pnKey); } catch (err) {}
    if (hid || window.__pnShown || document.querySelector("#patch-note")) return;
    let at = Number((S.gcfg.patchAt || {})[PATCH.id.replace(/\./g, "_")]);
    if (!at) {   // 처음 본 사람이 시각을 적어요 (저장이 막혀 있으면 이 기기에서 처음 본 시각으로)
      if (!patchNoteCheck.sent) { patchNoteCheck.sent = true; setTimeout(() => D.tx(`gcfg/patchAt/${PATCH.id.replace(/\./g, "_")}`, cur => cur || B.now()).catch(() => {}), 0); }   // 저장이 바로 알림을 다시 부르지 않게 한 박자 뒤에
      try { at = Number(localStorage.getItem("arena-pn-at-" + PATCH.id)) || 0; if (!at) { at = B.now(); localStorage.setItem("arena-pn-at-" + PATCH.id, String(at)); } } catch (err) { at = B.now(); }
    }
    if (B.now() > at + 3600e3) return;
    window.__pnShown = true; showPatchNote(at);
  }
  function showPatchNote(at) {
    const TAG = { up: ["상향", "pn-up"], down: ["하향", "pn-down"] }, left = Math.max(1, Math.ceil((at + 3600e3 - B.now()) / 60000));
    const el = document.createElement("div"); el.id = "patch-note"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", e("패치 노트"));
    el.innerHTML = `<div class="pn-box"><button type="button" class="pn-x" aria-label="${e("패치 노트 닫기 (다시 안 떠요)")}">✕</button>
      <header class="pn-head"><small>${e("보드게임 아레나")}</small><h2>${e("패치 노트")}<b>${esc(PATCH.ver)}</b></h2><p>${esc(PATCH.date)}</p></header>
      <div class="pn-body">${PATCH.sec.map(sc => `<section class="pn-sec pn-${sc.k}"><h3><span>${sc.k === "new" ? "NEW" : sc.k === "chg" ? "CHANGE" : sc.k === "fix" ? "FIX" : "REMOVED"}</span>${esc(e(sc.h))}</h3>
        ${sc.items.map(([ic, t, d, tg]) => `<div class="pn-item"><i aria-hidden="true">${ic}</i><div><b>${esc(e(t))}${tg ? ` <em class="${TAG[tg][1]}">${e(TAG[tg][0])}</em>` : ""}</b><p>${esc(e(d))}</p></div></div>`).join("")}</section>`).join("")}</div>
      <footer class="pn-foot">${e("이 창은 {0}분 뒤에 사라져요 · ✕를 누르면 다시 안 떠요", left)}</footer></div>`;
    document.body.appendChild(el);
    const close = () => { try { localStorage.setItem(pnKey, "1"); } catch (err) {} el.remove(); document.removeEventListener("keydown", onKey); };
    const onKey = ev => { if (ev.key === "Escape") close(); };
    el.querySelector(".pn-x").onclick = close; document.addEventListener("keydown", onKey);
    setTimeout(() => { if (el.isConnected) el.remove(); }, Math.max(1000, at + 3600e3 - B.now()));
    setTimeout(() => { try { el.querySelector(".pn-x").focus(); } catch (err) {} }, 50);
  }
  function hyperBar() {   // 화면 맨 위 띠
    const on = hyperOn(); document.body.classList.toggle("hyper", on); let el = document.getElementById("hyper-bar");
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "hyper-bar"; el.setAttribute("role", "status"); document.body.prepend(el); }
    const h = (S.gcfg || {}).hyper || {}, left = h.until ? Math.max(0, Math.ceil((h.until - B.now()) / 60000)) : null;
    const html = `<i class="hb-fire" aria-hidden="true"></i><b>🔥 ${e("지금은 하이퍼 버닝 타임")} 🔥</b><span>${e("랜덤박스 반값 · 게임 2배 · 전설 확률 2배")}${left != null ? " · " + e("{0}분 남음", left) : ""}</span>`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  }
  setInterval(() => { try { document.querySelectorAll("[data-sc]").forEach(el => { el.textContent = seasonLeftText(Number(el.dataset.sc)); }); } catch (err) {} try { hyperBar(); noticeBar(); const c = $(".hy-cfg"); if (c) c.outerHTML = hyperCfgHtml(); const nc = $(".nt-cfg"); if (nc && !(document.activeElement && nc.contains(document.activeElement))) nc.outerHTML = noticeCfgHtml(); } catch (err) {} }, 20000);
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-hy]"); if (!b || !S.isMaster) return; const k = b.dataset.hy;
    const until = k === "60" ? B.now() + 3600e3 : k === "day" ? (() => { const d = new Date(B.now() + 9 * 3600e3); d.setUTCHours(24, 0, 0, 0); return d.getTime() - 9 * 3600e3; })() : null;
    try { await D.update("", { "gcfg/hyper": k === "off" ? null : { on: true, at: B.now(), until } }); toast(k === "off" ? e("하이퍼 버닝을 껐어요") : e("🔥 하이퍼 버닝 시작!"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  // ===== [추가 12-23] 🧹 데이터 정리 (선생님 [보상] 탭) =====
  //  - 기본: 끝났거나 사라진 경기의 실시간 찌꺼기(카트 위치 · 그림 · 방 · 실시간 목록 · 오래된 대기열 · 하루 넘게 방치된 대기 방)만 지워요 → 기록 · 점수 · 기보는 그대로
  //  - 「30일 지난 경기 기록도」를 켜면: 30일 넘은 끝난 경기(기보)와 선생님 경기 기록(log)도 지워요 (학생 점수 · 티어 · 칭호 · 포인트는 그대로)
  function cleanCfgHtml() {
    return `<div class="panel day-cfg clean-cfg"><h3>🧹 ${e("데이터 정리")}</h3><p class="muted" style="margin:0 0 8px;font-size:.88em">${e("끝난 경기에 남은 실시간 데이터처럼 필요 없는 데이터를 지워서 화면을 가볍게 해요. 점수 · 티어 · 칭호 · 포인트는 지워지지 않아요.")}</p>
      <label style="display:flex;gap:6px;align-items:center;margin-bottom:8px;font-size:.9em"><input type="checkbox" id="clean-old"> ${e("30일 지난 경기 기록(기보 · 선생님 경기 기록)도 지우기")}</label>
      <button type="button" class="btn primary" data-clean="go">🧹 ${e("정리하기")}</button> <span class="muted clean-res" style="font-size:.86em"></span></div>`;
  }
  async function dataClean(old) {
    const now = B.now(), DAY = 864e5, P = ["games", "karts", "live", "draws", "rooms", "queue", "active", "invites"].concat(old ? ["log"] : []);
    const got = await Promise.all(P.map(p => D.get(p).catch(() => null))), V = {}; P.forEach((p, i) => V[p] = got[i] || {});
    const G = V.games, up = {}, n = {}, add = (path, k) => { up[path] = null; n[k] = (n[k] || 0) + 1; };
    const dead = gid => { const g = G[gid]; return !g || g.status === "finished" || g.status === "canceled" || g.status === "aborted"; };
    for (const gid of Object.keys(V.karts)) if (dead(gid)) add(`karts/${gid}`, "rt");
    for (const gid of Object.keys(V.draws)) if (dead(gid)) add(`draws/${gid}`, "rt");
    for (const gid of Object.keys(V.live)) if (dead(gid)) add(`live/${gid}`, "rt");
    for (const gid of Object.keys(V.rooms)) if (!G[gid] || G[gid].status !== "waiting") add(`rooms/${gid}`, "rt");
    for (const [gid, g] of Object.entries(G)) { if (!g) continue;
      if (g.status === "waiting" && (g.createdAt || 0) < now - DAY) { add(`games/${gid}`, "room"); up[`rooms/${gid}`] = null; }
      else if (old && g.status !== "waiting" && g.status !== "active" && (g.endedAt || g.createdAt || 0) < now - 30 * DAY) add(`games/${gid}`, "old"); }
    for (const [u, gid] of Object.entries(V.active)) if (typeof gid === "string" && (dead(gid) || up[`games/${gid}`] === null)) add(`active/${u}`, "rt");
    for (const [u, q] of Object.entries(V.queue)) if (!q || (q.ts || q.at || 0) < now - DAY) add(`queue/${u}`, "rt");
    for (const [u, list] of Object.entries(V.invites)) for (const [k, iv] of Object.entries(list || {})) if (!iv || (iv.ts || iv.at || 0) < now - DAY) add(`invites/${u}/${k}`, "rt");
    if (old) for (const [k, l] of Object.entries(V.log)) if (l && (l.ts || 0) < now - 30 * DAY) add(`log/${k}`, "log");
    const keys = Object.keys(up); for (let i = 0; i < keys.length; i += 400) { const part = {}; for (const k of keys.slice(i, i + 400)) part[k] = null; await D.update("", part); }
    return { total: keys.length, n };
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("[data-clean]"); if (!b || !S.isMaster) return;
    const old = !!($("#clean-old") || {}).checked;
    if (old && !confirm(e("30일 지난 경기 기보와 경기 기록도 지울까요? 되돌릴 수 없어요."))) return;
    b.disabled = true; const res = b.parentElement.querySelector(".clean-res"); if (res) res.textContent = e("정리 중…");
    try { const r = await dataClean(old); const t = r.total ? e("🧹 {0}개 정리했어요 (실시간 찌꺼기 {1} · 방치된 방 {2} · 오래된 기보 {3} · 오래된 기록 {4})", r.total, r.n.rt || 0, r.n.room || 0, r.n.old || 0, r.n.log || 0) : e("✨ 지울 데이터가 없어요. 이미 깨끗해요!"); if (res) res.textContent = t; toast(t, "good"); }
    catch (err) { if (res) res.textContent = ""; toast(friendlyErr(err), "bad"); }
    b.disabled = false;
  });
  function idleCfgHtml() {   // [추가 12-21] 💤 휴면 강등 멈춤 스위치 (방학 등)
    const stop = !!(S.gcfg || {}).idleStop;
    return `<div class="panel day-cfg idle-cfg"><h3>💤 ${e("휴면 강등 (마스터 · 챌린저)")}</h3><div class="day-cfg-row"><span class="idle-st ${stop ? "off" : "on"}">${stop ? e("⏸ 멈춤") : e("▶ 켜짐")}</span><button type="button" class="btn ${stop ? "primary" : ""}" id="idle-tg">${stop ? e("다시 켜기") : e("멈추기")}</button></div>
      <small class="muted">${stop ? e("지금은 휴면 강등을 하지 않아요. 다시 켜면 그날부터 새로 세요 (멈춘 동안의 날은 세지 않아요).") : e("평일(주말 · 공휴일 빼고) 3일 동안 랭크전을 1판도 안 한 마스터 · 챌린저는 다이아 I로 내려가요. 방학처럼 쉬는 동안에는 [멈추기]를 눌러 주세요.")}</small></div>`;
  }
  document.addEventListener("click", async ev => {
    const b = ev.target.closest && ev.target.closest("#idle-tg"); if (!b || !S.isMaster) return;
    const stop = !(S.gcfg || {}).idleStop;
    try { await D.update("", stop ? { "gcfg/idleStop": true } : { "gcfg/idleStop": null, "gcfg/idleFrom": R.dayKey(B.now()) }); toast(stop ? e("💤 휴면 강등을 멈췄어요") : e("💤 휴면 강등을 다시 켰어요 (오늘부터 새로 세요)"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  document.addEventListener("click", async ev => {   // [추가 12-18] 📅 설정 저장
    const b = ev.target.closest && ev.target.closest("#dg-save"); if (!b || !S.isMaster) return;
    const v = Number(($("#dg-n") || {}).value); if (!Number.isInteger(v) || v < 0 || v > 200) return toast(e("0~200 사이의 정수로 정해 주세요"), "bad");
    try { await D.set("gcfg/dayGames", v); toast(v ? e("하루 게임 수를 {0}판으로 정했어요", v) : e("하루 게임 수 제한을 껐어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  });
  // [추가 12-18] 📅 선생님 [횟수] 탭: 학생별 오늘 한 게임 수 · 오늘만 따로 정하는 게임 수 (자정이 지나면 반 기본값으로 돌아가요)
  function dayAdminBuild(root) {
    root.innerHTML = `<div class="a-head"><h2>📅 ${e("횟수")}</h2><span class="muted">${e("학생별로 오늘 할 수 있는 게임 수를 정해요 (모든 게임 합계). 정한 값은 오늘만 적용되고, 자정이 지나면 반 기본값으로 돌아가요.")}</span></div>
      <div class="panel dc-panel"><div class="dc-top"><span>${e("반 기본값")}: <b id="dc-base"></b></span><span class="muted">${e("기본값은 [설정] 맨 위에서 바꿔요")}</span><span class="sp"></span>
        <label class="dc-all">${e("모두에게")} <input type="number" id="dc-all-n" min="0" max="200" step="1" placeholder="${e("판")}"></label><button type="button" class="btn sm primary" id="dc-all-set">${e("모두 정하기")}</button><button type="button" class="btn sm" id="dc-all-reset">${e("모두 기본값으로")}</button></div>
        <div class="tbl-wrap" id="dc-table"></div></div>`;
    root.querySelector("#dc-all-set").onclick = async () => { const v = Number(root.querySelector("#dc-all-n").value); if (!Number.isInteger(v) || v < 0 || v > 200) return toast(e("0~200 사이의 정수로 적어 주세요"), "bad"); await dayAdminSet(dayStudents(), v); };
    root.querySelector("#dc-all-reset").onclick = async () => { if (await confirmBox(e("모두 기본값으로"), e("모든 학생의 오늘 게임 수를 반 기본값({0}판)으로 되돌릴까요?", dayLim()), e("되돌리기"))) await dayAdminSet(dayStudents(), null); };
    root.addEventListener("click", async ev => {
      const b = ev.target.closest("[data-dc]"); if (!b) return; ev.preventDefault(); const u = b.dataset.u, a = b.dataset.dc, inp = root.querySelector(`input[data-dcn="${u}"]`);
      if (a === "set") { const v = Number(inp && inp.value); if (!Number.isInteger(v) || v < 0 || v > 200) return toast(e("0~200 사이의 정수로 적어 주세요"), "bad"); await dayAdminSet([u], v); }
      else if (a === "plus") await dayAdminSet([u], dayLimOf(u) + 1);
      else if (a === "minus") await dayAdminSet([u], Math.max(0, dayLimOf(u) - 1));
      else if (a === "base") await dayAdminSet([u], null);
      else if (a === "zero") { if (await confirmBox(e("한 판 수 지우기"), e("{0} 학생의 오늘 한 게임 수를 0으로 지울까요?", nameOf(u)), e("지우기"))) await D.tx(`gday/${u}`, cur => { const d = gDay(), c = cur && cur.d === d ? cur : { d, n: 0, g: {} }; c.n = 0; return c; }); }
    });
    root._h = ""; dayAdminRender(root);
  }
  const dayStudents = () => Object.keys(S.users || {}).filter(u => S.users[u] && S.users[u].name).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "ko"));
  async function dayAdminSet(us, v) {   // v = 숫자(오늘만 그 판 수) · null(반 기본값)
    try { const d = gDay(), up = {}; for (const u of us) { const r = (S.gday || {})[u], same = r && r.d === d; up[`gday/${u}`] = Object.assign({ d, n: same ? r.n || 0 : 0, g: same ? r.g || {} : {} }, v == null ? {} : { lim: v }); }
      await D.update("", up); toast(v == null ? e("기본값({0}판)으로 되돌렸어요", dayLim()) : e("오늘 {0}판으로 정했어요", v), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  }
  function dayAdminRender(root) {
    const tb = root.querySelector("#dc-table"); if (!tb) return; root.querySelector("#dc-base").textContent = dayLim() > 0 ? e("{0}판", dayLim()) : e("제한 없음");
    const L = dayStudents(), key = JSON.stringify([gDay(), dayLim(), L.map(u => [u, nameOf(u), (S.gday || {})[u]])]); if (tb._k === key) return; tb._k = key;
    const focus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.dcn;
    tb.innerHTML = L.length ? `<table class="tbl dc-tbl"><thead><tr><th>${e("학생")}</th><th>${e("오늘 한 게임")}</th><th>${e("오늘 가능한 게임")}</th><th>${e("남은 게임")}</th><th></th></tr></thead><tbody>${L.map(u => {
      const used = dayUsed(u), lim = dayLimOf(u), own = (() => { const r = (S.gday || {})[u]; return r && r.d === gDay() && r.lim != null; })(), left = lim > 0 ? Math.max(0, lim - used) : null;
      return `<tr class="${left === 0 ? "dc-out" : ""}"><td>${nameTag(u, "sm")}</td><td><b>${used}</b>${used ? ` <button type="button" class="btn xs ghost" data-dc="zero" data-u="${esc(u)}" title="${esc(e("오늘 한 게임 수를 0으로"))}">↺</button>` : ""}</td>
        <td><div class="dc-ctl"><button type="button" class="btn xs" data-dc="minus" data-u="${esc(u)}" aria-label="${esc(e("1판 줄이기"))}">−</button><input type="number" min="0" max="200" step="1" data-dcn="${esc(u)}" value="${lim}" aria-label="${esc(e("{0} 오늘 가능한 게임 수", nameOf(u)))}"><button type="button" class="btn xs" data-dc="plus" data-u="${esc(u)}" aria-label="${esc(e("1판 늘리기"))}">+</button><button type="button" class="btn xs primary" data-dc="set" data-u="${esc(u)}">${e("저장")}</button></div>${own ? `<small class="dc-own">${e("오늘만 따로")} · <a href="#" data-dc="base" data-u="${esc(u)}">${e("기본값으로")}</a></small>` : `<small class="muted">${e("반 기본값")}</small>`}</td>
        <td>${left == null ? e("제한 없음") : left === 0 ? `<span class="dc-zero">${e("다 했어요")}</span>` : left}</td><td></td></tr>`; }).join("")}</tbody></table>` : `<p class="empty">${e("학생이 없어요")}</p>`;
    if (focus) { const f = tb.querySelector(`input[data-dcn="${focus}"]`); f && f.focus(); }
  }
  // ===== [추가 12-21] 💤 휴면 강등: 마스터 · 챌린저(챔피언 포함)가 랭크전을 하루도 안 한 날이 3일 이어지면 다이아 I로 내려가요 (카트 제외) =====
  //  마지막 랭크전 날 = users/<학생>/day.key (랭크전이 끝날 때마다 적혀요) · 예: 18일에 마지막으로 하고 19 · 20 · 21일에 안 하면 22일에 강등
  //  학생 화면(자기 것)과 선생님 화면(반 전체)에서 확인해요. 기록: users/<학생>/idleDemote = { at, from, score }
  const IDLE_FROM = "2026-12-21", IDLE_DAYS = 3, IDLE_TIERS = ["master", "challenger"];
  const dayNum = k => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : null; };
  // [추가 12-21] 주말 · 공휴일(대체공휴일 포함)은 세지 않아요
  const IDLE_HOL = new Set(["2026-12-25", "2027-01-01", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09", "2027-03-01", "2027-03-03", "2027-05-05", "2027-05-13", "2027-06-06", "2027-08-16", "2027-09-14", "2027-09-15", "2027-09-16", "2027-10-04", "2027-10-11", "2027-12-27",
    "2028-01-01", "2028-01-26", "2028-01-27", "2028-01-28", "2028-03-01", "2028-05-02", "2028-05-05", "2028-06-06", "2028-08-15", "2028-10-02", "2028-10-03", "2028-10-04", "2028-10-05", "2028-10-09", "2028-12-25"]);
  const idleOff = dn => { const d = new Date(dn * 864e5), w = d.getUTCDay(); return w === 0 || w === 6 || IDLE_HOL.has(d.toISOString().slice(0, 10)); };
  function idleInfo(uid) {   // { tier, last, gap } — gap = 마지막 랭크전 날부터 오늘까지 지난 날 수
    if (game() === "kart" || (S.gcfg || {}).idleStop) return null; const u = S.users[uid]; if (!u || (u.placed || 0) < R.PLACEMENT_GAMES) return null;
    const tier = R.tierOf(u.score ?? R.START_SCORE).id; if (!IDLE_TIERS.includes(tier)) return null;
    let last = (u.day && u.day.key) || (u.scoreAt ? R.dayKey(u.scoreAt) : null); const from = [IDLE_FROM, (S.gcfg || {}).idleFrom || ""].sort().pop(); if (!last || last < from) last = from;   // 오늘(12-21) 전 기록은 오늘부터 셈
    const a = dayNum(last), b = dayNum(R.dayKey(B.now()));
    if (a == null || b == null) return null;
    let miss = 0; for (let d = a + 1; d < b; d++) if (!idleOff(d)) miss++;   // 마지막 랭크전 다음 날 ~ 어제 중 평일(공휴일 빼고)만 셈
    return { tier, last, gap: miss, todayOff: idleOff(b) };
  }
  function idleCheck() {
    if (!S.cid || game() === "kart" || S.gcfg == null || S.gcfg.idleStop || !Object.keys(S.users || {}).length) return;
    const us = S.isMaster ? Object.keys(S.users) : S.uid ? [S.uid] : [], up = {}, dia1 = R.diamondDivs ? R.diamondDivs()[2] : null; if (!dia1) return;
    for (const u of us) { const f = idleInfo(u); if (!f || f.gap < IDLE_DAYS) continue; if (idleCheck.sent.has(u + f.last)) continue; idleCheck.sent.add(u + f.last);
      up[`users/${u}/score`] = dia1; up[`users/${u}/scoreAt`] = B.now(); up[`users/${u}/idleDemote`] = { at: B.now(), from: f.tier, score: S.users[u].score, last: f.last }; }
    if (!Object.keys(up).length) return;
    D.update("", up).then(() => { if (!S.isMaster && up[`users/${S.uid}/score`] != null) toast(e("💤 랭크전을 {0}일 동안 하지 않아서 다이아 I로 내려갔어요. 다시 올라가 봐요!", IDLE_DAYS), "bad"); else if (S.isMaster) toast(e("💤 휴면 강등: {0}명을 다이아 I로 내렸어요", Object.keys(up).length / 3), ""); }).catch(() => {});
  }
  idleCheck.sent = new Set();
  function dayBanner() {   // 학생 로비 맨 위: 오늘 남은 게임 수
    document.body.classList.toggle("day-out", dayOut());
    const box = $("#view-student .container"); if (!box) return;
    let el = $("#stu-day"); if (!el) { el = document.createElement("div"); el.id = "stu-day"; box.insertBefore(el, box.firstChild); }
    const lim = dayLimOf(S.uid); if (S.isMaster || lim <= 0 || dayFree(S.uid)) { el.className = "hidden"; return; }
    const left = Math.max(0, lim - dayUsed(S.uid)), h = left > 0 ? `🎮 ${e("오늘 남은 게임")} <b>${left}/${lim}</b> <small>${e("(모든 게임 합계)")}</small>` : `🌙 ${e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", lim)}`;
    el.className = "day-bar" + (left > 0 ? "" : " out"); if (el._h !== h) { el._h = h; el.innerHTML = h; }
    idleBanner(box);
  }
  function idleBanner(box) {   // [추가 12-21] 💤 마스터 · 챌린저에게 휴면 강등 미리 알림
    let el = $("#stu-idle"); const f = !S.isMaster && S.uid ? idleInfo(S.uid) : null;
    if (!f || f.gap < 1 || f.todayOff) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("div"); el.id = "stu-idle"; const d = $("#stu-day"); box.insertBefore(el, d ? d.nextSibling : box.firstChild); }
    const left = IDLE_DAYS - f.gap, h = left <= 1 ? `💤 ${e("오늘 랭크전을 1판도 안 하면 다음 평일에 다이아 I로 내려가요! (마스터 · 챌린저 휴면 강등)")}` : `💤 ${e("평일 {0}일 동안 랭크전을 안 했어요. 오늘부터 평일 {1}일 안에 1판 이상 하지 않으면 다이아 I로 내려가요. (주말 · 공휴일은 세지 않아요)", f.gap, left)}`;
    el.className = "idle-bar" + (left <= 1 ? " warn" : ""); if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }

  // ===== 게임마다 점수·경기·설정을 따로 저장 =====
  //  학생 계정(이름·아이디·비밀번호)과 접속 상태는 함께 쓰고,
  //  반·학생 정보는 기본 위치, 게임 기록은 classes/반/x/게임이름/ 아래에 따로 저장해요. (체스는 삭제)
  const KINDS = ["alkkagi", "omok", "draw", "baseball", "kart"];   // [추가] 🏎️ 카트   // [변경] 갈리할리 삭제   // [변경] 체스 삭제   // [추가] ⚾ 야구 (1:1 투타 대결)
  let GAME = (() => { try { const g = localStorage.getItem("arenaGame"); return KINDS.includes(g) ? g : null; } catch { return null; } })();
  const game = () => GAME || "base";   // base = 아직 게임을 안 고름 (반·학생 정보는 기본 위치에 저장)
  const PER_GAME = new Set(["games", "live", "active", "queue", "invites", "userGames", "log", "seasons", "settings", "rooms", "draws", "sbadges", "karts", "streak"]);
  const RF = new Set(["idleDemote", "score", "placed", "wins", "losses", "draws", "rankGames", "day", "week", "recentOpp", "scoreAt", "placedAt", "promo", "nWins", "nLosses", "shield", "vskin", "dskip", "pcap", "vuni", "vgear", "kchar", "kkart", "kpeak", "kchamp", "gv", "gprev", "gprevS", "gpeak"]);   // [추가 12-15] 🧤 카트 장갑: gv(장갑 시즌 시작함) · gprev/gprevS(지난 시즌 점수 · 척도) · gpeak(장갑 최고 점수)   // [추가] kpeak = 카트 최고 점수(티어 카트 획득용)
  //   // [추가] kchar·kkart = 카트 레이서 · 카트   // [추가] vuni·vgear = 승리의 유니폼 · 승리의 배트/축구공 (게임마다 따로)
  const sep = () => game() !== "base";             // 따로 저장하는 게임인지
  const opOf = k => `x/${k}/`;
  function mapOne(p) {
    if (!sep()) return p;
    const OP = opOf(game()), a = String(p).split("/");
    if (PER_GAME.has(a[0])) return OP + p;
    if ((a[0] === "tourney" || a[0] === "tourneyHist") && game() !== "alkkagi") return OP + p;   // [추가] 오목 토너먼트는 따로 (알까기는 기존 자리)
    if (a[0] === "users" && a[1] && a[2] && RF.has(a[2])) return `${OP}rating/${a[1]}/${a.slice(2).join("/")}`;
    return p;
  }
  function expand(p, v, out) {
    const a = String(p).split("/").filter(Boolean);
    if (a[0] === "users" && a.length === 2) {
      if (v == null) { out[p] = null; for (const k of KINDS) out[`${opOf(k)}rating/${a[1]}`] = null; return; }   // 학생 삭제 → 모든 게임 기록 정리
      if (!sep()) { out[p] = v; return; }
      const OP = opOf(game());
      const rt = {};
      for (const [k, x] of Object.entries(v)) { if (RF.has(k)) rt[k] = x; else out[`${p}/${k}`] = x; }
      out[`${OP}rating/${a[1]}`] = rt;
      return;
    }
    out[mapOne(p)] = v;
  }
  function mergeUsers(base, rating) {
    const out = {}, start = Number(settings().startScore) || R.START_SCORE;
    for (const [uid, u] of Object.entries(base || {})) {
      if (!u || typeof u !== "object") continue;
      let m;
      if (sep()) {
        m = {};
        for (const [k, x] of Object.entries(u)) if (!RF.has(k)) m[k] = x;
        Object.assign(m, (rating && rating[uid]) || {});
      } else m = Object.assign({}, u);
      if (game() === "kart" && !m.gv) {   // [추가 12-15] 🧤 카트 장갑 시즌: 아직 시작 안 한 학생은 500점부터 · 지난 점수는 보너스용으로 기억
        const old = (rating && rating[uid]) || {};
        m.gprev = (old.placed || 0) >= R.PLACEMENT_GAMES && old.score != null ? old.score : 0; m.gprevS = "e";
        m.score = kStartScore(); m.gv = 1; m.promo = null; m.shield = null; m.pcap = null; m.dskip = null;
      }
      if (m.score == null) m.score = start;
      if (m.placed == null) m.placed = 0;
      if (game() === "kart") m.placed = Math.max(m.placed, R.PLACEMENT_GAMES);   // 카트는 배치고사 없음
      out[uid] = m;
    }
    return out;
  }
  // ===== [추가 12-15] 🧤 카트 장갑 티어 도우미 =====
  function kStartScore() { const v = Number(settings().kStart); return isFinite(v) && v > 0 ? v : 500; }
  // [추가 12-15] 👑 카트 챔피언 장갑: 반 1등이면서 무지개 별 장갑(2000점) 이상
  function kartChampUid() {
    if (!window.Glove) return null; const top = window.Glove.TIERS[window.Glove.LAST].min; let best = null;
    for (const [uid, u] of Object.entries(S.users || {})) { if (!u || !u.loginId || (u.score ?? 0) < top) continue; if (!best || cmpKey(rankKey(u), rankKey(S.users[best])) < 0) best = uid; }
    return best;
  }
  function gloveOf(uid) { const u = S.users[uid] || {}; return window.Glove ? window.Glove.tierOf(u.score ?? kStartScore()) : null; }
  function glovePrevMult(u) {   // 지난 시즌이 높았던 학생은 얻는 점수가 더 커요 (최대 kPrevMax배)
    const mx = Math.max(1, Number(settings().kPrevMax) || 1.6), pv = Number(u && u.gprev) || 0; if (!pv) return 1;
    const t = u.gprevS === "g" ? (pv - 550) / (2000 - 550) : (pv - 950) / (1430 - 950);   // e = 예전 티어 점수(실버 950 ~ 챌린저 1430) · g = 장갑 점수
    return Math.round((1 + (mx - 1) * Math.max(0, Math.min(1, t))) * 100) / 100;
  }
  const D = {
    path: p => `classes/${S.cid}/${mapOne(p)}`,
    get: p => B.get(`classes/${S.cid}/${mapOne(p)}`),
    set: (p, v) => D.update("", { [p]: v }),
    update: (p, u) => {
      const pref = p ? `${p.replace(/\/$/, "")}/` : "";
      const rel = {}, out = {};
      for (const [k, v] of Object.entries(u || {})) expand(pref + k, v, rel);
      for (const [k, v] of Object.entries(rel)) out[`classes/${S.cid}/${k}`] = v;
      return B.update("", out);
    },
    remove: p => D.update("", { [p]: null }),
    on: (p, cb) => {
      if (p !== "users") return B.on(`classes/${S.cid}/${mapOne(p)}`, cb);
      let base = null, rating = null, gotB = false, gotR = !sep();
      const emit = () => { if (gotB && gotR) cb(mergeUsers(base, rating)); };
      const u1 = B.on(`classes/${S.cid}/users`, v => { base = v; gotB = true; emit(); });
      const u2 = sep() ? B.on(`classes/${S.cid}/${opOf(game())}rating`, v => { rating = v; gotR = true; emit(); }) : () => {};
      return () => { u1(); u2(); };
    },
    tx: (p, fn) => {
      const a = String(p).split("/");
      const path = (sep() && a[0] === "users" && a.length === 2) ? `${opOf(game())}rating/${a[1]}` : mapOne(p);
      return B.tx(`classes/${S.cid}/${path}`, fn);
    }
  };

  // ===== [추가] 게임 고르기 =====
  Object.defineProperty(window, "BoardView", { configurable: true, get: () => ({ omok: window.OmokBoardView, alkkagi: window.AlkkagiBoardView, draw: window.DrawBoardView, baseball: window.BaseballBoardView, kart: window.KartBoardView })[game()] || window.OmokBoardView });
  const GAME_TITLE = { alkkagi: e("알까기 아레나"), omok: e("오목 아레나"), draw: e("내가 그린 기린 그림"), baseball: e("야구 아레나"), kart: e("카트 아레나"), base: e("보드게임 아레나") };
  function applyGameLook() {
    $$(".brand").forEach(b => { b.textContent = GAME_TITLE[game()]; });
    document.title = `${GAME_TITLE[game()]} · ${e("보드게임 아레나")}`;
    document.body.dataset.game = game();
  }
  let pickedThisLogin = false;   // 로그인할 때마다 시작 메뉴에서 게임을 골라요 (지난번 게임은 표시만)
  function goHome() {
    if (!GAME || !pickedThisLogin) { show("pick"); return; }
    applyGameLook();
    show(S.isMaster ? "admin" : "student");
  }
  async function setGame(kind) {
    if (!KINDS.includes(kind)) return;
    if (kind !== GAME) {
      lastKnownTier = null; lastPromoKey = undefined; userGames = {};
      if (gameUnsub) { gameUnsub(); gameUnsub = null; }
      S.curGameId = null; S.curGame = null; S.selSq = -1; S.ghost = null; S.users = {};
    }
    GAME = kind; pickedThisLogin = true;
    { const am = $("#admin-main"); if (am) am.dataset.tab = ""; }   // [수정] 게임을 바꾸면 선생님 화면의 탭(설정 등)을 새 게임 값으로 다시 그려요 — 예전 게임 값이 남아 저장되며 '초기화'되던 문제
    try { localStorage.setItem("arenaGame", kind); } catch {}
    applyGameLook();
    if (S.cid) await enterClass(S.cid);
    goHome();
  }
  let pickDrawn = false;
  function renderPick() {
    if (!pickDrawn && window.OmokBoardView) {
      pickDrawn = true;
      const om = $('.gc-canvas[data-art="omok"]'), ak = $('.gc-canvas[data-art="alkkagi"]');
      const dw = $('.gc-canvas[data-art="draw"]'); if (dw && window.DrawBoardView) new window.DrawBoardView(dw, { mini: true });
      const bb = $('.gc-canvas[data-art="baseball"]'); if (bb && window.BaseballBoardView) new window.BaseballBoardView(bb, { mini: true }).set({ mini: true });
      const kc = $('.gc-canvas[data-art="kart"]'); if (kc && window.KartBoardView) new window.KartBoardView(kc, { mini: true }).set({ mini: true });
      const sc = $('.gc-canvas[data-art="shop"]'); if (sc && window.StoneDeco) { const c = sc.getContext("2d"), W = sc.width; c.fillStyle = "#e7c48a"; c.fillRect(0, 0, W, W); [[W * .33, W * .6, 1, "crown"], [W * .68, W * .62, 2, "bunny"]].forEach(([x, y, col, id]) => { const r = W * .17, g = c.createRadialGradient(x - r * .3, y - r * .3, r * .08, x, y, r); g.addColorStop(0, col === 1 ? "#5f5f66" : "#fff"); g.addColorStop(1, col === 1 ? "#050507" : "#bab5aa"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); window.StoneDeco.draw(c, x, y, r, id, 1000); }); c.font = `${W * .16}px sans-serif`; c.textAlign = "center"; c.fillText("🛍️", W * .5, W * .22); }   // [추가 12-14] 상점 카드 그림
      if (ak && window.AlkkagiBoardView) new window.AlkkagiBoardView(ak, { mini: true }).set({ moves: [] });
      if (om) new window.OmokBoardView(om, { mini: true }).set({ moves: [112, 113, 97, 127, 82, 98, 128, 67, 126] });
    }
    $$(".game-card").forEach(b => b.classList.toggle("on", b.dataset.game === GAME));
    $("#pick-logout").classList.toggle("hidden", !S.uid);
    if (!S.isMaster && S.uid && S.cid) {
      const show1 = (kind, u) => {
        const el = $(`.gc-tier[data-tier="${kind}"]`); if (!el) return;
        if (!u || u.score == null) { el.textContent = e("아직 경기 없음 · 배치고사 0/{0}", R.PLACEMENT_GAMES); return; }
        el.textContent = (u.placed || 0) < R.PLACEMENT_GAMES ? e("배치고사 {0}/{1}", u.placed || 0, R.PLACEMENT_GAMES) : e("{0} · {1}점", R.tierOf(u.score).id === "challenger" ? e("마스터 이상") : R.tierOf(u.score).name, u.score);
      };
      for (const k of KINDS) B.get(`classes/${S.cid}/${opOf(k)}rating/${S.uid}`).then(u => show1(k, u)).catch(() => {});
    } else $$(".gc-tier").forEach(el => { el.textContent = S.isMaster ? e("선생님 화면도 게임별로 따로 관리돼요") : ""; });
  }

  function emblem(tierId, div) {
    if (tierId === "glove" && window.Glove) return window.Glove.svg(Math.floor(div / 10), div % 10);   // [추가 12-15] 🧤
    return window.TierEmblem ? window.TierEmblem.svg(tierId, div) : `<svg class="emb" viewBox="0 0 48 48" aria-hidden="true"></svg>`;
  }

  // [수정] 챌린저는 챌린저 점수 이상인 학생 중 상위 3명만, 챔피언은 그 챌린저 중 1위
  const CHALLENGER_MAX = 3;
  function rankKey(u) { return [u.score ?? 0, u.wins || 0, -(u.losses || 0), -(u.scoreAt || u.placedAt || 0)]; }
  function cmpKey(a, b) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return b[i] - a[i]; return 0; }
  function computeTop(users) {
    const ch = R.TIERS.find(t => t.id === "challenger"), min = ch ? ch.min : Infinity;
    return Object.entries(users || {})
      .filter(([, u]) => u && (u.placed || 0) >= R.PLACEMENT_GAMES && (u.score ?? 0) >= min)
      .sort((a, b) => cmpKey(rankKey(a[1]), rankKey(b[1])))
      .slice(0, CHALLENGER_MAX).map(([uid]) => uid);
  }
  function tierOfUid(uid) {
    if (!uid || String(uid).startsWith("ai:")) return { id: "ai", name: "AI" };
    if (game() === "kart" && window.Glove) { const g = kartChampUid() === uid ? window.Glove.champ() : gloveOf(uid); return { id: "glove", gl: g.id, div: g.gi * 10 + g.f, name: g.name, glove: g, old: ["bronze", "bronze", "silver", "gold", "gold", "platinum", "diamond", "diamond", "master", "master", "challenger", "challenger", "champion"][g.gi] }; }   // old = 시즌 기록 · 승리의 스킨용 ([변경 12-21] 무지개 장갑 = 플래티넘급 · 검정 장갑은 골드급 · 노란 별 장갑 이상 = 다이아급)   // [추가 12-15] 🧤
    const t = R.displayTier(S.users[uid], uid, S.champion);
    if (t.id === "challenger" && !(S.challengers || []).includes(uid)) return R.TIERS.find(x => x.id === "master") || t;   // 4위부터는 마스터
    return t;
  }
  // 이름 칸 테두리용 작은 날개·왕관 (바둑돌 스킨과 같은 규칙)
  function skinDeco(sk) {
    const w = ["gold", "platinum", "diamond", "champion"].includes(sk) ? `<i class="sk-w l"></i><i class="sk-w r"></i>` : "";
    const c = ["master", "challenger", "champion"].includes(sk) ? `<i class="sk-c">👑</i>` : "";
    return w + c;
  }
  // ===== [추가] 승리의 스킨: 이 게임에서 시즌을 플래티넘 이상(카트 🌈 무지개 장갑 이상)으로 마친 적이 있으면 받아요 ([변경 12-21] 예전: 다이아 이상) =====
  const VICTORY_TIERS = ["platinum", "diamond", "master", "challenger", "champion"];   // [변경 12-21] 시즌을 플래티넘 이상으로 마치면 (예전: 다이아 이상)
  const VIC_MIN = { alkkagi: "diamond" };   // [추가 12-21] 알까기는 다이아 이상만 (나머지 게임은 플래티넘 이상)
  const vicOk = (id, kind) => VICTORY_TIERS.indexOf(id) >= VICTORY_TIERS.indexOf(VIC_MIN[kind || game()] || "platinum");
  const VSKIN_OPTS = {
    omok: [["", "기본 바둑판"], ["board", "승리의 바둑판"]],
    alkkagi: [["", "기본 바둑판"], ["board", "승리의 바둑판"]],
    draw: [["", "기본 스케치북"], ["board", "승리의 스케치북"]],
    baseball: [["", "기본 구장"], ["board", "승리의 구장 (밤 경기)"]],
    kart: [["", "기본 트랙"], ["board", "승리의 트랙 (밤 레이스)"]]
  };
  // [추가] 시즌 챔피언 배지 (순위표 이름 옆 노란 다이아 「S1」 「S2」 …)
  function sbadgeNums(v) { return String(v || "").split(/[^0-9]+/).filter(Boolean).map(x => String(+x)).filter(x => +x > 0 && +x < 1000); }
  function seasonBadges(uid) {
    if (!uid) return "";
    const list = Object.values(S.seasons || {}).filter(x => x && x.endedAt).sort((a, b) => a.endedAt - b.endedAt);
    const nums = new Set();
    list.forEach((se, k) => { if (se.champion !== uid) return; const m = /(\d+)/.exec(se.name || ""); nums.add(m ? m[1] : String(k + 1)); });
    sbadgeNums((S.sbadges || {})[uid]).forEach(n => nums.add(n));   // [추가] 선생님이 직접 준 시즌 배지
    return [...nums].sort((a, b) => a - b).map(n => `<span class="sch" title="${esc(e("시즌 {0} 챔피언", n))}"><b>S${esc(n)}</b></span>`).join("");
  }
  function victorySeasons(uid) {
    const out = [];
    for (const se of Object.values(S.seasons || {})) {
      if (!se) continue;
      let id = se.tiers && se.tiers[uid];
      if (!id) { if (se.champion === uid) id = "champion"; else { const row = (se.top || []).find(r => r && r.uid === uid); const t = row && R.TIERS.find(x => x.name === row.tier); id = t && t.id; } }
      if (vicOk(id)) out.push(se.name || "");
    }
    return out;
  }
  const S0_LABEL = { omok: "시즌0 바둑판", alkkagi: "시즌0 바둑판", draw: "시즌0 스케치북", baseball: "시즌0 구장", kart: "시즌0 트랙" };
  // ===== [추가] 칭호 (오버워치 타이틀처럼 이름 아래에 달아요) =====
  //  - 자동 칭호: 게임마다 첫 승리·10승·30승·다이아 달성·챌린저 달성 (한 번 얻으면 계속 가져요)
  //  - 선생님 칭호: 선생님이 직접 주는 특별 칭호
  const TITLE_GAMES = { omok: "오목", alkkagi: "알까기", draw: "기린 그림", baseball: "야구", kart: "카트" };
  // [변경] 「미래를 이끄는 자」 삭제 · 「월드 챔피언」「최후의 불꽃」「☆☆☆☆☆」 추가 (모두 선생님 지급)
  const TEACHER_TITLES = { dawn: { name: "동트기 전의 영웅", cls: "dawn", icon: "🌅" }, s1champ: { name: "첫 시즌의 챔피언", cls: "s1champ", icon: "🏆" },
    world: { name: "월드 챔피언", cls: "world", icon: "" }, lastflame: { name: "최후의 불꽃", cls: "lastflame", icon: "" }, star5: { name: "☆☆☆☆☆", cls: "star5", icon: "🌟" },
    taesan: { name: "태산을 뛰어넘은 자", cls: "taesan", icon: "" },
    peak: { name: "가장 높은 산, 가장 긴 강", cls: "peak", icon: "" },
    forgot: { name: "잊혀진 세계의 영웅", cls: "forgot", icon: "♞" },
    lastcard: { name: "최후의 카드", cls: "lastcard", icon: "" },
    firstdriver: { name: "최초의 드라이버", cls: "firstdriver", icon: "🏁" },
    tornball: { name: "찢어진 축구공", cls: "tornball", icon: "⚽" },
    // [추가] 화려한 선생님 지급 칭호 4개
    bestplay: { name: "최고의 플레이", cls: "bestplay", icon: "🎬" },
    shine2026: { name: "2026년을 빛낸 자", cls: "shine2026", icon: "🎆" },
    mvp: { name: "M V P", cls: "mvp", icon: "" },
    topstar: { name: "가장 높은 별", cls: "topstar", icon: "🌟" },
    rock: { name: "불굴의 바위", cls: "rock", icon: "🪨" },
    gaga: { name: "가가볼의 황제", cls: "gaga", icon: "👑" },
    dev: { name: "아레나의 개발자", cls: "dev", icon: "</>" },
    dodge: { name: "피구의 황제", cls: "dodge", icon: "🔴" },
    chal: { name: "최초의 챌린저", cls: "chal", icon: "⚔️" }, whale: { name: "별을 삼킨 고래", cls: "whale", icon: "🐋" }, starwish: { name: "별이 되려한 자", cls: "starwish", icon: "🌠" }, gold1: { name: "1st 금손 어워즈 수상자", cls: "gold1", icon: "🏆" } };   // [추가 12-16] 🏆 1st 금손 어워즈 수상자 — 시상식 무대 · 스포트라이트 · 금빛 트로피 · 쏟아지는 금빛 꽃가루   // [추가 12-15] 별이 되려한 자 — 밤하늘로 솟구치는 별똥별   // [추가 12-14] 별을 삼킨 고래 — 밤하늘 성운 · 빛나는 고래 · 흘러가는 별가루   // [추가 12-14] 최초의 챌린저 — 흑요석 판 · 금빛 글자 · 붉은 빛줄기 · 「1ST」 리본   // [추가 12-14] 피구의 황제 — 노란 바탕 · 흰 글자 · 빨간 피구공 · 위아래로 통통   // [추가 12-14] 아레나의 개발자 — 밤 코드 편집기 · 무지갯빛 테두리 · 깜빡이는 커서 · 0과 1   // [변경 12-13] 핑크 버전은 없앴어요 (보라 하나만)   // [추가 12-11] 가가볼의 황제 — 팔각형 가가볼 경기장 · 황제의 보라 벨벳 · 튀어 다니는 공   // [추가 12-11] 불굴의 바위 — 파도가 부딪쳐도 끄떡없는 화강암 · 금빛으로 빛나는 균열   // [추가] 찢어진 축구공 (선생님 지급) — 잔디 · 축구공 무늬에 찢어진 자국   // [추가] 🏁 카트 토너먼트 우승 (선생님 지급) — 파랑 · 금빛 체크 깃발   // [추가] 갈리할리 과일 카드 + 황금 종 (선생님 지급) — 사라진 갈리할리를 기억하는 칭호   // [추가] 체스판·기물 모양 (선생님 지급) — 사라진 체스 세계를 기억하는 칭호   // [추가] 남색·하늘빛 + 눈 덮인 봉우리 + 흐르는 강 (선생님 지급)   // [추가] 초록 칭호 (선생님 지급)
  const AUTO_TITLE_RULES = [
    ["w1", "첫 승리", "🎉", u => (u.wins || 0) >= 1],
    ["w10", "10승", "🥉", u => (u.wins || 0) >= 10],
    ["w30", "30승", "🏅", u => (u.wins || 0) >= 30],
    ["dia", "다이아 달성", "💎", u => (u.placed || 0) >= R.PLACEMENT_GAMES && R.tierIndex(u.score ?? 0) >= R.TIERS.findIndex(t => t.id === "diamond")],
    ["ch", "챌린저 달성", "🔥", (u, uid) => (S.challengers || []).includes(uid)]
  ];
  function titleInfo(id) {
    if (!id) return null;
    // [변경] 「제N회 … 토너먼트 우승」 칭호는 없앴어요 (첫 대회 칭호만 남김 · 이후 우승자는 챔피언 테두리)
    const tw = /^tw_(\d+)$/.exec(id); if (tw) return tw[1] === "1" ? { name: "최초의 우승자", cls: "tfirst", icon: "👑" } : null;
    // [변경] 「최초의 대적자」 칭호는 없앴어요(이미 받은 학생에게서도 사라져요)
    // [추가] 제2회 오목 토너먼트 우승 칭호 「태초에 다섯 바둑알이 있었다」 (제1회 오목 토너먼트는 무효)
    if (id === "tw_omok_2") return { name: "태초에 다섯 바둑알이 있었다", cls: "tgenesis", icon: "🌌" };
    if (id === "tw_omok_foe" || /^tw_omok_\d+$/.test(id)) return null;
    if (TEACHER_TITLES[id]) return TEACHER_TITLES[id];
    if (BOX_TITLES[id]) return BOX_TITLES[id];   // [추가 12-16] 🎁 랜덤박스 칭호
    if (id === "bevic") return BEVIC_TITLE;   // [추가 12-21] 🕊️ 정상을 향하여
    { const m = /^vs2_([a-z]+)(?:_([a-z]+))?$/.exec(id); if (m && TITLE_GAMES[m[1]]) return { name: `시즌 ${VS2_SEASON} ${TITLE_GAMES[m[1]]} 승리의 스킨 보유자`, cls: "vs2own t-v2" + (m[2] || "plat"), icon: "🏆", v2t: m[2] || "plat" }; }   // [변경 12-21] 티어마다 다른 모양 (plat · dia · mas · chl · chp)
    if (TA_TITLES[id]) return TA_TITLES[id];   // [추가 12-17] ⏱ 타임 어택 실시간 1등 칭호 (쟌동원 챔피언 · 엽의 황제 · 내가 하늘 위에 서겠다)
    const [g, r] = String(id).split("_"), rule = AUTO_TITLE_RULES.find(x => x[0] === r);
    if (!TITLE_GAMES[g] || !rule) return null;
    return { name: `${TITLE_GAMES[g]} ${rule[1]}`, cls: "auto t-" + r, icon: rule[2] };
  }
  // [추가 12-16] 🎁 랜덤박스 칭호: 10 · 30 · 50 · 100번 열기 · 처음 전설 뽑기 (알까기 상점 랜덤박스)
  const BOX_TITLES = { bxt10: { name: "뽑기 초보", cls: "auto t-bx10", icon: "🎁" }, bxt30: { name: "돈 쓰는 맛", cls: "bxspend", icon: "💸" }, bxt50: { name: "뽑기왕", cls: "auto t-bx50", icon: "🎰" }, bxt100: { name: "화려한 콜렉터", cls: "auto t-bx100", icon: "💎" }, bxt500: { name: "나는 뽑는다 고로 존재한다", cls: "bx500", icon: "🎰" },   /* [변경 12-29] 50 · 100회는 밋밋하게 · [추가] 500회 칭호 */ bxleg1: { name: "전설의 첫 걸음", cls: "bxleg", icon: "🌟" }, bxsp1: { name: "특별한 존재", cls: "bxsp", icon: "🎀" }, bxemp: { name: "사황", cls: "bxemp", icon: "👑" }, bxgod: { name: "천외천", cls: "bxgod", icon: "✨" } };   // [추가 12-22] ✨ 신 등급을 뽑으면 「천외천」   // [추가 12-22] 👑 사황을 뽑으면   // [추가 12-17] 🎀 특별을 처음 뽑으면
  const BOX_TITLE_STEPS = [[10, "bxt10"], [30, "bxt30"], [50, "bxt50"], [100, "bxt100"], [500, "bxt500"]];
  function boxTitleCheck(force) {   // 뽑은 횟수 · 처음 전설에 맞춰 칭호를 줘요 (예전에 이미 많이 뽑은 학생도 받아요)
    if (!S.uid || !S.cid) return; const sh = ((S.shop || {})[S.uid]) || {}, have = (S.atitles || {})[S.uid] || {}, up = {};
    for (const [n, id] of BOX_TITLE_STEPS) if ((sh.boxN || 0) >= n && !have[id]) up[`atitles/${S.uid}/${id}`] = B.now();
    if (sh.legN && !have.bxleg1) up[`atitles/${S.uid}/bxleg1`] = B.now();
    if ((sh.spN || BOX_SPECIAL.some(d => (sh.own || {})[d.id])) && !have.bxsp1) up[`atitles/${S.uid}/bxsp1`] = B.now();
    if ((sh.empN || BOX_EMPEROR.some(d => (sh.own || {})[d.id])) && !have.bxemp) up[`atitles/${S.uid}/bxemp`] = B.now();
    if ((sh.godN || BOX_GOD.some(d => (sh.own || {})[d.id])) && !have.bxgod) up[`atitles/${S.uid}/bxgod`] = B.now();   // [추가 12-22] ✨ 천외천   // [추가 12-22] 👑 사황   // 예전에 이미 특별을 뽑은 학생도 받아요
    const ids = Object.keys(up).map(k => k.split("/").pop()).filter(id => !boxTitleCheck.sent.has(id)); if (!ids.length) return;
    ids.forEach(id => boxTitleCheck.sent.add(id));
    D.update("", Object.fromEntries(ids.map(id => [`atitles/${S.uid}/${id}`, B.now()]))).then(() => toast(e("🏷️ 새 칭호를 얻었어요: {0}", ids.map(id => BOX_TITLES[id].name).join(", ")), "good")).catch(() => ids.forEach(id => boxTitleCheck.sent.delete(id)));
  }
  boxTitleCheck.sent = new Set();
  // [추가 12-17] ⚡ 「빛보다 빠른 자」 — 쟌동원 (하드) 타임 어택 실시간 1등만 가져요. 저장하지 않고 랭킹에서 바로 계산 → 1등을 뺏기면 그 순간 사라지고 새 1등에게 넘어가요
  // [변경 12-17] 「빛보다 빠른 자」 → 「쟌동원 챔피언」(같은 칭호 · 이름만 바뀜) · 엽엽 빌리지 1등 「엽의 황제」 · 둘 다 1등이면 「내가 하늘 위에 서겠다」까지
  const TA_TITLES = { tafast: { name: "쟌동원 챔피언", cls: "tafast", icon: "⚡", track: "jandong_h" }, yeopemp: { name: "엽의 황제", cls: "yeopemp", icon: "👑", track: "snowday" }, heeking: { name: "희희의 제왕", cls: "heeking", icon: "☃️", track: "snowhee" }, jdeasy: { name: "쟌이 인정한 레이서", cls: "jdeasy", icon: "🌈", track: "jandong" }, girin: { name: "기린이 좋은 아이", cls: "girin", icon: "🦒", track: "snowday_h" }, skyking: { name: "내가 하늘 위에 서겠다", cls: "skyking", icon: "☀️" } };
  const TA_TITLE_DEF = TA_TITLES.tafast;
  function taKing(tid = "jandong_h") { try { const L = taBoard(tid); return L.length ? L[0][0] : null; } catch (_) { return null; } }
  function taLiveTitles(uid) {   // [변경 12-17] 지금 1등인 맵의 칭호 · 세 맵 모두 1등이면 나머지는 사라지고 「내가 하늘 위에 서겠다」 하나만 (하나라도 1등이 아니면 바로 사라져요)
    if (!uid) return []; const ids = ["tafast", "yeopemp", "heeking", "jdeasy", "girin"], out = ids.filter(id => taKing(TA_TITLES[id].track) === uid);
    return out.length === ids.length ? ["skyking"] : out;
  }
  function ownedTitles(uid) {
    const a = Object.keys((S.atitles || {})[uid] || {}).filter(k => !TA_TITLES[k]), t = Object.keys((S.tgrants || {})[uid] || {}).filter(k => TEACHER_TITLES[k]);
    const live = taLiveTitles(uid);
    return live.concat(t, a).filter(titleInfo);
  }
  function titleOf(uid) { const id = (S.utitle || {})[uid]; if (id && TA_TITLES[id] && !ownedTitles(uid).includes(id)) return taLiveTitles(uid)[0] || null; return id && ownedTitles(uid).includes(id) ? id : null; }   // [추가 12-17] ⏱ 타임 어택 칭호를 달아 뒀다면: 3관왕이 되면 「내가 하늘 위에 서겠다」로, 풀리면 남은 1등 칭호로 저절로 바뀌어요
  // [추가] ✨ 선생님 지급 칭호는 바깥에 「빛 고리 + 둘레를 도는 반짝이 + 터지는 별가루」를 한 겹 더 둘러요 (칭호 고유 무늬는 그대로)
  const TT_FX = new Set(["tafast", "yeopemp", "heeking", "jdeasy", "girin", "skyking", "dawn", "s1champ", "world", "lastflame", "star5", "taesan", "peak", "forgot", "lastcard", "firstdriver", "tornball", "bestplay", "shine2026", "rock", "gaga", "dev", "dodge", "chal", "whale", "starwish", "gold1", "bxspend", "bxking", "bxcol", "bxleg", "bxsp"]);
  function ttlHtml(t, extra = "", attr = "") {
    const c0 = t.cls.split(" ")[0], gg = c0 === "gaga" || c0 === "gagap";   // [추가] 가가볼의 황제: 금빛 글자 · 왕관 · 터지는 별 · 도는 공 4개
    const inner = c0 === "vs2own" ? `<i class="v2-rays" aria-hidden="true"></i><svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="v2g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7c2"/><stop offset=".5" stop-color="#f5c542"/><stop offset="1" stop-color="#b7791f"/></linearGradient></defs></svg><svg class="v2-lr l" viewBox="0 0 24 34" aria-hidden="true"><g fill="url(#v2g)" stroke="#8a5a00" stroke-width=".5"><path d="M18 33C9 28 5 19 7 6" fill="none" stroke="#b7791f" stroke-width="1.4"/><ellipse cx="7" cy="6" rx="2.2" ry="4" transform="rotate(-20 7 6)"/><ellipse cx="4" cy="12" rx="2.2" ry="4" transform="rotate(-50 4 12)"/><ellipse cx="10" cy="11" rx="2" ry="3.6" transform="rotate(25 10 11)"/><ellipse cx="4.5" cy="19" rx="2.2" ry="4" transform="rotate(-65 4.5 19)"/><ellipse cx="11" cy="18" rx="2" ry="3.6" transform="rotate(35 11 18)"/><ellipse cx="7.5" cy="26" rx="2.2" ry="4" transform="rotate(-75 7.5 26)"/><ellipse cx="14" cy="25" rx="2" ry="3.6" transform="rotate(45 14 25)"/></g></svg><b class="v2-tag" aria-hidden="true">SEASON 2 · ${({ plat: "PLATINUM", dia: "DIAMOND", mas: "MASTER", chl: "CHALLENGER", chp: "CHAMPION" })[t.v2t || "plat"]}</b><span class="v2-ic" aria-hidden="true">${({ plat: "🏆", dia: "💎", mas: "🔮", chl: "⚔️", chp: "👑" })[t.v2t || "plat"]}</span><span class="v2-tx">${esc(e(t.name))}</span><svg class="v2-lr r" viewBox="0 0 24 34" aria-hidden="true"><g fill="url(#v2g)" stroke="#8a5a00" stroke-width=".5"><path d="M18 33C9 28 5 19 7 6" fill="none" stroke="#b7791f" stroke-width="1.4"/><ellipse cx="7" cy="6" rx="2.2" ry="4" transform="rotate(-20 7 6)"/><ellipse cx="4" cy="12" rx="2.2" ry="4" transform="rotate(-50 4 12)"/><ellipse cx="10" cy="11" rx="2" ry="3.6" transform="rotate(25 10 11)"/><ellipse cx="4.5" cy="19" rx="2.2" ry="4" transform="rotate(-65 4.5 19)"/><ellipse cx="11" cy="18" rx="2" ry="3.6" transform="rotate(35 11 18)"/><ellipse cx="7.5" cy="26" rx="2.2" ry="4" transform="rotate(-75 7.5 26)"/><ellipse cx="14" cy="25" rx="2" ry="3.6" transform="rotate(45 14 25)"/></g></svg><i class="v2-shine" aria-hidden="true"></i><i class="v2-sp s1" aria-hidden="true">✦</i><i class="v2-sp s2" aria-hidden="true">✧</i><i class="v2-sp s3" aria-hidden="true">✦</i><i class="v2-sp s4" aria-hidden="true">✶</i>`
      : c0 === "bevic" ? `<i class="bv-aura" aria-hidden="true"></i><svg class="bv-wing l" viewBox="0 0 40 28" aria-hidden="true"><defs><linearGradient id="bvw" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e0f2fe"/><stop offset="1" stop-color="#93c5fd"/></linearGradient></defs><path fill="url(#bvw)" stroke="#3b82f6" stroke-width=".7" d="M40 16C32 6 18 1 2 2c6 3 9 5 11 7-5 0-9 1-12 3 6 1 10 3 12 5-4 1-7 3-9 5 9 0 18-1 26-4 4-1 7-1 10-2z"/><path d="M38 15C28 10 18 8 8 8M37 17C28 15 20 15 12 16M35 19c-7 1-14 2-20 3" stroke="#60a5fa" stroke-width=".7" fill="none" opacity=".9"/></svg>`
        + `<span class="bv-ic" aria-hidden="true">🏆</span><span class="bv-tx">${esc(t.name)}</span>`
        + `<svg class="bv-wing r" viewBox="0 0 40 28" aria-hidden="true"><g transform="translate(40 0) scale(-1 1)"><path fill="url(#bvw)" stroke="#3b82f6" stroke-width=".7" d="M40 16C32 6 18 1 2 2c6 3 9 5 11 7-5 0-9 1-12 3 6 1 10 3 12 5-4 1-7 3-9 5 9 0 18-1 26-4 4-1 7-1 10-2z"/><path d="M38 15C28 10 18 8 8 8M37 17C28 15 20 15 12 16M35 19c-7 1-14 2-20 3" stroke="#60a5fa" stroke-width=".7" fill="none" opacity=".9"/></g></svg>`
        + `<i class="bv-shine" aria-hidden="true"></i><i class="bv-sp s1" aria-hidden="true">✦</i><i class="bv-sp s2" aria-hidden="true">✧</i><i class="bv-sp s3" aria-hidden="true">✦</i>`
      : c0 === "skyking" ? `<i class="sk-sky" aria-hidden="true"></i><i class="sk-rays" aria-hidden="true"></i><i class="sk-cloud c1" aria-hidden="true"></i><i class="sk-cloud c2" aria-hidden="true"></i><i class="sk-pillar" aria-hidden="true"></i>`
        + `<svg class="sk-wing l" viewBox="0 0 40 28" aria-hidden="true"><defs><linearGradient id="skw" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbea"/><stop offset=".5" stop-color="#fde68a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs><path fill="url(#skw)" stroke="#b45309" stroke-width=".6" d="M40 16C32 6 18 1 2 2c6 3 9 5 11 7-5 0-9 1-12 3 6 1 10 3 12 5-4 1-7 3-9 5 9 0 18-1 26-4 4-1 7-1 10-2z"/><path d="M38 15C28 10 18 8 8 8M37 17C28 15 20 15 12 16M35 19c-7 1-14 2-20 3" stroke="#fff" stroke-width=".8" fill="none" opacity=".8"/></svg>`
        + `<span class="sk-crown" aria-hidden="true">👑</span><span class="sk-tx">${esc(e(t.name))}</span>`
        + `<svg class="sk-wing r" viewBox="0 0 40 28" aria-hidden="true"><g transform="translate(40 0) scale(-1 1)"><path fill="url(#skw)" stroke="#b45309" stroke-width=".6" d="M40 16C32 6 18 1 2 2c6 3 9 5 11 7-5 0-9 1-12 3 6 1 10 3 12 5-4 1-7 3-9 5 9 0 18-1 26-4 4-1 7-1 10-2z"/><path d="M38 15C28 10 18 8 8 8M37 17C28 15 20 15 12 16M35 19c-7 1-14 2-20 3" stroke="#fff" stroke-width=".8" fill="none" opacity=".8"/></g></svg>`
        + `<i class="sk-glint" aria-hidden="true"></i><i class="sk-sp s1" aria-hidden="true">✦</i><i class="sk-sp s2" aria-hidden="true">✧</i><i class="sk-sp s3" aria-hidden="true">✦</i><i class="sk-sp s4" aria-hidden="true">✶</i><i class="sk-sp s5" aria-hidden="true">✦</i><b class="sk-tag" aria-hidden="true">★ 5관왕 ★</b>`
      : c0 === "girin" ? `<i class="gr-bg" aria-hidden="true"></i><i class="gr-spots" aria-hidden="true"></i><span class="gr-ic" aria-hidden="true">🦒</span><span class="gr-tx">${esc(e(t.name))}</span><i class="gr-ht h1" aria-hidden="true">♥</i><i class="gr-ht h2" aria-hidden="true">♥</i><i class="gr-ht h3" aria-hidden="true">♥</i><b class="tf-live" aria-hidden="true">LIVE 1위</b>`
      : c0 === "jdeasy" ? `<i class="jd-bg" aria-hidden="true"></i><i class="jd-conf" aria-hidden="true"></i><span class="jd-ic" aria-hidden="true">🌈</span><span class="jd-tx">${esc(e(t.name))}<b class="jd-q">!</b></span><i class="jd-sw s1" aria-hidden="true">💦</i><b class="tf-live" aria-hidden="true">LIVE 1위</b>`
      : c0 === "heeking" ? `<i class="hk-sky" aria-hidden="true"></i><i class="hk-aur" aria-hidden="true"></i><i class="hk-snow" aria-hidden="true"></i><i class="hk-fl f1" aria-hidden="true">❄</i><i class="hk-fl f2" aria-hidden="true">❅</i><span class="hk-ic" aria-hidden="true">☃️</span><span class="hk-tx">${esc(e(t.name))}</span><b class="tf-live" aria-hidden="true">LIVE 1위</b>`
      : c0 === "yeopemp" ? `<i class="ye-bg" aria-hidden="true"></i><i class="ye-snow" aria-hidden="true"></i><i class="ye-leaf l1" aria-hidden="true">🍃</i><i class="ye-leaf l2" aria-hidden="true">🍃</i><span class="ye-ic" aria-hidden="true">👑</span><span class="ye-tx">${esc(e(t.name))}</span><b class="tf-live" aria-hidden="true">LIVE 1위</b>`
      : c0 === "bxemp" || c0 === "bxgod" ? `<i class="em-glow" aria-hidden="true"></i><i class="em-rb l" aria-hidden="true"></i><i class="em-rb r" aria-hidden="true"></i><i class="em-wing l" aria-hidden="true"></i><i class="em-wing r" aria-hidden="true"></i><i class="em-crown" aria-hidden="true"></i><span class="em-plq"><span class="em-tx">${esc(e(t.name))}</span></span><i class="em-gem" aria-hidden="true"></i><i class="em-sp" aria-hidden="true"></i>`   // [변경 12-22] 👑 사황 칭호: 왕관 · 금빛 명판 · 하얀 불꽃 날개 · 붉은 리본
      : c0 === "tafast" ? `<i class="tf-warp" aria-hidden="true"></i><i class="tf-flash" aria-hidden="true"></i><span class="tf-ic" aria-hidden="true">⚡</span><span class="tf-tx">${esc(e(t.name))}</span><b class="tf-live" aria-hidden="true">LIVE 1위</b>` : c0 === "bx500" ? `<i class="b5-clip" aria-hidden="true"><i class="b5-ring"></i><i class="b5-bg"></i><i class="b5-sweep"></i></i><span class="b5-cap" aria-hidden="true"><i class="b5-top"></i><i class="b5-bot"></i><i class="b5-burst"></i><i class="b5-star">★</i></span><span class="b5-tx">${esc(e(t.name))}</span><i class="b5-crown" aria-hidden="true">👑</i>${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<i class="b5-cf b5-c${i}" aria-hidden="true"></i>`).join("")}`   /* [변경 12-29] 🎰 500회: 무지개 금빛 테두리 · 터지는 뽑기 캡슐 · 왕관 · 색종이 */
      : ["bxspend", "bxking", "bxcol", "bxleg", "bxsp"].includes(c0) ? `<i class="bx-bg" aria-hidden="true"></i><i class="bx-fx" aria-hidden="true"></i><span class="bx-ic" aria-hidden="true">${t.icon}</span><span class="bx-tx">${esc(e(t.name))}</span><i class="bx-tw bx-t1" aria-hidden="true">✦</i><i class="bx-tw bx-t2" aria-hidden="true">✧</i><i class="bx-tw bx-t3" aria-hidden="true">✦</i>` : c0 === "gold1" ? `<i class="g1-stage" aria-hidden="true"></i><i class="g1-spot g1-s1" aria-hidden="true"></i><i class="g1-spot g1-s2" aria-hidden="true"></i><i class="g1-conf" aria-hidden="true"></i><svg class="g1-ic" viewBox="0 0 32 36" aria-hidden="true"><defs><linearGradient id="g1g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7cc"/><stop offset=".35" stop-color="#fcd34d"/><stop offset=".7" stop-color="#d97706"/><stop offset="1" stop-color="#fde68a"/></linearGradient></defs><path d="M8 3h16v7a8 8 0 0 1-16 0z" fill="url(#g1g)" stroke="#7c2d12" stroke-width="1"/><path d="M8 5H3.5a4.5 4.5 0 0 0 5 6M24 5h4.5a4.5 4.5 0 0 1-5 6" fill="none" stroke="url(#g1g)" stroke-width="2.2"/><rect x="14" y="17" width="4" height="6" fill="url(#g1g)"/><rect x="9" y="23" width="14" height="4" rx="1" fill="url(#g1g)" stroke="#7c2d12" stroke-width=".8"/><rect x="6" y="27" width="20" height="7" rx="1.5" fill="#3b0a0a" stroke="url(#g1g)" stroke-width="1.2"/><text x="16" y="33" text-anchor="middle" font-size="6" font-weight="900" fill="#fde68a" font-family="sans-serif">1st</text><path d="M16 5.5l1.3 2.6 2.8.4-2 2 .5 2.8-2.6-1.4-2.6 1.4.5-2.8-2-2 2.8-.4z" fill="#fff" opacity=".95"/></svg><span class="g1-tx"><b class="g1-1st">1st</b> ${esc(e("금손 어워즈 수상자"))}</span><i class="g1-shine" aria-hidden="true"></i><i class="g1-fl g1-f1" aria-hidden="true">✦</i><i class="g1-fl g1-f2" aria-hidden="true">✧</i><i class="g1-fl g1-f3" aria-hidden="true">✦</i><i class="g1-fl g1-f4" aria-hidden="true">✶</i>` : c0 === "starwish" ? `<i class="sw-sky" aria-hidden="true"></i><i class="sw-dust" aria-hidden="true"></i><i class="sw-ic" aria-hidden="true"><i class="sw-tail"></i><b>★</b></i><span class="sw-tx">${esc(e(t.name))}</span><i class="sw-tw sw-t1" aria-hidden="true">✦</i><i class="sw-tw sw-t2" aria-hidden="true">✧</i><i class="sw-tw sw-t3" aria-hidden="true">✦</i>` : c0 === "whale" ? `<i class="wh-neb" aria-hidden="true"></i><i class="wh-stars" aria-hidden="true"></i><svg class="wh-ic" viewBox="0 0 64 28" aria-hidden="true"><defs><linearGradient id="whg" x1="0" x2="1"><stop offset="0" stop-color="#e0fdff"/><stop offset=".45" stop-color="#67e8f9"/><stop offset="1" stop-color="#3b82f6"/></linearGradient></defs><path fill="url(#whg)" d="M2 14C6 8 18 6 30 8c10 1.5 18 3 24 1l6-5c1-.5 2 .5 1.5 1.5L58 10l5 2c.5 1-.5 1.8-1.5 1.3L56 12.5C50 16 40 19 28 19l-6 6c-1 1-2.5.5-2-.7L22 19C12 19 4 18 2 14z"/><path d="M6 15.5c8 1.6 18 1.6 26 0" stroke="#0b3b5c" stroke-width="1" fill="none" opacity=".5"/><circle cx="8" cy="12.3" r=".9" fill="#0b2a4a"/><g fill="#fff"><circle cx="34" cy="5" r=".8"/><circle cx="40" cy="3" r=".6"/><circle cx="46" cy="6" r=".7"/><circle cx="28" cy="3.5" r=".5"/><circle cx="52" cy="3" r=".6"/></g></svg><span class="wh-tx">${esc(e(t.name))}</span>` : c0 === "chal" ? `<i class="ch-sh" aria-hidden="true"></i><i class="ch-ic" aria-hidden="true"><b>⚔️</b></i><span class="ch-tx">${esc(e(t.name))}</span><i class="ch-1st" aria-hidden="true">1ST</i>` : c0 === "dodge" ? `<i class="dg-ball" aria-hidden="true"></i>${esc(e(t.name))}` : c0 === "dev" ? `<i class="dv-ic">&lt;/&gt;</i>${esc(e(t.name))}<i class="dv-caret" aria-hidden="true"></i>` : gg ? `<i class="gg-ic">${t.icon}</i> <b class="gg-t" data-t="${esc(e(t.name))}">${esc(e(t.name))}</b><i class="gg-spark" aria-hidden="true"></i>` : `${t.icon ? t.icon + " " : ""}${esc(e(t.name))}`;
    const chip = `<span class="ttl ttl-${c0} ${t.cls.includes("t-") ? t.cls.split(" ")[1] : ""} ${extra}"${attr}>${inner}</span>`;
    return TT_FX.has(c0) ? `<span class="tt-fxw tfx-${c0}"><i class="tt-ring" aria-hidden="true"></i><i class="tt-dust" aria-hidden="true"></i>${gg ? `<i class="gg-wave" aria-hidden="true"></i><i class="gg-wave w2" aria-hidden="true"></i>` : ""}${chip}<i class="tt-orb" aria-hidden="true"></i><i class="tt-orb o2" aria-hidden="true"></i>${gg ? `<i class="tt-orb o3" aria-hidden="true"></i><i class="tt-orb o4" aria-hidden="true"></i>` : ""}</span>` : chip;
  }
  function titleBadge(uid, size = "") {
    const id = titleOf(uid), t = titleInfo(id); if (!t) return "";
    const sk = streakBadge(uid), th = ttlHtml(t, size, ` title="${esc(e("칭호"))}"`); return sk ? `<span class="ttl-row">${th}${sk}</span>` : th;   // [변경 12-14] 칭호가 있으면 연승은 칭호 옆에
  }
  const titleChecked = new Set();
  function checkAutoTitles() {   // 이 게임 기록으로 새로 얻은 칭호가 있으면 저장 (본인만)
    const me = S.users[S.uid], g = game(); if (!me || !TITLE_GAMES[g]) return;
    const have = (S.atitles || {})[S.uid] || {}, up = {};
    for (const [r, , , ok] of AUTO_TITLE_RULES) { const id = `${g}_${r}`; if (!have[id] && !titleChecked.has(id) && ok(me, S.uid)) { titleChecked.add(id); up[`atitles/${S.uid}/${id}`] = B.now(); } }
    if (Object.keys(up).length) D.update("", up).then(() => { const ids = Object.keys(up).map(k => k.split("/").pop()); toast(e("새 칭호를 얻었어요: {0}", ids.map(i => titleInfo(i).name).join(", ")), "good"); }).catch(() => {});
  }
  async function setTitle(id) {
    try { await D.update("", { [`utitle/${S.uid}`]: id || null }); toast(id ? e("칭호를 달았어요 ✨") : e("칭호를 뗐어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); }
  }

  // ===== [추가] 점수 변화 이유 (오버워치 '경기 결과 보정'처럼) =====
  function whyHtml(g, uid, d) {
    if (d && g && g.mode === "airank") return `<div class="muted" style="font-size:.85em;margin-top:4px">${d.left ? "🚪 " + esc(d.note) : `🤖 ${esc(e("AI {0} · {1}명 중 {2}등 · 티어가 높을수록 얻는 점수는 적고 잃는 점수는 커요", AI_NAMES[g.aiLevel || "normal"] || "", d.n, d.place))}${d.placement ? " · " + esc(e("배치고사")) : ""}`}</div>`;
    if (!d || !g || g.mode !== "rank") return "";
    const tags = [], res = g.result || {};
    const isAi = [g.black, g.white].some(isAiUidAny);
    if (d.place && d.n) tags.push(["👥", e("{0}명 중 {1}등 — 모든 상대와 1:1로 비교한 평균", d.n, d.place), ""]);
    if (isAi && !d.place) tags.push(["🤖", e("AI 랭크전 — 티어와 난이도에 따라 정해진 점수"), ""]);
    const dt = d.detail;
    if (dt && d.counted) {
      const won = d.place ? d.delta > 0 : res.winner === uid;
      tags.push(["⚔️", e("기본 점수 {0}점 (짧게 끝난 경기일수록 커요)", dt.B), ""]);
      const C = dt.C || 0;
      if (C > 0) tags.push(won ? ["⬆️", e("나보다 높은 상대를 이겼어요 +{0}", C), "up"] : ["😮", e("나보다 낮은 상대에게 져서 {0}점 더 잃었어요", C), "down"]);
      else if (C < 0) tags.push(won ? ["⬇️", e("나보다 낮은 상대라 {0}점 덜 받아요", -C), "down"] : ["🙏", e("나보다 높은 상대에게 져서 {0}점 덜 잃었어요", -C), "up"]);
      else tags.push(["⚖️", e("비슷한 실력의 상대 — 보정 없음"), ""]);
      if (dt.mult && dt.mult !== 1) tags.push(["✖️", d.placement ? e("배치고사 배율 ×{0}", dt.mult) : g.matchType === "select" ? e("1:1 선택 매치 배율 ×{0}", dt.mult) : e("매치 배율 ×{0}", dt.mult), dt.mult > 1 ? "up" : "down"]);
      if (d.placement) tags.push(["📝", e("배치고사 경기"), ""]);
    }
    if (d.counted && d.note) tags.push(["ℹ️", d.note, ""]);
    const pm = d.promo;
    if (pm && pm.state === "shield") tags.push(["🛡️", e("강등 방어전 시작 — 점수가 이 단계 최저점에서 멈췄어요"), "up"]);
    if (pm && pm.state === "start") tags.push(["🔥", e("승급전 시작 — 점수가 다음 티어 바로 아래에서 멈췄어요"), ""]);
    if (pm && pm.state === "weak") tags.push(["🚫", e("다이아·마스터 승급전은 플래티넘 이상 상대와만 인정돼요"), "down"]);
    if (pm && (pm.state === "on" || pm.state === "draw")) tags.push(["🔥", e("승급전 중에는 점수가 바뀌지 않아요"), ""]);
    if (pm && (pm.state === "pass" || pm.state === "fail")) tags.push(["🔥", pm.state === "pass" ? e("승급전 통과 — 새 티어 시작 점수로 올라가요") : e("승급전 실패 — 정해진 만큼 점수가 내려가요"), pm.state === "pass" ? "up" : "down"]);
    if (pm && pm.state === "skip") tags.push(["⏩", e("강등됐던 티어라 승급전 없이 바로 복귀했어요"), "up"]);
    if (pm && pm.state === "demoted") tags.push(["📉", e("강등 방어전에서 져서 한 단계 내려갔어요"), "down"]);
    if (!pm && dt && d.counted && d.delta > 0 && d.delta < Math.round(Math.max(5, (dt.B || 0) + (dt.C || 0)) * (dt.mult || 1)) - 1 && R.tierOf(S.users[uid] ? S.users[uid].score : 0).id === "diamond") tags.push(["💎", e("다이아는 한 판에 한 단계씩만 올라가요"), ""]);
    if (!tags.length) return "";
    return `<div class="why-box"><b>${e("점수가 이렇게 바뀌었어요")}</b><ul>${tags.map(([i, t, c]) => `<li class="${c}"><span>${i}</span>${esc(t)}</li>`).join("")}</ul></div>`;
  }
  function isAiUidAny(u) { return String(u || "").startsWith("ai:"); }

  // [변경] 승리의 바둑돌: 선생님이 지급한 학생만 (오목·알까기, 상대 화면에도 보여요)
  function vsGranted(uid) { return !!(S.vsgrants || {})[uid]; }
  const xmGranted = uid => !!(S.xmgrants || {})[uid] || boxOwn(uid, "bx_xmas"), kmGranted = uid => true;   // [변경 12-15] ⛄ 엽엽 빌리지: 모든 학생에게 기본 지급   // [추가 12-14] 선생님 지급
  function vs2Granted(uid) { return !!(S.vs2grants || {})[uid]; }   // [추가] 시즌 2 승리의 바둑돌
  function s0Granted(uid) { return !!(S.s0grants || {})[uid]; }
  function presGranted(uid) { return !!(S.pgrants || {})[uid]; }   // [추가] ❄️ 전교회장 에디션 알까기 판 (선생님 지급)   // 시즌 0 한정판: 선생님이 준 학생만 (자동 지급 없음)
  function vGranted(uid, kind) { const v = (S.vgrants || {})[uid]; return !!(v && v[kind || game()]); }   // 선생님이 직접 준 승리의 스킨
  function hasVictory(uid) { return vGranted(uid) || victorySeasons(uid).length > 0; }   // [변경 12-21] 시즌 종료 때 플래티넘 이상(카트 🌈 무지개 장갑 이상)이었거나 선생님이 준 경우만
  // ===== [변경 12-21] 🏆 칭호 「시즌 2 (게임) 승리의 스킨 보유자」: 그 게임의 승리의 스킨을 가진 학생 모두 (atitles/<학생>/vs2_<게임>)
  //  (잠깐 있었던 「플래티넘이 되면 바로 승리의 스킨」 vauto 는 없앴어요 — 남아 있으면 거둬들여요)
  const VS2_SEASON = 2;
  // [변경 12-21] 「시즌 2 (게임) 승리의 스킨 보유자」: 시즌 2를 종료할 때(오늘 이후 끝난 시즌) 승리의 스킨 티어였던 학생만 · 그 티어에 따라 모양이 달라요
  //  기존에 있던 보유자 칭호(티어 없는 것 · 선생님 지급 · 시즌 1 기록으로 받은 것)는 모두 거둬들여요
  const VS2_FROM = Date.UTC(2026, 11, 21, 2, 0), V2KEY = { platinum: "plat", diamond: "dia", master: "mas", challenger: "chl", champion: "chp" };
  function vs2Tier(uid, kind) {
    let best = -1;
    for (const se of Object.values(S.seasons || {})) {
      if (!se || !(se.endedAt >= VS2_FROM)) continue;
      const id = se.champion === uid ? "champion" : se.tiers && se.tiers[uid];
      if (id && vicOk(id, kind)) best = Math.max(best, VICTORY_TIERS.indexOf(id));
    }
    return best >= 0 ? V2KEY[VICTORY_TIERS[best]] : null;
  }
  function vAutoCheck() {
    const kind = game(); if (!S.cid || !TITLE_GAMES[kind] || !S.vautoOk || !S.atitles) return;
    if (S.seasonsG !== kind || !S.vgrantsOk) return;   // 시즌 기록을 다 불러온 뒤에만 판단해요 (잘못 거둬들이지 않게)
    const us = S.isMaster ? Object.keys(S.users || {}) : S.uid ? [S.uid] : [], up = {};
    for (const u of Object.keys(S.vauto || {})) if ((S.isMaster || u === S.uid) && (S.vauto[u] || {})[kind]) up[`vauto/${u}/${kind}`] = null;   // 잠깐 있었던 「바로 승리의 스킨」 기록 정리
    for (const u of us) {
      const t = vs2Tier(u, kind), want = t ? `vs2_${kind}_${t}` : null, have = Object.keys(S.atitles[u] || {}).filter(k => k === `vs2_${kind}` || k.startsWith(`vs2_${kind}_`));
      for (const k of have) if (k !== want) up[`atitles/${u}/${k}`] = null;
      if (want && !have.includes(want)) up[`atitles/${u}/${want}`] = B.now();
    }
    const sk = k => k + (up[k] ? "+" : "-"), ks = Object.keys(up).filter(k => !vAutoCheck.sent.has(sk(k))); if (!ks.length) return; ks.forEach(k => { vAutoCheck.sent.delete(k + (up[k] ? "-" : "+")); vAutoCheck.sent.add(sk(k)); });
    D.update("", Object.fromEntries(ks.map(k => [k, up[k]]))).then(() => { if (!S.isMaster && ks.some(k => k.startsWith(`atitles/${S.uid}/vs2_`) && up[k])) toast(e("🏷️ 새 칭호: 시즌 {0} {1} 승리의 스킨 보유자", VS2_SEASON, TITLE_GAMES[kind]), "good"); }).catch(() => ks.forEach(k => vAutoCheck.sent.delete(sk(k))));
  }
  vAutoCheck.sent = new Set();
  function myVskin(g) {
    if (!g || S.spectate || !S.uid || !myColor(g)) return null;
    const u = S.users[S.uid]; if (!u || !u.vskin) return null;
    if (u.vskin === "xmas" || u.vskin === "face") return null;   // 바둑알 스킨 (판은 그대로)
    if (u.vskin === "s0") return s0Granted(S.uid) ? "s0" : null;
    if (u.vskin === "pres") return presGranted(S.uid) && game() === "alkkagi" ? "pres" : null;
    if (u.vskin === "stone") return vsGranted(S.uid) ? "stone" : null;
    if (u.vskin === "stone2") return vs2Granted(S.uid) ? "stone2" : null;
    return hasVictory(S.uid) ? u.vskin : null;
  }
  function drawVictoryPreview(cv, kind, v) {
    const ctx = cv.getContext("2d"), W = cv.width, SK = window.StoneSkin; if (!SK) return;
    ctx.clearRect(0, 0, W, W);
    if (v === "pres") {   // 전교회장 에디션 미리보기
      SK.presBoardBg(ctx, 0, 0, W, W); ctx.strokeStyle = "rgba(30,64,175,.42)"; ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) { const t = W * .12 + i * W * .76 / 6; ctx.beginPath(); ctx.moveTo(W * .12, t); ctx.lineTo(W * .88, t); ctx.stroke(); ctx.beginPath(); ctx.moveTo(t, W * .12); ctx.lineTo(t, W * .88); ctx.stroke(); }
      return;
    }
    if (v === "s0") {   // 시즌 0 한정판 미리보기
      const T = SK.theme("s0");
      if (kind === "draw") {
        SK.s0BoardBg(ctx, 0, 0, W, W); ctx.fillStyle = "#fffdf6"; ctx.fillRect(14, 14, W - 28, W - 28);
        ctx.strokeStyle = "#1b2a8a"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(W * .25, W * .65); ctx.quadraticCurveTo(W * .45, W * .25, W * .72, W * .5); ctx.stroke();
      } else {
        SK.s0BoardBg(ctx, 0, 0, W, W); ctx.strokeStyle = T.line; ctx.lineWidth = 1;
        for (let i = 1; i < 6; i++) { const q = i * W / 6; ctx.beginPath(); ctx.moveTo(q, 0); ctx.lineTo(q, W); ctx.moveTo(0, q); ctx.lineTo(W, q); ctx.stroke(); }
      }
      return;
    }
    const plain = (cx, cy, r, col) => { const g = ctx.createRadialGradient(cx - r * .3, cy - r * .3, r * .08, cx, cy, r);
      if (col === 1) { g.addColorStop(0, "#626268"); g.addColorStop(.55, "#19191c"); g.addColorStop(1, "#050507"); } else { g.addColorStop(0, "#fff"); g.addColorStop(.65, "#ece9e2"); g.addColorStop(1, "#bab5aa"); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); };
    const wood = () => { const g = ctx.createLinearGradient(0, 0, W, W); g.addColorStop(0, "#e5bd78"); g.addColorStop(1, "#c69546"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, W); };
    const grid = col => { ctx.strokeStyle = col; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { const p = i * W / 6; ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, W); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke(); } };
    if (kind === "omok" || kind === "alkkagi") {
      if (v === "board") { SK.victoryBoardBg(ctx, 0, 0, W, W); grid(SK.VICTORY.line); plain(W * .33, W * .5, W * .14, 1); plain(W * .67, W * .5, W * .14, 2); }
      else { wood(); grid("rgba(42,26,8,.5)");
        if (v === "stone") { SK.victoryStone(ctx, W * .33, W * .5, W * .17, 1); SK.victoryStone(ctx, W * .67, W * .5, W * .17, 2); }
        else if (v === "stone2") { SK.victory2Stone(ctx, W * .33, W * .5, W * .17, 1); SK.victory2Stone(ctx, W * .67, W * .5, W * .17, 2); }
        else if (v === "xmas") { SK.draw(ctx, W * .3, W * .53, W * .17, 1, v); SK.draw(ctx, W * .7, W * .53, W * .17, 2, v); }
        else { plain(W * .33, W * .5, W * .17, 1); plain(W * .67, W * .5, W * .17, 2); } }
    } else if (kind === "kart") {   // [추가] 카트: 트랙 미리보기 (승리의 트랙 = 밤)
      if (window.KartBoardView) { cv._kt && cv._kt.destroy(); cv._kt = new window.KartBoardView(cv, { mini: true }); cv._kt.set({ mini: true }); if (v === "board") { ctx.fillStyle = "rgba(15,20,70,.55)"; ctx.fillRect(0, 0, W, W); ctx.fillStyle = "#ffd84d"; for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc((i * 53) % W, (i * 31) % (W * .4), 1.4, 0, 7); ctx.fill(); } } }
    } else if (kind === "baseball") {   // [추가] 야구: 구장 미리보기
      if (window.BaseballBoardView) { cv._bb && cv._bb.destroy(); cv._bb = new window.BaseballBoardView(cv, { mini: true }); cv._bb.set({ mini: true, theme: v === "board" ? "victory" : v === "s0" ? "s0" : null }); }
    } else if (kind === "draw") {
      ctx.fillStyle = v === "board" ? "#6a6fd2" : "#c9b48a"; ctx.fillRect(0, 0, W, W);
      if (v === "board") { ctx.strokeStyle = SK.goldGrad(ctx, 0, 0, W, W); ctx.lineWidth = 5; ctx.strokeRect(6, 6, W - 12, W - 12); }
      ctx.fillStyle = "#fffdf6"; ctx.fillRect(12, 12, W - 24, W - 24);
      ctx.strokeStyle = v === "board" ? "#5a4db3" : "#6d4c1d"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(W * .25, W * .65); ctx.quadraticCurveTo(W * .45, W * .25, W * .72, W * .5); ctx.stroke();
      if (v === "board") { ctx.fillStyle = "#ffc928"; [[16, 16], [W - 16, 16], [16, W - 16], [W - 16, W - 16]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }); }
    }
  }
  // ===== [추가] 시즌 종료 「지난 시즌 반영」: 점수를 시작 점수 쪽으로 절반만 당기고, 배치고사 상한을 지난 티어 바로 아래까지 열어 줘요 =====
  //  예) 시작 1000점 · 지난 시즌 1250(마스터) → 1125점에서 배치고사 시작, 잘하면 다이아 I 끝(1249)까지
  //      지난 시즌 950(실버) → 975점에서 시작 / 배치고사를 안 끝낸 학생은 시작 점수 그대로
  function softSeed(uid) {
    const u = S.users[uid] || {}, start = Number(settings().startScore) || R.START_SCORE;
    if ((u.placed || 0) < R.PLACEMENT_GAMES) return { score: start, pcap: null };
    const sc = u.score ?? start, ti = R.tierIndex(sc);
    const score = Math.round(start + Math.max(-100, Math.min(400, sc - start)) * 0.5);
    const pcap = ti >= R.TIERS.findIndex(t => t.id === "diamond") ? R.TIERS[ti].min - 1 : null;
    return { score, pcap };
  }
  // ===== [추가] ⚾ 선수 꾸미기 창 =====
  function bbDrawPreview(cv, k) {
    if (!cv || !BB()) return;
    const ctx = cv.getContext("2d"), W = cv.width;
    ctx.clearRect(0, 0, W, W);
    const g = ctx.createLinearGradient(0, 0, 0, W); g.addColorStop(0, "#bfe7ff"); g.addColorStop(.55, "#e0f4ff"); g.addColorStop(.56, "#46b357"); g.addColorStop(1, "#2a8a3b");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, W);
    window.SportFigure.draw(ctx, W * .5, W * .95, W * .0078, { kit: k, sport: "bb", pose: window.SportFigure.batPose(0), helmet: true, look: .6, flip: k && k.bat === "L" });
    if (k) { ctx.save(); ctx.font = `800 ${Math.round(W * .07)}px system-ui, sans-serif`; ctx.textAlign = k.bat === "L" ? "right" : "left"; ctx.fillStyle = "rgba(15,23,42,.75)"; ctx.fillText(k.bat === "L" ? "좌타" : "우타", k.bat === "L" ? W * .95 : W * .05, W * .1); ctx.restore(); }
  }
  function openBbKit() {
    const BBm = BB(), cur = Object.assign({}, (S.bbkit || {})[S.uid] || {});
    const k0 = BBm.kitOf(cur, 1), canGold = !!(S.bbgold || {})[S.uid], canMound = bbMoundOk(S.uid), path = "bbkit";
    const st = { name: k0.name, team: k0.team, num: k0.num, cap: k0.cap, top: k0.top, pants: k0.pants, gold: !!(cur.gold && canGold), mound: !!(cur.mound && canMound), bat: k0.bat === "L" ? "L" : "R", ars: bbArs(S.uid) };
    const mcnt = (S.bbm || {})[S.uid] || {}, lvTxt = t => { const B0 = BB(), n = mcnt[t] || 0, lv = B0.lvOf(n), nx = B0.LV_AT[lv]; return `Lv${lv}` + (nx != null ? ` · ${n}/${nx}` : " · MAX"); };
    const sw = (part) => `<div class="bb-sw" data-part="${part}">${BBm.COLORS.map(c => `<button type="button" class="bb-c" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join("")}</div>`;
    const m = modal(`<h3>⚾ ${e("내 야구 선수 꾸미기")}</h3>
      <div class="bb-kit">
        <canvas id="bb-kit-cv" data-sport="bb" width="220" height="220"></canvas>
        <div class="bb-kit-f">
          <label>${e("선수 이름")} <small class="muted">${e("(8자까지 · 경기 화면 이름표에 보여요)")}</small><input id="bb-name" maxlength="8" placeholder="${esc(nameOf(S.uid))}" value="${esc(st.name)}"></label>
          <label>${e("팀 이름")} <small class="muted">${e("(8자까지 · 전광판에 보여요. 비우면 선수 이름이 나와요)")}</small><input id="bb-team" maxlength="8" placeholder="${esc(e("예: 3반 타이거즈"))}" value="${esc(st.team)}"></label>
          <label>${e("등번호")} <small class="muted">(0~99)</small><input id="bb-num" type="number" min="0" max="99" inputmode="numeric" value="${st.num}"></label>
          ${`<div class="bb-part"><b>🧢 ${e("모자")}</b>${sw("cap")}</div>
          <div class="bb-part"><b>👕 ${e("상의")}</b>${sw("top")}</div>
          <div class="bb-part"><b>👖 ${e("바지")}</b>${sw("pants")}</div>
          <div class="bb-part"><b>⚾ ${e("내 구종")}</b> <small class="muted">${e("직구 + 3개를 골라요 · 많이 던질수록 숙련도가 올라 더 위력적이에요")}</small>
            <div class="bb-ars"><span class="bb-pi fixed">🔥 ${e("직구")} <i>${lvTxt("fb")}</i></span>${BB().EXTRA.map(t => bbPiOpen(t) ? `<button type="button" class="bb-pi" data-pi="${t}">${BB().P[t].icon} ${esc(BB().P[t].name)} <i>${lvTxt(t)}</i><small>${esc(BB().P[t].desc)}</small></button>`
              : `<button type="button" class="bb-pi locked" disabled>🔒 ${esc(BB().P[t].name)} <i>${e("{0}판 하면 열려요", BB().UNLOCK[t])}</i><small>${e("지금 {0}판", bbGamesN())}</small></button>`).join("")}</div>
            <small class="muted" id="bb-ars-n"></small></div>
          <div class="bb-part"><b>🏏 ${e("타석")}</b><div class="seg" id="bb-bat"><button type="button" data-bat="R">${e("우타 (오른손)")}</button><button type="button" data-bat="L">${e("좌타 (왼손)")}</button></div><small class="muted" style="display:block;margin-top:2px">${e("경기에서 서는 타석과 공이 날아가는 방향이 바뀌어요")}</small></div>`}
          ${canGold ? `<label class="bb-gold"><input type="checkbox" id="bb-gold" ${st.gold ? "checked" : ""}> 🏆 ${e("황금 유니폼 입기 (선생님이 주신 특별 유니폼)")}</label>` : ""}
          ${canMound ? `<label class="bb-gold bb-mound"><input type="checkbox" id="bb-mound" ${st.mound ? "checked" : ""}> 👑 ${e("「마운드 가장 높은 곳에 선 자」 입기 (제1회 야구 토너먼트 우승)")}</label>` : ""}
        </div>
      </div>
      <p class="muted" style="font-size:.85em;margin:8px 0 0">${e("친구들이 보기에 좋은 이름을 써 주세요. 선생님이 선수·팀 이름을 지울 수 있어요.")}</p>
      <div class="foot"><button type="button" class="btn ghost" data-close>${e("취소")}</button><button type="button" class="btn primary" id="bb-save">${e("저장")}</button></div>`);
    const el = m.el, cv = el.querySelector("#bb-kit-cv");
    const redraw = () => {
      el.querySelectorAll(".bb-sw").forEach(box => box.querySelectorAll(".bb-c").forEach(b => b.classList.toggle("on", b.dataset.c === st[box.dataset.part])));
      el.querySelectorAll("#bb-bat [data-bat]").forEach(b => b.classList.toggle("on", b.dataset.bat === st.bat));
      el.querySelectorAll("[data-pi]").forEach(b => b.classList.toggle("on", st.ars.includes(b.dataset.pi)));
      const an = el.querySelector("#bb-ars-n"); if (an) an.textContent = e("{0}/3개 골랐어요", st.ars.length);
      bbDrawPreview(cv, Object.assign(BBm.kitOf({ name: st.name, num: st.num, cap: st.cap, top: st.top, pants: st.pants, gold: st.gold, bat: st.bat }, 1), { mound: !!st.mound }));
    };
    el.querySelectorAll("#bb-bat [data-bat]").forEach(b => b.onclick = () => { st.bat = b.dataset.bat; redraw(); });
    el.querySelectorAll("[data-pi]").forEach(b => b.onclick = () => { const t = b.dataset.pi, i = st.ars.indexOf(t); if (i >= 0) st.ars.splice(i, 1); else { if (st.ars.length >= 3) st.ars.shift(); st.ars.push(t); } redraw(); });
    el.querySelectorAll(".bb-sw").forEach(box => box.onclick = ev => { const b = ev.target.closest(".bb-c"); if (!b) return; st[box.dataset.part] = b.dataset.c; redraw(); });
    el.querySelector("#bb-name").oninput = ev => { st.name = ev.target.value; };
    el.querySelector("#bb-team").oninput = ev => { st.team = ev.target.value; };
    el.querySelector("#bb-num").oninput = ev => { st.num = ev.target.value; redraw(); };
    const gc = el.querySelector("#bb-gold"); if (gc) gc.onchange = () => { st.gold = gc.checked; if (st.gold) { st.mound = false; const mc0 = el.querySelector("#bb-mound"); if (mc0) mc0.checked = false; } redraw(); };
    const mc = el.querySelector("#bb-mound"); if (mc) mc.onchange = () => { st.mound = mc.checked; if (st.mound) { st.gold = false; if (gc) gc.checked = false; } redraw(); };
    el.querySelector("#bb-save").onclick = async () => {
      const n = Math.round(Number(st.num));
      if (st.ars.length !== 3) return toast(e("구종을 3개 골라 주세요."), "bad");
      const out = { name: BBm.cleanName(st.name) || null, team: BBm.cleanName(st.team) || null, num: Number.isFinite(n) && n >= 0 && n <= 99 ? n : 7, cap: st.cap, top: st.top, pants: st.pants, gold: canGold && st.gold ? true : null, mound: canMound && st.mound ? true : null, bat: st.bat === "L" ? "L" : null, ars: st.ars.join(",") };
      { out.lineup = cur.lineup || null; out.park = cur.park || null; }   // [추가] 팀 관리(타순 · 구장)는 그대로
      try { await D.update("", { [`${path}/${S.uid}`]: out }); m.close(); toast(e("선수 유니폼을 저장했어요 ⚾"), "good"); }
      catch (err) { toast(friendlyErr(err), "bad"); }
    };
    redraw();
  }
  // ===== [추가 12-13] 🏟️ 야구 팀 관리: 구장 이름 · 1~9번 타자 · 능력치 (컨택 · 파워 · 스피드 · 주루) =====
  function openBbTeam() {
    const BBm = BB(), cur = Object.assign({}, (S.bbkit || {})[S.uid] || {}), k0 = BBm.kitOf(cur, 1), MAXP = BBm.AB_MAX;
    const L = (k0.lineup || []).filter(p => !p.solo).map(p => Object.assign({}, p));
    if (!L.length) L.push({ name: k0.name || "", num: k0.num, bat: k0.bat, ct: 6, pw: 6, sp: 6, rn: 6 });
    let park = k0.park || "";
    const AB = [["ct", "컨택", "공을 맞히기 쉬워요 (미트 커서 · 타이밍이 넉넉)"], ["pw", "파워", "멀리 날아가요 (장타 · 홈런)"], ["sp", "스피드", "타자가 1루로 빨리 달려요"], ["pp", "", ""]].slice(0, 3).concat([["rn", "주루", "베이스에서 다음 루로 빨리 달려요"]]);
    const m = modal(`<h3>🏟️ ${e("우리 팀 관리")}</h3>
      <label class="bbt-park">${e("구장 이름")} <small class="muted">${e("(12자까지 · 내 홈 경기 전광판에 크게 나와요)")}</small><input id="bbt-park" maxlength="12" placeholder="${esc(e("예: 3반 타이거즈 파크"))}" value="${esc(park)}"></label>
      <p class="muted" style="margin:6px 0 8px;font-size:.86em">${esc(e("타자를 1~9번까지 만들 수 있어요. 능력치는 1~10, 한 선수 합계 {0}점까지예요. 타석마다 1번 → 9번 순서로 나와요.", MAXP))}<br>${AB.map(a => `<b>${esc(e(a[1]))}</b> ${esc(e(a[2]))}`).join(" · ")}</p>
      <div class="bbt-list" id="bbt-list"></div>
      <div class="foot"><button type="button" class="btn sm" id="bbt-add">+ ${e("타자 추가")}</button><span class="sp"></span><button type="button" class="btn ghost" data-close>${e("취소")}</button><button type="button" class="btn primary" id="bbt-save">${e("저장")}</button></div>`);
    const el = m.el, list = el.querySelector("#bbt-list"); { const md = el.querySelector(".modal"); if (md) md.style.maxWidth = "min(96vw, 820px)"; }
    const sum = p => AB.reduce((a, x) => a + (p[x[0]] || 0), 0);
    const draw = () => {
      list.innerHTML = L.map((p, i) => `<div class="bbt-row" data-i="${i}">
        <b class="bbt-no">${i + 1}번</b>
        <input class="bbt-nm" data-f="name" maxlength="8" placeholder="${esc(e("이름"))}" value="${esc(p.name || "")}">
        <input class="bbt-num" data-f="num" type="number" min="0" max="99" value="${p.num}">
        <button type="button" class="bbt-bat" data-bat>${p.bat === "L" ? e("좌타") : e("우타")}</button>
        <span class="bbt-abs">${AB.map(([f, l]) => `<span class="bbt-ab"><small>${esc(e(l))}</small><button type="button" data-ab="${f}" data-d="-1">−</button><i>${p[f]}</i><button type="button" data-ab="${f}" data-d="1"${sum(p) >= MAXP || p[f] >= 10 ? " disabled" : ""}>+</button></span>`).join("")}</span>
        <small class="bbt-left${sum(p) >= MAXP ? " full" : ""}">${sum(p)}/${MAXP}</small>
        <span class="bbt-mv"><button type="button" data-mv="-1" ${i ? "" : "disabled"}>▲</button><button type="button" data-mv="1" ${i < L.length - 1 ? "" : "disabled"}>▼</button><button type="button" data-del ${L.length > 1 ? "" : "disabled"}>✕</button></span>
      </div>`).join("");
      el.querySelector("#bbt-add").disabled = L.length >= 9;
    };
    list.addEventListener("input", ev => { const r = ev.target.closest(".bbt-row"), f = ev.target.dataset.f; if (!r || !f) return; L[+r.dataset.i][f] = f === "num" ? Math.max(0, Math.min(99, Math.round(+ev.target.value || 0))) : ev.target.value; });
    list.addEventListener("click", ev => {
      const r = ev.target.closest(".bbt-row"); if (!r) return; const i = +r.dataset.i, p = L[i], b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.ab) { const f = b.dataset.ab, d = +b.dataset.d; if (d > 0 && (sum(p) >= MAXP || p[f] >= 10)) return; p[f] = Math.max(1, Math.min(10, p[f] + d)); }
      else if (b.hasAttribute("data-bat")) p.bat = p.bat === "L" ? "R" : "L";
      else if (b.dataset.mv) { const j = i + +b.dataset.mv; if (j >= 0 && j < L.length) [L[i], L[j]] = [L[j], L[i]]; }
      else if (b.hasAttribute("data-del")) { if (L.length > 1) L.splice(i, 1); }
      draw();
    });
    el.querySelector("#bbt-add").onclick = () => { if (L.length >= 9) return; L.push({ name: "", num: Math.min(99, L.length + 1), bat: "R", ct: 6, pw: 6, sp: 6, rn: 6 }); draw(); };
    el.querySelector("#bbt-park").oninput = ev => { park = ev.target.value; };
    el.querySelector("#bbt-save").onclick = async () => {
      const lineup = L.map((p, i) => ({ name: BBm.cleanName(p.name) || null, num: Math.max(0, Math.min(99, Math.round(+p.num || 0))), bat: p.bat === "L" ? "L" : "R", ct: p.ct, pw: p.pw, sp: p.sp, rn: p.rn }));
      const pk = String(park || "").replace(/[<>&"'`\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
      try { await D.update("", { [`bbkit/${S.uid}/lineup`]: lineup, [`bbkit/${S.uid}/park`]: pk || null }); m.close(); toast(e("우리 팀을 저장했어요 ⚾"), "good"); }
      catch (err) { toast(friendlyErr(err), "bad"); }
    };
    draw();
  }
  async function setVequip(f, on) {
    try { await D.update("", { [`users/${S.uid}/${f}`]: on ? true : null }); toast(on ? e("승리의 장비를 장착했어요 ✨") : e("승리의 장비를 벗었어요"), "good"); }
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  function drawEquipPreview(cv, f) {   // 승리의 유니폼 · 배트 · 축구공 미리보기
    const ctx = cv.getContext("2d"), W = cv.width, F = window.SportFigure; ctx.clearRect(0, 0, W, W);
    const bg = ctx.createRadialGradient(W / 2, W / 2, 4, W / 2, W / 2, W * .7); bg.addColorStop(0, "#2c3f8f"); bg.addColorStop(1, "#0d1640"); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, W);
    if (f === "vuni") { F.draw(ctx, W * .5, W * .96, W * .0085, { kit: { num: 1, vic: true }, sport: "bb", pose: "stand", look: 0, cap: true }); }
    else if (game() === "baseball") { ctx.save(); ctx.translate(W * .2, W * .78); ctx.rotate(-.75); F.batShape(ctx, W * .0175, "vic"); ctx.restore(); }
  }
  async function setVskin(v) {
    try { await D.update("", { [`users/${S.uid}/vskin`]: v || null }); toast(v ? e("승리의 스킨을 장착했어요 ✨") : e("기본 모습으로 바꿨어요"), "good"); }
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  // [추가] 토너먼트 챔피언 바둑돌: 선생님이 지급한 학생이 켜 두면 티어 스킨 대신 보여요 (상대 화면에도)
  // [변경] 알까기 = 파란 「토너먼트 챔피언 바둑돌」 / 오목 = 붉은 「오목 챔피언 바둑돌」 (선생님이 따로 지급)
  const CS_CFG = { alkkagi: { g: "csgrants", on: "csOn", skin: "tchamp", name: "토너먼트 챔피언 바둑돌" }, omok: { g: "cs2grants", on: "cs2On", skin: "tchampr", name: "오목 챔피언 바둑돌" } };
  const csCfg = () => CS_CFG[game()] || null;
  const csGranted = uid => { const c = csCfg(); return !!(c && (S[c.g] || {})[uid]); };
  const csUsing = uid => { const c = csCfg(); return csGranted(uid) && (S[c.on] || {})[uid] !== false; };
  function stoneSkinOf(uid) {
    if (!uid || isAiUid(uid) || !window.StoneSkin) return null;
    { const u0 = S.users[uid], og = game() === "omok" || game() === "alkkagi";   // [변경 12-14] 바둑돌 고르기 (티어 · 승리의 바둑돌 · 린린돌) — 고른 학생은 이게 먼저
      const sel = u0 && u0.stoneSel;
      if (og && sel === "xmas" && xmGranted(uid)) return "xmas";
      if (og && sel && String(sel).startsWith("bx_") && boxOwn(uid, sel) && window.StoneSkin.NAME[sel]) return sel;   // [추가 12-16] 🎁 랜덤박스 바둑돌
      if (og && sel === "victory" && vsGranted(uid)) return "victory";
      if (og && sel === "victory2" && vs2Granted(uid)) return "victory2";
      if (og && sel === "champ" && csGranted(uid)) return csCfg().skin;   // 🏆 토너먼트 챔피언 바둑돌
      if (sel === "chal" && game() === "alkkagi" && tierOfUid(uid).id === "champion") return "challenger";   // [추가 12-16] 알까기 챔피언은 챌린저 바둑알도 쓸 수 있어요
      if (og && sel === "tier") return window.StoneSkin.skinOf(tierOfUid(uid).id);   // 티어 바둑돌로 돌아가기
      if (u0 && u0.vskin === "xmas" && og && xmGranted(uid)) return "xmas";
 }
    if (csUsing(uid)) return csCfg().skin;   // 알까기·오목
    const u = S.users[uid];
    if (u && u.vskin === "stone" && (game() === "omok" || game() === "alkkagi") && vsGranted(uid)) return "victory";
    if (u && u.vskin === "stone2" && (game() === "omok" || game() === "alkkagi") && vs2Granted(uid)) return "victory2";   // [추가] 승리의 바둑돌 (챔피언 바둑돌 다음 순서) if (!u || (u.placed || 0) < R.PLACEMENT_GAMES) return null;
    return window.StoneSkin.skinOf(tierOfUid(uid).id);
  }
  const tierRank = id => id === "champion" ? R.TIERS.length : R.TIERS.findIndex(t => t.id === id);

  function nameOf(uid, extra = {}) {
    if (!uid) return "-";
    if (uid === "ai" || String(uid).startsWith("ai:")) return `AI (${AI_NAMES[extra.level || String(uid).split(":")[1] || "normal"] || ""})`;
    return (S.users[uid] && S.users[uid].name) || e("알 수 없음");
  }

  // [추가] 지난 시즌 티어 테두리: 가장 최근에 끝난 시즌의 최종 티어로 이름표 바깥에 테두리를 달아요 (게임마다 따로)
  let lastSeasonCache = { src: null, season: null };
  function lastSeason() {
    if (lastSeasonCache.src !== S.seasons) {
      const list = Object.values(S.seasons || {}).filter(x => x && x.endedAt).sort((a, b) => b.endedAt - a.endedAt);
      lastSeasonCache = { src: S.seasons, season: list[0] || null };
    }
    return lastSeasonCache.season;
  }
  function prevTierOf(uid) {
    const se = lastSeason(); if (!se) return null;
    let id = se.tiers && se.tiers[uid];
    if (!id) {                                                // 예전에 끝난 시즌: 상위 10명 기록으로 찾아요
      if (se.champion && se.champion === uid) id = "champion";
      else { const row = (se.top || []).find(r => r && r.uid === uid); const t = row && R.TIERS.find(x => x.name === row.tier); id = t && t.id; }
    }
    if (!id) return null;
    const name = id === "champion" ? e("챔피언") : ((R.TIERS.find(x => x.id === id) || {}).name || "");
    return { id, name, season: se.name || "" };
  }
  // [추가] 토너먼트 챔피언 테두리 — 다음 토너먼트가 열리기 전까지만
  // [추가 12-14] 🔥 연승 표시: streak/{학생} = { n: 연승 수, g: 마지막 경기 } (게임마다 따로) · 2연승부터 이름 옆에 「N연승 중」, 지면 사라져요
  //   단계: 2~3 🔥 주황 · 4~5 🔥🔥 빨강 불꽃 · 6~9 ⚡ 보라 번개 · 10~ 👑 무지개 황금
  const streakN = uid => { const v = (S.streak || {})[uid]; return v && v.n >= 2 ? Math.min(999, v.n | 0) : 0; };
  function streakBadge(uid) {
    const n = streakN(uid); if (!n) return "";
    const lv = n >= 10 ? 4 : n >= 6 ? 3 : n >= 4 ? 2 : 1, ic = ["", "🔥", "🔥", "⚡", "👑"][lv];
    return `<span class="stk stk-${lv}" title="${esc(e("{0}연승 중!", n))}"><i class="stk-ic" aria-hidden="true">${ic}</i><b>${n}</b>${esc(e("연승 중"))}${lv >= 3 ? `<i class="stk-sh" aria-hidden="true"></i>` : ""}</span>`;
  }
  function streakUpd(updates, g, result) {   // 경기 결과로 연승 갱신 (이긴 사람 +1, 나머지는 0 → 사라져요)
    if (!g || !result || result.reason === "void" || result.reason === "selfdrop") return;
    if (g.matchType === "ai" && (g.aiLevel || "normal") !== "hard") return;   // AI 쉬움 · 보통은 연승에 넣지 않아요
    const pl = (g.players && g.players.length ? g.players : [g.black, g.white]).filter(u => u && !isAiUid(u));
    if (!pl.length || (g.matchType !== "ai" && g.players && pl.length < 2)) return;   // 혼자 + AI로 채운 카트는 빼요
    for (const u of pl) { const cur = (S.streak || {})[u] || {}; if (cur.g === g.id) continue; updates[`streak/${u}`] = result.winner === u ? { n: (cur.n || 0) + 1, g: g.id } : null; }
  }
  function nameTag(uid, size = "", extra = {}) {
    const h = nameTagBase(uid, size, extra) + (extra.noStreak || (extra.withTitle && titleOf(uid)) ? "" : streakBadge(uid));
    const ci = champInfo(); if (!uid || !ci || uid !== ci.uid) return h;
    return `<span class="tnframe tnf-${game()}" title="${esc(game() === "draw" ? e("제{0}회 기린 그림 이벤트 매치 우승", ci.no) : e("제{0}회 {1} 토너먼트 챔피언", ci.no, tnG()))}"><i class="tnf-crown" aria-hidden="true">👑</i>${h}<i class="tt-orb" aria-hidden="true"></i><i class="tt-orb o2" aria-hidden="true"></i></span>`;
  }
  function nameTagBase(uid, size = "", extra = {}) {
    if (!uid) return "";
    if (uid === "ai" || String(uid).startsWith("ai:")) {
      return `<span class="ntag t-ai ${size}">${emblem("ai")}<span class="nm">${esc(nameOf(uid, extra))}</span></span>`;
    }
    const t = tierOfUid(uid);
    const tag = `<span class="ntag t-${t.id}${t.gl ? " gl-" + t.gl : ""} ${size}">${emblem(t.id, t.div)}<span class="nm">${esc(nameOf(uid))}</span></span>`;
    const pt = prevTierOf(uid);
    if (!pt) return tag;
    return `<span class="pframe pf-${pt.id}" title="${esc(e("지난 시즌({0}) {1}", pt.season, pt.name))}">${pt.id === "champion" ? `<i class="pf-crown" aria-hidden="true">👑</i>` : ""}${["master", "challenger", "champion"].includes(pt.id) ? `<i class="pf-wing pf-wl" aria-hidden="true"></i><i class="pf-wing pf-wr" aria-hidden="true"></i>` : ""}${["platinum", "diamond", "master", "challenger", "champion"].includes(pt.id) ? `<i class="pf-sp s1" aria-hidden="true"></i><i class="pf-sp s2" aria-hidden="true"></i>${pt.id !== "platinum" ? '<i class="pf-sp s3" aria-hidden="true"></i>' : ""}` : ""}${tag}</span>`;
  }

  function scoreText(uid) {
    const u = S.users[uid];
    if (!u) return "";
    return (u.placed || 0) < R.PLACEMENT_GAMES ? e("배치고사 {0}/{1}", u.placed || 0, R.PLACEMENT_GAMES) : e("{0}점", u.score);
  }

  // 접속 표시: 30초마다 접속 시각을 새로 쓰고, 2분 30초 안에 소식이 있으면 '접속 중'으로 봐요
  const PRESENCE_TTL = 150000, PRESENCE_BEAT = 30000;
  let presenceStop = null, presenceTimer = null, presencePath = "";
  function beatPresence() {
    if (!presencePath || B.mode === "demo") return;
    B.set(presencePath, presenceData()).catch(() => {});
  }
  // 지금 어느 게임 화면에 있는지도 함께 적어요 (pick = 게임 고르는 화면)
  function presenceData() { return { at: B.now(), g: S.view === "pick" ? "pick" : game() }; }
  function stopPresence() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
    let done = Promise.resolve();
    if (presenceStop) { try { done = Promise.resolve(presenceStop()).catch(() => {}); } catch {} presenceStop = null; }
    presencePath = "";
    return done;
  }
  // 로그아웃: 접속 표시를 먼저 지운 뒤(최대 1.5초 기다림) 로그아웃해요
  async function logout() {
    const done = stopPresence();
    await Promise.race([done, new Promise(r => setTimeout(r, 1500))]);
    clearClassListeners();
    B.signOut();
  }
  function startPresence(cid) {
    stopPresence();
    presencePath = `classes/${cid}/presence/${S.uid}`;
    presenceStop = B.setupPresence(presencePath, presenceData) || null;
    beatPresence();
    presenceTimer = setInterval(beatPresence, PRESENCE_BEAT);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { beatPresence(); render(); } });
  window.addEventListener("online", beatPresence);
  window.addEventListener("focus", beatPresence);

  function status(uid) {
    if (S.active && S.active[uid]) return "game";
    if (S.queue && S.queue[uid]) return "queue";
    if (B.mode === "demo" && S.uid === uid) return "idle";
    const p = S.presence && S.presence[uid];
    if (p && (B.now() - (p.at || 0) < PRESENCE_TTL)) return (!p.g || p.g === game()) ? "idle" : "away";
    return "off";
  }
  // 어디에 접속했는지까지 붙인 글자: "접속 중 (오목)", "경기 중 (알까기)" 등
  function presenceGame(uid) {
    const p = S.presence && S.presence[uid];
    return p && (B.now() - (p.at || 0) < PRESENCE_TTL) && p.g ? p.g : "";
  }
  function statusText(uid) {
    const st = status(uid);
    if (st === "off") return STATUS_KO.off;
    if (st === "game" || st === "queue") return `${STATUS_KO[st]} (${GAME_KO[game()]})`;
    const g = presenceGame(uid) || game();
    return `${STATUS_KO.idle} (${GAME_KO[g] || g})`;
  }

  function statusDot(uid) {
    const st = status(uid);
    const cls = st === "game" ? "game" : st === "queue" ? "queue" : st === "idle" ? "on" : st === "away" ? "away" : "";
    return `<span class="dot ${cls}" title="${statusText(uid)}"></span>`;
  }

  function fmtTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function toast(msg, type = "") {
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = msg;
    $("#toast-root").appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function modal(html, opt = {}) {
    const bg = document.createElement("div");
    bg.className = "modal-bg";
    bg.innerHTML = `<div class="modal">${html}</div>`;
    const close = () => bg.remove();
    bg.addEventListener("click", ev => {
      if ((ev.target === bg && !opt.lock) || ev.target.closest("[data-close]")) close();
    });
    $("#modal-root").appendChild(bg);
    return { el: bg, close };
  }

  function confirmBox(title, bodyHtml, okLabel = e("확인"), danger = false) {
    return new Promise(res => {
      const m = modal(`<h3>${esc(title)}</h3>
        <div style="line-height:1.6;font-size:.94em">${bodyHtml}</div>
        <div class="foot">
          <button type="button" class="btn ghost" data-no>${e("취소")}</button>
          <button type="button" class="btn ${danger ? "danger" : "primary"}" data-yes>${esc(okLabel)}</button>
        </div>`);
      m.el.querySelector("[data-no]").onclick = () => { m.close(); res(false); };
      m.el.querySelector("[data-yes]").onclick = () => { m.close(); res(true); };
    });
  }

  // [추가 12-14] 렉 줄이기: 카트 · 야구 경기 중이거나 홈런 더비가 열려 있으면 body.rt-live (CSS 반복 애니메이션 멈춤)
  setInterval(() => { const on = (S.view === "game" && (game() === "kart" || game() === "baseball")) || !!(window.BBDerby && window.BBDerby.live); document.body.classList.toggle("rt-live", on); }, 400);
  function show(view) {
    if (S.view === "admin" && view !== "admin" && window.Admin) window.Admin.leave();
    S.view = view;
    $$(".screen").forEach(el => el.classList.add("hidden"));
    const target = $(`#view-${view}`);
    if (target) target.classList.remove("hidden");
    if (view === "admin" && window.Admin) window.Admin.enter();
    beatPresence();
    render();
  }

  function clearClassListeners() {
    stopPresence();
    classUnsubs.forEach(fn => fn());
    classUnsubs = [];
    if (inviteUnsub) { inviteUnsub(); inviteUnsub = null; }
    if (userGamesUnsub) { userGamesUnsub(); userGamesUnsub = null; }
    S.users = {}; S.streak = {}; S.active = {}; S.presence = {}; S.queue = {}; S.seasons = {}; S.vgrants = {}; S.s0grants = {}; S.pgrants = {}; S.xmgrants = {}; S.kmgrants = {}; S.shgrants = {}; S.shop = {}; S.vsgrants = {}; S.vs2grants = {}; S.bbkit = {}; S.bbm = {}; S.bbgold = {}; S.pkkit = {}; S.pkgold = {}; S.kgrant = {}; S.ktcgrant = {}; S.kboxgrant = {}; S.kbxgrant = {}; S.kta = {}; S.ktaday = {}; S.ktour = null; S.atitles = {}; S.tgrants = {}; S.sbadges = {}; S.tnFoe = null; S.utitle = {}; S.tourney = null; S.settingsRaw = {}; S.champion = null;
  }

  async function enterClass(cid) {
    clearClassListeners();
    S.cid = cid || null;
    if (!cid) { S.classMeta = {}; refreshAdminListeners(); render(); return; }
    S.classMeta = (await B.get(`classes/${cid}/meta`)) || (S.classList && S.classList[cid]) || { name: cid };

    classUnsubs.push(D.on("settings", v => {
      S.settingsRaw = v || {};
      { const am = $("#admin-main"); if (S.isMaster && am && am.dataset.tab === "settings") am.dataset.tab = ""; }   // [수정] 설정 값이 도착하면 설정 화면을 그 값으로 다시 그려요
      R.applyTiers(S.settingsRaw);
      if (!S.isMaster && v && v.lang && v.lang !== window.I18N.lang) window.I18N.set(v.lang);
      render();
    }));

    classUnsubs.push(D.on("users", v => {
      S.users = v || {};
      try { seasonRewardPop(); } catch (err) {}
      for (const u of Object.values(S.users)) if (u && u.promo && u.promo.to === "challenger") delete u.promo;   // 예전 '챌린저 승급전'은 더 이상 없어요
      S.challengers = computeTop(S.users);
      S.champion = S.challengers[0] || null;            // 챔피언 = 챌린저 중 1위 (챌린저가 없으면 챔피언도 없어요)
      if (game() === "kart" && !S.isMaster && S.uid && S.champion === S.uid && S.users[S.uid] && !S.users[S.uid].kchamp) D.update("", { [`users/${S.uid}/kchamp`]: true }).catch(() => {});   // [추가] 챔피언 카트 · 레이서는 한 번 열리면 계속
      if (!S.isMaster && S.uid && S.users[S.uid]) {
        const curTier = tierOfUid(S.uid).id;
        if (lastKnownTier && (S.users[S.uid].placed || 0) >= R.PLACEMENT_GAMES && tierRank(curTier) > tierRank(lastKnownTier) && tierRank(lastKnownTier) >= 0) {
          window.TierUp && window.TierUp.show(lastKnownTier === "champion" ? "challenger" : lastKnownTier, curTier === "champion" ? "challenger" : curTier);
        }
        lastKnownTier = curTier;
        if (game() === "kart" && window.Glove) {   // [추가 12-15] 🧤 장갑 · 손가락이 올라가면 축하
          const gt = tierOfUid(S.uid), dv = gt.div;
          if (lastGloveDiv != null && dv != null && (Math.floor(dv / 10) > Math.floor(lastGloveDiv / 10) || (Math.floor(dv / 10) === Math.floor(lastGloveDiv / 10) && dv % 10 < lastGloveDiv % 10)))
            toast(Math.floor(dv / 10) > Math.floor(lastGloveDiv / 10) ? e("🧤 새 장갑! {0} 달성!", gt.name) : e("✋ 손가락 승급! {0} 손가락 {1}개", gt.name, dv % 10), "good");
          lastGloveDiv = dv;
        } else lastGloveDiv = null;
        const pNow = S.users[S.uid].promo;
        if (pNow && lastPromoKey === null) toast(e("🔥 승급전이 시작됐어요! 3판 중 2판을 이기면 승급해요."), "good");
        lastPromoKey = pNow ? pNow.to : null;
      }
      renderSoon();
    }));

    classUnsubs.push(D.on("active", v => {
      S.active = v || {};
      if (!S.isMaster && S.uid) {
        const agid = S.active[S.uid];
        if (agid && S.curGameId !== agid) openGame(agid, { spectate: false });
      }
      renderSoon();
    }));

    classUnsubs.push(D.on("presence", v => { S.presence = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("queue", v => { S.queue = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("seasons", v => { S.seasons = v || {}; S.seasonsG = game(); renderSoon(); }));
    classUnsubs.push(D.on("vgrants", v => { S.vgrants = v || {}; S.vgrantsOk = true; renderSoon(); }));
    classUnsubs.push(D.on("s0grants", v => { S.s0grants = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("pgrants", v => { S.pgrants = v || {}; renderSoon(); }));   // [추가] ❄️ 전교회장 에디션
    classUnsubs.push(D.on("vsgrants", v => { S.vsgrants = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("xmgrants", v => { S.xmgrants = v || {}; renderSoon(); }));   // [추가 12-14] 🎄 루돌프 · 눈사람 바둑알 (선생님 지급)
    classUnsubs.push(D.on("kmgrants", v => { S.kmgrants = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("shgrants", v => { S.shgrants = v || {}; renderSoon(); }));   // [추가 12-14] ☃️ 스노우 희희 카트 맵
    classUnsubs.push(D.on("shop", v => { S.shop = v || {}; boxTitleCheck(); if (shopModal) shopModal.refresh(); const pp = $("#pick-pts"); if (pp) pp.textContent = "⭐ " + (shopOf(S.uid).pts || 0) + " " + e("포인트"); renderSoon(); }));   // [추가 12-14] 🛍️ 포인트 상점   // [추가 12-14] ⛄ 눈 오는 날 카트 맵 (선생님 지급)
    classUnsubs.push(D.on("vs2grants", v => { S.vs2grants = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("streak", v => { S.streak = v || {}; renderSoon(); }));   // [추가 12-14] 🔥 연승
    classUnsubs.push(D.on("bbkit", v => { S.bbkit = v || {}; if (game() === "baseball") renderSoon(); }));   // [추가] ⚾ 야구 선수 꾸미기
    classUnsubs.push(D.on("bbm", v => { S.bbm = v || {}; }));   // [추가] ⚾ 구종 숙련도 (던진 공 수)
    classUnsubs.push(D.on("bbgold", v => { S.bbgold = v || {}; if (game() === "baseball") renderSoon(); }));
    classUnsubs.push(D.on("bbmound", v => { S.bbmound = v || {}; if (game() === "baseball") { renderSoon(); bbMoundCheck(); } }));   // [추가 12-28] ⚾ 우승 유니폼
    if (game() === "baseball") D.get("tourneyHist/1").then(h => { S.bbHist1 = h || null; bbMoundCheck(); }).catch(() => {});
    classUnsubs.push(D.on("ktcgrant", v => { S.ktcgrant = v || {}; if (game() === "kart") renderSoon(); }));
    classUnsubs.push(D.on("kboxgrant", v => { S.kboxgrant = v || {}; if (game() === "kart") renderSoon(); }));
    classUnsubs.push(D.on("vauto", v => { S.vauto = v || {}; S.vautoOk = true; vAutoCheck(); renderSoon(); }));   // [추가 12-21] 🏆 승리의 스킨 자동 지급
    classUnsubs.push(D.on("bevic2", v => { S.bevic2 = v || {}; S.bevic2Ok = true; bevicRevoke(); }));   // [추가 12-21] 새 조건으로 받은 「정상을 향하여」 표시
    classUnsubs.push(D.on("gday", v => { S.gday = v || {}; if (S.curGame) dayResult(S.curGame); bevicCheck(); renderSoon(); }));   // 경기가 아주 빨리 끝나 1판 세기보다 먼저 끝났어도 결과를 놓치지 않게   // [추가 12-18] 📅 오늘 한 게임 수
    classUnsubs.push(D.on("xgift", v => { S.xgift = v || {}; }));
    classUnsubs.push(D.on("luckbox", v => { S.luckbox = v || {}; }));   // [추가 12-30] 🍀 행운 상자 (하루 1번)   // [추가 12-21] 🎁 크리스마스 선물 상자
    classUnsubs.push(D.on("gcfg", v => { S.gcfg = v || {}; renderSoon(); const ic = $(".idle-cfg"); if (ic) ic.outerHTML = idleCfgHtml(); const hc = $(".hy-cfg"); if (hc) hc.outerHTML = hyperCfgHtml(); try { patchNoteCheck(); } catch (err) {} try { buildCheck(); } catch (err) {} if (!window.__pnTimer) window.__pnTimer = setInterval(() => { try { patchNoteCheck(); } catch (err) {} }, 20000); const nc = $(".nt-cfg"); if (nc) nc.outerHTML = noticeCfgHtml(); const sec = $(".se-cfg"); if (sec) sec.outerHTML = seasonEndCfgHtml(); const sc0 = $(".season-cd"); if (sc0) { const h = seasonCdHtml(); if (h) sc0.outerHTML = h; else sc0.remove(); } try { hyperBar(); noticeBar(); } catch (err) {} if (shopModal) shopModal.refresh(); }));   // [추가 12-18] 📅 하루 게임 수 설정 (모든 게임 공통)
    classUnsubs.push(D.on("ktaday", v => { S.ktaday = v || {}; if (game() === "kart") { const b = $("#bell-lobby"); if (b) b._h = ""; renderSoon(); } }));   // [추가 12-17] ⏱ 오늘 타임 어택 도전 횟수 { uid: { d: "YYYY-MM-DD", n } }
    classUnsubs.push(D.on("kta", v => { S.kta = v || {}; taKingNote(); if (game() === "kart") { const b = $("#bell-lobby"); if (b) b._h = ""; renderSoon(); } taPaint(S.curGame); }));   // [추가 12-17] ⏱ 타임 어택 기록 { trackId: { uid: { ms, c, ts } } }
    classUnsubs.push(D.on("kbxgrant", v => { S.kbxgrant = v || {}; if (game() === "kart") renderSoon(); }));   // [추가 12-16] 🐸🕷️ 랜덤박스 카트 선생님 지급 { uid: { bx_kfrog: true, bx_kspider: true } }   // [추가 12-16] 📦 카트라넵 (선생님 지급)   // [추가] 🏁 블루골드 승리의 카트 (선생님 지급)
    classUnsubs.push(D.on("ktour/cur", v => { S.ktour = v || null; renderSoon(); try { ktMidAuto(); } catch (err) {} setTimeout(ktPayNotice, 400); }));
    classUnsubs.push(D.on("devent/cur", v => { S.devent = v || null; renderSoon(); setTimeout(dePayNotice, 400); }));   // [추가 12-15] 🦒 기린 그림 이벤트 매치   // [추가] 🏁 카트 토너먼트
    classUnsubs.push(D.on("kgrant", v => { S.kgrant = v || {}; if (game() === "kart") renderSoon(); }));   // [추가] 🎁 선생님이 열어 준 카트
    classUnsubs.push(D.on("csgrants", v => { S.csgrants = v || {}; renderSoon(); }));   // [추가] 토너먼트 챔피언 바둑돌 (선생님 지급)
    classUnsubs.push(D.on("csOn", v => { S.csOn = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("cs2grants", v => { S.cs2grants = v || {}; renderSoon(); }));   // [추가] 오목 챔피언 바둑돌 (선생님 지급)
    classUnsubs.push(D.on("cs2On", v => { S.cs2On = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("atitles", v => { S.atitles = v || {}; omGenesisCheck(); boxTitleCheck(); bevicRevoke(); vAutoCheck(); renderSoon(); }));   // [추가] 칭호
    classUnsubs.push(D.on("tgrants", v => { S.tgrants = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("sbadges", v => { S.sbadges = v || {}; renderSoon(); }));
    if (game() === "omok") D.get("tourneyHist/2").then(h => { S.tnHist2 = h || null; omGenesisCheck(); }).catch(() => {});   // [추가] 제2회 오목 토너먼트 우승자 칭호 확인   // [추가] 시즌 배지 (선생님 지급 · 게임별)
    classUnsubs.push(D.on("utitle", v => { S.utitle = v || {}; renderSoon(); }));
    classUnsubs.push(D.on("tourney/cur", v => { S.tourney = v || null; omVoidT1(); omGenesisCheck(); tnPrevLoad(); renderSoon(); }));   // [추가] 알까기 토너먼트   // [추가] 시즌 0 한정판 승리의 스킨   // [추가] 선생님이 준 승리의 스킨 (게임 5개 공통 경로)
    if (game() === "draw" || game() === "kart") classUnsubs.push(D.on("rooms", v => { bellRooms = v || {}; renderSoon(); }));

    if (!S.isMaster && S.uid) {
      startPresence(cid);
      userGamesUnsub = D.on(`userGames/${S.uid}`, v => { userGames = v || {}; render(); });
      inviteUnsub = D.on(`invites/${S.uid}`, inv => {
        if (!inv || !inv.id || handledInviteId === inv.id) return;
        handledInviteId = inv.id;
        showIncomingInvite(inv);
      });
    }
    refreshAdminListeners();
    render();
  }

  // [수정] 선생님 화면이 먼저 열리고 반이 나중에 정해지면, 실시간 경기·경기 기록이 빈 반(null)을 보고 있던 문제.
  // 반이 바뀔 때마다 선생님 화면의 실시간 구독을 새 반으로 다시 연결해요.
  function refreshAdminListeners() {
    if (S.view === "admin" && window.Admin) { window.Admin.leave(); window.Admin.enter(); }
  }

  function rankingOrder() {
    const placed = [], placing = [];
    for (const [uid, u] of Object.entries(S.users || {})) {
      if ((u.placed || 0) >= R.PLACEMENT_GAMES) placed.push(uid); else placing.push(uid);
    }
    placed.sort((a, b) => {
      const ua = S.users[a], ub = S.users[b];
      return (ub.score - ua.score) || ((ub.wins || 0) - (ua.wins || 0)) || ((ua.losses || 0) - (ub.losses || 0));
    });
    placing.sort((a, b) => String(S.users[a].name).localeCompare(String(S.users[b].name)));
    return { placed, placing };
  }

  // --- 대국 생성 · 진행 · 종료 (black = 선공) ---
  // [추가] 기기 시계가 서로 달라도 경기가 「바로 시간 초과」로 끝나지 않게:
  //  이 화면에서 이번 차례를 처음 본 뒤 실제로 흐른 시간보다 더 많이는 흐르지 않은 것으로 쳐요
  const turnSeen = new Map();
  function turnElapsed(g) {
    const k = g.id + ":" + (g.moves || []).length + ":" + (g.turnAt || g.createdAt);
    if (!turnSeen.has(k)) { turnSeen.set(k, Date.now()); if (turnSeen.size > 400) turnSeen.delete(turnSeen.keys().next().value); }
    const d = B.now() - (g.turnAt || g.createdAt), loc = Date.now() - turnSeen.get(k);
    return Math.max(0, d <= 0 ? loc : Math.min(d, loc));   // 상대 기기 시계가 빨라도·느려도 이 화면에서 흐른 시간 기준
  }
  async function createPvp(blackUid, whiteUid, mode, matchType, autoStart = true) {
    if (!blackUid || !whiteUid || blackUid === whiteUid) throw new Error("서로 다른 두 학생이 필요해요.");
    dayGuard([blackUid, whiteUid], matchType);
    if (game() === "draw") return createDrawGame([blackUid, whiteUid], mode, matchType, autoStart);
    if (game() === "kart") return createKartGame([blackUid, whiteUid], mode, matchType, autoStart);
    const gid = B.newKey();
    const now = B.now();
    const uB = S.users[blackUid] || {};
    const uW = S.users[whiteUid] || {};
    const st = settings();
    const isOmok = true;   // 한 수 제한 시간 (체스 시계는 삭제)
    const tm = null;
    const mvSec = game() === "baseball" ? Math.max(10, Math.min(120, Number(st.bbPitchTime) || 25)) : isOmok ? Number(mode === "rank" ? st.moveTimeRank : st.moveTimeNormal) || 0 : 0;   // 오목: 한 수 제한 시간 · [추가] 야구: 공 하나마다 25초
    const gm = Object.assign({
      id: gid, mode, matchType, black: blackUid, white: whiteUid, moves: [],
      status: autoStart ? "active" : "waiting",
      ready: autoStart ? { [blackUid]: true, [whiteUid]: true } : {},
      pre: {
        [blackUid]: { score: uB.score ?? R.START_SCORE, placed: uB.placed || 0 },
        [whiteUid]: { score: uW.score ?? R.START_SCORE, placed: uW.placed || 0 }
      },
      createdAt: now, turnAt: now, kind: game()
    }, game() === "alkkagi" && matchType === "tourney" ? { item: true, init: window.Alkkagi.initial(5) } : {},   // [추가] 알까기 토너먼트 = 바둑알 5개 아이템전
    game() === "omok" && matchType === "tourney" ? { item: true, six: true, bd: "0".repeat(225) } : {},   // [변경] 오목 토너먼트 = 오목 아이템전 (5개 이으면 승리)
    game() === "baseball" ? { bb: bbRules() } : {},   // [추가] 야구 규칙(이닝 수·한 이닝 최대 점수)을 경기에 저장
    tm ? { tm, tm0: tmMin * 60000 } : {}, mvSec > 0 ? { moveLimit: mvSec * 1000 } : {});
    await D.update("", {
      [`games/${gid}`]: gm,
      [`live/${gid}`]: { createdAt: now },
      [`active/${blackUid}`]: gid,
      [`active/${whiteUid}`]: gid
    });
    return gid;
  }

  async function startAiGame(mode, level) {
    if (dayOut()) return toast(e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", dayLimOf(S.uid)), "bad");   // [추가 12-18] 📅
    const gid = B.newKey();
    const now = B.now();
    const isBlack = Math.random() < 0.5;
    const black = isBlack ? S.uid : `ai:${level}`;
    const white = isBlack ? `ai:${level}` : S.uid;
    const gm = { id: gid, mode: mode === "rank" ? "rank" : "normal", matchType: "ai", aiLevel: level, black, white, moves: [], status: "active", createdAt: now, turnAt: now, kind: game() };
    if (game() === "baseball") gm.bb = bbRules();
    await D.update("", {
      [`games/${gid}`]: gm,
      [`live/${gid}`]: { createdAt: now },
      [`active/${S.uid}`]: gid
    });
    openGame(gid, { spectate: false });
  }

  async function cancelGame(gid) {
    const g = await D.get(`games/${gid}`);
    if (!g) return;
    const updates = { [`games/${gid}/status`]: "cancelled", [`live/${gid}`]: null };
    if (g.black && !String(g.black).startsWith("ai:")) updates[`active/${g.black}`] = null;
    if (g.white && !String(g.white).startsWith("ai:")) updates[`active/${g.white}`] = null;
    await D.update("", updates);
  }

  async function finalize(gid) {
    const g = await D.get(`games/${gid}`);
    if (!g) { await D.remove(`live/${gid}`); return; }
    const updates = { [`live/${gid}`]: null };
    if (g.black && !String(g.black).startsWith("ai:") && S.active[g.black] === gid) updates[`active/${g.black}`] = null;
    if (g.white && !String(g.white).startsWith("ai:") && S.active[g.white] === gid) updates[`active/${g.white}`] = null;
    await D.update("", updates);
  }

  function openGame(gid, opts = {}) {
    if (gameUnsub) { gameUnsub(); gameUnsub = null; }
    if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
    S.curGameId = gid;
    S.curGame = null;
    S.spectate = !!opts.spectate;
    S.selSq = -1; S.ghost = null;
    { const ab = $("#ak-dice"); ab && ab.classList.add("hidden"); document.querySelectorAll(".ak-roll").forEach(x => x.remove()); }   // [수정 12-24] 다른 경기(카트 등)를 열 때 남아 있던 주사위 장면을 지워요
    const ov = $("#board-overlay");
    if (ov) delete ov.dataset.dismissed;   // [수정] 이전 경기에서 닫은 결과창 상태가 다음 경기로 넘어가지 않게
    show("game");

    if (!boardView || boardKind !== game()) {
      if (boardView) boardView.destroy();
      const cv = $("#game-canvas"), fresh = cv.cloneNode(false);   // 캔버스를 새로 만들어 이전 판의 그림·이벤트를 지워요
      cv.replaceWith(fresh);
      boardView = new window.BoardView(fresh, { interactive: true, labels: true, onTap: onBoardTap, onShot, onAnimEnd: () => renderGame(), onStroke: drawSendStroke, newKey: () => B.newKey(), onPitch: bbPitch, onPub: kartPub, onFx: kartSendFx, onFxHit: kartFxHit, onFinish: kartFinish, now: () => B.now(), onSwing: bbSwing, onPlayOff: x => bbPlayOff(x), onPlayDef: id => bbPlayDef(id), onPlaySel: x => bbPlaySel(x) });
      boardKind = game();
    }

    kartUnsubscribe();
    emoSeen = null;   // 이 경기를 열기 전에 보낸 이모티콘은 다시 띄우지 않아요
    gameUnsub = D.on(`games/${gid}`, g => {
      S.curGame = g;
      if (!g) return;
      dayMark(g); dayResult(g);   // [추가 12-18] 📅 · [추가 12-21] 🕊️
      showNewEmojis(g);
      if (game() === "alkkagi") sdShowWarn(g);
      renderGame();
      maybeTriggerAiMove(g);
    });
  }

  // ===== [추가 12-21] 🎁 크리스마스 선물 상자: 게임하는 중에 낮은 확률로 도트 선물 상자가 떠요 · 누르면 ⭐ 200포인트 =====
  //  20초마다 0.5% (게임 1시간쯤에 한 번) · 한 사람 하루 1개 · 8초 안에 눌러야 해요 · 기록: xgift/<학생> = { d, n }
  const XG_PTS = 1000, XG_DAY = 1, XG_P = .001;   // [변경 12-22] 1000포인트 · 20초마다 0.1%   // [변경 12-21] 하루 1개(200포인트) · 20초마다 0.5%
  let xgEl = null;
  function xgTick() {
    try {
      const g = S.curGame; if (xgEl || document.hidden || S.isMaster || !S.uid || !g || g.status !== "active" || !myColor(g)) return;
      const gv = $("#view-game"); if (!gv || gv.classList.contains("hidden")) return;
      const r = (S.xgift || {})[S.uid], n = r && r.d === gDay() ? r.n || 0 : 0; if (n >= XG_DAY || Math.random() >= XG_P) return;
      xgShow();
    } catch (err) {}
  }
  function xgShow() {
    const b = document.createElement("button"); b.type = "button"; b.className = "x-giftbox"; b.setAttribute("aria-label", e("새해 복주머니 열기"));
    const left = Math.random() < .5, x = left ? 3 + Math.random() * 12 : 80 + Math.random() * 12, y = 28 + Math.random() * 44;
    b.style.left = x + "vw"; b.style.top = y + "vh"; b.innerHTML = `<i></i><span>${e("눌러요!")}</span>`;
    document.body.appendChild(b); xgEl = b;
    const gone = setTimeout(() => { if (xgEl === b) { b.classList.add("bye"); setTimeout(() => b.remove(), 400); xgEl = null; } }, 8000);
    b.addEventListener("pointerdown", async ev => {
      ev.preventDefault(); ev.stopPropagation(); clearTimeout(gone); if (b.dataset.done) return; b.dataset.done = "1";
      const d = gDay(); let got = false;
      try {
        await D.tx(`xgift/${S.uid}`, cur => { const c = cur && cur.d === d ? cur : { d, n: 0 }; if ((c.n || 0) >= XG_DAY) return; c.n = (c.n || 0) + 1; got = true; return c; });
        if (got) await D.tx(`shop/${S.uid}/pts`, v => (Number(v) || 0) + XG_PTS);
      } catch (err) { got = false; }
      b.classList.add("open"); b.innerHTML = got ? `<b>+${XG_PTS}</b>` : `<b>😢</b>`;
      if (got) toast(e("🧧 새해 복주머니! ⭐ {0}포인트를 받았어요", XG_PTS), "good"); else toast(e("오늘 받을 수 있는 복주머니를 다 받았어요"), "");
      setTimeout(() => { b.remove(); if (xgEl === b) xgEl = null; }, 1300);
    });
  }
  setInterval(xgTick, 20000);
  // ===== [추가 12-30] 🍀 행운 상자: 12월 30일 하루 동안 · 1분마다 1% 확률로 화면에 떠요 · 누르면 ⭐ 2027포인트 (12초 안에) · 기록: luckbox/<학생> = { d, n }
  const LB_DAY = "2026-12-30", LB_PTS = 2027, LB_P = .01;
  let lbEl = null;
  function lbTick() {
    try {
      if (lbEl || document.hidden || S.isMaster || !S.uid || gDay() !== LB_DAY) return;
      { const r = (S.luckbox || {})[S.uid]; if (r && r.d === gDay() && (r.n || 0) >= 1) return; }   // [변경 12-30] 하루 1번만
      if (Math.random() >= LB_P) return;
      lbShow();
    } catch (err) {}
  }
  function lbShow() {
    const b = document.createElement("button"); b.type = "button"; b.className = "lucky-box"; b.setAttribute("aria-label", e("행운 상자 열기"));
    const x = 6 + Math.random() * 80, y = 18 + Math.random() * 58;
    b.style.left = x + "vw"; b.style.top = y + "vh";
    b.innerHTML = `<i class="lb-glow" aria-hidden="true"></i><i class="lb-box" aria-hidden="true"><i class="lb-lid"></i><i class="lb-rib"></i><i class="lb-bow"></i><em>2027</em></i><i class="lb-sp s1">✦</i><i class="lb-sp s2">✦</i><i class="lb-sp s3">✧</i><span>${e("🍀 행운 상자! 눌러요")}</span>`;
    document.body.appendChild(b); lbEl = b;
    const gone = setTimeout(() => { if (lbEl === b) { b.classList.add("bye"); setTimeout(() => b.remove(), 400); lbEl = null; } }, 12000);
    b.addEventListener("pointerdown", async ev => {
      ev.preventDefault(); ev.stopPropagation(); clearTimeout(gone); if (b.dataset.done) return; b.dataset.done = "1";
      const d = gDay(); let got = false;
      try {
        await D.tx(`luckbox/${S.uid}`, cur => { got = false; const c = cur && cur.d === d ? cur : { d, n: 0 }; if ((c.n || 0) >= 1) return; c.n = (c.n || 0) + 1; got = true; return c; });
        if (got) await D.tx(`shop/${S.uid}/pts`, v => (Number(v) || 0) + LB_PTS);
      } catch (err) { got = false; }
      b.classList.add("open"); b.innerHTML = got ? `<b>+${LB_PTS}</b>` : `<b>😢</b>`;
      if (got) toast(e("🍀 행운 상자! ⭐ {0}포인트를 받았어요", LB_PTS), "good"); else toast(e("오늘 행운 상자는 이미 받았어요 🍀 (하루 1번)"), "");
      setTimeout(() => { b.remove(); if (lbEl === b) lbEl = null; }, 1500);
    });
  }
  setInterval(lbTick, 60000);
  function myColor(g) {
    if (!g || S.spectate) return 0;
    if (g.players) { const i = (g.players || []).indexOf(S.uid); return i >= 0 ? i + 1 : 0; }
    if (g.black === S.uid) return 1;
    if (g.white === S.uid) return 2;
    return 0;
  }

  function onBoardTap(idx) {
    if (game() === "omok") return omokTap(idx);
  }

  // ===== [추가] 오목 진행 (렌주룰: 흑은 삼삼·사사·장목 금지) =====
  const OMOK_N = 15;
  function forbidShown(g) {
    const v = settings().showForbidden || "normal";
    return v === "all" || (v === "normal" && g.mode !== "rank");
  }
  function omokTap(idx) {
    const g = S.curGame;
    if (!g || g.status !== "active" || S.spectate) return;
    const mc = myColor(g), moves = g.moves || [], turn = moves.length % 2 === 0 ? 1 : 2;
    if (mc !== turn) return;
    if (g.six) {   // [추가] 오목 아이템전
      if (g.item && (!akDiceNow(g) || !akIsRevealed(g))) return toast(e("🎲 주사위가 멈출 때까지 잠깐만 기다려 주세요!"), "bad");
      if (g.item && akItem(akDiceNow(g).id).skip) return toast(e("이번 차례는 쉬어가요."), "bad");
      const dz = akDiceNow(g), cb = omCur(g);
      if (dz && dz.pick === "ban" && dz.picked == null) {   // [추가] 금지 구역: 가운데를 고르면 둘레 3×3이 상대의 다음 차례에 금지돼요
        const ban = [idx].concat(omNb(idx)).filter(i => !cb[i]);
        D.tx(`games/${g.id}/dice`, cur => { if (cur === null) return null; if (!cur || cur.n !== (g.moves || []).length || cur.picked != null) return; cur.picked = idx; return cur; })
          .then(r => r && r.committed !== false && D.update(`games/${g.id}`, { curse: { c: 3 - mc, id: "o_ban", ban: ban.length ? ban : [idx] } })).catch(() => {});
        return;
      }
      if (dz && dz.pick === "rm" && dz.picked == null) {   // 골라 없애기: 먼저 상대 돌을 골라요
        if (cb[idx] !== 3 - mc) return toast(e("✂️ 없앨 상대 돌을 눌러 주세요."), "bad");
        const nb = cb.slice(); nb[idx] = 0;
        D.tx(`games/${g.id}/dice`, cur => { if (cur === null) return null; if (!cur || cur.n !== (g.moves || []).length || cur.picked != null) return; cur.picked = idx; cur.bd = nb.join(""); return cur; }).catch(() => {});
        return;
      }
      const cu = akCurseOn(g, mc);
      if (cu && cu.ban && cu.ban.includes(idx)) return toast(e("🚫 금지 구역이에요. 다른 곳에 두세요."), "bad");
      if (cb[idx]) return cu && cu.hide ? toast(e("🙈 거기엔 보이지 않는 돌이 있어요!"), "bad") : undefined;
      if (settings().confirmMove && S.ghost !== idx) { S.ghost = idx; renderGame(); return; }
      S.ghost = null; commitOmok(idx); return;
    }
    const board = window.Renju.boardFromMoves(moves);
    if (board[idx]) return;
    if (turn === 1 && forbidShown(g)) {
      const f = window.Renju.forbidden(board, idx);
      if (f) { toast(e("금수 자리예요: {0}", window.Renju.REASON_KO[f] || f), "bad"); return; }
    }
    if (settings().confirmMove && S.ghost !== idx) { S.ghost = idx; renderGame(); return; }
    S.ghost = null;
    commitOmok(idx);
  }
  async function commitOmok(idx) {
    const g = S.curGame;
    if (!g || g.status !== "active") return;
    const prev = g.moves || [], color = prev.length % 2 === 0 ? 1 : 2, now = B.now();
    const mover = color === 1 ? g.black : g.white, other = color === 1 ? g.white : g.black;
    if (g.six) {
      // [변경] 오목 아이템전: 판 상태(bd)에 두고, 5개 이상 이으면 승리 (금수 없음)
      const dz = akDiceNow(g);
      if (idx < 0 || idx >= OMOK_N * OMOK_N || (g.item && (!dz || akItem(dz.id).skip || (dz.pick && dz.picked == null)))) return;
      const cu0 = akCurseOn(g, color); if (cu0 && cu0.ban && cu0.ban.includes(idx)) return;
      const lim = omLimit(g, color);
      if (lim && turnElapsed(g) > lim + 1500) return finishGame(g, prev, { winner: other, reason: "timeout", moves: prev.length });
      const b = dz && dz.bd ? omParse(dz.bd) : omBd(g);
      if (b[idx]) return;
      b[idx] = color;
      if (dz && dz.power) {   // [추가] 💥 파워 바둑돌: 둘레 8칸의 돌을 한 칸씩 바깥으로 (상대가 저절로 오목이 되는 밀기는 안 해요)
        const x0 = idx % ON, y0 = (idx / ON) | 0;
        for (const i of omNb(idx)) {
          const v = b[i]; if (v !== 1 && v !== 2) continue;
          const nx = 2 * (i % ON) - x0, ny = 2 * ((i / ON) | 0) - y0;
          if (nx < 0 || ny < 0 || nx >= ON || ny >= ON || b[ny * ON + nx]) continue;
          const u = b.slice(); u[ny * ON + nx] = v; u[i] = 0; if (omHasSix(u, 3 - color)) continue;
          b[ny * ON + nx] = v; b[i] = 0;
        }
      }
      let moves = prev.concat(idx);
      const up = { turnAt: now, bd: b.join("") };
      if (g.item) up.dice = null;
      if (omHasSix(b, color) && omRun(b, idx, color) < OM_WIN) return finishGame(g, moves, { winner: mover, reason: "five", moves: moves.length }).then(() => D.update(`games/${g.id}`, { bd: up.bd }).catch(() => {}));   // 밀려난 돌로 오목이 돼도 승리
      if (g.curse && g.curse.c === color) up.curse = null;   // 내게 걸린 방해는 이번 수로 끝
      if (omRun(b, idx, color) >= OM_WIN) return finishGame(g, moves, { winner: mover, reason: "five", moves: moves.length }).then(() => D.update(`games/${g.id}`, { bd: up.bd }).catch(() => {}));
      if (!b.some(v => !v)) return finishGame(g, moves, { winner: null, reason: "full", moves: moves.length });
      if (dz && dz.again) moves = moves.concat(-1);   // 1턴 쉬기: 상대 차례를 빈 수로 넘겨요
      if (dz && dz.more) { moves = moves.concat(-1); up.dice = { n: moves.length, id: "o_more", by: S.uid, at: now, follow: 1, note: e("✌️ 한 개 더 두세요!") }; }   // [추가] 연속 바둑돌: 주사위 없이 바로 한 개 더
      up.moves = moves;
      await D.update(`games/${g.id}`, up);
      return;
    }
    if (prev.includes(idx) || idx < 0 || idx >= OMOK_N * OMOK_N) return;
    if (g.moveLimit && turnElapsed(g) > g.moveLimit + 1500) return finishGame(g, prev, { winner: other, reason: "timeout", moves: prev.length });
    const ev = window.Renju.evaluateMove(window.Renju.boardFromMoves(prev), idx, color);
    const moves = prev.concat(idx);
    if (ev.end === "foul") return finishGame(g, moves, { winner: other, reason: "foul", detail: ev.reason, moves: moves.length });
    if (ev.end === "five") return finishGame(g, moves, { winner: mover, reason: "five", moves: moves.length });
    if (moves.length >= OMOK_N * OMOK_N) return finishGame(g, moves, { winner: null, reason: "full", moves: moves.length });
    await D.update(`games/${g.id}`, { moves, turnAt: now });
  }

  // ===== [추가] 알까기 진행: 드래그해서 놓으면(onShot) 물리 계산 결과까지 함께 저장 =====
  const AK = () => window.Alkkagi;

  // ===== [추가] 알까기 아이템전 (토너먼트): 바둑알 5개씩 + 내 차례마다 「행운 주사위」 =====
  //  주사위 결과는 경기 기록(g.dice)에 저장돼서 두 사람 화면에 똑같이 보이고, 쏠 때 그 효과가 적용돼요.
  //  k: pw=힘 배율 / fx=판·돌 효과(물리) / pos=돌 위치를 바꾸는 효과 / again=한 번 더 / skip=쉬어가기
  //  [밸런스] w = 나올 확률(%) — 합계 100. 되살리기 1% · 2개 되살리기 0.3%
  //  [수정] 상대 알을 확정으로 없애는 「알 폭탄」은 뺐어요
  //  [밸런스] 너무 센 아이템(알 폭탄·부활의 바둑통·연속 튕기기·무적 바둑알·저격 알)은 잘 안 나오게 낮췄어요.
  //  [변경] 알까기 아이템: 튕기기 강화(내 샷) · 공격(상대에게) · 방어 · 방해
  //  atk=상대에게 쓰는 공격(바둑통 방패가 있으면 막혀요) / cu=상대의 다음 샷에 걸리는 방해 효과
  const AK_ITEMS = [
    // 💪 튕기기 강화 — 내 샷이 세져요
    { id: "mush", icon: "💪", name: "힘센 손가락", desc: "이번에 튕기는 힘이 1.5배가 돼요.", w: 9, pw: 1.5, grp: "boost" },
    { id: "nitro", icon: "🚀", name: "필살 딱밤", desc: "이번에 튕기는 힘이 2배! 너무 세면 내 알도 날아가요.", w: 4, pw: 1.7, grp: "boost" },
    { id: "dash", icon: "👆", name: "손가락 스냅", desc: "이번에 튕기는 힘이 1.3배가 돼요.", w: 9, pw: 1.3, grp: "boost" },
    { id: "star", icon: "⭐", name: "무적 바둑알", desc: "이번 차례엔 내 알이 판 밖으로 안 떨어지고, 튕기는 알이 3배 무거워져요.", w: 2, fx: { guard: "me", mm: 3 }, grp: "boost" },
    { id: "double", icon: "🔁", name: "연속 튕기기", desc: "이번에 튕긴 다음, 한 번 더 튕길 수 있어요!", w: 2, again: 1, grp: "boost" },
    { id: "box", icon: "🎁", name: "복불복 알", desc: "힘이 0.5배~1.8배 중에서 무작위로 정해져요.", w: 6, rnd: true, grp: "boost" },
    { id: "ice", icon: "🧊", name: "반들반들 바둑판", desc: "바둑판이 반들반들해져서 알이 멀리 미끄러져요.", w: 6, fx: { fr: 0.5 }, grp: "boost" },
    // [추가] 새 아이템 10개
    { id: "bowl", icon: "🎳", name: "볼링 알", desc: "이번에 튕기는 알이 2배 무거워져서 부딪히면 상대 알이 멀리 날아가요.", w: 4, fx: { mm: 2 }, grp: "boost" },
    { id: "feather", icon: "🪶", name: "깃털 손가락", desc: "힘이 1.2배가 되고, 바둑판이 살짝 미끄러워져요.", w: 4, pw: 1.2, fx: { fr: 0.75 }, grp: "boost" },
    { id: "belt", icon: "🦺", name: "안전벨트", desc: "이번 차례엔 내 알이 판 밖으로 떨어지지 않아요. 마음껏 세게!", w: 3, fx: { guard: "me" }, grp: "boost" },
    // 🎯 공격 — 상대에게 (바둑통 방패가 있으면 막혀요)
    { id: "missile", icon: "🎯", name: "저격 알", desc: "상대 알 1개를 판 바깥쪽으로 탁! 밀어내요. 떨어질 수도, 버틸 수도 있어요.", w: 3, atk: "missile", grp: "atk" },
    { id: "magnet", icon: "🧲", name: "자석 바둑판", desc: "상대 알 1개가 판 가장자리 쪽으로 끌려가요.", w: 4.5, atk: "magnet", grp: "atk" },
    { id: "tornado", icon: "🌪️", name: "바둑판 흔들기", desc: "바둑판이 흔들려서 상대 알들 자리가 조금씩 바뀌어요.", w: 4.5, atk: "tornado", grp: "atk" },
    { id: "ghost", icon: "👻", name: "알 바꿔치기", desc: "내 알 하나와 상대 알 하나의 자리가 바뀌어요.", w: 4.5, atk: "swap", grp: "atk" },
    { id: "wave", icon: "🌊", name: "파도", desc: "파도가 밀려와 상대 알들이 모두 한쪽 가장자리로 조금씩 밀려나요.", w: 3, atk: "wave", grp: "atk" },
    { id: "slide", icon: "⛸️", name: "미끄럼 알", desc: "상대 알 1개가 스르륵 미끄러져요. 저격 알보다 약해서 떨어지는 일은 드물어요.", w: 4, atk: "slide", grp: "atk" },
    { id: "scatter", icon: "💨", name: "회오리 바람", desc: "판 가운데서 바람이 불어 상대 알들이 바깥쪽으로 조금씩 밀려나요.", w: 3, atk: "scatter", grp: "atk" },
    // 🪤 방해 — 상대의 다음 샷에 걸려요 (바둑통 방패가 있으면 막혀요)
    { id: "banana", icon: "🧴", name: "기름 묻은 손가락", desc: "상대의 다음 튕기기 방향이 미끄러져 옆으로 휘어요.", w: 6.5, cu: { slip: 1 }, grp: "trap" },
    { id: "ink", icon: "🦑", name: "먹물 바둑판", desc: "상대의 다음 차례에 바둑판이 먹물로 가려져 조준선이 안 보여요.", w: 5.5, cu: { blind: 1 }, grp: "trap" },
    { id: "water", icon: "🥶", name: "꽁꽁 언 손가락", desc: "상대 손가락이 얼어서 다음 튕기기 힘이 절반이 돼요.", w: 4.5, cu: { pw: 0.5 }, grp: "trap" },
    { id: "dizzy", icon: "😵‍💫", name: "빙글빙글 손가락", desc: "상대의 다음 튕기기 방향이 크게 휘어요.", w: 3, cu: { slip: 1, big: 1 }, grp: "trap" },
    { id: "slow", icon: "🐢", name: "느림보 주문", desc: "상대의 다음 튕기기 힘이 0.7배가 돼요.", w: 4, cu: { pw: 0.7 }, grp: "trap" },
    // 🛡️ 방어 · 회복
    { id: "shield", icon: "🛡️", name: "바둑통 방패", desc: "상대의 다음 공격·방해 1번을 막아 줘요. (튕기는 힘은 보통)", w: 5.5, shield: 1, grp: "def" },
    { id: "dshield", icon: "💎", name: "다이아 방패", desc: "바둑통 방패를 끼고, 이번에 튕기는 힘도 1.3배가 돼요.", w: 2, shield: 1, pw: 1.3, grp: "def" },
    { id: "kit", icon: "💖", name: "알 되살리기", desc: "떨어진 내 알 1개가 처음 자리로 돌아와요.", w: 1, rev: 1, grp: "def" },
    { id: "angel", icon: "👼", name: "부활의 바둑통", desc: "떨어진 내 알 2개가 돌아와요.", w: 0.3, rev: 2, grp: "def" },
    // 😵 꽝 · 불운
    { id: "snail", icon: "🐌", name: "힘 빠진 손가락", desc: "앗, 힘이 빠졌어요! 이번에 튕기는 힘이 절반이 돼요.", w: 5.5, pw: 0.5, grp: "bad" },
    { id: "mud", icon: "🍯", name: "끈끈한 바둑판", desc: "바둑판이 끈끈해서 알이 금방 멈춰요.", w: 4.5, fx: { fr: 1.9 }, grp: "bad" },
    { id: "reverse", icon: "😱", name: "상대 알 부활", desc: "떨어진 상대 알 1개가 다시 살아나요.", w: 2, orev: 1, grp: "bad" },
    { id: "oops", icon: "🫣", name: "삐끗한 손", desc: "앗! 바둑판을 건드려서 내 알 1개가 가장자리 쪽으로 조금 밀렸어요.", w: 2, self: "oops", grp: "bad" },
    { id: "stall", icon: "😣", name: "손가락 쥐", desc: "손가락에 쥐가 났어요! 이번 차례는 쉬어요.", w: 2, skip: 1, grp: "bad" },
    { id: "empty", icon: "📦", name: "빈 바둑통", desc: "아무것도 없네요. 그냥 실력으로!", w: 5, grp: "bad" }
  ];
  const AK_GROUPS = [["boost", "💪 튕기기 강화"], ["atk", "🎯 공격"], ["trap", "🪤 방해 (상대의 다음 차례)"], ["def", "🛡️ 방어·되살리기"], ["bad", "😵 꽝·불운"]];
  const akItem = id => AK_ITEMS.find(x => x.id === id) || (typeof OM_ITEMS !== "undefined" && OM_ITEMS.find(x => x.id === id)) || AK_ITEMS[AK_ITEMS.length - 1];
  const itemsOf = g => g && g.kind === "omok" ? OM_ITEMS.filter(x => !x.hidden) : AK_ITEMS;
  const akDiceNow = g => (g && g.item && g.dice && g.dice.n === (g.moves || []).length) ? g.dice : null;   // 이번 차례에 굴린 주사위
  const AK_AI_PHYS = { fr: .95, pw: 1.03 };   // [추가 12-22] AI전 알까기 물리
  const akPos = g => { const d = akDiceNow(g); return d && d.pre ? d.pre.map(p => ({ x: p.x, y: p.y, a: p.a })) : AK().posOf(g.moves, g.init); };
  const akCurseOn = (g, c) => (g && g.item && g.curse && g.curse.c === c) ? g.curse : null;   // 이 색에게 걸린 함정
  function akRollItem(list = AK_ITEMS) {
    const tot = list.reduce((a, x) => a + x.w, 0);
    let r = Math.random() * tot;
    for (const x of list) { r -= x.w; if (r < 0) return x; }
    return list[0];
  }
  // 떨어진 돌을 처음 자리(비어 있으면) 근처에 되살려요
  function akRevive(pos, init, color, k) {
    const n = pos.length, base = init || AK().initial(n / 2);
    let done = 0;
    for (let i = 0; i < n && done < k; i++) {
      if (pos[i].a || AK().colorOf(i, n) !== color) continue;
      const tries = [0, .06, -.06, .12, -.12, .18, -.18];
      for (const dx of tries) for (const dy of [0, color === 1 ? .07 : -.07]) {
        if (pos[i].a) break;
        const x = Math.min(.92, Math.max(.08, base[i].x + dx)), y = base[i].y + dy;
        if (pos.every((p, j) => !p.a || (p.x - x) ** 2 + (p.y - y) ** 2 > (AK().R * 2.3) ** 2)) { pos[i] = { x, y, a: 1 }; done++; }
      }
    }
    return done;
  }
  const akFree = (pos, i, x, y, k = 2.1) => pos.every((p, j) => j === i || !p.a || (p.x - x) ** 2 + (p.y - y) ** 2 > (AK().R * k) ** 2);
  async function akRoll() {
    const g = S.curGame;
    if (g && g.kind === "omok") return omRoll();
    if (!g || !g.item || g.status !== "active" || S.spectate) return;
    const len = (g.moves || []).length, mc = myColor(g), turn = len % 2 === 0 ? 1 : 2;
    if (mc !== turn || akDiceNow(g)) return;
    const it = akRollItem();
    let pos = AK().posOf(g.moves, g.init);
    const op = 3 - mc, n = pos.length, sh = Object.assign({}, g.shield || {});
    const alive = c => pos.map((p, i) => i).filter(i => pos[i].a && AK().colorOf(i, n) === c);
    const pickOne = arr => arr[(Math.random() * arr.length) | 0];
    const d = { n: len, id: it.id, by: S.uid, at: B.now() }, up = {};
    let note = "";
    if (it.pw) d.pw = it.pw;
    if (it.rnd) { d.pw = Math.round((0.5 + Math.random() * 1.3) * 100) / 100; note = e("이번 힘: ×{0}", d.pw); }
    if (it.fx) { d.fx = Object.assign({}, it.fx); if (d.fx.guard) d.fx.guard = mc; }
    if (it.rev) { const k = akRevive(pos, g.init, mc, it.rev); if (k) { d.pre = pos; note = e("알 {0}개가 돌아왔어요!", k); } else { d.pw = 1.3; note = e("떨어진 알이 없어서 대신 손가락 스냅(힘 1.3배)!"); } }
    if (it.orev) { const k = akRevive(pos, g.init, op, 1); if (k) d.pre = pos; else note = e("상대도 떨어진 알이 없어서 휴~ 아무 일 없어요."); }
    if (it.shield) { sh[mc] = 1; up.shield = sh; note = e("바둑통 방패 장착! 상대의 다음 공격을 막아요."); }
    if (it.self === "oops") {   // [추가] 삐끗한 손: 내 알 하나가 가장자리 쪽으로 조금
      const i = pickOne(alive(mc));
      if (i != null) { const p = pos[i], dx = p.x - .5, dy = p.y - .5, L = Math.hypot(dx, dy) || 1; for (const f of [.12, .08, .05]) { const x = Math.min(.95, Math.max(.05, p.x + dx / L * f)), y = Math.min(.95, Math.max(.05, p.y + dy / L * f)); if (akFree(pos, i, x, y)) { pos[i] = { x, y, a: 1 }; break; } } d.pre = pos; d.hit = i; }
    }
    // 공격·함정: 상대에게 방패가 있으면 막혀요
    const blocked = (it.atk || it.cu) && sh[op];
    if (blocked) { delete sh[op]; up.shield = Object.keys(sh).length ? sh : null; note = e("상대의 🛡️ 바둑통 방패에 막혔어요!"); }
    else if (it.cu) { up.curse = Object.assign({ c: op, id: it.id }, it.cu, it.cu.slip ? { ang: Math.round((Math.random() < .5 ? -1 : 1) * (it.cu.big ? 0.26 + Math.random() * 0.12 : 0.12 + Math.random() * 0.1) * 1000) / 1000 } : {}); note = e("상대의 다음 차례에 방해가 걸렸어요!"); }
    else if (it.atk === "missile" && alive(op).length < 2) { d.pw = 1.5; note = e("상대 알이 1개뿐이라 대신 힘센 손가락(힘 1.5배)!"); }
    else if (it.atk === "missile") {
      const i = pickOne(alive(op));
      if (i != null) {
        let dx = pos[i].x - .5, dy = pos[i].y - .5; const L = Math.sqrt(dx * dx + dy * dy) || 1; dx /= L; dy /= L;
        const sp = 0.36 * AK().MAXV,   // [수정] 확정으로 떨어지지 않게 (떨어질 확률 약 1/3)
         mvx = Math.round(dx * sp * 1e5) / 1e5, mvy = Math.round(dy * sp * 1e5) / 1e5;
        pos = AK().simulate(pos, i, mvx, mvy, false).after; d.pre = pos;
        d.hit = i; d.ms = { s: i, vx: mvx, vy: mvy };   // 다른 화면에서도 저격 장면을 똑같이 재생해요
      }
    } else if (it.atk === "bomb") {
      const t = alive(op);
      if (t.length >= 2) { const v = pickOne(t); pos[v] = Object.assign({}, pos[v], { a: 0 }); d.pre = pos; d.hit = v; }
      else { d.pw = 1.5; note = e("상대 알이 1개뿐이라 대신 힘센 손가락(힘 1.5배)!"); }
    } else if (it.atk === "magnet") {
      const i = pickOne(alive(op));
      if (i != null) {
        const p = pos[i], ex = p.x < .5 ? .04 : .96, ey = p.y < .5 ? .04 : .96;
        const tgt = Math.abs(ex - p.x) < Math.abs(ey - p.y) ? { x: ex, y: p.y } : { x: p.x, y: ey };
        for (const f of [.7, .55, .4, .25]) { const x = p.x + (tgt.x - p.x) * f, y = p.y + (tgt.y - p.y) * f; if (akFree(pos, i, x, y)) { pos[i] = { x, y, a: 1 }; break; } }
        d.pre = pos; d.hit = i;
      }
    } else if (it.atk === "tornado") {
      for (const i of alive(op)) for (let tr = 0; tr < 6; tr++) {
        const x = Math.min(.95, Math.max(.05, pos[i].x + (Math.random() * 2 - 1) * .08)), y = Math.min(.95, Math.max(.05, pos[i].y + (Math.random() * 2 - 1) * .08));
        if (akFree(pos, i, x, y)) { pos[i] = { x, y, a: 1 }; break; }
      }
      d.pre = pos;
    } else if (it.atk === "slide") {   // [추가] 미끄럼 알: 약한 저격
      const i = pickOne(alive(op));
      if (i != null) {
        const a0 = Math.random() * Math.PI * 2, sp = 0.22 * AK().MAXV, mvx = Math.round(Math.cos(a0) * sp * 1e5) / 1e5, mvy = Math.round(Math.sin(a0) * sp * 1e5) / 1e5;
        pos = AK().simulate(pos, i, mvx, mvy, false).after; d.pre = pos; d.hit = i; d.ms = { s: i, vx: mvx, vy: mvy };
      }
    } else if (it.atk === "wave" || it.atk === "scatter") {   // [추가] 파도(한 방향) · 회오리 바람(바깥쪽)
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], wd = dirs[(Math.random() * 4) | 0];
      for (const i of alive(op)) {
        const p = pos[i]; let ux = wd[0], uy = wd[1];
        if (it.atk === "scatter") { const dx = p.x - .5, dy = p.y - .5, L = Math.hypot(dx, dy) || 1; ux = dx / L; uy = dy / L; }
        for (const f of [.09, .06, .03]) { const x = Math.min(.95, Math.max(.05, p.x + ux * f)), y = Math.min(.95, Math.max(.05, p.y + uy * f)); if (akFree(pos, i, x, y)) { pos[i] = { x, y, a: 1 }; break; } }
      }
      d.pre = pos;
    } else if (it.atk === "swap") {
      const A = alive(mc), Bq = alive(op);
      if (A.length && Bq.length) { const i = pickOne(A), j = pickOne(Bq), t = { x: pos[i].x, y: pos[i].y }; pos[i] = { x: pos[j].x, y: pos[j].y, a: 1 }; pos[j] = { x: t.x, y: t.y, a: 1 }; d.pre = pos; }
    }
    if (it.again) d.again = 1;
    if (note) d.note = note;
    if (d.pre) d.pre = d.pre.map(p => ({ x: Math.round(p.x * 1e5) / 1e5, y: Math.round(p.y * 1e5) / 1e5, a: p.a ? 1 : 0 }));
    const r = await D.tx(`games/${g.id}/dice`, cur => (cur && cur.n === len) ? undefined : d).catch(() => ({ committed: false }));
    if (!r || !r.committed) return;
    if (Object.keys(up).length) await D.update(`games/${g.id}`, up).catch(() => {});
    const P = d.pre || pos;
    if (it.skip) {   // 엔진 고장: 빈 수를 넣어 상대 차례로
      const moves = (g.moves || []).concat({ s: -1, vx: 0, vy: 0, after: P.map(p => ({ x: p.x, y: p.y, a: p.a ? 1 : 0 })), it: "stall" });
      setTimeout(() => { D.update(`games/${g.id}`, { moves, turnAt: B.now(), dice: null }).catch(() => {}); }, 1800);   // 주사위 결과를 잠깐 보여 준 뒤
    } else if (d.pre) {
      // 저격 알·알 폭탄 등으로 승부가 갈렸는지 바로 확인
      const me = AK().aliveCount(d.pre, mc), o = AK().aliveCount(d.pre, op);
      if (!o || !me) {
        const moves = (g.moves || []).concat({ s: -1, vx: 0, vy: 0, after: d.pre, it: it.id });
        setTimeout(() => finishGame(g, moves, { winner: !o && me ? S.uid : !me && o ? (mc === 1 ? g.white : g.black) : null, reason: "out", moves: moves.length }), 1800);
      }
    }
  }
  // ===== [변경] 오목 토너먼트 = 오목 아이템전 =====
  //  5개 이상 이으면 승리(금수 없음), 내 차례마다 행운 주사위가 저절로 굴러가요.
  const OM_WIN = 5;
  //  판 상태(g.bd: 225칸 문자열, 0 빈칸 1 흑 2 백 3 바위)를 함께 저장해서 밀어내기·바꿔치기·바위가 가능해요.
  //  [변경] 오목 아이템 8가지 — 경기를 망칠 수 있는 바위 · 석화 · 먹물 같은 아이템은 뺐어요
  const OM_ITEMS = [
    { id: "o_skip", icon: "⏸️", name: "1턴 쉬기", desc: "내 돌을 두면 상대는 한 번 쉬고, 다시 내 차례가 와요. (쉴드에 막혀요)", w: 12, atk: "skip", grp: "atk" },
    { id: "o_double", icon: "✌️", name: "연속 바둑돌", desc: "이번 차례에 내 돌을 2개 연속으로 둬요!", w: 12, more: 1, grp: "boost" },
    { id: "o_ban", icon: "🚫", name: "금지 구역", desc: "판에서 한 곳을 눌러 그 둘레 3×3을 금지 구역으로 정하고(상대의 다음 차례에 못 둬요), 이어서 내 돌을 둬요. (쉴드에 막혀요)", w: 14, atk: "ban", grp: "atk" },
    { id: "o_move", icon: "🔀", name: "바둑돌 옮기기", desc: "판 위의 바둑돌 2~4개가 무작위로 옆 칸으로 옮겨져요. (내 돌 · 상대 돌 모두)", w: 18, mv: 1, grp: "boost" },
    { id: "o_pick", icon: "✂️", name: "돌 삭제", desc: "상대 돌 1개를 눌러서 없애요. (쉴드에 막혀요)", w: 12, atk: "pick", grp: "atk" },
    { id: "o_shield", icon: "🛡️", name: "쉴드", desc: "상대의 다음 돌 삭제 · 1턴 쉬기 · 금지 구역을 1번 막아 줘요.", w: 17, shield: 1, grp: "def" },
    { id: "o_chaos", icon: "🌋", name: "바둑판 대격변", desc: "(드물게) 판 위의 모든 돌이 무작위로 자리를 바꿔요!", w: 3, chaos: 1, grp: "boost" },
    { id: "o_power", icon: "💥", name: "파워 바둑돌", desc: "(드물게) 이번에 두는 내 돌 둘레 8칸의 돌들이 한 칸씩 바깥으로 밀려나요.", w: 6, power: 1, grp: "boost" },
    { id: "o_more", icon: "✌️", name: "연속 바둑돌 (두 번째)", desc: "", w: 0, hidden: 1, grp: "boost" }
  ];
  const ON = 15, ODIR = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const omParse = s => String(s || "").split("").map(Number);
  const omBd = g => g.bd ? omParse(g.bd) : Array.from(window.Renju.boardFromMoves(g.moves || []));
  const omCur = g => { const d = akDiceNow(g); return d && d.bd && akIsRevealed(g) ? omParse(d.bd) : omBd(g); };
  function omRun(b, idx, c) {
    const x = idx % ON, y = (idx / ON) | 0; let best = 0;
    for (const [dx, dy] of ODIR) {
      let n = 1;
      for (let k = 1; ; k++) { const nx = x + dx * k, ny = y + dy * k; if (nx < 0 || ny < 0 || nx >= ON || ny >= ON || b[ny * ON + nx] !== c) break; n++; }
      for (let k = 1; ; k++) { const nx = x - dx * k, ny = y - dy * k; if (nx < 0 || ny < 0 || nx >= ON || ny >= ON || b[ny * ON + nx] !== c) break; n++; }
      best = Math.max(best, n);
    }
    return best;
  }
  const omHasSix = (b, c) => b.some((v, i) => v === c && omRun(b, i, c) >= OM_WIN);   // 아이템 때문에 저절로 오목이 되면 안 돼요
  const omNoSix = b => !omHasSix(b, 1) && !omHasSix(b, 2);
  // 이 색이 가장 길게 이은 줄의 돌 목록
  function omLongest(b, c) {
    let best = [];
    b.forEach((v, i) => {
      if (v !== c) return;
      const x = i % ON, y = (i / ON) | 0;
      for (const [dx, dy] of ODIR) {
        const px = x - dx, py = y - dy; if (px >= 0 && py >= 0 && px < ON && py < ON && b[py * ON + px] === c) continue;   // 줄의 시작점에서만
        const line = []; let k = 0;
        while (true) { const nx = x + dx * k, ny = y + dy * k; if (nx < 0 || ny < 0 || nx >= ON || ny >= ON || b[ny * ON + nx] !== c) break; line.push(ny * ON + nx); k++; }
        if (line.length > best.length) best = line;
      }
    });
    return best;
  }
  const omNb = i => { const x = i % ON, y = (i / ON) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < ON && ny < ON) r.push(ny * ON + nx); } return r; };
  const omShuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 위험한 자리: 상대가 두면 5목 이상(빨강) / 4목(주황)
  function omThreats(b, c) {
    const out = [];
    b.forEach((v, i) => { if (v) return; b[i] = c; const n = omRun(b, i, c); b[i] = 0; if (n >= 4) out.push({ i, lv: n }); });
    const red = out.filter(h => h.lv >= 5);
    return (red.length ? red : out).slice(0, 12);
  }
  async function omRoll() {
    const g = S.curGame;
    if (!g || !g.item || g.status !== "active" || S.spectate) return;
    const len = (g.moves || []).length, mc = myColor(g), turn = len % 2 === 0 ? 1 : 2;
    if (mc !== turn || akDiceNow(g)) return;
    const it = akRollItem(OM_ITEMS), op = 3 - mc, sh = Object.assign({}, g.shield || {});
    const b = omBd(g), d = { n: len, id: it.id, by: S.uid, at: B.now() }, up = {};
    let note = "", nb = null;
    const cells = c => b.map((v, i) => v === c ? i : -1).filter(i => i >= 0);
    const tryPut = (cands, c) => { for (const i of omShuffle(cands)) { if (b[i]) continue; const t = b.slice(); t[i] = c; if (omNoSix(t)) return t; } return null; };
    if (it.gift) {
      const c = it.gift === "me" ? mc : op, near = [...new Set(cells(c).flatMap(omNb))].filter(i => !b[i]);
      nb = tryPut(near.length ? near : b.map((v, i) => i), c);
      if (!nb) note = e("빈칸이 없어서 아무 일 없어요.");
    }
    if (it.lucky) { nb = tryPut(b.map((v, i) => i), mc); if (!nb) note = e("빈칸이 없어서 아무 일 없어요."); }
    if (it.hint) { d.hint = omThreats(b.slice(), op); note = d.hint.length ? e("위험한 자리 {0}곳을 표시했어요.", d.hint.length) : e("지금은 위험한 자리가 없어요!"); }
    if (it.rock) {
      let best = null;
      cells(op).forEach(i => { const n = omRun(b, i, op); if (!best || n > best.n) best = { i, n }; });
      const ends = [];
      if (best) for (const [dx, dy] of ODIR) {
        const x = best.i % ON, y = (best.i / ON) | 0;
        for (const s of [1, -1]) { let k = 1; while (true) { const nx = x + dx * k * s, ny = y + dy * k * s; if (nx < 0 || ny < 0 || nx >= ON || ny >= ON) break; const v = b[ny * ON + nx]; if (v === op) { k++; continue; } if (!v) ends.push({ i: ny * ON + nx, len: k }); break; } }
      }
      ends.sort((p, q) => q.len - p.len);
      const pick = ends.length ? ends[0].i : null;
      if (pick != null) { nb = b.slice(); nb[pick] = 3; d.rock = pick; } else note = e("막을 줄이 없어서 아무 일 없어요.");
    }
    if (it.shield) { sh[mc] = 1; up.shield = sh; note = e("🛡️ 쉴드 장착! 상대의 다음 돌 삭제 · 1턴 쉬기 · 금지 구역을 막아요."); }
    if (it.more) { d.more = 1; note = e("이번 차례엔 돌을 2개 연속으로 둬요!"); }
    if (it.power) { d.power = 1; note = e("💥 파워 바둑돌! 둔 자리 둘레의 돌들이 밀려나요."); }
    if (it.mv) {   // 바둑돌 옮기기: 2~4개
      let t = b.slice(), moved = 0; const want = 2 + ((Math.random() * 3) | 0);
      for (const i of omShuffle(t.map((v, k) => v === 1 || v === 2 ? k : -1).filter(k => k >= 0))) {
        if (moved >= want) break;
        for (const j of omShuffle(omNb(i).filter(j => !t[j]))) { const u = t.slice(); u[j] = t[i]; u[i] = 0; if (omNoSix(u)) { t = u; moved++; break; } }
      }
      if (moved) { nb = t; note = e("바둑돌 {0}개가 옆 칸으로 옮겨졌어요!", moved); } else note = e("옮길 돌이 없어서 아무 일 없어요.");
    }
    if (it.chaos) {   // 대격변: 모든 돌을 무작위 새 자리로 (저절로 오목이 되지 않게)
      const st = b.map((v, k) => v === 1 || v === 2 ? v : 0).filter(Boolean);
      for (let tr = 0; tr < 80 && st.length; tr++) {
        const t = b.map(v => v === 3 ? 3 : 0), free = omShuffle(t.map((v, k) => v ? -1 : k).filter(k => k >= 0));
        st.forEach((c, k) => { t[free[k]] = c; });
        if (omNoSix(t)) { nb = t; break; }
      }
      note = nb ? e("🌋 대격변! 모든 돌의 자리가 바뀌었어요!") : e("대격변이 일어나려다 멈췄어요.");
    }
    const blocked = (it.atk || it.cu) && sh[op];
    if (blocked) { delete sh[op]; up.shield = Object.keys(sh).length ? sh : null; note = e("상대의 🛡️ 쉴드에 막혔어요!"); }
    else if (it.cu) {
      const cu = Object.assign({ c: op, id: it.id }, it.cu);
      if (it.cu.ink) { const st = cells(1).concat(cells(2)); const ctr = st.length ? st[(Math.random() * st.length) | 0] : 112; cu.ink = { x: ctr % ON, y: (ctr / ON) | 0, r: 2.6 }; }
      if (it.cu.ban) {   // 상대가 노리는 자리(없으면 가장 긴 줄 끝) 주변 3×3
        const th = omThreats(b.slice(), op), line = omLongest(b, op);
        const ctr = th.length ? th[0].i : line.length ? line[0] : 112;
        cu.ban = [ctr].concat(omNb(ctr)).filter(i => !b[i]);
        if (!cu.ban.length) cu.ban = [ctr];
      }
      up.curse = cu; note = e("상대의 다음 차례에 방해가 걸렸어요!");
    } else if (it.atk === "push" || it.atk === "wind") {
      let t = b.slice(), moved = 0;
      for (let k = 0; k < (it.atk === "wind" ? 2 : 1); k++) {
        const ops = omShuffle(t.map((v, i) => v === op ? i : -1).filter(i => i >= 0));
        let done = false;
        for (const i of ops) {
          for (const j of omShuffle(omNb(i).filter(j => !t[j]))) { const u = t.slice(); u[j] = op; u[i] = 0; if (omNoSix(u)) { t = u; done = true; break; } }
          if (done) break;
        }
        if (done) moved++;
      }
      if (moved) nb = t; else note = e("밀어낼 돌이 없어서 아무 일 없어요.");
    } else if (it.atk === "swap") {
      const A = omShuffle(cells(mc)), Bq = omShuffle(cells(op));
      outer: for (const i of A) for (const j of Bq) { const t = b.slice(); t[i] = op; t[j] = mc; if (omNoSix(t)) { nb = t; break outer; } }
      if (!nb) note = e("바꿀 돌이 없어서 아무 일 없어요.");
    } else if (it.atk === "aim" || it.atk === "stone") {
      // 상대가 가장 길게 이은 줄의 돌
      const line = omLongest(b, op);
      if (it.atk === "stone") {
        if (line.length) { const v = line[(line.length / 2) | 0]; nb = b.slice(); nb[v] = 3; d.hit = v; } else note = e("굳힐 돌이 없어서 아무 일 없어요.");
      } else {
        outer2: for (const i of omShuffle(line.slice())) for (const j of omShuffle(omNb(i).filter(j => !b[j]))) { const t = b.slice(); t[j] = op; t[i] = 0; if (omNoSix(t) && omRun(t, j, op) < omRun(b, i, op)) { nb = t; d.hit = i; break outer2; } }
        if (!nb) note = e("밀어낼 돌이 없어서 아무 일 없어요.");
      }
    } else if (it.atk === "shock") {
      const mv = (g.moves || []), mine = mv.map((m, k) => (k % 2 === (mc === 1 ? 0 : 1) && m >= 0 && b[m] === mc) ? m : -1).filter(m => m >= 0);
      const c0 = mine.length ? mine[mine.length - 1] : null;
      if (c0 != null) {
        const t = b.slice(), x0 = c0 % ON, y0 = (c0 / ON) | 0; let moved = 0;
        for (const i of omNb(c0)) {
          if (t[i] !== op) continue;
          const dx = (i % ON) - x0, dy = ((i / ON) | 0) - y0, nx = (i % ON) + dx, ny = ((i / ON) | 0) + dy;
          if (nx < 0 || ny < 0 || nx >= ON || ny >= ON || t[ny * ON + nx]) continue;
          const u = t.slice(); u[ny * ON + nx] = op; u[i] = 0; if (omNoSix(u)) { t[ny * ON + nx] = op; t[i] = 0; moved++; }
        }
        if (moved) { nb = t; note = e("상대 돌 {0}개가 튕겨 나갔어요!", moved); } else note = e("내 돌 둘레에 튕겨 낼 상대 돌이 없어요.");
      } else note = e("아직 내 돌이 없어서 아무 일 없어요.");
    } else if (it.atk === "swirl") {
      for (const c of omShuffle(cells(op))) {
        const x = c % ON, y = (c / ON) | 0;
        if (x < 1 || y < 1 || x > ON - 2 || y > ON - 2) continue;
        const ring = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([dx, dy]) => (y + dy) * ON + x + dx);
        const t = b.slice(); ring.forEach((r, k) => { t[ring[(k + 1) % 8]] = b[r]; });
        if (t.join("") !== b.join("") && omNoSix(t)) { nb = t; d.hit = c; break; }
      }
      if (!nb) note = e("돌릴 곳이 없어서 아무 일 없어요.");
    } else if (it.atk === "pick") {
      if (cells(op).length) { d.pick = "rm"; note = e("없앨 상대 돌을 눌러서 골라요!"); } else note = e("없앨 상대 돌이 없어요.");
    } else if (it.atk === "skip") {
      d.again = 1; note = e("내 돌을 두면 상대는 한 번 쉬어요!");
    } else if (it.atk === "ban") {
      d.pick = "ban"; note = e("금지 구역 가운데를 눌러 정하고, 이어서 내 돌을 두세요!");
    }
    if (it.again) d.again = 1;
    if (nb) d.bd = nb.join("");
    if (note) d.note = note;
    const r = await D.tx(`games/${g.id}/dice`, cur => (cur && cur.n === len) ? undefined : d).catch(() => ({ committed: false }));
    if (!r || !r.committed) return;
    if (Object.keys(up).length) await D.update(`games/${g.id}`, up).catch(() => {});
    if (it.skip) setTimeout(() => { D.update(`games/${g.id}`, { moves: (g.moves || []).concat(-1), bd: b.join(""), turnAt: B.now(), dice: null }).catch(() => {}); }, 1800);
  }
  // 이번 차례 제한 시간 (시간 폭탄이면 15초)
  function omLimit(g, color) {
    const cu = g && g.item && g.curse && g.curse.c === color && g.curse.tl ? g.curse.tl : 0;
    return cu ? Math.min(g.moveLimit || cu, cu) : g.moveLimit;
  }
  // 주사위 굴리는 장면 (모두의 화면에 한 번씩)
  //  [수정] 주사위가 멈추기 전에 판의 알이 먼저 바뀌어(사라져) 보이던 문제 → 결과가 나온 뒤에 판에 적용해요
  let akDiceSeen = "", akRevealed = "";
  const akDKey = (g, d) => g.id + ":" + d.n + ":" + d.at;
  const akIsRevealed = g => { const d = akDiceNow(g); return !!d && akRevealed === akDKey(g, d); };
  const akReveal = key => { if (akRevealed === key) return; akRevealed = key; setTimeout(() => { try { renderGame(); } catch (err) {} }, 0); };
  function akDiceFx(g) {
    const d = akDiceNow(g), wrap = $("#view-game .board-wrap");
    if (!d || !wrap) return;
    const key = g.id + ":" + d.n + ":" + d.at;
    if (akDiceSeen === key) return;
    const first = !akDiceSeen || !akDiceSeen.startsWith(g.id + ":");
    akDiceSeen = key;
    if (first && B.now() - d.at > 4000) { akReveal(key); return; }   // 경기에 늦게 들어왔으면 지난 주사위 장면은 생략
    if (d.follow) { akReveal(key); return; }   // 연속 바둑돌 두 번째: 주사위 장면 없이
    wrap.querySelectorAll(".ak-roll").forEach(x => x.remove());
    const it = akItem(d.id), el = document.createElement("div");
    el.className = "ak-roll"; el.innerHTML = `<div class="ak-roll-card"><div class="ak-roll-die">🎲</div><div class="ak-roll-reel"></div></div>`;
    wrap.appendChild(el);
    setTimeout(() => { if (el.isConnected) { akReveal(key); el.classList.add("out"); setTimeout(() => el.remove(), 400); } }, 6000);   // [수정 12-24] 무슨 일이 있어도 6초 뒤에는 주사위 장면을 치워요
    const reel = el.querySelector(".ak-roll-reel");
    const reduce = (() => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (err) { return false; } })();   // [수정 12-24] 이 값이 정의돼 있지 않아서 주사위 장면이 멈추고 「굴러가는 중」이 계속됐어요
    let k = 0, delay = 45;
    const spin = () => {
      const LS = itemsOf(g), x = LS[(Math.random() * LS.length) | 0];
      reel.innerHTML = `<b>${x.icon}</b><span>${esc(e(x.name))}</span>`;
      k++; delay *= 1.12;
      if (k < 16 && !reduce) setTimeout(spin, delay);
      else {
        el.classList.add("done"); akReveal(key);
        reel.innerHTML = `<b>${it.icon}</b><span>${esc(e(it.name))}</span><small>${esc(e(it.desc))}${d.note ? "<br>" + esc(d.note) : ""}</small>`;
        setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 400); }, 1900);
      }
    };
    spin();
  }
  // [변경] 내 차례가 되면 주사위가 저절로 굴러가요 (돌이 다 멈춘 뒤 잠깐 쉬었다가)
  let akAutoKey = "", akAutoT = null;
  function akAutoRoll(g) {
    const key = g.id + ":" + (g.moves || []).length;
    if (akAutoKey === key) return;
    akAutoKey = key;
    clearTimeout(akAutoT);
    let waited = 0;
    // [수정 12-24] 🎲 주사위가 계속 「굴러가는 중」으로 멈추던 버그: 굴리기가 실패하거나(통신 지연 · 동시에 바뀐 경기 기록) 바둑알이 멈추지 않은 채로 남으면
    //   다시 시도하지 않았어요 → 2.5초 안에 주사위가 안 생기면 다시 굴리고, 바둑알 멈춤은 최대 6초만 기다려요
    const retry = () => setTimeout(() => {
      const c2 = S.curGame;
      if (akAutoKey === key && c2 && c2.id === g.id && c2.status === "active" && (c2.moves || []).length === (g.moves || []).length && !akDiceNow(c2)) { akAutoKey = ""; try { renderGame(); } catch (err) {} }
    }, 2500);
    const go = () => {
      const cur = S.curGame;
      if (!cur || cur.id !== g.id || cur.status !== "active" || (cur.moves || []).length !== (g.moves || []).length || akDiceNow(cur)) { if (akAutoKey === key) akAutoKey = ""; return; }
      if (boardView && boardView.busy && waited < 6000) { waited += 300; akAutoT = setTimeout(go, 300); return; }
      akRoll().catch(() => {}).finally(retry);
    };
    akAutoT = setTimeout(go, 700);
  }
  // [추가 12-24] 🎲 주사위 감시: 2초마다 확인해서, 결과가 안 보이거나 내 차례인데 주사위가 안 굴러갔으면 다시 그려요(→ 다시 굴려요)
  setInterval(() => { try {
    const g = S.curGame; if (S.view !== "game" || !g || !g.item || g.status !== "active" || (g.kind !== "alkkagi" && g.kind !== "omok")) return;
    const d = akDiceNow(g), len = (g.moves || []).length, turn = len % 2 === 0 ? 1 : 2;
    if ((d && !akIsRevealed(g) && B.now() - (d.at || 0) > 6000) || (!d && myColor(g) === turn && !S.spectate && akAutoKey !== g.id + ":" + len)) renderGame();
  } catch (err) {} }, 2000);
  // 상태줄 아래 주사위 칸
  function akDiceBar(g) {
    let bar = $("#ak-dice");
    if (!bar) { const st = $("#g-status"); if (!st) return; st.insertAdjacentHTML("afterend", `<div class="ak-dice hidden" id="ak-dice"></div>`); bar = $("#ak-dice"); }
    if (!g || (g.kind !== "alkkagi" && g.kind !== "omok") || !g.item) { bar.classList.add("hidden"); return; }
    bar.classList.remove("hidden");
    const len = (g.moves || []).length, turn = len % 2 === 0 ? 1 : 2, mc = myColor(g), d = akDiceNow(g);
    const turnUid = turn === 1 ? g.black : g.white;
    let html;
    if (g.status === "active" && d && !akIsRevealed(g) && B.now() - (d.at || 0) > 6000) akReveal(akDKey(g, d));   // [수정 12-24] 주사위 장면이 끝나지 않아도 6초 뒤에는 결과를 보여 줘요
    if (g.status !== "active") html = `<span class="ak-d-tag">🎲 ${esc(e("아이템전"))}</span><span class="muted">${esc(g.kind === "omok" ? e("오목 · 행운 주사위") : e("바둑알 5개 · 행운 주사위"))}</span>`;
    else if (d && !akIsRevealed(g)) html = `<span class="ak-d-tag ak-d-spin">🎲</span><b class="ak-d-wait">${esc(e("행운 주사위가 굴러가는 중…"))}</b>`;
    else if (d) { const it = akItem(d.id); html = `<span class="ak-d-tag">🎲</span><span class="ak-d-res"><b>${it.icon} ${esc(e(it.name))}</b> <span>${esc(e(it.desc))}${d.note ? " · " + esc(d.note) : ""}</span></span>`; }
    else if (mc === turn && !S.spectate) { html = `<span class="ak-d-tag ak-d-spin">🎲</span><b class="ak-d-wait">${esc(e("행운 주사위가 굴러가는 중…"))}</b>`; akAutoRoll(g); }
    else html = `<span class="ak-d-tag">🎲</span><span class="muted">${esc(e("{0}님이 주사위를 굴릴 차례예요", nameOf(turnUid)))}</span>`;
    const sh = g.shield || {}, cuT = akCurseOn(g, turn), chips = [];
    [1, 2].forEach(c => { if (sh[c]) chips.push(`<span class="ak-chip def">🛡️ ${esc(nameOf(c === 1 ? g.black : g.white))} ${esc(e("방패"))}</span>`); });
    if (g.status === "active" && g.curse) { const ci = akItem(g.curse.id), who = nameOf(g.curse.c === 1 ? g.black : g.white);
      chips.push(`<span class="ak-chip trap">${ci.icon} ${esc(cuT && turn === mc && !S.spectate ? (g.curse.ban ? e("🚫 금지 구역(✕ 표시)에는 둘 수 없어요!") : g.curse.hide ? e("🙈 눈가리개! 상대 돌이 안 보여요") : g.curse.ink ? e("먹물 때문에 판 한쪽이 안 보여요!") : g.curse.tl ? e("시간 폭탄! 이번 차례는 15초 안에 둬야 해요") : g.curse.slip ? e("손가락에 기름이 묻었어요! 이번 튕기기 방향이 미끄러져요") : g.curse.blind ? e("먹물 때문에 조준선이 안 보여요!") : e("손가락이 꽁꽁 얼어서 이번 힘이 절반이에요")) : e("{0}님 다음 차례에 {1}", who, e(ci.name)))}</span>`); }
    if (chips.length) html += `<div class="ak-chips">${chips.join("")}</div>`;
    html += `<button type="button" class="ak-d-help" id="ak-items-btn">${esc(e("아이템 {0}가지 보기", itemsOf(g).length))}</button>`;
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }

    $("#ak-items-btn").onclick = () => modal(`<h3>🎲 ${esc(e("행운 주사위 아이템"))}</h3><div class="ak-items">${AK_GROUPS.filter(([gk]) => itemsOf(g).some(x => x.grp === gk)).map(([gk, gl]) => `<h4>${esc(e(gl))}</h4>` + itemsOf(g).filter(x => x.grp === gk).map(x => `<div><b>${x.icon} ${esc(e(x.name))}</b><span>${esc(e(x.desc))}</span></div>`).join("")).join("")}</div><div class="foot"><button class="btn" data-close>${esc(e("닫기"))}</button></div>`);
    akDiceFx(g);
  }

  // ===== [추가] 고의 낙구(패작) 막기 — 알까기 친구 랭크전 =====
  //  · 상대 알은 하나도 안 건드렸고, 상대 알 어느 쪽도 겨냥하지 않았는데(30° 밖) 내 알이 판 밖으로 떨어지면 「고의 낙구」로 봐요.
  //  · 처음 → 경고 (두 사람 화면에 크게 표시) / 최근 7일 안에 또 하면 → 그 경기 바로 끝, 두 사람 모두 −50점
  //  · 모든 기록은 선생님 [경기 기록] 탭 「🚨 고의 낙구 감시」에 남아요 (기보 보기 · 제재 취소 · 경고 지우기)
  const SD_PEN = 50, SD_DAYS = 7, SD_AIM = Math.cos(30 * Math.PI / 180);
  function sdOn(g) { return !!g && g.mode === "rank" && !g.tourney && !g.item && !isAiUid(g.black) && !isAiUid(g.white); }
  function akSelfDrop(pos, after, s, vx, vy, color) {
    const n = pos.length; let ownLost = 0;
    for (let i = 0; i < n; i++) {
      if (!pos[i] || !pos[i].a) continue;
      if (AK().colorOf(i, n) === color) { if (!after[i].a) ownLost++; continue; }
      if (!after[i].a || Math.abs(after[i].x - pos[i].x) + Math.abs(after[i].y - pos[i].y) > 1e-4) return false;   // 상대 알을 건드렸으면 정상 플레이
    }
    if (!ownLost) return false;
    const sp = Math.sqrt(vx * vx + vy * vy), p = pos[s];
    if (!sp || !p) return false;
    for (let i = 0; i < n; i++) {
      if (!pos[i].a || AK().colorOf(i, n) === color) continue;
      const dx = pos[i].x - p.x, dy = pos[i].y - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if ((dx * vx + dy * vy) / (d * sp) >= SD_AIM) return false;   // 상대 알 쪽으로 쐈다가 빗나간 건 실수로 봐요
    }
    return true;
  }
  const sdSeen = {};
  function sdShowWarn(g) {
    const w = g && g.sdWarn; if (!w || sdSeen[g.id] === w.at) return;
    const first = !(g.id in sdSeen); sdSeen[g.id] = w.at;
    if (first && B.now() - w.at > 20000) return;   // 예전에 나온 경고는 다시 띄우지 않아요
    document.querySelectorAll(".sd-warn").forEach(x => x.remove());
    const box = document.createElement("div");
    box.className = "sd-warn"; box.setAttribute("role", "alert");
    box.innerHTML = `<b>🚨 ${esc(e("고의 낙구 경고"))}</b><span>${esc(e("{0} 학생이 상대 알을 겨냥하지 않고 자기 알을 떨어뜨렸어요.", nameOf(w.uid)))}</span><small>${esc(e("한 번 더 하면 이 경기의 두 사람 모두 −{0}점이에요.", SD_PEN))}</small>`;
    document.body.appendChild(box);
    setTimeout(() => box.remove(), 6000);
  }
  // 선생님: 고의 낙구 기록 · 제재 취소 · 경고 지우기
  async function sdData() { return { log: (await D.get("sdlog").catch(() => null)) || {}, warn: (await D.get("sdw").catch(() => null)) || {} }; }
  async function sdUndo(gid) {
    if (!S.isMaster) return false;
    const lg = await D.get(`log/${gid}`).catch(() => null);
    if (!lg || lg.reason !== "selfdrop" || lg.voided) { toast(e("이미 취소했거나 제재 기록이 아니에요."), "bad"); return false; }
    if (!await confirmBox(e("고의 낙구 제재 취소"), e("{0}, {1} 학생에게 뺀 점수를 되돌려 줄까요?", esc(nameOf(lg.black)), esc(nameOf(lg.white))), e("제재 취소"))) return false;
    for (const uid of [lg.black, lg.white]) {
      const d = lg.deltas && lg.deltas[uid]; if (!d || !d.delta) continue;
      await D.tx(`users/${uid}`, u => { if (!u) return u; u.score = Math.max(0, (u.score ?? R.START_SCORE) - d.delta); return u; }).catch(() => {});
    }
    const up = { [`log/${gid}/voided`]: true };
    for (const uid of [lg.black, lg.white]) Object.assign(up, { [`userGames/${uid}/${gid}/delta`]: 0, [`userGames/${uid}/${gid}/note`]: e("고의 낙구 제재 취소") });
    const sl = (await D.get("sdlog").catch(() => null)) || {};
    for (const [k, v] of Object.entries(sl)) if (v && v.gid === gid && v.pen) up[`sdlog/${k}/undo`] = true;
    await D.update("", up);
    toast(e("제재를 취소하고 점수를 되돌렸어요."), "good");
    return true;
  }
  async function sdClear(uid) {
    if (!S.isMaster) return false;
    if (!await confirmBox(e("고의 낙구 경고 지우기"), e("{0} 학생의 최근 경고를 지울까요? 다음에 걸리면 다시 「경고」부터 시작해요.", esc(nameOf(uid))), e("경고 지우기"))) return false;
    await D.update("", { [`sdw/${uid}`]: null });
    toast(e("경고를 지웠어요."), "good");
    return true;
  }

  function onShot(sIdx, vx, vy) {
    const g = S.curGame;
    if (!g || g.status !== "active" || S.spectate || game() !== "alkkagi") return;
    const mc = myColor(g), turn = (g.moves || []).length % 2 === 0 ? 1 : 2;
    if (mc !== turn || AK().colorOf(sIdx, akPos(g).length) !== mc) return;
    if (g.item && (!akDiceNow(g) || !akIsRevealed(g))) return toast(e("🎲 주사위가 멈출 때까지 잠깐만 기다려 주세요!"), "bad");
    if (g.item && akItem(akDiceNow(g).id).skip) return toast(e("이번 차례는 쉬어가요."), "bad");
    commitShot({ s: sIdx, vx, vy });
  }
  async function commitShot(shot) {
    const g = S.curGame;
    if (!g || g.status !== "active") return;
    const prev = g.moves || [], color = prev.length % 2 === 0 ? 1 : 2, now = B.now();
    const pos = akPos(g);
    if (!pos[shot.s] || !pos[shot.s].a || AK().colorOf(shot.s, pos.length) !== color) return;
    const mover = color === 1 ? g.black : g.white, other = color === 1 ? g.white : g.black;
    if (g.moveLimit && turnElapsed(g) > g.moveLimit + 1500) return finishGame(g, prev, { winner: other, reason: "timeout", moves: prev.length });
    // [추가] 아이템전: 주사위 효과를 이번 샷에 적용
    const dz = akDiceNow(g), mv = { s: shot.s, vx: shot.vx, vy: shot.vy };
    if (g.item && (!dz || akItem(dz.id).skip)) return;
    if (dz) {
      const pw = dz.pw || 1;
      mv.vx = Math.round(shot.vx * pw * 1e5) / 1e5; mv.vy = Math.round(shot.vy * pw * 1e5) / 1e5; mv.it = dz.id;
      if (dz.fx) { mv.fx = Object.assign({}, dz.fx); if (mv.fx.mm) mv.fx.ms = shot.s; }
      if (dz.pre) mv.pre = dz.pre;
    }
    // [추가] 상대가 걸어 둔 함정(기름 묻은 손가락·언 손가락·먹물)이 이번 샷에 적용돼요
    const cu = akCurseOn(g, color);
    if (cu) {
      if (cu.pw) { mv.vx = Math.round(mv.vx * cu.pw * 1e5) / 1e5; mv.vy = Math.round(mv.vy * cu.pw * 1e5) / 1e5; }
      if (cu.ang) { const c0 = Math.cos(cu.ang), s0 = Math.sin(cu.ang), x0 = mv.vx, y0 = mv.vy; mv.vx = Math.round((x0 * c0 - y0 * s0) * 1e5) / 1e5; mv.vy = Math.round((x0 * s0 + y0 * c0) * 1e5) / 1e5; }
      mv.cu = cu.id;
    }
    if (g.aiLevel) { mv.vx = Math.round(mv.vx * AK_AI_PHYS.pw * 1e5) / 1e5; mv.vy = Math.round(mv.vy * AK_AI_PHYS.pw * 1e5) / 1e5; }   // [추가 12-22] 🤖 AI전만: 바둑돌 힘 3% 세게
    mv.fx = Object.assign({}, mv.fx || {}, { fr: ((mv.fx && mv.fx.fr) || 1) * AK_AI_PHYS.fr });   // [변경 12-22] 모든 알까기(AI전 · 랭크전 · 친구전): 알이 5% 더 미끄러져요(마찰 95%) — 이 수에 적어 둬서 다시 봐도 똑같아요
    const after = AK().simulate(pos, mv.s, mv.vx, mv.vy, false, mv.fx).after;
    mv.after = after;
    let sdN = 0;
    if (sdOn(g) && akSelfDrop(pos, after, mv.s, mv.vx, mv.vy, color)) {   // [추가] 고의 낙구 검사
      mv.sd = 1;
      const hist = (await D.get(`sdw/${mover}`).catch(() => null)) || {};
      sdN = Object.values(hist).filter(t => +t > now - SD_DAYS * 864e5).length + 1;
    }
    let moves = prev.concat(mv);
    if (sdN) {
      const key = B.newKey(), pen = sdN >= 2;
      await D.update("", { [`sdw/${mover}`]: pen ? null : Object.assign({}, (await D.get(`sdw/${mover}`).catch(() => null)) || {}, { [key]: now }),
        [`sdlog/${key}`]: { ts: now, gid: g.id, uid: mover, opp: other, n: sdN, pen } }).catch(() => {});
      if (pen) return finishGame(g, moves, { winner: null, reason: "selfdrop", by: mover, moves: moves.length });
      await D.update(`games/${g.id}`, { sdWarn: { uid: mover, at: now } }).catch(() => {});
    }
    if (dz && dz.again) moves = moves.concat({ s: -1, vx: 0, vy: 0, after, it: "again" });   // 한 번 더: 상대 차례를 빈 수로 넘겨요
    const me = AK().aliveCount(after, color), op = AK().aliveCount(after, 3 - color);
    if (!op || !me) return finishGame(g, moves, { winner: op === 0 && me > 0 ? mover : me === 0 && op > 0 ? other : null, reason: "out", moves: moves.length });
    if (moves.length >= 100) {
      const b = AK().aliveCount(after, 1), w = AK().aliveCount(after, 2);
      return finishGame(g, moves, { winner: b > w ? g.black : w > b ? g.white : null, reason: "limit", moves: moves.length });
    }
    await D.update(`games/${g.id}`, g.item ? Object.assign({ moves, turnAt: now, dice: null }, cu ? { curse: null } : {}) : { moves, turnAt: now });
  }

  let aiFails = 0;
  // ===== [추가] ⚾ 야구: 투수가 던지면 g.pitch, 타자가 치면(또는 그냥 보내면) 결과까지 기록 =====
  const BB = () => window.Baseball;
  function bbRules() { const st = settings(); return { inn: Math.max(1, Math.min(3, Math.round(Number(st.bbInnings) || 3))), cap: 0 }; }   // [변경 12-14] 점수 제한 없이 3아웃이 되어야 공수 교대
  // [추가 12-28] ⚾ 제1회 야구 토너먼트 우승자 전용 유니폼 「마운드 가장 높은 곳에 선 자」 — 우승자는 자기 화면에서 저절로 받아요 (bbmound/{학생})
  const bbMoundOk = uid => !!(S.bbmound || {})[uid];
  function bbMoundCheck() {
    if (game() !== "baseball" || !S.uid || S.isMaster || bbMoundOk(S.uid) || bbMoundCheck.sent) return;
    const t = S.tourney, champ = (t && t.no === 1 && t.status === "done" && t.champion) || (S.bbHist1 && S.bbHist1.champion) || null;
    if (champ !== S.uid) return;
    bbMoundCheck.sent = true; D.update("", { [`bbmound/${S.uid}`]: B.now() }).then(() => toast(e("⚾ 우승 유니폼 「마운드 가장 높은 곳에 선 자」를 받았어요! 선수 꾸미기에서 입을 수 있어요"), "good")).catch(() => { bbMoundCheck.sent = false; });
  }
  // 선수 꾸미기: bbkit/{학생} = { name, num, cap, top, pants, gold } · 황금 유니폼은 bbgold/{학생} 이 있어야 보여요
  // [추가] 🏆 승리의 장비 (승리의 스킨을 받은 학생이 켜 두면 상대 화면에도 보여요)
  function vicEquip(uid, f) { if (!uid || isAiUid(uid)) return false; const u = S.users[uid]; return !!(u && u[f] && hasVictory(uid)); }
  function bbKitRaw(uid, sport) {
    if (!uid || isAiUid(uid)) return null;
    const k = (S.bbkit || {})[uid], vic = vicEquip(uid, "vuni"); if (!k && !vic) return null;   // [추가 12-28] mound = 「마운드 가장 높은 곳에 선 자」
    const mound = !!(k && k.mound && bbMoundOk(uid));
    return Object.assign({}, k || {}, { gold: !mound && !!(k && k.gold && (S.bbgold || {})[uid]), vic: !mound && vic, mound });
  }
  let bbAiSw = null;
  function bbViewProps(g) {
    return { play: g.status === "active" && g.play && g.play.n === (g.moves || []).length ? g.play : null, playMe: g.play ? bbPlayRole(g) : null,
      moves: g.moves || [], rules: g.bb, pitch: g.status === "active" && g.pitch && g.pitch.n === (g.moves || []).length ? g.pitch : null,
      kits: { 1: bbKitRaw(g.black), 2: bbKitRaw(g.white) }, mast: { 1: bbMast(g.black, g), 2: bbMast(g.white, g) }, ars: { 1: bbArs(g.black, g), 2: bbArs(g.white, g) }, gear: { 1: vicEquip(g.black, "vgear"), 2: vicEquip(g.white, "vgear") }, names: [nameOf(g.black, { level: g.aiLevel }), nameOf(g.white, { level: g.aiLevel })], over: g.status === "finished" };
  }
  // [추가] 구종 숙련도 레벨 { 구종: Lv } — AI는 난이도에 따라 정해져요
  function bbMast(uid, g) {
    const B0 = BB(), out = {};
    if (isAiUid(uid)) { const lv = (g && g.aiLevel) === "hard" ? 4 : (g && g.aiLevel) === "normal" ? 2 : 1; for (const t of B0.TYPES) out[t] = lv; return out; }
    const m = (S.bbm || {})[uid] || {}; for (const t of B0.TYPES) out[t] = B0.lvOf(m[t] || 0); return out;
  }
  // [추가] 너클 300판 · 스위퍼 50판 · 서클체인지 70판 · 포크 100판 — 야구 경기 수(랭크 · 일반 · AI 모두)
  const bbGamesN = () => Object.keys(userGames || {}).length;
  const bbPiOpen = t => !(BB().UNLOCK[t] > bbGamesN());
  function bbArs(uid, g) {
    if (isAiUid(uid)) return BB().arsOf(BB().AI_ARS[(g && g.aiLevel) || "normal"]);
    const a = BB().kitOf(((S.bbkit || {})[uid]) || {}, 1).ars;
    if (uid !== S.uid) return a;
    const ok = a.filter(bbPiOpen); for (const t of BB().DEF_ARS) if (ok.length < 3 && !ok.includes(t)) ok.push(t);   // 잠긴 구종은 기본 구종으로 바꿔 던져요
    return ok;
  }
  async function bbPitch(p, gIn) {
    const g = gIn || S.curGame; if (!g || g.status !== "active" || game() !== "baseball") return;
    const tn = BB().turn(g), moves = g.moves || [];
    if (tn.phase !== "pitch") return;
    if (!gIn && (S.spectate || myColor(g) !== tn.pitColor)) return;
    if (!BB().P[p.t] || !(p.z >= 0 && p.z < 25)) return;
    const pitU = tn.pitColor === 1 ? g.black : g.white;
    if (p.t !== "fb" && !bbArs(pitU, g).includes(p.t)) return;   // [추가] 고른 3개 구종 + 직구만
    if (g.moveLimit && turnElapsed(g) > g.moveLimit + 1500) return finishGame(g, moves, { winner: tn.pitColor === 1 ? g.white : g.black, reason: "timeout", moves: moves.length });
    const ok5 = v => v != null && isFinite(v) && v >= 0 && v < 5, xy = ok5(p.x) && ok5(p.y) ? { x: +(+p.x).toFixed(2), y: +(+p.y).toFixed(2) } : {};   // [추가] 자유 조준 위치
    // [변경 12-14] 💪 투구 파워: 100%(게이지 꼭대기)로 던지면 반드시 실투! (공이 가운데로 힘없이 몰려요) · 너무 약해도 가끔 실투
    const pw = p.pw != null && isFinite(p.pw) ? Math.max(0, Math.min(1, +p.pw)) : .75;
    const misP = pw >= .95 ? 1 : pw < .5 ? .25 + (.5 - pw) * .4 : pw < .75 ? .05 : .02, extra = { pw: +pw.toFixed(2) };
    if (xy.x != null && Math.random() < misP) { const f = .7 + Math.random() * .25; xy.x = +(xy.x + (2.5 - xy.x) * f).toFixed(2); xy.y = +(xy.y + (2.5 - xy.y) * f).toFixed(2); extra.mis = 1; }
    if (p.t === "kn" && xy.x != null) { xy.x = +Math.max(.05, Math.min(4.95, xy.x + (Math.random() - .5) * .9)).toFixed(2); xy.y = +Math.max(.05, Math.min(4.95, xy.y + (Math.random() - .5) * .9)).toFixed(2); }   // 너클: 던진 사람도 어디로 갈지 몰라요
    extra.lv = bbMast(pitU, g)[p.t] || 1;
    if (!isAiUid(pitU)) {   // 숙련도: 던질 때마다 1씩
      const cnt = (((S.bbm || {})[pitU] || {})[p.t] || 0) + 1, B0 = BB();
      D.update("", { [`bbm/${pitU}/${p.t}`]: cnt }).catch(() => {});
      if (pitU === S.uid && B0.LV_AT.includes(cnt) && cnt > 0) toast(e("{0} 숙련도 Lv{1}! 공이 더 위력적이에요 💪", B0.P[p.t].name, B0.lvOf(cnt)), "good");
    }
    const z2 = xy.x != null ? Math.floor(xy.y) * 5 + Math.floor(xy.x) : p.z;
    await D.update(`games/${g.id}`, { pitch: Object.assign({ n: moves.length, t: p.t, z: z2 }, xy, extra), turnAt: B.now() });
  }
  async function bbSwing(sw, gIn) {
    const g = gIn || S.curGame; if (!g || g.status !== "active" || game() !== "baseball") return;
    const tn = BB().turn(g), moves = g.moves || [];
    if (tn.phase !== "bat" || !g.pitch) return;
    if (!gIn && (S.spectate || myColor(g) !== tn.batColor)) return;
    const k = g.id + ":" + moves.length; if (bbDone.has(k)) return; bbDone.add(k);
    const s = sw && sw.sw >= 0 ? sw.sw : -1, te = s >= 0 ? Math.max(-2000, Math.min(2000, Math.round(sw.te || 0))) : 0;
    const ok5 = v => v != null && isFinite(v) && v >= 0 && v < 5, sp = s >= 0 && ok5(sw.sx) && ok5(sw.sy) ? { x: +(+sw.sx).toFixed(2), y: +(+sw.sy).toFixed(2) } : null;
    const batU0 = tn.batColor === 1 ? g.black : g.white, batKit = BB().kitOf(bbKitRaw(batU0) || {}, tn.batColor), batter = BB().batterOf(batKit, tn.st);   // [추가 12-13] 지금 타자의 능력치
    if (isAiUid(batU0)) { const lv = { easy: 4, normal: 5, hard: 6 }[g.aiLevel] || 5; Object.assign(batter, { ct: lv, pw: lv, sp: lv, rn: lv }); }
    const bunt = !!(sw && sw.bunt && s >= 0);   // [추가 12-14] 🏏 번트
    const rec = { t: g.pitch.t, z: g.pitch.z, s, te, r: bunt ? BB().resolveBunt(g.pitch, s, te, Math.random, sp, batter) : BB().resolve(g.pitch, s, te, Math.random, sp, batter) };
    if (bunt) rec.bu = 1;
    if (rec.r === "GO" && tn.st && tn.st.bases && tn.st.bases[0] && tn.st.outs < 2 && Math.random() < .6) rec.r = "DP";   // [추가] 1루 주자 + 땅볼 → 60% 병살타
    if (g.pitch.x != null) { rec.x = g.pitch.x; rec.y = g.pitch.y; }
    if (g.pitch.pw != null) rec.pw = g.pitch.pw; if (g.pitch.mis) rec.mis = 1; if (g.pitch.lv > 1) rec.lv = g.pitch.lv;
    if (rec.r === "B" && BB().wildOut(g.pitch) && tn.st && tn.st.bases && tn.st.bases.some(Boolean) && Math.random() < .4) rec.r = "WP";   // [추가] 너무 빠진 공 → 40% 폭투 (주자가 있을 때)
    if (sp) { rec.sx = sp.x; rec.sy = sp.y; }
    if (boardView && boardView.contact && S.curGame && S.curGame.id === g.id) boardView.contact(rec.r, moves.length);   // [추가 12-13] 맞는 순간 바로 "딱!" (서버를 기다리지 않아요)
    if (window.BBPlay && BBPlay.PLAYABLE.includes(rec.r)) {   // [추가] ⚾ 친 공은 야구장 전체 화면에서 주루 · 송구로 결과를 정해요
      const seed = (Math.random() * 2147483646 | 0) + 1, batU = tn.batColor === 1 ? g.black : g.white;
      const lefty = batter.bat === "L", rnAvg = (batKit.lineup || []).reduce((a, p) => a + (p.rn || 5), 0) / Math.max(1, (batKit.lineup || []).length);
      const rfB = +(1 - .03 * ((batter.sp || 5) - 5)).toFixed(3), rfR = +(1 - .03 * ((isAiUid(batU0) ? batter.rn : rnAvg || 5) - 5)).toFixed(3);
      const h = BBPlay.make(rec.r, seed, tn.st.bases, tn.st.outs, lefty, [rfB, rfR, rfR, rfR]), now0 = B.now();
      const play = { n: moves.length, h, rec, at: now0 + 300 };   // [변경] 450 → 300ms: 맞자마자 야구장 화면으로
      if (!BBPlay.offChoices(h).length) {   // 고를 게 없으면(뜬공 · 홈런 · 주자 없는 땅볼) 바로 결과까지 정해 두고 화면만 실시간으로
        play.off = { x: [], at: now0, auto: 1 };
        const res = BBPlay.resolve(h, [], BBPlay.aiDef(h, [])); play.res = Object.assign(res, { at: now0, end: BBPlay.endAt(play, res) });
      }
      await D.update(`games/${g.id}`, { play, turnAt: now0 }).catch(() => {});
      return;
    }
    const next = moves.concat(rec), st = BB().state(next, g.bb);
    if (st.over) {
      const w = st.winner === 1 ? g.black : st.winner === 2 ? g.white : null;
      await D.update(`games/${g.id}`, { moves: next, pitch: null }).catch(() => {});
      return finishGame(g, next, { winner: w, reason: st.winner === 0 ? "bb_draw" : st.ev && st.ev.walkoff ? "bb_walkoff" : "bb", moves: next.length, score: st.sc.join(":") });
    }
    await D.update(`games/${g.id}`, { moves: next, pitch: null, turnAt: B.now() });
  }
  const bbDone = new Set(); let bbAiKey = "";
  // ===== [추가] ⚾ 인플레이 진행: 공격 선택 → 수비 선택 → 결과 → 기록 (두 선수 화면 누구든 처리 · 같은 일을 두 번 하지 않게 tx) =====
  const bbPlayRole = g => { const tn = BB().turn(g), mc = myColor(g); if (!mc || S.spectate) return null; const off = BB().state(g.moves || [], g.bb).half === 0 ? 1 : 2; return mc === off ? "off" : "def"; };
  async function bbPlayOff(x, gIn) {
    const g = gIn || S.curGame; if (!g || !g.play) return;
    if (!gIn && bbPlayRole(g) !== "off") return;
    const n = g.play.n;
    await D.tx(`games/${g.id}/play`, cur => { if (cur === null) return null; if (!cur || cur.n !== n || cur.off || cur.res) return; cur.off = { x: (x || []).slice(0, 4).map(v => v ? 1 : 0), at: B.now() }; const r = BBPlay.resolve(cur.h, cur.off.x, BBPlay.aiDef(cur.h, cur.off.x)); cur.res = Object.assign(r, { at: B.now(), end: BBPlay.endAt(cur, r) }); return cur; }).catch(() => {});
  }
  async function bbPlaySel(x) {   // [추가] 고른 주루를 저장해 두면 시간이 끝나도 그대로 달려요
    const g = S.curGame; if (!g || !g.play || g.play.off || bbPlayRole(g) !== "off") return;
    await D.update(`games/${g.id}/play`, { sel: (x || []).slice(0, 4).map(v => v ? 1 : 0) }).catch(() => {});
  }
  async function bbPlayDef(id, gIn) {
    const g = gIn || S.curGame; if (!g || !g.play || !g.play.off) return;
    if (!gIn && bbPlayRole(g) !== "def") return;
    const n = g.play.n;
    await D.tx(`games/${g.id}/play`, cur => { if (cur === null) return null; if (!cur || cur.n !== n || !cur.off || cur.res) return; cur.def = { id, at: B.now() }; { const r = BBPlay.resolve(cur.h, cur.off.x || [], id); cur.res = Object.assign(r, { at: B.now(), end: BBPlay.endAt(cur, r) }); } return cur; }).catch(() => {});
  }
  let bbPlayBusy = false;
  // ===== [추가] 야구 초보 가이드 (AI 쉬움) — 지금 할 일 + 방금 일어난 일 + 기본 규칙 =====
  const BB_EV_HELP = { BU: "번트! 배트에 살짝 대서 공을 굴렸어요.", BF: "번트 파울: 스트라이크 하나. 2스트라이크에서 번트 파울이면 삼진이에요!", SAC: "희생 번트: 타자는 아웃됐지만 주자가 한 베이스 나아갔어요.", BH: "번트 안타: 수비가 공을 집기 전에 1루에 먼저 도착했어요!",
    B: "⚪ 볼: 투수 공이 네모(스트라이크 존) 밖으로 갔고 타자가 안 쳤어요. 볼 4개면 타자가 공짜로 1루에 가요 (볼넷).",
    CS: "🟡 스트라이크: 공이 네모 안으로 왔는데 타자가 안 쳤어요. 스트라이크 3개면 삼진 아웃!",
    SW: "🟡 헛스윙: 휘둘렀지만 못 맞혔어요. 이것도 스트라이크예요.",
    F: "🟠 파울: 공을 맞혔지만 옆으로 나갔어요. 스트라이크 2개 전까지는 스트라이크로 쳐요 (2개일 땐 그대로).",
    GO: "🔴 땅볼 아웃: 땅으로 굴러간 공을 수비가 잡아 1루에 먼저 던졌어요.",
    FO: "🔴 뜬공 아웃: 공이 땅에 떨어지기 전에 수비가 잡으면 바로 아웃이에요.",
    DP: "🔴 병살타: 한 번에 아웃 2개! 주자와 타자가 모두 아웃됐어요.",
    TO: "🔴 주루사: 무리하게 달리다가 공이 먼저 도착해서 아웃됐어요.",
    FC: "🟠 야수 선택: 타자는 살았지만 수비가 앞 주자를 아웃시켰어요.",
    "1B": "🟢 안타: 타자가 1루까지 살아 나갔어요!", IS: "🟢 내야 안타: 내야로 굴렀지만 타자가 더 빨리 1루에 도착했어요!",
    "2B": "🟢 2루타: 타자가 2루까지 갔어요!", "3B": "🟢 3루타: 타자가 3루까지 갔어요!",
    HR: "🎉 홈런: 공이 담장을 넘어가서 모든 주자와 타자가 홈에 들어와 점수!", IHR: "🎉 그라운드 홈런: 담장은 안 넘었지만 홈까지 달려 들어왔어요!",
    WP: "🟢 폭투: 투수 공이 너무 빗나가서 주자가 한 베이스씩 갔어요."
  };
  function bbGuide(g, bbt, mc) {
    const el = $("#bb-guide"); if (!el) return;
    const easy = g.aiLevel === "easy" && [g.black, g.white].some(u => String(u).startsWith("ai:")) && mc;
    if (!easy || g.status !== "active") { el.classList.add("hidden"); return; }
    let off = false; try { off = localStorage.getItem("bbGuideOff") === "1"; } catch (_) {}
    const st = bbt.st, me = mc === bbt.pitColor ? "pit" : mc === bbt.batColor ? "bat" : "";
    let now = "", tip = "";
    if (bbt.phase === "play") {
      if (g.play && g.play.res) { now = "👀 공이 날아가는 걸 지켜봐요"; tip = "수비수가 공을 잡아 베이스로 던져요. 주자보다 공이 먼저 도착하면 OUT, 주자가 먼저면 SAFE예요."; }
      else if (me === "bat") { now = "🏃 공을 맞혔어요! 주자를 달리게 해요"; tip = "방향키 ↑ = 2루, ← = 3루, ↓ = 홈까지 달려요. 너무 욕심내면 아웃! 잘 모르겠으면 그냥 두면 안전하게 한 베이스씩 가요. 달리다가 → 를 누르면 1루로 돌아와요 (귀루)."; }
      else { now = "🧤 상대가 공을 쳤어요"; tip = "수비는 자동이에요. 수비수가 공을 잡아 알아서 던져요."; }
    } else if (me === "pit") {
      if (bbt.phase === "pitch") { now = "⚾ 내가 투수예요. 공을 던져요"; tip = "① 존 오른쪽 파란 동그라미에서 구종을 골라요 (숫자키 1~4) → ② 네모(스트라이크 존)에서 던질 곳을 누르면 바로 파워 게이지가 오르내려요 (방향키로 옮기고 Space도 돼요) → ③ 원하는 힘에서 한 번 더 눌러요. 링이 작을수록(초록 '지금!') 정확해요. 단, 100%까지 꽉 채우면 투수 머리 위에 느낌표가 뜨고 실투가 나와요! 가운데로 던지면 맞기 쉬우니 네모 모서리를 노려 봐요!"; }
      else { now = "⚾ 공이 날아가는 중"; tip = "타자가 치는지 지켜봐요."; }
    } else if (me === "bat") {
      if (bbt.phase === "pitch") { now = "🏏 내가 타자예요. 투수가 준비 중"; tip = "공이 오면 노란 미트 커서(타원)를 마우스 · 방향키로 공이 올 자리에 맞추고, 공이 네모에 닿을 때 클릭(또는 Space)해서 휘둘러요. 타원 가운데에 맞을수록 멀리 날아가요."; }
      else { now = "🏏 지금! 공을 쳐요"; tip = "공이 날아오는 자리에 노란 미트 커서를 맞추고 타이밍 맞춰 클릭 · Space · 오른쪽 아래 [스윙]! 주자를 보내고 싶으면 [번트] 버튼(B키)을 켜고 공에 배트만 대 보세요. 공이 네모 밖이면 안 치고 참는 게 좋아요 (볼 4개면 1루로 걸어 나가요)."; }
    }
    const ev = st.ev && st.ev.r, evTxt = ev && BB_EV_HELP[ev] ? BB_EV_HELP[ev] : "";
    const dots = (n, max, c) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? c : ""}"></i>`).join("");
    const key = [off, now, tip, evTxt, st.b, st.s, st.outs, st.bases.join("")].join("|");
    if (el.dataset.k === key) { el.classList.remove("hidden"); return; }
    el.dataset.k = key; el.classList.remove("hidden");
    if (off) { el.innerHTML = `<button type="button" class="bbg-open">📘 야구 가이드 보기</button>`; }
    else el.innerHTML = `
      <div class="bbg-top"><b>📘 야구 가이드</b><button type="button" class="bbg-close" aria-label="가이드 숨기기">숨기기 ✕</button></div>
      <div class="bbg-now"><b>${esc(now)}</b><p>${esc(tip)}</p></div>
      ${evTxt ? `<div class="bbg-ev"><small>방금 일어난 일</small><p>${esc(evTxt)}</p></div>` : ""}
      <div class="bbg-cnt"><span>B 볼 ${dots(st.b, 3, "b")}</span><span>S 스트라이크 ${dots(st.s, 2, "s")}</span><span>O 아웃 ${dots(st.outs, 2, "o")}</span><span>주자 ${st.bases.some(Boolean) ? st.bases.map((v, i) => v ? (i + 1) + "루" : "").filter(Boolean).join(" · ") : "없음"}</span></div>
      <details class="bbg-rule"><summary>야구 기본 규칙 한눈에 보기</summary><ul>
        <li>두 팀이 번갈아 공격(타자)과 수비(투수)를 해요. 점수를 더 많이 낸 팀이 이겨요.</li>
        <li>타자가 1루 → 2루 → 3루를 돌아 <b>홈</b>에 들어오면 1점!</li>
        <li><b>스트라이크 3개</b> = 삼진 아웃 · <b>볼 4개</b> = 볼넷(1루로 걸어가요)</li>
        <li><b>아웃 3개</b>가 되면 공격과 수비가 바뀌어요. 위·아래(초·말)를 한 번씩 하면 1회가 끝나요.</li>
        <li>친 공을 땅에 떨어지기 전에 잡으면 아웃 · 땅볼은 수비가 공을 1루에 먼저 던지면 아웃</li>
        <li>담장을 넘기면 <b>홈런</b>! 주자까지 모두 점수가 나요.</li>
      </ul></details>`;
    const c = el.querySelector(".bbg-close"), o = el.querySelector(".bbg-open");
    c && c.addEventListener("click", () => { try { localStorage.setItem("bbGuideOff", "1"); } catch (_) {} el.dataset.k = ""; bbGuide(g, bbt, mc); });
    o && o.addEventListener("click", () => { try { localStorage.removeItem("bbGuideOff"); } catch (_) {} el.dataset.k = ""; bbGuide(g, bbt, mc); });
  }
  async function bbPlayTick() {
    const g = S.curGame; if (!g || g.kind !== "baseball" || g.status !== "active" || !g.play || !window.BBPlay || S.spectate || !myColor(g) || bbPlayBusy) return;
    const p = g.play, moves = g.moves || []; if (p.n !== moves.length) return;
    const now = B.now(), st = BB().state(moves, g.bb), offC = st.half === 0 ? 1 : 2, offU = offC === 1 ? g.black : g.white, defU = offC === 1 ? g.white : g.black, lvl = g.aiLevel || "normal";
    bbPlayBusy = true;
    try {
      if (!p.off && now > p.at + 350) {
        if (isAiUid(offU) && now > p.at + 700) return await bbPlayOff(BBPlay.aiOff(p.h, lvl), g);
        if (now > p.at + BBPlay.offMs(p.h)) return await bbPlayOff(p.sel || [], g);   // 시간 초과: 고른 대로 달려요 (안 골랐으면 한 베이스씩)
        return;
      }
      if (p.off && !p.res) {
        const opts = BBPlay.defChoices(p.h, p.off.x || []);
        if (!opts.length || now > p.off.at + 700) return await bbPlayDef(BBPlay.aiDef(p.h, p.off.x || []), g);   // [변경] 송구는 언제나 AI가 자동으로
        return;
      }
      if (p.res && now > (p.res.end || p.res.at + BBPlay.RES_MS)) {   // 결과 화면이 끝나면 기록에 남기고 다음 타석으로
        const rec = Object.assign({}, p.rec, { r: "IP", ip: { b: p.res.b, runs: p.res.runs, outs: p.res.outs, lab: p.res.lab, hit: !!p.res.hit, h: { t: p.h.type, a: p.h.ang, d: p.h.d } } });
        const next = moves.concat(rec), st2 = BB().state(next, g.bb);
        const r = await D.tx(`games/${g.id}/play`, cur => { if (cur === null) return null; if (!cur || cur.n !== p.n || cur.done) return; cur.done = 1; return cur; }).catch(() => ({ committed: false }));
        if (!r || !r.committed) return;
        if (st2.over) {
          const w = st2.winner === 1 ? g.black : st2.winner === 2 ? g.white : null;
          await D.update(`games/${g.id}`, { moves: next, pitch: null, play: null }).catch(() => {});
          return finishGame(g, next, { winner: w, reason: st2.winner === 0 ? "bb_draw" : st2.ev && st2.ev.walkoff ? "bb_walkoff" : "bb", moves: next.length, score: st2.sc.join(":") });
        }
        await D.update(`games/${g.id}`, { moves: next, pitch: null, play: null, turnAt: B.now() }).catch(() => {});
      }
    } finally { bbPlayBusy = false; }
  }
  setInterval(() => { bbPlayTick().catch(() => {}); }, 300);

  function maybeTriggerAiMove(g) {
    if (g && g.kind === "baseball" && g.status === "active" && g.matchType === "ai" && !S.spectate) {
      const tn = BB().turn(g); if (tn.phase === "play" || g.play) return;   // [추가] 인플레이(주루 · 송구)는 bbPlayTick이 맡아요
      const uid = tn.color === 1 ? g.black : g.white, key = g.id + ":" + (g.moves || []).length + ":" + tn.phase;
      if (aiTimeout && bbAiKey !== key) { clearTimeout(aiTimeout); aiTimeout = null; }   // [수정] 지난 차례 예약이 남아 있으면 새 차례로 바꿔요
      if (!String(uid).startsWith("ai:") || aiTimeout) return;
      bbAiKey = key;
      let bdec = null;
      if (tn.phase !== "pitch" && g.pitch) {   // [추가] AI 타자: 미리 정해서 화면에 같은 타이밍으로 스윙 모션
        bdec = BB().aiSwing(g.pitch, tn.st, g.aiLevel || "normal");
        bbAiSw = Object.assign({ n: g.pitch.n }, bdec);
        if (boardView && boardView.set) boardView.set({ aiSwing: bbAiSw });
      }
      aiTimeout = setTimeout(async () => {
        aiTimeout = null;
        const cur = S.curGame; if (!cur || cur.id !== g.id || cur.status !== "active") return;
        const t2 = BB().turn(cur); if (cur.id + ":" + (cur.moves || []).length + ":" + t2.phase !== key) return;
        try {
          if (t2.phase === "pitch") await bbPitch(BB().aiPitch(t2.st, cur.aiLevel || "normal", Math.random, bbArs(t2.pitColor === 1 ? cur.black : cur.white, cur)), cur);
          else await bbSwing(bdec || BB().aiSwing(cur.pitch, t2.st, cur.aiLevel || "normal"), cur);
        } catch (err) { console.warn("AI baseball failed", err); }
      }, tn.phase === "pitch" ? 1400 + Math.random() * 900 : BB().WINDUP + BB().durOf(g.pitch) + (bdec && bdec.sw >= 0 ? Math.max(0, bdec.te || 0) + 60 : 450));   // [변경] AI가 휘두르면 휘두른 직후 바로 결과
      return;
    }
    if (!g || g.kind === "baseball" || g.kind === "kart" || g.status !== "active" || g.matchType !== "ai" || S.spectate) return;
    const moves = g.moves || [];
    const turnUid = moves.length % 2 === 0 ? g.black : g.white;
    if (!String(turnUid).startsWith("ai:")) return;
    if (aiTimeout) return;
    aiTimeout = setTimeout(async () => {
      aiTimeout = null;
      const cur = S.curGame;
      if (!cur || cur.id !== g.id || cur.status !== "active") return;
      if ((cur.moves || []).length !== moves.length) return;
      try {
        if (game() === "alkkagi") {
          if (boardView && boardView.busy) { setTimeout(() => maybeTriggerAiMove(S.curGame), 300); return; }   // 알이 다 멈춘 뒤에 쏴요
          const shot = window.Alkkagi.pickShot(moves, cur.aiLevel || "normal", cur.init, AK_AI_PHYS);
          if (shot) await commitShot(shot);
        } else if (game() === "omok") {
          const idx = window.OmokAI.pick(moves, cur.aiLevel || "normal");
          if (idx >= 0) await commitOmok(idx);
        }
        aiFails = 0;
      } catch (err) {
        // [수정] AI가 수를 못 두면 멈춰 있지 않고 잠시 뒤 다시 시도해요 (3번까지)
        console.warn("AI move failed", err);
        if (++aiFails <= 3) setTimeout(() => maybeTriggerAiMove(S.curGame), 1000);
      }
    }, 450);
  }

  // [수정] 같은 경기를 두 번 끝내지 않도록 막는 표시 (시계가 0.25초마다 돌면서 점수가 여러 번 반영되던 문제)
  const finishing = new Set();
  // ===== [추가] 승급전: 다음 티어 점수에 닿으면 바로 올라가지 않고 3판 2선승 승급전 =====
  //  - 승급전 동안은 점수가 바뀌지 않아요. 2승 → 다음 티어 시작 점수로 승급 / 2패 → 승급전 실패, 설정한 만큼 점수 하락
  //  - 무승부·하루 한도 초과(연습 처리)·배치고사 경기는 승급전에 세지 않아요.
  function promoOn() { const st = settings(); return st.promoSeries !== false && st.promoSeries !== "false"; }
  // [추가] 강등 보호: 지고 나서 아래 티어로 떨어질 점수가 되면, 처음 한 번은 그 티어 최저 점수(예: 플래티넘 1100점)에서 멈춰요.
  //  그 상태(보호 중)에서 한 판 더 지면 그때 강등돼요. 이기면 보호가 풀려요.
  function demoteShield(prev, next, d, won, draw, now) {
    if (!d || !d.counted || d.placement || prev.promo || next.promo) { if (won) delete next.shield; return null; }
    const ps = prev.score ?? R.START_SCORE, ns = next.score ?? ps;
    // [수정] 다이아 3·2·1 단계도 강등 방어전이 있어요 (승급전은 없음)
    const cur = R.tierOf(ps), ci = R.divLevel(ps), ni = R.divLevel(ns), key = cur.id + (cur.div || "");
    if (won || ns >= ps) { if (next.shield) delete next.shield; return null; }
    if (draw) return null;
    if (ni >= ci || R.tierIndex(ps) <= 0) return null;                          // 같은 단계 안이거나 브론즈면 그대로
    if (prev.shield && prev.shield.tier === key) {                               // 이미 방어전 상태에서 또 짐 → 강등
      delete next.shield;
      const lowMin = R.tierOf(cur.min - 1).min;                                   // 한 번에 한 단계만 내려가요 (아래 단계 가운데쯤)
      if (isFinite(lowMin)) next.score = Math.max(ns, Math.round((lowMin + cur.min) / 2));
      if (cur.id !== "diamond" || R.tierOf(next.score).id !== "diamond") next.dskip = Object.assign({}, prev.dskip, { [cur.id]: 1 });   // [추가] 다시 올라갈 땐 승급전 생략
      return { state: "demoted", note: e("강등… {0} → {1}", cur.name, R.tierOf(next.score).name) };
    }
    next.score = cur.min; next.shield = { tier: key, at: now };
    return { state: "shield", note: e("🛡️ 강등 방어전! {0} {1}점에서 멈췄어요. 한 판 더 지면 강등돼요", cur.name, cur.min) };
  }
  // [추가] 다이아·마스터 승급전은 플래티넘 이상(배치고사 끝) 상대와 한 판만 인정돼요
  function promoOppOk(opps) {
    const pi = R.TIERS.findIndex(t => t.id === "platinum");
    return (opps || []).some(v => { const u = S.users[v]; return u && !String(v).startsWith("ai:") && (u.placed || 0) >= R.PLACEMENT_GAMES && R.tierIndex(u.score ?? R.START_SCORE) >= pi; });
  }
  function applyPromoShield(prev, next, d, won, draw, now, oppOk) {
    // [추가] 다이아 3·2·1은 승급전 없이 바로 올라가지만, 한 판에 한 단계씩만 올라가요
    if (won && d && d.counted && !d.placement && !prev.promo && R.tierOf(prev.score ?? R.START_SCORE).id === "diamond") {
      const steps = R.diamondDivs().concat((R.TIERS.find(t => t.id === "master") || {}).min), ps = prev.score ?? R.START_SCORE;
      const i = steps.findIndex((m, k) => ps >= m && (k === steps.length - 1 || ps < steps[k + 1]));
      if (i >= 0 && steps[i + 2] != null && (next.score ?? ps) >= steps[i + 2]) next.score = steps[i + 2] - 1;
    }
    const pr = applyPromo(prev, next, d, won, draw, now, oppOk);
    if (pr) { delete next.shield; return pr; }
    return demoteShield(prev, next, d, won, draw, now);
  }
  function applyPromo(prev, next, d, won, draw, now, oppOk) {
    if (!promoOn() || !d || !d.counted || d.placement || (prev.placed || 0) < R.PLACEMENT_GAMES) {
      if (next.promo && !promoOn()) delete next.promo;
      return null;
    }
    const prevScore = prev.score ?? R.START_SCORE;
    if (prev.promo && prev.promo.to === "challenger") { delete next.promo; return null; }   // [수정] 챌린저는 승급전 없이 점수 순위로 바로 바뀌어요
    if (prev.promo) {
      const p = { to: prev.promo.to, w: prev.promo.w || 0, l: prev.promo.l || 0, at: prev.promo.at || now };
      const to = R.TIERS.find(t => t.id === p.to);
      next.score = prevScore;                         // 승급전 중에는 점수 고정
      if (!to) { delete next.promo; return null; }
      if (oppOk === false && tierRank(p.to) >= tierRank("diamond")) {          // 플래티넘보다 낮은 상대와 한 판은 승급전에 안 들어가요
        next.promo = p; return { state: "weak", to: p.to, w: p.w, l: p.l, note: e("{0} 승급전은 플래티넘 이상 친구와 해야 인정돼요 (이번 판은 기록 안 됨)", to.name) };
      }
      if (draw) { next.promo = p; return { state: "draw", to: p.to, w: p.w, l: p.l, note: e("승급전 무승부 — 다시 한 판") }; }
      won ? p.w++ : p.l++;
      if (p.w >= 2) {
        next.score = Math.max(prevScore, to.min); delete next.promo; next.scoreAt = now;
        return { state: "pass", to: p.to, w: p.w, l: p.l, note: e("{0} 승급전 통과!", to.name) };
      }
      if (p.l >= 2) {
        const drop = Math.max(0, Number(settings().promoFailDrop) || 0);
        next.score = Math.max(0, to.min - 1 - drop); delete next.promo; next.scoreAt = now;
        return { state: "fail", to: p.to, w: p.w, l: p.l, note: e("{0} 승급전 실패 (−{1}점)", to.name, drop) };
      }
      next.promo = p;
      return { state: "on", to: p.to, w: p.w, l: p.l, note: e("{0} 승급전 {1}승 {2}패", to.name, p.w, p.l) };
    }
    const ci = R.tierIndex(prevScore), ni = R.tierIndex(next.score ?? prevScore);
    if (ni > ci && R.TIERS[ci + 1] && R.TIERS[ci + 1].id !== "challenger") {
      const to = R.TIERS[ci + 1];
      // [추가] 강등됐던 티어로 돌아갈 때는 승급전 없이 바로 올라가요 (한 번만)
      if (prev.dskip && prev.dskip[to.id]) {
        const ds = Object.assign({}, prev.dskip); delete ds[to.id];
        next.dskip = Object.keys(ds).length ? ds : null;
        next.score = Math.min(next.score ?? prevScore, R.TIERS[ci + 2] ? R.TIERS[ci + 2].min - 1 : (next.score ?? prevScore));
        return { state: "skip", to: to.id, w: 0, l: 0, note: e("{0} 복귀! 강등됐던 티어라 승급전 없이 바로 올라갔어요", to.name) };
      }
      next.score = to.min - 1;
      next.promo = { to: to.id, w: 0, l: 0, at: now };
      return { state: "start", to: to.id, w: 0, l: 0, note: e("{0} 승급전 시작! (3판 2선승)", to.name) };
    }
    return null;
  }
  function promoDots(p) {
    const cells = [];
    for (let i = 0; i < p.w; i++) cells.push('<i class="pd w">✓</i>');
    for (let i = 0; i < p.l; i++) cells.push('<i class="pd l">✕</i>');
    while (cells.length < 3) cells.push('<i class="pd"></i>');
    return `<span class="promo-dots">${cells.join("")}</span>`;
  }

  // ===== [추가] 선생님: 관전 중인 경기를 무효 처리 (점수·배치고사·승급전·하루 판수에 반영하지 않음) =====
  async function voidGame(g, quiet) {
    if (!S.isMaster || !g) return false;
    const fresh = await D.get(`games/${g.id}`).catch(() => null);
    if (!fresh || (fresh.status !== "active" && fresh.status !== "waiting")) { if (!quiet) toast(e("이미 끝난 경기예요."), "bad"); return false; }
    const now = B.now(), moves = fresh.moves || [];
    const result = { winner: null, reason: "void", moves: moves.length, by: S.uid };
    const updates = {
      [`games/${g.id}/status`]: "finished", [`games/${g.id}/result`]: result, [`games/${g.id}/endedAt`]: now,
      [`games/${g.id}/voided`]: true, [`live/${g.id}`]: null
    };
    const humans = (fresh.players || [fresh.black, fresh.white]).filter(u => u && !String(u).startsWith("ai:"));
    if (fresh.players) { updates[`rooms/${g.id}`] = null; if (fresh.kind === "draw") updates[`draws/${g.id}`] = null; if (fresh.kind === "kart") updates[`karts/${g.id}`] = null; }
    for (const uid of humans) {
      if (S.active[uid] === g.id) updates[`active/${uid}`] = null;
      const opp = uid === fresh.black ? fresh.white : fresh.black;
      updates[`userGames/${uid}/${g.id}`] = { ts: now, mode: fresh.mode, opp, won: false, draw: true, delta: 0, counted: false, note: e("선생님 무효") };
    }
    if (humans.length >= 2) {
      updates[`log/${g.id}`] = Object.assign({ ts: now, mode: fresh.mode, matchType: fresh.matchType, aiLevel: fresh.aiLevel || null,
        black: fresh.black, white: fresh.white || null, winner: null, reason: "void", detail: null, moves: moves.length, deltas: null, voided: true }, fresh.players ? { players: fresh.players, ranks: fresh.players } : {});
    }
    await D.update("", updates);
    // [추가] 토너먼트 경기를 무효로 하면 그 대진은 다시 [경기 시작]부터 할 수 있게 돌려놔요
    if (fresh.ktour) await D.tx("ktour/cur", cur => { if (cur === null) return null; const r = cur && cur.no === fresh.ktour.no && (cur.races || {})[fresh.ktour.rid]; if (!r || r.done) return; delete r.gid; return cur; }).catch(() => {});
    if (fresh.tourney) await D.tx("tourney/cur", cur => { if (cur === null) return null; const y = cur && cur.no === fresh.tourney.no && tnGet(cur, fresh.tourney.key); if (!y || y.w) return; delete y.gid; delete y.cr; y.ready = {}; return cur; }).catch(() => {});
    if (!quiet) toast(e("경기를 무효 처리했어요. 점수에는 반영되지 않아요."), "good");
    return true;
  }
  // [추가] 선생님 화면이 켜져 있으면 1분마다: 주인 없이 남은 카트 경기를 정리해요
  //  (탭을 그냥 닫았거나 인터넷이 끊겨 아무도 끝내지 못한 레이스 · 오래 비어 있는 대기방)
  let kartSweepAt = 0;
  async function kartSweep() {
    if (!S.isMaster || game() !== "kart" || Date.now() - kartSweepAt < 55000) return;
    kartSweepAt = Date.now();
    const live = await D.get("live").catch(() => null) || {}, now = B.now();
    for (const gid of Object.keys(live)) {
      const g = await D.get(`games/${gid}`).catch(() => null);
      if (!g) { await D.update("", { [`live/${gid}`]: null }).catch(() => {}); continue; }
      if (g.kind !== "kart") continue;
      const tooOld = g.status === "active" ? now > (g.startedAt || g.createdAt || 0) + 7 * 60000 : g.status === "waiting" ? now > (g.createdAt || 0) + 20 * 60000 : g.status === "finished";
      if (!tooOld) continue;
      if (g.status === "finished") { await D.update("", { [`live/${gid}`]: null, [`karts/${gid}`]: null }).catch(() => {}); continue; }
      try { await voidGame(Object.assign({ id: gid }, g), true); } catch (err) {}
    }
  }
  setInterval(() => { kartSweep().catch(() => {}); }, 20000);
  // [추가] 선생님: 실시간 경기 화면에서 진행 중(대기 포함)인 경기를 한꺼번에 무효 처리
  async function voidAllLive() {
    if (!S.isMaster) return;
    const live = await D.get("live").catch(() => null) || {};
    const list = [];
    for (const gid of Object.keys(live)) {
      const g = await D.get(`games/${gid}`).catch(() => null);
      if (g && (g.status === "active" || g.status === "waiting")) list.push(Object.assign({ id: gid }, g));
    }
    if (!list.length) return toast(e("무효 처리할 진행 중 경기가 없어요."), "bad");
    const names = list.slice(0, 8).map(g => (g.players || [g.black, g.white]).filter(Boolean).map(u => esc(nameOf(u, { level: g.aiLevel }))).join(" vs ")).join("<br>");
    if (!await confirmBox(e("진행 중 경기 일괄 무효"), e("진행 중인 경기 <b>{0}개</b>를 지금 모두 끝내고 무효로 처리할까요?<br>학생들 <b>점수·배치고사·승급전·하루 판수에 반영되지 않아요.</b>", list.length) + `<div class="void-list">${names}${list.length > 8 ? "<br>…" : ""}</div>`, e("모두 무효 처리"), true)) return;
    let n = 0;
    for (const g of list) { try { if (await voidGame(g, true)) n++; } catch (err) {} }
    toast(e("경기 {0}개를 무효 처리했어요. 점수에는 반영되지 않아요.", n), "good");
  }

  // ===== [추가] 이모티콘 채팅: 글자 없이 정해진 이모티콘만 (교실에서 놀리는 말·다툼 방지) =====
  const EMOJIS = ["👍", "👏", "😄", "😮", "😅", "😢", "🔥", "🤝", "🙏", "😎"];
  let emoSeen = null, emoLast = 0;
  function renderEmojiBar(g) {
    const bar = $("#emo-bar"); if (!bar) return;
    const can = !!g && g.kind !== "kart" && myColor(g) && !S.spectate && (g.status === "active" || g.status === "finished" || g.status === "waiting");   // [변경 12-16] 카트는 이모티콘 대신 🧤 장갑 감정 표현
    bar.classList.toggle("hidden", !can);
    if (can && !bar.dataset.ready) {
      bar.innerHTML = EMOJIS.map(x => `<button type="button" class="emo-btn" data-emo="${x}">${x}</button>`).join("");
      bar.dataset.ready = "1";
    }
  }
  async function sendEmoji(x) {
    const g = S.curGame;
    if (!g || !myColor(g) || S.spectate || !EMOJIS.includes(x)) return;
    const now = Date.now();
    if (now - emoLast < 1500) { toast(e("이모티콘은 잠깐 쉬었다가 보낼 수 있어요."), "bad"); return; }   // 도배 방지
    emoLast = now;
    await D.update(`games/${g.id}/chat`, { [B.newKey()]: { u: S.uid, e: x, t: B.now() } });
  }
  function showNewEmojis(g) {
    const chat = g.chat || {}, keys = Object.keys(chat).sort((a, b) => (chat[a].t || 0) - (chat[b].t || 0));
    if (emoSeen === null) { emoSeen = new Set(keys); renderEmojiLog(g); return; }
    for (const k of keys) {
      if (emoSeen.has(k)) continue;
      emoSeen.add(k);
      const c = chat[k]; if (!c || !EMOJIS.includes(c.e)) continue;
      const card = c.u === g.black ? $("#pcard-black") : c.u === g.white ? $("#pcard-white") : null;
      if (card) {   // 선수 카드는 화면을 그릴 때마다 새로 그려지니, 말풍선은 카드 위에 따로 띄워요
        const r = card.getBoundingClientRect(), bub = document.createElement("div");
        bub.className = "emo-bubble"; bub.textContent = c.e;
        bub.style.left = (r.left + r.width / 2) + "px"; bub.style.top = (r.top + r.height * .55) + "px";
        document.body.appendChild(bub);
        setTimeout(() => bub.remove(), 2600);
      }
    }
    renderEmojiLog(g);
  }
  function renderEmojiLog(g) {
    const log = $("#emo-log"); if (!log) return;
    const chat = g.chat || {}, list = Object.values(chat).filter(c => c && EMOJIS.includes(c.e)).sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-12);
    log.innerHTML = list.map(c => `<span class="emo-item"><b>${esc(nameOf(c.u, { level: g.aiLevel }))}</b> ${c.e}</span>`).join("");
    log.classList.toggle("hidden", !list.length);
  }

  async function finishGame(g, finalMoves, result) {
    if (finishing.has(g.id)) return;
    finishing.add(g.id);
    const fresh = await D.get(`games/${g.id}/status`).catch(() => null);
    if (fresh !== "active") { if (fresh == null) finishing.delete(g.id); return; }   // 이미 끝난 경기면 중단 (읽기 실패 시엔 다시 시도 가능)
    const now = B.now();
    const isPvp = !String(g.black).startsWith("ai:") && !String(g.white).startsWith("ai:");
    const updates = {
      [`games/${g.id}/moves`]: finalMoves,
      [`games/${g.id}/status`]: "finished",
      [`games/${g.id}/result`]: result,
      [`games/${g.id}/endedAt`]: now,
      [`live/${g.id}`]: null
    };
    if (!String(g.black).startsWith("ai:")) updates[`active/${g.black}`] = null;
    if (!String(g.white).startsWith("ai:")) updates[`active/${g.white}`] = null;
    streakUpd(updates, g, result);   // [추가 12-14] 🔥 연승

    let deltas = null;
    if (isPvp && g.mode === "rank" && result.reason === "selfdrop") {
      // [추가] 고의 낙구 반복: 승패 없이 두 사람 모두 −50점 (승급전·배치고사·하루 판수에는 넣지 않아요)
      deltas = {};
      for (const uid of [g.black, g.white]) {
        const opp = uid === g.black ? g.white : g.black, prevU = S.users[uid] || {}, ps = prevU.score ?? R.START_SCORE, ns = Math.max(0, ps - SD_PEN);
        deltas[uid] = { delta: ns - ps, counted: false, placement: false, note: e("🚨 고의 낙구 제재 (두 사람 모두 −{0}점)", SD_PEN), sd: 1 };
        updates[`users/${uid}`] = Object.assign({}, prevU, { score: ns });
        updates[`userGames/${uid}/${g.id}`] = { ts: now, mode: "rank", opp, won: false, draw: false, delta: ns - ps, counted: false, note: deltas[uid].note };
      }
      updates[`games/${g.id}/deltas`] = deltas;
    } else if (isPvp && g.mode === "rank") {
      const fakeGame = Object.assign({}, g, { result });
      deltas = R.computeRank(fakeGame, S.users, settings(), now);
      updates[`games/${g.id}/deltas`] = deltas;
      for (const uid of [g.black, g.white]) {
        const opp = uid === g.black ? g.white : g.black;
        const won = result.winner === uid;
        const draw = !result.winner;
        const nextUser = R.applyToUser(S.users[uid], deltas[uid], won, draw, opp, now);
        const pr = applyPromoShield(S.users[uid], nextUser, deltas[uid], won, draw, now, promoOppOk([opp]));   // [추가] 승급전
        if (pr) deltas[uid] = Object.assign({}, deltas[uid], { delta: (nextUser.score ?? 0) - (S.users[uid].score ?? R.START_SCORE), promo: pr });
        updates[`users/${uid}`] = nextUser;
        updates[`userGames/${uid}/${g.id}`] = { ts: now, mode: "rank", opp, won, draw, delta: deltas[uid].delta, counted: deltas[uid].counted, note: (deltas[uid].promo && deltas[uid].promo.note) || deltas[uid].note || "" };
      }
    } else if (isPvp && g.mode === "normal") {
      for (const uid of [g.black, g.white]) {
        const opp = uid === g.black ? g.white : g.black;
        const won = result.winner === uid;
        const u = Object.assign({}, S.users[uid]);
        if (result.winner) {
          if (won) u.nWins = (u.nWins || 0) + 1; else u.nLosses = (u.nLosses || 0) + 1;
        }
        updates[`users/${uid}`] = u;
        updates[`userGames/${uid}/${g.id}`] = { ts: now, mode: "normal", opp, won, draw: !result.winner, delta: 0, counted: false };
      }
    } else if (!isPvp && S.uid && g.mode === "rank" && S.users[S.uid]) {
      // [추가] AI 랭크전: 플래티넘까지만. 이기면 보통 +15 / 어려움 +30, 지면 −10. 다이아 승급전은 친구와만!
      const me = S.uid, prev = S.users[me], won = result.winner === me, draw = !result.winner, opp = `ai:${g.aiLevel || "normal"}`;
      const v = "__ai_v";
      const fake = { black: me, white: v, matchType: "random", result: { winner: won ? me : draw ? null : v, reason: result.reason, moves: result.moves || 30 } };
      const base = R.computeRank(fake, { [me]: prev, [v]: { score: prev.score, placed: R.PLACEMENT_GAMES } }, settings(), now)[me];
      const elig = aiRankCheck(prev);
      let delta = !elig.ok ? 0 : draw ? 0 : won ? aiRankWin(prev)[g.aiLevel] || 0 : -aiRankLoss(prev);
      if (aiIsDia(prev) && g.aiLevel !== "hard") delta = 0;   // 다이아는 어려움 AI만 점수에 반영
      let note = elig.ok ? "" : elig.why;
      let counted = elig.ok && base.counted;
      if (!counted) { delta = 0; note = note || base.note || e("연습 경기로 기록"); }
      else if (won && /이겨도 점수 없음/.test(base.note || "")) { delta = 0; note = base.note; }
      const dMin = aiRankCap(prev), toMaster = dMin === aiMasterMin();
      if (delta > 0 && (prev.score ?? R.START_SCORE) + delta >= dMin) { delta = Math.max(0, dMin - 1 - (prev.score ?? R.START_SCORE)); note = toMaster ? e("마스터 승급전은 친구와의 랭크전에서만 할 수 있어요") : e("다이아 승급전은 친구와의 랭크전에서만 할 수 있어요"); }
      const dObj = { delta, counted, placement: false, note };
      const nextUser = R.applyToUser(prev, dObj, won, draw, opp, now);
      const pr = counted ? applyPromoShield(prev, nextUser, dObj, won, draw, now) : null;
      if (pr) Object.assign(dObj, { delta: (nextUser.score ?? 0) - (prev.score ?? R.START_SCORE), promo: pr });
      updates[`users/${me}`] = nextUser;
      updates[`games/${g.id}/deltas`] = { [me]: dObj };
      updates[`userGames/${me}/${g.id}`] = { ts: now, mode: "rank", opp, won, draw, delta: dObj.delta, counted, note: (dObj.promo && dObj.promo.note) || (note ? note : e("AI 랭크전")) };
      updates[`log/${g.id}`] = { ts: now, mode: "rank", matchType: "ai", aiLevel: g.aiLevel || null, black: g.black, white: g.white, winner: result.winner || null,
        reason: result.reason, detail: result.detail || null, moves: result.moves, deltas: { [me]: dObj } };
    } else if (!isPvp && S.uid) {
      const won = result.winner === S.uid;
      updates[`userGames/${S.uid}/${g.id}`] = { ts: now, mode: "normal", opp: `ai:${g.aiLevel || "normal"}`, won, draw: !result.winner, delta: 0, counted: false };
    }

    if (isPvp) {
      updates[`log/${g.id}`] = {
        ts: now, mode: g.mode, matchType: g.matchType, aiLevel: g.aiLevel || null,
        black: g.black, white: g.white, winner: result.winner || null,
        reason: result.reason, detail: result.detail || null, moves: result.moves, deltas
      };
    }
    await D.update("", updates);
    if (g.tourney) tnReport(g, result).catch(() => {});   // [추가] 토너먼트 결과 반영
  }

  // ===== 여러 명이 하는 게임(그림 맞히기)의 방 · 타이머 공통 도우미 (갈리할리는 삭제 — 이름만 bell로 남아 있어요) =====
  let bellRooms = {}, bellRoomsUnsub = null, bellTick = null, bellTimers = new Map();
  const isAiUid = u => String(u || "").startsWith("ai:");
  function bellRoomInfo(g) { return { n: g.n, mode: g.mode, host: g.host, cnt: (g.players || []).length, createdAt: g.createdAt }; }


  async function bellJoin(gid) {
    if (S.active[S.uid]) { toast(e("이미 참여 중인 경기가 있어요."), "bad"); return; }
    if (dayOut()) { toast(e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", dayLimOf(S.uid)), "bad"); return; }   // [추가 12-18] 📅
    const r = await D.tx(`games/${gid}`, cur => {
      if (cur === null) return null;   // 처음엔 서버 값을 모를 수 있어요 → null을 돌려주면 서버 값으로 다시 시도해요
      if (!cur || cur.status !== "waiting") return;
      const pl = cur.players || [];
      if (pl.includes(S.uid) || pl.length >= cur.n) return;
      cur.players = pl.concat(S.uid);
      cur.white = cur.players[1] || null;
      if (cur.kind === "draw") drawAutoAt(cur);
      if (cur.kind === "kart") kartAutoAt(cur);
      cur.pre = Object.assign({}, cur.pre, { [S.uid]: { score: (S.users[S.uid] || {}).score ?? R.START_SCORE, placed: (S.users[S.uid] || {}).placed || 0 } });
      return cur;
    }).catch(() => ({ committed: false }));
    if (!r || !r.committed) { toast(e("방에 들어갈 수 없어요. (꽉 찼거나 이미 시작했어요)"), "bad"); return; }
    const g = await D.get(`games/${gid}`);
    await D.update("", { [`active/${S.uid}`]: gid, [`rooms/${gid}`]: g && g.status === "waiting" ? bellRoomInfo(g) : null });
  }
  async function bellLeave(g) {
    const seat = myColor(g) - 1;
    if (g.status === "waiting") {
      let left = null;
      await D.tx(`games/${g.id}`, cur => {
        if (cur === null) return null;   // 처음엔 서버 값을 모를 수 있어요 → null을 돌려주면 서버 값으로 다시 시도해요
        if (!cur || cur.status !== "waiting") return;
        const pl = (cur.players || []).filter(u => u !== S.uid);
        const humans = pl.filter(u => !isAiUid(u));
        if (!humans.length) { cur.status = "cancelled"; cur.players = pl; left = cur; return cur; }
        cur.players = pl; cur.white = pl[1] || null; cur.black = pl[0];
        if (cur.host === S.uid) cur.host = humans[0];
        if (cur.kind === "draw") drawAutoAt(cur);
        if (cur.kind === "kart") kartAutoAt(cur);
        left = cur; return cur;
      });
      const up = { [`active/${S.uid}`]: null };
      if (left && left.status === "cancelled") { up[`rooms/${g.id}`] = null; up[`live/${g.id}`] = null; }
      else if (left) up[`rooms/${g.id}`] = bellRoomInfo(left);
      await D.update("", up);
      leaveGame(); return;
    }
    leaveGame();
  }

  // 사건 하나를 기록 (seenVer: 내가 본 판의 사건 수 — 그 사이 판이 바뀌었으면 취소)

  // 방장(첫 번째 사람) 화면이 AI 차례·시간 초과·게임 끝을 대신 처리해요. 방장이 없으면 다른 친구 화면이 조금 늦게 대신해요.
  function bellSchedule(key, ms, fn) {
    if (bellTimers.has(key)) return;
    bellTimers.set(key, setTimeout(() => { bellTimers.delete(key); fn(); }, ms));
  }
  function bellClearTimers() { for (const t of bellTimers.values()) clearTimeout(t); bellTimers.clear(); }
  const rnd = ([a, b]) => a + Math.random() * (b - a);
  function bellStartTick() {
    if (bellTick) return;
    bellTick = setInterval(() => {
      if (S.view !== "game" || !S.curGame) return;
      if (game() === "draw") { drawWaitDrive(S.curGame); drawDrive(); renderDrawStatus(S.curGame); if (S.curGame.status === "waiting") renderDrawWait(S.curGame); return; }
      if (game() === "kart") { kartWaitDrive(S.curGame); kartDrive(); if (S.curGame.status === "waiting") kartRenderCommon(S.curGame); return; }
    }, 250);
  }

  // [공통] 여러 명이 하는 게임(그림 맞히기)의 등수 → 점수 반영
  //  랭크전: 등수를 '모든 상대와 1:1로 붙은 결과'로 바꿔서 기존 점수 계산의 평균을 써요.
  // ===== [추가 12-15] 🧤 카트 장갑 점수 (친구와 랭크전) =====
  //  모든 상대와 1:1로 붙은 것처럼 계산: 기대 승률 E = 1/(1+10^((상대-나)/400)) · 한 상대마다 K×(결과-E) → 평균
  //  2명 · 비슷한 점수면 ±20 (K 기본 40) · 얻는 점수에는 지난 시즌 보너스(×1~1.6) · 배치고사 · 승급전 없음
  // [추가 12-16] ⭐ 별 장갑부터는 점수 올리기가 더 어려워요: 노란 별 ~ 파란 별 ×0.7 · 빨간 별부터 ×0.6 (얻는 점수만, 잃는 점수는 그대로)
  function gloveStarMult(score) { const gi = window.Glove ? window.Glove.tierOf(score ?? kStartScore()).gi : 0; return gi >= 9 ? .6 : gi >= 6 ? .7 : 1; }
  function gloveApply(u, d, won, opp, now) {
    const prev = S.users[u] || {}, nu = R.applyToUser(prev, d, won, false, opp, now);
    nu.gv = 1; nu.placed = Math.max(nu.placed || 0, R.PLACEMENT_GAMES); nu.gprev = prev.gprev ?? 0; nu.gprevS = prev.gprevS || "e";
    nu.gpeak = Math.max(prev.gpeak || 0, nu.score || 0); delete nu.promo; delete nu.shield; delete nu.pcap;
    return nu;
  }
  // [추가 12-23] 🧤 검정 장갑 아래(흰·노랑·초록·빨강)는 카트 랭크전에서 져도 최대 3점만 떨어져요
  const kLossCap = (score, d) => d < 0 && window.Glove && window.Glove.tierOf(score ?? kStartScore()).gi < 4 ? Math.max(d, -3) : d;
  function rateKart(fresh, gid, ranks, humans, now, updates) {
    const isRank = fresh.mode === "rank" && humans.length >= 2 && humans.length === fresh.players.length;
    if (!isRank) return rateMulti(fresh, gid, ranks, humans, now, updates);
    const st = settings(), K = Math.max(4, Number(st.kK) || 40), N = ranks.length, place = u => ranks.indexOf(u) + 1, deltas = {};
    const sc = u => (fresh.pre && fresh.pre[u] && fresh.pre[u].score) ?? (S.users[u] || {}).score ?? kStartScore();
    for (const u of humans) {
      let sum = 0; for (const v of humans) { if (v === u) continue; const E = 1 / (1 + Math.pow(10, (sc(v) - sc(u)) / 400)); sum += K * ((place(u) < place(v) ? 1 : 0) - E); }
      let d = Math.round(sum / Math.max(1, humans.length - 1));
      const usr = S.users[u] || {}, mult = glovePrevMult(usr);
      const sm = gloveStarMult(sc(u)), gi = window.Glove ? window.Glove.tierOf(sc(u)).gi : 0, tg = 1.3 - .06 * gi; if (d > 0) d = Math.max(1, Math.round(d * tg * mult * sm)); if (place(u) === 1 && d < 2) d = 2; d = kLossCap(sc(u), d);   /* [변경 12-23] 🧤 친구 랭크전도 장갑이 높을수록 얻는 점수가 줄어요 (×1.3 → ×0.64, AI 랭크전과 같아요) */
      const over = st.dailyLimit > 0 && R.dayCount(usr, now) >= st.dailyLimit;
      deltas[u] = over ? { delta: 0, counted: false, placement: false, note: e("하루 {0}경기 초과 — 연습 경기로 기록", st.dailyLimit), place: place(u), n: N }
        : { delta: d, counted: true, placement: false, note: d > 0 && mult > 1 ? e("지난 시즌 보너스 ×{0}", mult) : "", place: place(u), n: N, mult };
    }
    for (const u of humans) {
      const won = place(u) <= N / 2, opp = ranks.find(x => x !== u);
      updates[`users/${u}`] = gloveApply(u, deltas[u], won, opp, now);
      updates[`userGames/${u}/${gid}`] = { ts: now, mode: "rank", opp, won: place(u) === 1, draw: false, delta: deltas[u].delta, counted: deltas[u].counted, note: `${N}인 중 ${place(u)}등` + (deltas[u].note ? " · " + deltas[u].note : "") };
    }
    updates[`games/${gid}/deltas`] = deltas;
    return deltas;
  }
  function rateMulti(fresh, gid, ranks, humans, now, updates) {
    let deltas = null;
    const g = { id: gid };
    const place = u => ranks.indexOf(u) + 1, N = ranks.length;
    const others = u => ranks.filter(x => x !== u);
    const isRank = fresh.mode === "rank" && humans.length >= 2 && humans.length === fresh.players.length;
    if (isRank) {
      deltas = {};
      // 순위를 '모든 상대와 1:1로 붙은 결과'로 바꿔서 기존 점수 계산을 그대로 써요 (평균)
      for (const u of humans) {
        let sum = 0, base = null;
        for (const v of others(u)) {
          const fake = { black: u, white: v, matchType: fresh.matchType === "assigned" ? "assigned" : "random", pre: fresh.pre, result: { winner: place(u) < place(v) ? u : v, reason: "bell", moves: 30 } };
          const d = R.computeRank(fake, S.users, settings(), now)[u];
          sum += d.delta; base = base || d;
        }
        const delta = Math.round(sum / (N - 1));
        deltas[u] = Object.assign({}, base, { delta: base.counted ? (base.note && /이겨도 점수 없음/.test(base.note) ? Math.min(0, delta) : delta) : 0, place: place(u), n: N });
      }
      for (const u of humans) {
        const won = place(u) <= N / 2, draw = N % 2 === 1 && place(u) === (N + 1) / 2;
        const opp = others(u)[0];
        const nextUser = R.applyToUser(S.users[u], deltas[u], won && !draw, draw, opp, now);
        const pr = applyPromoShield(S.users[u], nextUser, deltas[u], won && !draw, draw, now, promoOppOk(others(u)));
        if (pr) deltas[u] = Object.assign({}, deltas[u], { delta: (nextUser.score ?? 0) - (S.users[u].score ?? R.START_SCORE), promo: pr });
        updates[`users/${u}`] = nextUser;
        updates[`userGames/${u}/${g.id}`] = { ts: now, mode: "rank", opp, won: place(u) === 1, draw: false, delta: deltas[u].delta, counted: deltas[u].counted, note: `${N}인 중 ${place(u)}등` + ((deltas[u].promo && " · " + deltas[u].promo.note) || (deltas[u].note ? " · " + deltas[u].note : "")) };
      }
      updates[`games/${g.id}/deltas`] = deltas;
    } else {
      for (const u of humans) {
        const usr = Object.assign({}, S.users[u]);
        if (humans.length >= 2) { if (place(u) === 1) usr.nWins = (usr.nWins || 0) + 1; else usr.nLosses = (usr.nLosses || 0) + 1; updates[`users/${u}`] = usr; }
        const opp = others(u).find(x => !isAiUid(x)) || others(u)[0];
        updates[`userGames/${u}/${g.id}`] = { ts: now, mode: "normal", opp, won: place(u) === 1, draw: false, delta: 0, counted: false, note: `${N}인 중 ${place(u)}등` };
      }
    }
    return deltas;
  }



  // ===== [추가] 내가 그린 기린 그림 (그림 맞히기, 2~8인) =====
  //  방장이 시작 → 차례대로 한 명이 단어를 골라 그리고, 나머지는 글자로 맞혀요.
  //  먼저 맞힐수록 점수가 높고, 그린 사람도 맞힌 친구 1명마다 2점을 받아요.
  const DR = () => window.Draw;
  let drawLobbyN = 6, drawLobbyMode = "normal", drawLobbyRounds = 1;
  let drawSub = null, drawChatSub = null, drawChat = {}, drawSeenChat = null, drawRoundKey = "";
  const drawTotal = g => (g.rounds || 1) * Math.max(1, (g.players || []).length);
  // 나간 사람 차례는 건너뛰어요. 더 그릴 사람이 없으면 -1
  function drawNextRound(cur, from) {
    const pl = cur.players || [], left = cur.left || {}, total = drawTotal(cur);
    for (let r = from; r < total; r++) if (!left[pl[r % pl.length]]) return r;
    return -1;
  }
  function drawRoundInit(cur, round) {
    const pl = cur.players || [];
    const r2 = drawNextRound(cur, round); if (r2 >= 0) round = r2;
    cur.round = round; cur.drawer = pl[round % pl.length];
    // [수정] 단어 고르기 없이 바로 다음 문제: 단어를 자동으로 정하고 곧바로 그리기 시작
    const word = DR().pick3(cur.used || [], cur.words === "cm" ? DR().CM_WORDS : null)[0];
    cur.options = null; cur.correct = {}; cur.word = null; cur.gone = null; cur.rep = null; cur.foul = null;   // [추가 12-30] 글자 신고 초기화
    cur.w = DR().enc(word); cur.wl = [...word].length;
    cur.used = (cur.used || []).concat(word);
    cur.phase = "draw"; cur.phaseAt = B.now();
  }
  async function createDrawGame(players, mode, matchType, autoStart = true, n = players.length, rounds = 1, extra = null) {
    dayGuard(players, matchType);   // [추가 12-18] 📅
    const gid = B.newKey(), now = B.now(), full = players.length >= n;
    const gm = {
      id: gid, kind: "draw", mode, matchType, n, players, host: players[0], black: players[0], white: players[1] || null,
      status: full && autoStart ? "active" : "waiting", ready: {}, rounds, used: [], scores: {}, hist: [],
      pre: Object.fromEntries(players.map(u => [u, { score: (S.users[u] || {}).score ?? R.START_SCORE, placed: (S.users[u] || {}).placed || 0 }])),
      createdAt: now, turnAt: now
    };
    if (extra) Object.assign(gm, extra);   // [추가 12-15] 🦒 이벤트 매치: words(단어 세트) · drawMs(그리는 시간) · ev(회차)
    if (full) drawRoundInit(gm, 0);
    if (gm.status === "active") gm.startedAt = now;
    const up = { [`games/${gid}`]: gm, [`live/${gid}`]: { createdAt: now } };
    for (const u of players) up[`active/${u}`] = gid;
    if (matchType === "room" && !full) up[`rooms/${gid}`] = bellRoomInfo(gm);
    await D.update("", up);
    return gid;
  }
  function createMultiGame(players, mode, matchType, autoStart) {
    if (game() === "kart") return createKartGame(players, mode, matchType, autoStart);
    return createDrawGame(players, mode, matchType, autoStart);
  }
  async function drawCreateRoom() {
    if (S.active[S.uid]) { toast(e("이미 참여 중인 경기가 있어요."), "bad"); return; }
    try { const gid = await createDrawGame([S.uid], drawLobbyMode, "room", true, drawLobbyN, drawLobbyRounds); await D.update("", { [`games/${gid}/rounds`]: drawLobbyRounds }); }
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  // [추가] 3명 이상 모이면 10초 뒤 자동 시작 (방이 꽉 차면 3초 뒤). 방장은 언제든 바로 시작할 수 있어요.
  const DRAW_AUTO_MIN = 3, DRAW_AUTO_MS = 10000;
  function drawAutoAt(cur) {
    const c = (cur.players || []).length;
    if (c >= cur.n) cur.autoAt = B.now() + 3000;
    else if (c >= DRAW_AUTO_MIN) { if (!cur.autoAt) cur.autoAt = B.now() + DRAW_AUTO_MS; }
    else cur.autoAt = null;
  }
  function drawWaitDrive(g) {
    if (!g || g.kind !== "draw" || g.status !== "waiting" || g.matchType !== "room" || !g.autoAt) return;
    const i = (g.players || []).indexOf(S.uid); if (i < 0) return;
    const hi = (g.players || []).indexOf(g.host), rank = i === hi ? 0 : 1 + i;     // 방장이 먼저, 없으면 다른 친구가 조금 늦게
    if (B.now() >= g.autoAt + rank * 2000) bellSchedule(`as${g.id}`, 50, () => drawStart(g, true));
  }
  async function drawStart(g, auto = false) {
    const r = await D.tx(`games/${g.id}`, cur => {
      if (cur === null) return null;
      if (cur.status !== "waiting" || (cur.players || []).length < 2) return;
      if (!auto && cur.host !== S.uid) return;
      if (auto && !(cur.autoAt && B.now() >= cur.autoAt && (cur.players || []).includes(S.uid))) return;
      cur.n = cur.players.length; cur.status = "active"; cur.startedAt = B.now(); cur.turnAt = B.now(); cur.scores = {}; cur.hist = []; cur.used = [];
      drawRoundInit(cur, 0);
      return cur;
    });
    if (r && r.committed) await D.update("", { [`rooms/${g.id}`]: null });
  }
  async function drawLeave(g) {
    if (g.status === "waiting") return bellLeave(g);      // 대기실 나가기 (공통)
    if (g.status === "active" && myColor(g)) {
      if (!await confirmBox(e("그림 맞히기를 그만둘까요?"), e("나가면 이 판에서 가장 낮은 순위가 되고, 다시 들어올 수 없어요."), e("나가기"), true)) return;
      await drawMarkLeft([S.uid]);
    }
    leaveGame();
  }
  async function drawTx(fn) {
    const g = S.curGame; if (!g) return { committed: false };
    try {
      return await D.tx(`games/${g.id}`, cur => {
        if (cur === null) return null;
        if (cur.status !== "active") return;
        return fn(cur) === false ? undefined : cur;
      });
    } catch { return { committed: false }; }
  }
  function drawReveal(cur) {
    const word = DR().dec(cur.w);
    cur.hist = (cur.hist || []).concat({ r: cur.round, d: cur.drawer, word, ok: Object.keys(cur.correct || {}) });
    cur.phase = "reveal"; cur.phaseAt = B.now(); cur.word = word;
  }
  async function drawChoose(word) {
    const g = S.curGame; if (!g || g.drawer !== S.uid) return;
    await drawTx(cur => {
      if (cur.phase !== "choose" || cur.drawer !== S.uid || cur.round !== g.round) return false;
      cur.w = DR().enc(word); cur.wl = [...word].length;
      cur.used = (cur.used || []).concat(word); cur.phase = "draw"; cur.phaseAt = B.now(); cur.word = null;
    });
  }
  let drawGuessLock = 0;
  // [추가 12-17] 🦒 한 문제에 7번(이벤트 매치 2번)까지만 맞혀 볼 수 있어요 (그 뒤엔 다음 문제까지 입력 막힘)
  // [변경 12-17] 🦒 이벤트 매치는 한 문제에 2번까지 · 새로고침해도 횟수가 그대로 남게 localStorage에 적어요
  const DR_GUESS_NORMAL = 7, DR_GUESS_EVENT = 2, drGuessMax = g => g && g.matchType === "event" ? DR_GUESS_EVENT : DR_GUESS_NORMAL, drGuessKey = g => `drg:${g.id}:${g.round}:${S.uid}`;
  const drGuessN = g => { try { return +localStorage.getItem(drGuessKey(g)) || +sessionStorage.getItem(drGuessKey(g)) || 0; } catch { return 0; } };
  const drGuessAdd = g => { const n = drGuessN(g) + 1; try { localStorage.setItem(drGuessKey(g), n); } catch {} return n; };
  async function drawGuess(text) {
    const g = S.curGame; text = String(text || "").trim();
    if (!g || !text || g.status !== "active" || S.spectate || !myColor(g)) return;
    if ((g.left || {})[S.uid]) { toast(e("접속이 끊겨서 이 판에서 나간 상태예요."), "bad"); return; }
    if (g.drawer === S.uid) { toast(e("그리는 사람은 맞힐 수 없어요 ✏️"), ""); return; }
    if (g.phase !== "draw") { toast(e("아직 그리는 시간이 아니에요."), ""); return; }
    if ((g.correct || {})[S.uid]) { toast(e("이미 맞혔어요! 친구들을 기다려요 😊"), "good"); return; }
    if (drGuessN(g) >= drGuessMax(g)) { toast(e("이번 문제는 {0}번 다 맞혀 봤어요. 다음 문제를 기다려요 ✋", drGuessMax(g)), ""); return; }
    if (Date.now() - drawGuessLock < 700) return;
    drawGuessLock = Date.now();
    const word = DR().dec(g.w);
    if (DR().norm(text) === DR().norm(word)) {
      const round = g.round;
      const r = await drawTx(cur => {
        if (cur.phase !== "draw" || cur.round !== round || (cur.correct || {})[S.uid]) return false;
        const order = Object.keys(cur.correct || {}).length + 1;
        cur.correct = Object.assign({}, cur.correct, { [S.uid]: order });
        cur.scores = Object.assign({}, cur.scores);
        cur.scores[S.uid] = (cur.scores[S.uid] || 0) + 10;              // [수정] 한 명이 맞히면 바로 다음 문제: 맞힌 사람 10점
        cur.scores[cur.drawer] = (cur.scores[cur.drawer] || 0) + 5;      //        그린 사람 5점
        drawReveal(cur);
      });
      if (r && r.committed) await D.update(`draws/${g.id}/c`, { [B.newKey()]: { u: S.uid, t: B.now(), ok: 1 } });
      else toast(e("앗, 친구가 한 발 먼저 맞혔어요! 🐢"), "");
    } else {
      const used = drGuessAdd(g), left = drGuessMax(g) - used;
      if (left <= 0) toast(e("이번 문제는 {0}번 다 맞혀 봤어요. 다음 문제를 기다려요 ✋", drGuessMax(g)), "");
      else if (DR().close(text, word)) toast(e("거의 맞았어요! 🤏 한 글자만 다시 생각해 봐요"), "good");
      else if (left <= 2) toast(e("이번 문제에서 {0}번 더 맞혀 볼 수 있어요", left), "");
      { const i = $("#dr-input"); if (i && left <= 0) { i.disabled = true; i.placeholder = e("이번 문제는 다 맞혀 봤어요 ✋"); } }
      await D.update(`draws/${g.id}/c`, { [B.newKey()]: { u: S.uid, t: B.now(), m: DR().clean(text) } });
    }
  }
  // [추가 12-30] ✍️ 글자 신고: 그리는 친구가 글자(한글 · 영어 · 숫자)를 쓰면 맞히는 친구들이 신고 → 맞히는 친구의 절반 이상이 신고하면 반칙
  //  반칙: 그린 친구 -5점 · 이 문제는 아무도 점수 없이 정답 공개 · 다음 문제로
  const drRepNeed = cur => { const lf = cur.left || {}, gs = (cur.players || []).filter(u => u !== cur.drawer && !lf[u]); return Math.max(1, Math.ceil(gs.length / 2)); };
  async function drawReport() {
    const g = S.curGame; if (!g || g.status !== "active" || g.phase !== "draw" || g.drawer === S.uid || !myColor(g) || S.spectate) return;
    if ((g.rep || {})[S.uid]) return toast(e("이미 신고했어요. 다른 친구들도 신고하면 반칙이 돼요"), "");
    if (!await confirmBox(e("✍️ 글자를 썼나요?"), e("그림 대신 글자(한글 · 영어 · 숫자)를 써서 알려 주면 반칙이에요. 맞히는 친구의 절반 이상이 신고하면 그린 친구는 5점이 깎여요. 거짓 신고는 하지 말아요!"), e("신고하기"), true)) return;
    const round = g.round; let foul = false;
    const r = await drawTx(cur => {
      if (cur.phase !== "draw" || cur.round !== round || cur.drawer === S.uid) return false;
      cur.rep = Object.assign({}, cur.rep, { [S.uid]: B.now() });
      if (Object.keys(cur.rep).length >= drRepNeed(cur)) {
        foul = true; cur.scores = Object.assign({}, cur.scores); cur.scores[cur.drawer] = (cur.scores[cur.drawer] || 0) - 5; cur.foul = cur.drawer;
        drawReveal(cur); cur.correct = {};
      }
    });
    if (r && r.committed) {
      if (foul) await D.update(`draws/${g.id}/c`, { [B.newKey()]: { u: S.uid, t: B.now(), m: DR().clean(e("✍️ 글자 반칙! 그린 친구 -5점")) } });
      toast(foul ? e("✍️ 글자 반칙! 이 문제는 넘어가요") : e("신고했어요. 다른 친구들도 신고하면 반칙이 돼요 ({0}/{1})", Object.keys((S.curGame || {}).rep || {}).length || 1, drRepNeed(S.curGame || g)), foul ? "good" : "");
    }
  }
  // [추가] 접속이 끊긴 친구는 '나감' 처리 → 차례 건너뛰고, 끝나면 가장 낮은 순위
  const DRAW_GONE_MS = 8000;                    // 새로고침처럼 잠깐 끊긴 건 봐줘요 (8초)
  const drawOffSince = {};
  async function drawMarkLeft(uids) {
    const g = S.curGame; if (!g || !uids.length) return;
    let after = null;
    await drawTx(cur => {
      const left = Object.assign({}, cur.left);
      let changed = false;
      for (const u of uids) if ((cur.players || []).includes(u) && !left[u]) { left[u] = B.now(); changed = true; }
      if (!changed) return false;
      cur.left = left;
      if (uids.includes(cur.drawer) && cur.phase !== "reveal") {
        // 그리던 사람이 나가면 바로 정답 공개 후 다음 문제
        const word = cur.w ? DR().dec(cur.w) : "";
        cur.hist = (cur.hist || []).concat({ r: cur.round, d: cur.drawer, word, ok: [], gone: true });
        cur.phase = "reveal"; cur.phaseAt = B.now(); cur.word = word; cur.gone = true;
      }
      after = cur;
    });
    const up = {};
    for (const u of uids) { up[`active/${u}`] = null; up[`draws/${g.id}/c/${B.newKey()}`] = { u, t: B.now(), gone: 1 }; }
    await D.update("", up).catch(() => {});
    if (after && (after.players || []).filter(u => !(after.left || {})[u]).length < 2) finishDraw(after);
  }
  function drawCheckGone(g) {
    const left = g.left || {}, now = Date.now();
    const gone = [];
    for (const u of g.players || []) {
      if (u === S.uid || left[u]) { delete drawOffSince[u]; continue; }
      const p = S.presence && S.presence[u];
      const online = p && (B.now() - (p.at || 0) < PRESENCE_TTL) && S.active[u] === g.id;
      if (online) { delete drawOffSince[u]; continue; }
      drawOffSince[u] = drawOffSince[u] || now;
      if (now - drawOffSince[u] > (g.matchType === "event" ? 25000 : DRAW_GONE_MS)) gone.push(u);   // [변경 12-15] 이벤트 매치(많은 인원)는 25초까지 기다려 줘요
    }
    return gone;
  }
  function drawDrive() {
    const g = S.curGame;
    if (!g || g.kind !== "draw" || g.status !== "active" || S.spectate) return;
    const alivePl = (g.players || []).filter(u => !(g.left || {})[u]);
    const humans = alivePl, rank = humans.indexOf(S.uid); if (rank < 0) return;
    const late = rank * 2500, now = B.now(), D2 = DR();
    const gone = drawCheckGone(g);
    if (gone.length && !bellTimers.has(`gone${gone.join()}`)) { bellSchedule(`gone${gone.join()}`, 50 + late, () => drawMarkLeft(gone)); return; }
    if (alivePl.length < 2) { finishDraw(g); return; }
    if (g.phase === "choose" && now > (g.phaseAt || 0) + D2.CHOOSE_MS + late) {
      bellSchedule(`dc${g.round}`, 50, () => drawTx(cur => {
        if (cur.phase !== "choose" || cur.round !== g.round) return false;
        const word = (cur.options || [])[0] || D2.pick3([])[0];
        cur.w = D2.enc(word); cur.wl = [...word].length;
        cur.used = (cur.used || []).concat(word); cur.phase = "draw"; cur.phaseAt = B.now(); cur.word = null;
      }));
    } else if (g.phase === "draw" && now > (g.phaseAt || 0) + (g.drawMs || D2.DRAW_MS) + late) {
      bellSchedule(`dr${g.round}`, 50, () => drawTx(cur => { if (cur.phase !== "draw" || cur.round !== g.round) return false; drawReveal(cur); }));
    } else if (g.phase === "reveal" && now > (g.phaseAt || 0) + D2.REVEAL_MS + late) {
      if (drawNextRound(g, g.round + 1) < 0) { finishDraw(g); return; }
      bellSchedule(`dn${g.round}`, 50, () => drawTx(cur => { if (cur.phase !== "reveal" || cur.round !== g.round) return false; cur.gone = null; drawRoundInit(cur, cur.round + 1); }));
    }
  }
  async function finishDraw(g) {
    if (finishing.has(g.id)) return;
    finishing.add(g.id);
    const fresh = await D.get(`games/${g.id}`).catch(() => null);
    if (!fresh || fresh.status !== "active") { if (!fresh) finishing.delete(g.id); return; }
    const now = B.now(), sc = fresh.scores || {}, pl = fresh.players || [];
    const lf = fresh.left || {};
    // 나간 사람은 점수와 상관없이 맨 아래 (먼저 나간 사람이 더 아래)
    const ranks = pl.slice().sort((a, b) => (!!lf[a] - !!lf[b]) || (lf[a] && lf[b] ? lf[b] - lf[a] : 0) || (sc[b] || 0) - (sc[a] || 0) || pl.indexOf(a) - pl.indexOf(b));
    const result = { winner: ranks[0], reason: "draw_end", moves: (fresh.hist || []).length, ranks, scores: sc };
    const updates = {
      [`games/${g.id}/status`]: "finished", [`games/${g.id}/result`]: result, [`games/${g.id}/endedAt`]: now,
      [`live/${g.id}`]: null, [`rooms/${g.id}`]: null, [`draws/${g.id}`]: null
    };
    for (const u of pl) updates[`active/${u}`] = null;
    const isEv = fresh.matchType === "event";   // [추가 12-15] 🦒 이벤트 매치는 점수 · 연승에 안 들어가요
    if (!isEv) streakUpd(updates, fresh, result);   // [추가 12-14] 🔥 연승
    const deltas = isEv ? {} : rateMulti(fresh, g.id, ranks, pl, now, updates);
    if (pl.length >= 2) updates[`log/${g.id}`] = { ts: now, mode: fresh.mode, matchType: fresh.matchType, black: ranks[0], white: ranks[1] || null, players: pl, ranks, winner: ranks[0], reason: "draw_end", moves: (fresh.hist || []).length, deltas, kind: "draw", scores: sc };
    await D.update("", updates);
    if (isEv) { const dr = await D.tx("devent/cur", cur => { if (cur === null) return null; if (!cur || cur.gid !== g.id || cur.status !== "live") return; cur.status = "done"; cur.ranks = ranks; cur.scores = sc; cur.left = lf; cur.endedAt = now; const pay = dePayMap(cur.no, ranks, lf); if (pay) cur.pay = pay; return cur; }).catch(() => null);
      if (dr && dr.committed) { const t = await D.get("devent/cur").catch(() => null); if (t && t.pay && t.gid === g.id) dePay(t); } }
  }

  // ===== [추가 12-15] 🦒 기린 그림 이벤트 매치 (최대 23명 · 선생님이 열어요) =====
  //  devent/cur = { no, status: open(신청) | live(진행) | done | cancelled, entrants{학생:시각}, turns(한 사람이 그리는 횟수), sec(그리는 시간), gid, ranks, scores }
  //  단어는 캐치마인드 스타일 단어 세트 · 랭크 점수 · 연승에는 들어가지 않아요
  const DE_MAX = 23;
  // [추가 12-29] 🏆 제3회부터 등수별 포인트 (1등 1500 → 23등까지 차등 · 중간에 나간 친구는 없어요)
  const DE_PTS_FROM = 3, DE_PTS = [1500, 1300, 1150, 1000, 900, 820, 750, 690, 630, 580, 530, 490, 450, 410, 380, 350, 320, 290, 260, 230, 200, 170, 150];
  function dePayMap(no, ranks, lf) {
    if ((+no || 0) < DE_PTS_FROM) return null; const out = {}; let k = 0;
    for (const u of ranks || []) { if ((lf || {})[u]) continue; if (k < DE_PTS.length) out[u] = { pts: DE_PTS[k], place: k + 1 }; k++; }
    return Object.keys(out).length ? out : null;
  }
  async function dePay(t) {   // 학생마다 한 번만 (shop/학생/dep/회차 표시)
    for (const [u, r] of Object.entries(t.pay || {})) { try { await D.tx(`shop/${u}`, cur => { const c = cur || {}; c.dep = c.dep || {}; if (c.dep[t.no]) return; c.dep[t.no] = r.pts; c.pts = (c.pts || 0) + r.pts; return c; }); } catch (err) {} }
  }
  function dePayNotice() {   // 받은 학생에게 한 번 알려 줘요
    const t = S.devent, r = t && t.status === "done" && t.pay && t.pay[S.uid]; if (!r) return;
    const k = `arena-dep-${S.cid || ""}-${t.no}-${S.uid}`; try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch (err) {}
    toast(e("🦒 제{0}회 기린 그림 이벤트 매치 {1}등! 🏆 +{2} 포인트를 받았어요", t.no, r.place, r.pts), "good");
  }
  async function deJoin() {
    const r = await D.tx("devent/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open") return; const en = cur.entrants || {}; if (en[S.uid] || Object.keys(en).length >= DE_MAX) return; cur.entrants = Object.assign({}, en, { [S.uid]: B.now() }); return cur; }).catch(() => null);
    if (!(r && r.committed)) toast(e("자리가 꽉 찼거나 신청이 끝났어요."), "bad"); else toast(e("🦒 이벤트 매치 참가 신청 완료! 선생님이 시작하면 바로 들어가요"), "good");
  }
  async function deLeave() { await D.tx("devent/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open" || !(cur.entrants || {})[S.uid]) return; delete cur.entrants[S.uid]; return cur; }).catch(() => {}); }
  async function deStart() {
    const t = await D.get("devent/cur").catch(() => null); if (!t || t.status !== "open") return;
    const ent = Object.keys(t.entrants || {}).filter(u => S.users[u]), busy = ent.filter(u => S.active[u]), pl = ent.filter(u => !S.active[u]);
    if (pl.length < 2) return toast(e("2명 이상이 있어야 시작할 수 있어요.") + (busy.length ? " " + e("(다른 경기 중: {0})", busy.map(nameOf).join(", ")) : ""), "bad");
    for (let i = pl.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pl[i], pl[j]] = [pl[j], pl[i]]; }   // 그리는 순서는 무작위
    try {
      const gid = await createDrawGame(pl, "event", "event", true, pl.length, Math.max(1, Math.min(3, t.turns || 1)), { words: "cm", drawMs: Math.max(30, Math.min(120, t.sec || 60)) * 1000, ev: t.no || 1 });
      await D.update("", { "devent/cur/status": "live", "devent/cur/gid": gid, "devent/cur/players": pl, "devent/cur/startedAt": B.now() });
      toast(busy.length ? e("🦒 시작! (다른 경기 중이라 빠진 학생: {0})", busy.map(nameOf).join(", ")) : e("🦒 이벤트 매치 시작!"), "good");
    } catch (err) { toast(friendlyErr(err), "bad"); }
  }
  async function deTeacher(a) {
    const t = S.devent, box = $("#de-admin-box");
    if (a === "host") {
      const no = Math.max(1, Math.min(999, +(box.querySelector("#deh-no") || {}).value || 1)), turns = +(box.querySelector("#deh-turns") || {}).value || 1, sec = +(box.querySelector("#deh-sec") || {}).value || 60;
      const pick = (box.querySelector('[name="deh-mode"]:checked') || {}).value === "pick", sel = [...box.querySelectorAll("[data-deh-pick]:checked")].map(c => c.dataset.dehPick);
      if (pick && (sel.length < 2 || sel.length > DE_MAX)) return toast(e("참가 학생을 2~{0}명 골라 주세요.", DE_MAX), "bad");
      if (!(await confirmBox(e("기린 그림 이벤트 매치"), esc(pick ? e("제{0}회 이벤트 매치를 고른 {1}명으로 바로 시작할까요?", no, sel.length) : e("제{0}회 이벤트 매치 신청을 받을까요? (최대 {1}명)", no, DE_MAX)), e("열기")))) return;
      const prev = t && t.status === "done" && (t.ranks || [])[0] ? { uid: t.ranks[0], no: t.no } : t && t.prev ? t.prev : null;
      await D.set("devent/cur", { no, status: "open", turns, sec, prev, createdAt: B.now(), entrants: pick ? Object.fromEntries(sel.map(u => [u, B.now()])) : {} });
      if (pick) setTimeout(deStart, 300);
      return;
    }
    if (a === "start") return deStart();
    if (a === "cancel") {
      if (!(await confirmBox(e("이벤트 매치 취소"), esc(e("이벤트 매치를 취소할까요? 진행 중인 그림 게임도 끝나요.")), e("취소하기"), true))) return;
      const up = { "devent/cur/status": "cancelled" };
      if (t && t.gid && t.status === "live") { up[`games/${t.gid}/status`] = "cancelled"; up[`live/${t.gid}`] = null; up[`draws/${t.gid}`] = null; for (const u of t.players || []) if (S.active[u] === t.gid) up[`active/${u}`] = null; }
      await D.update("", up); return;
    }
    if (a === "watch" && t && t.gid) return openGame(t.gid, { spectate: true });
    if (a === "new") return D.set("devent/cur", null);
  }
  function deResultHtml(t) {
    const md = ["🥇", "🥈", "🥉"], rk = t.ranks || [], sc = t.scores || {}, lf = t.left || {};
    return `<ol class="de-rank">${rk.map((u, i) => `<li class="${i < 3 ? "top t" + (i + 1) : ""}${u === S.uid ? " me" : ""}"><span class="de-md">${md[i] || i + 1}</span>${nameTag(u, "sm")}<b>${lf[u] ? e("🚪 나감") : (sc[u] || 0) + e("점")}</b>${(t.pay || {})[u] ? `<em class="de-pay">+${t.pay[u].pts}P</em>` : ""}</li>`).join("")}</ol>`;
  }
  function deStudentHtml() {   // 기린 그림 로비 맨 위
    const t = S.devent; if (!t || !["open", "live", "done"].includes(t.status)) return "";
    const ent = Object.keys(t.entrants || {}), me = !!(t.entrants || {})[S.uid];
    const head = `<h3 style="margin-top:0">🦒 ${esc(e("제{0}회 기린 그림 이벤트 매치", t.no || 1))}`;
    if (t.status === "open") return `<div class="panel de-panel">${head} <span class="pill">${esc(e("참가 신청 중"))} ${ent.length}/${DE_MAX}</span></h3>
      <p class="muted" style="margin:0 0 8px;font-size:.88em">${esc(e("최대 {0}명이 한 판에서 겨뤄요! 한 사람이 {1}번씩 그리고(그림 {2}초), 가장 먼저 맞힌 친구가 10점 · 그린 친구가 5점. 단어는 캐치마인드 스타일!", DE_MAX, t.turns || 1, t.sec || 60))}</p>
      ${(+t.no || 0) >= DE_PTS_FROM ? `<p class="de-paynote">🏆 ${esc(e("등수별 포인트: 1등 {0} · 2등 {1} · 3등 {2} … 23등 {3}", DE_PTS[0], DE_PTS[1], DE_PTS[2], DE_PTS[22]))}</p>` : ""}
      <div class="tn-ent">${ent.map(u => `<span class="tn-chip">${esc(nameOf(u))}</span>`).join("") || `<span class="muted">${esc(e("아직 아무도 없어요 — 첫 번째로 신청해 봐요!"))}</span>`}</div>
      <div class="foot" style="justify-content:flex-start">${me ? `<button type="button" class="btn" data-de="leave">${esc(e("참가 취소"))}</button> <span class="muted">${esc(e("✅ 신청 완료! 선생님이 시작하면 바로 들어가요"))}</span>` : `<button type="button" class="btn primary" data-de="join"${ent.length >= DE_MAX ? " disabled" : ""}>🦒 ${esc(e("참가 신청"))}</button>`}</div></div>`;
    if (t.status === "live") { const inG = (t.players || []).includes(S.uid);
      return `<div class="panel de-panel">${head} <span class="pill live">${esc(e("진행 중"))}</span></h3><p class="muted" style="margin:0 0 8px">${esc(e("{0}명이 그림을 그리고 맞히는 중이에요!", (t.players || []).length))}</p>
      <div class="foot" style="justify-content:flex-start">${inG ? `<button type="button" class="btn primary" data-de="go">${esc(e("내 경기로 가기"))}</button>` : `<button type="button" class="btn" data-de="watch">👀 ${esc(e("구경하기"))}</button>`}</div></div>`; }
    return `<div class="panel de-panel">${head} <span class="pill">${esc(e("결과"))}</span></h3>${deResultHtml(t)}</div>`;
  }
  function bindDeStudent() {
    document.querySelectorAll("[data-de]").forEach(b => b.onclick = () => { const a = b.dataset.de, t = S.devent;
      if (a === "join") deJoin(); else if (a === "leave") deLeave(); else if (a === "go" && t && t.gid) openGame(t.gid, { spectate: false }); else if (a === "watch" && t && t.gid) openGame(t.gid, { spectate: true }); });
  }
  function deAdminWrap() { return `<div class="panel tn-admin-panel de-admin-panel"><h3>🦒 ${esc(e("기린 그림 이벤트 매치"))}</h3><p class="muted" style="margin:-6px 0 10px;font-size:.85em">${esc(e("최대 {0}명이 한 판에서 함께 그리고 맞혀요. 단어는 캐치마인드 스타일 단어 세트({1}개). 랭크 점수에는 들어가지 않아요.", DE_MAX, (DR() && DR().CM_WORDS || []).length))}</p><div id="de-admin-box"></div></div>`; }
  function deAdminInner() {
    const t = S.devent;
    if (!t || t.status === "done" || t.status === "cancelled") {
      const nextNo = t ? (t.status === "cancelled" ? t.no : (t.no || 0) + 1) : 1;
      const studs = Object.entries(S.users || {}).filter(([u, d]) => d && d.role !== "teacher" && d.loginId).sort((a, b) => String(a[1].loginId || "").localeCompare(String(b[1].loginId || ""), "ko", { numeric: true }));
      const last = t && t.status === "done" ? `<div class="kt-champ"><p>👑 ${esc(e("제{0}회 우승", t.no))} ${nameTag((t.ranks || [])[0])}</p>${deResultHtml(t)}</div>` : "";
      return last + `<div class="tnh">
        <div class="tnh-row"><label>${esc(e("회차"))}<span class="tnh-in">${esc(e("제"))} <input id="deh-no" type="number" min="1" max="999" value="${nextNo}"> ${esc(e("회"))}</span></label>
          <label>${esc(e("한 사람이 그리는 횟수"))}<span class="tnh-in"><select id="deh-turns"><option value="1" selected>1${esc(e("번"))}</option><option value="2">2${esc(e("번"))}</option></select></span></label>
          <label>${esc(e("그리는 시간"))}<span class="tnh-in"><select id="deh-sec"><option value="45">45${esc(e("초"))}</option><option value="60" selected>60${esc(e("초"))}</option><option value="80">80${esc(e("초"))}</option></select></span></label></div>
        <p class="muted kt-plan">${esc(e("23명 · 1번씩 · 60초라면 길어도 약 25분이에요 (누가 맞히면 바로 다음 문제로 넘어가서 보통 더 빨라요)."))}</p>
        <div class="tnh-mode">
          <label><input type="radio" name="deh-mode" value="apply" checked> <b>${esc(e("학생 신청 받기"))}</b><small>${esc(e("기린 그림 로비에 참가 신청 버튼이 나와요(최대 {0}명). 다 모이면 [이벤트 시작]을 눌러 주세요.", DE_MAX))}</small></label>
          <label><input type="radio" name="deh-mode" value="pick"> <b>${esc(e("선생님이 직접 고르기"))}</b><small>${esc(e("아래에서 고른 학생(2~{0}명)으로 바로 시작해요.", DE_MAX))}</small></label>
        </div>
        <div class="tnh-picks"><div class="tnh-ph"><span>${esc(e("참가 학생 고르기"))} <b id="deh-cnt">0</b>/${DE_MAX}${esc(e("명"))}</span><button type="button" class="btn sm" data-deh-all>${esc(e("전체 선택"))}</button></div>
          <div class="tnh-list">${studs.map(([u, d]) => `<label class="tnh-st"><input type="checkbox" data-deh-pick="${esc(u)}"> ${esc(d.name || d.loginId || "")}</label>`).join("") || `<span class="muted">${esc(e("학생이 없어요"))}</span>`}</div></div>
        <div class="foot"><button class="btn primary" data-dea="host">🦒 ${esc(e("이벤트 매치 열기"))}</button></div></div>`;
    }
    if (t.status === "open") {
      const ent = Object.keys(t.entrants || {});
      return `<p style="margin-top:0"><b>${esc(e("제{0}회 신청 중", t.no))}</b> · ${ent.length} / ${DE_MAX}${esc(e("명"))} · ${esc(e("한 사람 {0}번 · 그림 {1}초", t.turns || 1, t.sec || 60))}</p>
        <div class="tn-ent">${ent.map(u => `<span class="tn-chip">${esc(nameOf(u))}${S.active[u] ? " ⏳" : ""}</span>`).join("") || `<span class="muted">${esc(e("아직 신청한 학생이 없어요"))}</span>`}</div>
        <div class="foot"><button class="btn primary" data-dea="start"${ent.length < 2 ? " disabled" : ""}>${esc(e("이벤트 시작"))} (${ent.length}${esc(e("명"))})</button><button class="btn danger" data-dea="cancel">${esc(e("취소"))}</button></div>`;
    }
    return `<p style="margin-top:0"><b>${esc(e("제{0}회 진행 중", t.no))}</b> · ${esc(e("{0}명 참가", (t.players || []).length))}</p>
      <div class="foot"><button class="btn primary" data-dea="watch">👀 ${esc(e("경기 보기"))}</button><button class="btn danger" data-dea="cancel">${esc(e("이벤트 취소"))}</button></div>`;
  }
  function renderDeAdmin() {
    const box = $("#de-admin-box"); if (!box) return;
    const html = deAdminInner();
    if (box._h !== html) {
      const keep = {}; box.querySelectorAll("input,select").forEach(i => { keep[i.id || i.dataset.dehPick || i.value] = i.type === "checkbox" || i.type === "radio" ? i.checked : i.value; });
      box.innerHTML = html; box._h = html;
      box.querySelectorAll("input,select").forEach(i => { const k = i.id || i.dataset.dehPick || i.value; if (k in keep) { if (i.type === "checkbox" || i.type === "radio") i.checked = keep[k]; else i.value = keep[k]; } });
    }
    const cnt = () => { const c = box.querySelector("#deh-cnt"); if (c) c.textContent = box.querySelectorAll("[data-deh-pick]:checked").length; };
    cnt(); box.onchange = cnt;
    box.onclick = ev => {
      if (ev.target.closest("[data-deh-all]")) { const cs = [...box.querySelectorAll("[data-deh-pick]")], on = cs.some(c => !c.checked); cs.slice(0, on ? DE_MAX : cs.length).forEach(c => { c.checked = on; }); const r = box.querySelector('[name="deh-mode"][value="pick"]'); if (r && on) r.checked = true; cnt(); return; }
      const b = ev.target.closest("[data-dea]"); if (b && !b.disabled) deTeacher(b.dataset.dea);
    };
  }

  // --- 그림 맞히기 화면 ---
  function drawSubscribe(g) {
    const key = `${g.id}:${g.round}`;
    if (drawRoundKey !== key) {
      drawRoundKey = key;
      if (drawSub) { drawSub(); drawSub = null; }
      boardView && boardView.reset && boardView.reset();
      if (g.status === "active") drawSub = D.on(`draws/${g.id}/s${g.round}`, v => { boardView && boardView.feed && boardView.feed(v); });
    }
    if (!drawChatSub || drawChatSub.gid !== g.id) {
      if (drawChatSub) drawChatSub.off();
      drawChat = {}; drawSeenChat = null;
      const off = D.on(`draws/${g.id}/c`, v => { drawChat = v || {}; renderDrawChat(S.curGame); });
      drawChatSub = { gid: g.id, off };
    }
  }
  function drawUnsubscribe() {
    if (drawSub) { drawSub(); drawSub = null; }
    if (drawChatSub) { drawChatSub.off(); drawChatSub = null; }
    drawRoundKey = ""; drawChat = {};
  }
  function drawSendStroke(key, s) {
    const g = S.curGame; if (!g || g.drawer !== S.uid || g.phase !== "draw") return;
    D.update(`draws/${g.id}/s${g.round}`, { [key]: s }).catch(() => {});
  }
  function renderDrawChat(g) {
    const box = $("#dr-chat"); if (!box || !g) return;
    const list = Object.entries(drawChat || {}).map(([k, c]) => Object.assign({ k }, c)).sort((a, b) => (a.t || 0) - (b.t || 0)).slice(-40);
    const bub = (c, inner, cls = "") => { const sk = stoneSkinOf(c.u); return `<div class="dc-row${c.u === S.uid ? " mine" : ""}"><div class="dc bub ${cls}${sk ? " sk sk-" + sk : ""}">${sk ? skinDeco(sk) : ""}${inner}</div></div>`; };
    box.innerHTML = list.map(c => c.gone ? `<div class="dc gone">🚪 <b>${esc(nameOf(c.u))}</b> ${e("접속이 끊겨서 나갔어요 (가장 낮은 순위)")}</div>`
      : c.ok ? bub(c, `🎉 <b>${esc(nameOf(c.u))}</b> 정답!`, "ok")
      : bub(c, `<b>${esc(nameOf(c.u))}</b> ${esc(c.m || "")}`)).join("") || `<p class="muted" style="margin:6px 0">${e("맞힌 답과 틀린 답이 여기에 나와요")}</p>`;
    box.scrollTop = box.scrollHeight;
    // 새 정답 알림 소리
    const okKeys = list.filter(c => c.ok).map(c => c.k);
    if (drawSeenChat === null) drawSeenChat = new Set(okKeys);
    for (const k of okKeys) if (!drawSeenChat.has(k)) { drawSeenChat.add(k); drawDing(); }
  }
  let drawAudio = null;
  function drawDing() {
    try {
      drawAudio = drawAudio || new (window.AudioContext || window.webkitAudioContext)();
      const t = drawAudio.currentTime;
      [880, 1320].forEach((f, i) => { const o = drawAudio.createOscillator(), gn = drawAudio.createGain(); o.connect(gn); gn.connect(drawAudio.destination); o.type = "triangle"; o.frequency.value = f; gn.gain.setValueAtTime(0.0001, t + i * .12); gn.gain.exponentialRampToValueAtTime(0.25, t + i * .12 + .01); gn.gain.exponentialRampToValueAtTime(0.0001, t + i * .12 + .35); o.start(t + i * .12); o.stop(t + i * .12 + .4); });
    } catch {}
  }
  function renderDrawWait(g) {
    const el = $("#g-status"); if (!el || !g || g.status !== "waiting" || g.matchType !== "room") return;
    const c = (g.players || []).length;
    const txt = g.autoAt ? e("🎨 {0}명 모였어요! {1}초 뒤 자동으로 시작해요 ({0}/{2}명)", c, Math.max(0, Math.ceil((g.autoAt - B.now()) / 1000)), g.n)
      : e("친구를 기다리는 중… ({0}/{1}명) · 3명이 모이면 자동 시작", c, g.n);
    if (el._h !== txt) { el._h = txt; el.textContent = txt; }
  }
  function renderDrawStatus(g) {
    const el = $("#g-status"); if (!el || !g || g.status !== "active") return;
    const D2 = DR(), now = B.now(), me = S.uid, isDrawer = g.drawer === me;
    if ((g.left || {})[me]) { const t = e("🚪 접속이 끊겨서 이 판에서 나갔어요 (가장 낮은 순위). [나가기]로 돌아가요."); if (el._h !== t) { el._h = t; el.textContent = t; } return; }
    const lim = g.phase === "choose" ? D2.CHOOSE_MS : g.phase === "draw" ? (g.drawMs || D2.DRAW_MS) : D2.REVEAL_MS;
    const left = Math.max(0, Math.ceil(((g.phaseAt || now) + lim - now) / 1000));
    const rTxt = `${(g.round || 0) + 1}/${drawTotal(g)}`;
    let msg;
    if (g.phase === "choose") msg = isDrawer ? e("✏️ 그릴 단어를 골라요! ({0}초)", left) : e("{0}이(가) 그릴 단어를 고르는 중… ({1}초)", nameOf(g.drawer), left);
    else if (g.phase === "draw") {
      if (isDrawer) msg = Object.keys(g.rep || {}).length ? e("✏️ 「{0}」 · ⚠️ 글자를 썼다고 신고가 들어왔어요! 그림으로만 그려요 ({1}초)", D2.dec(g.w), left) : e("✏️ 그릴 단어: 「{0}」 · 🚫 글자(한글 · 영어 · 숫자)를 쓰면 신고돼요! ({1}초)", D2.dec(g.w), left);
      else if ((g.correct || {})[me]) msg = e("✅ 정답! 「{0}」", D2.dec(g.w));
      else {
        const half = now > (g.phaseAt || now) + (g.drawMs || D2.DRAW_MS) / 2;
        const lap2 = Math.floor((g.round || 0) / Math.max(1, (g.players || []).length)) >= 1;   // [추가 12-29] 2바퀴째부터는 글자 수도 숨겨요
        msg = lap2 ? e("❓ 글자 수 힌트 없음 · {0}초", left) : e("❓ {0} ({1}글자) · {2}초", "○".repeat(g.wl || 0), g.wl || 0, left);   // [변경 12-17] 초성 힌트는 보여 주지 않아요
      }
    } else msg = g.gone ? e("그리던 친구가 나갔어요. 다음 문제 준비 중…") : g.foul ? e("✍️ 글자 반칙! {0} -5점 · 정답은 「{1}」 · 다음 라운드 준비 중…", nameOf(g.foul), g.word || "") : e("정답은 「{0}」! 다음 라운드 준비 중…", g.word || "");
    const html = `<b>🎨 ${rTxt}</b> · ${esc(msg)}`;
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  }
  function renderDraw(g) {
    bellStartTick();
    const mc = myColor(g), isDrawer = g.drawer === S.uid && !S.spectate;
    const modeTxt = g.matchType === "event" ? e("🦒 제{0}회 이벤트 매치", g.ev || 1) : g.mode === "rank" ? e("🏆 랭크전") : e("🎮 일반전");
    $("#g-title").textContent = `${modeTxt} · ${(g.players || []).length}${e("인 그림 맞히기")}`;
    $("#g-spec-tag").classList.toggle("hidden", !S.spectate);
    $("#g-num-btn").classList.add("hidden"); $("#g-resign-btn").classList.add("hidden");
    $("#g-void-btn").classList.toggle("hidden", !(S.isMaster && (g.status === "active" || g.status === "waiting")));
    $("#g-confirm-btn").classList.add("hidden"); $("#g-moves")?.classList.add("hidden");
    $("#g-guide")?.classList.add("hidden"); $("#g-buddy")?.classList.add("hidden");
    renderEmojiBar(g);
    const rb = $("#g-ready-btn");
    if (rb) rb.classList.toggle("hidden", !(g.status === "waiting" && g.matchType !== "room" && mc && !(g.ready && g.ready[S.uid])));
    const stEl = $("#g-status"), foot = $("#g-foot");
    // 대기실
    let room = $("#bell-room");
    if (!room) { room = document.createElement("div"); room.id = "bell-room"; room.className = "bell-room"; foot.parentElement.insertBefore(room, foot); }
    if (g.status === "waiting" && g.matchType === "room") {
      renderDrawWait(g);
      const isHost = g.host === S.uid, seats = [];
      for (let i = 0; i < g.n; i++) { const u = (g.players || [])[i]; seats.push(`<div class="br-seat${u ? "" : " empty"}">${u ? nameTag(u) : e("빈자리")}${u && u === g.host ? ` <span class="pill">${e("방장")}</span>` : ""}</div>`); }
      const html = `<div class="panel"><h3>${g.mode === "rank" ? "🏆" : "🎮"} ${esc(nameOf(g.host))}${e("의 방")} · ${g.n}${e("인")} · ${g.rounds || 1}${e("바퀴")}</h3>
        <div class="br-seats">${seats.join("")}</div>
        ${isHost ? `<div class="foot" style="justify-content:center"><button type="button" class="btn primary" id="br-start" ${(g.players || []).length < 2 ? "disabled" : ""}>${e("시작하기")} (${(g.players || []).length}${e("명")})</button></div>
          <p class="muted" style="text-align:center;font-size:.85em">${e("2명 이상이면 바로 시작할 수 있어요. 3명이 모이면 10초 뒤 자동으로 시작해요.")}</p>` : `<p class="muted" style="text-align:center">${e("3명이 모이면 10초 뒤 자동으로 시작해요. (방장은 바로 시작 가능)")}</p>`}</div>`;
      if (room._h !== html) { room._h = html; room.innerHTML = html; $("#br-start")?.addEventListener("click", () => drawStart(g)); }
      room.classList.remove("hidden");
    } else { room.classList.add("hidden"); room._h = ""; }
    if (g.status === "waiting" && g.matchType !== "room") {
      const rd = g.ready || {}, hs = g.players || [];
      stEl._h = ""; stEl.textContent = e("모두 [준비 완료]를 누르면 시작해요. ({0}/{1}명 준비)", hs.filter(u => rd[u]).length, hs.length);
    }
    if (g.status === "active") drawSubscribe(g);
    boardView && boardView.set && boardView.set({ canDraw: g.status === "active" && g.phase === "draw" && isDrawer });
    { const bw = $("#view-game .board-wrap"); bw && bw.classList.toggle("vic-sketch", myVskin(g) === "board"); bw.classList.toggle("s0-sketch", myVskin(g) === "s0"); }   // 승리의 스케치북 (내 화면에만)
    // 단어 고르기 / 정답 공개 (판 위에)
    const wrap = $("#view-game .board-wrap");
    let pick = $("#dr-pick");
    if (!pick) { pick = document.createElement("div"); pick.id = "dr-pick"; pick.className = "dr-over"; wrap.appendChild(pick); }
    let ph = "";
    if (g.status === "active" && g.phase === "choose") {
      ph = isDrawer ? `<div class="dr-card"><div class="dr-big">✏️ ${e("내가 그릴 차례!")}</div><p>${e("그릴 단어를 하나 골라요")}</p><div class="dr-opts">${(g.options || []).map(w => `<button type="button" class="btn primary lg" data-word="${esc(w)}">${esc(w)}</button>`).join("")}</div></div>`
        : `<div class="dr-card"><div class="dr-big">🤔</div><p><b>${esc(nameOf(g.drawer))}</b>${e("이(가) 그릴 단어를 고르고 있어요")}</p></div>`;
    } else if (g.status === "active" && g.phase === "reveal") {
      const last = (g.hist || [])[(g.hist || []).length - 1] || {}, ok = last.ok || [];
      ph = `<div class="dr-card reveal"><div class="dr-sub">${e("정답은")}</div><div class="dr-word">${esc(g.word || last.word || "")}</div>
        <p>${last.gone ? `🚪 ${e("그리던 친구가 나가서 다음 문제로 넘어가요")}` : g.foul ? `✍️ <b>${e("글자 반칙!")}</b> ${esc(nameOf(g.foul))} -5${e("점")}` : ok.length ? `🎉 ${ok.map(u => `<b>${esc(nameOf(u))}</b>`).join(", ")} ${e("정답!")}` : e("아무도 못 맞혔어요 😢")}</p><p class="muted">${e("그린 사람")}: ${esc(nameOf(last.d))}</p></div>`;
    }
    if (pick._h !== ph) {
      pick._h = ph; pick.innerHTML = ph; pick.classList.toggle("hidden", !ph);
      pick.querySelectorAll("[data-word]").forEach(b => b.onclick = () => drawChoose(b.dataset.word));
    }
    // 그리기 도구 + 맞히기 입력 + 점수판
    let side = $("#dr-side");
    if (!side) {
      side = document.createElement("div"); side.id = "dr-side"; side.className = "dr-side"; foot.parentElement.insertBefore(side, foot);
      side.innerHTML = `<div class="dr-tools" id="dr-tools">${DR().COLORS.map((c, i) => `<button type="button" class="dr-col${i === 0 ? " on" : ""}" data-col="${c}" style="background:${c}" aria-label="색"></button>`).join("")}
          <span class="dr-sep"></span>${DR().SIZES.map((w, i) => `<button type="button" class="dr-size${i === 1 ? " on" : ""}" data-size="${w}"><i style="width:${w + 2}px;height:${w + 2}px"></i></button>`).join("")}
          <span class="dr-sep"></span><button type="button" class="btn sm" data-eraser>🧽 ${e("지우개")}</button><button type="button" class="btn sm danger" data-clear>🗑️ ${e("전체 지우기")}</button></div>
        <div class="dr-scores" id="dr-scores"></div>
        <form class="dr-guess" id="dr-guess" autocomplete="off"><input id="dr-input" maxlength="14" placeholder="${e("정답을 입력하세요")}" enterkeyhint="send"><button class="btn primary" type="submit">${e("맞히기")}</button></form>
        <button type="button" class="btn sm dr-rep" id="dr-rep" title="${e("그림 대신 글자를 썼으면 신고해요")}">✍️ ${e("글자 썼어요! 신고")}</button>
        <div class="dr-chat" id="dr-chat"></div>`;
      side.querySelector("#dr-rep").addEventListener("click", drawReport);
      side.querySelector("#dr-guess").addEventListener("submit", ev => { ev.preventDefault(); const i = $("#dr-input"); const v = i.value; i.value = ""; drawGuess(v); i.focus(); });
      side.querySelectorAll("[data-col]").forEach(b => b.onclick = () => { side.querySelectorAll(".dr-col").forEach(x => x.classList.toggle("on", x === b)); side.querySelector("[data-eraser]").classList.remove("on"); boardView && boardView.set({ color: b.dataset.col }); });
      side.querySelectorAll("[data-size]").forEach(b => b.onclick = () => { side.querySelectorAll(".dr-size").forEach(x => x.classList.toggle("on", x === b)); boardView && boardView.set({ size: +b.dataset.size }); });
      side.querySelector("[data-eraser]").onclick = ev => { ev.currentTarget.classList.add("on"); side.querySelectorAll(".dr-col").forEach(x => x.classList.remove("on")); boardView && boardView.set({ color: "#fffdf6", size: 24 }); };
      side.querySelector("[data-clear]").onclick = () => { if (boardView && boardView.clearAll && boardView.state.canDraw) boardView.clearAll(); };
    }
    side.classList.toggle("hidden", g.status !== "active");
    $("#dr-tools").classList.toggle("hidden", !(isDrawer && g.phase === "draw"));
    $("#dr-guess").classList.toggle("hidden", !(mc && !isDrawer && !S.spectate));
    { const rb2 = $("#dr-rep"); if (rb2) { const n = Object.keys(g.rep || {}).length, mine = !!(g.rep || {})[S.uid]; rb2.classList.toggle("hidden", !(mc && !isDrawer && !S.spectate && g.phase === "draw" && !(g.correct || {})[S.uid])); rb2.disabled = mine; rb2.textContent = mine ? e("✍️ 신고했어요 ({0}/{1})", n, drRepNeed(g)) : n ? e("✍️ 글자 썼어요! 신고 ({0}/{1})", n, drRepNeed(g)) : e("✍️ 글자 썼어요! 신고"); } }
    const inp = $("#dr-input"); if (inp) { const out = drGuessN(g) >= drGuessMax(g); inp.disabled = g.phase !== "draw" || !!(g.correct || {})[S.uid] || out; const ph = out ? e("이번 문제는 다 맞혀 봤어요 ✋") : e("정답을 입력하세요") + ` (${Math.max(0, drGuessMax(g) - drGuessN(g))}/${drGuessMax(g)})`; if (inp.placeholder !== ph) inp.placeholder = ph; }
    const sc = g.scores || {}, cor = g.correct || {};
    const lfs = g.left || {};
    const sh = (g.players || []).slice().sort((a, b) => (!!lfs[a] - !!lfs[b]) || (sc[b] || 0) - (sc[a] || 0)).map(u => lfs[u] ? `<span class="dr-sc gone">🚪 ${nameTag(u, "sm")} <small>${e("나감")}</small></span>` : (() => { const sk = stoneSkinOf(u); return `<span class="dr-sc${u === g.drawer ? " drawer" : ""}${cor[u] ? " ok" : ""}${u === S.uid ? " me" : ""}${sk ? " sk sk-" + sk : ""}">${sk ? skinDeco(sk) : ""}${u === g.drawer ? "✏️ " : cor[u] ? "✅ " : ""}${nameTag(u, "sm")} <b>${sc[u] || 0}</b></span>`; })()).join("");
    const scEl = $("#dr-scores"); if (scEl && scEl._h !== sh) { scEl._h = sh; scEl.innerHTML = sh; }
    if (g.status === "active") renderDrawStatus(g);
    else if (g.status === "finished") { stEl._h = ""; stEl.textContent = e("게임이 끝났어요!"); }
    renderDrawChat(g);
    // 끝
    const ov = $("#board-overlay");
    if (g.status === "finished" && !ov.dataset.dismissed) {
      const res = g.result || {}, ranks = res.ranks || g.players || [], rsc = res.scores || g.scores || {};
      const myPlace = ranks.indexOf(S.uid) + 1, d = g.deltas && S.uid && g.deltas[S.uid];
      const pm = d && d.promo, pmTxt = pm ? `<div class="promo-result ${pm.state}">${esc(pm.note)}${pm.state === "start" || pm.state === "on" || pm.state === "draw" || pm.state === "weak" ? promoDots(pm) : ""}</div>` : "";
      const scHtml = d ? `<div class="score-box">${pmTxt}${d.counted ? `${d.delta >= 0 ? "+" : ""}${d.delta}점 (현재 ${S.users[S.uid]?.score ?? ""}점)` : esc(d.note || "연습 경기")}</div>${whyHtml(g, S.uid, d)}` : "";
      const medal = ["🥇", "🥈", "🥉"];
      ov.classList.remove("hidden", "loss");
      $("#ov-card").innerHTML = `<h2 class="${myPlace === 1 ? "win" : ""}">${res.reason === "void" ? e("경기 무효") : myPlace ? e("{0}등!", myPlace) : e("경기 끝")}</h2>
        ${res.reason === "void" ? "" : `<ol class="bell-rank">${ranks.map((u, i) => `<li class="${u === S.uid ? "me" : ""}">${medal[i] || (i + 1) + "."} ${nameTag(u, "sm")} · ${(g.left || {})[u] ? e("🚪 나감") : (rsc[u] || 0) + "점"}</li>`).join("")}</ol>`}
        ${scHtml}
        <div class="foot" style="justify-content:center"><button type="button" class="btn" id="ov-view">${e("닫기")}</button><button type="button" class="btn primary" id="ov-home">${e("홈으로")}</button></div>`;
      $("#ov-view").onclick = () => { ov.dataset.dismissed = "1"; ov.classList.add("hidden"); };
      $("#ov-home").onclick = () => leaveGame();
    } else if (g.status !== "finished") { delete ov.dataset.dismissed; ov.classList.add("hidden"); }
    drawDrive();
  }
  function renderDrawLobby() {
    const box = $("#bell-lobby"); if (!box) return;
    const rooms = Object.entries(bellRooms || {}).filter(([, r]) => r && r.cnt < r.n).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
    const seg = (id, items, cur) => `<div class="seg" id="${id}">${items.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const html = deStudentHtml() + `
      <div class="panel bl-main">
        <h3 style="margin-top:0">🦒 ${e("내가 그린 기린 그림")}</h3>
        <p class="muted" style="margin:0 0 10px;font-size:.88em">${e("한 명이 그림을 그리면, 친구들이 무슨 그림인지 글자로 맞혀요! 가장 먼저 맞힌 사람이 점수를 받고 바로 다음 문제로 넘어가요.")}</p>
        <div class="bl-row"><span>${e("최대 인원")}</span>${seg("dl-n", [[3, "3인"], [4, "4인"], [6, "6인"], [8, "8인"]], drawLobbyN)}</div>
        <div class="bl-row"><span>${e("바퀴 수")}</span>${seg("dl-r", [[1, "1바퀴"], [2, "2바퀴"]], drawLobbyRounds)}</div>
        <div class="bl-row"><span>${e("방 종류")}</span>${seg("dl-mode", [["rank", "🏆 랭크전"], ["normal", "🎮 일반전"]], drawLobbyMode)}</div>
        <div class="mode-grid" style="margin-top:12px;grid-template-columns:1fr"><button class="mode-btn" id="dl-create" type="button"><b>${e("방 만들기")}</b><small>${e("3명이 모이면 10초 뒤 자동 시작 · 방장은 2명부터 바로 시작")}</small></button></div>
        <p class="muted" style="margin:10px 0 0;font-size:.82em">${e("1바퀴 = 모든 친구가 한 번씩 그려요. 그림은 {0}초 동안 그릴 수 있어요.", DR().DRAW_MS / 1000)}</p>
      </div>
      <div class="panel">
        <h3 style="margin-top:0">🚪 ${e("들어갈 수 있는 방")} <span class="muted">${rooms.length}</span></h3>
        ${rooms.length ? `<div class="bl-rooms">${rooms.map(([gid, r]) => `<div class="bl-room"><span>${r.mode === "rank" ? "🏆" : "🎮"} ${nameTag(r.host)}${e("의 방")}</span><span class="sp"></span><span class="pill">${r.cnt}/${r.n}${e("명")}</span><button type="button" class="btn sm primary" data-join="${esc(gid)}">${e("참가")}</button></div>`).join("")}</div>`
          : `<p class="empty">${e("열린 방이 없어요. 방을 만들어 친구를 불러 보세요!")}</p>`}
      </div>`;
    if (box._h === html) return;
    box._h = html; box.innerHTML = html; bindDeStudent();
    box.querySelectorAll("#dl-n button").forEach(b => b.onclick = () => { drawLobbyN = +b.dataset.v; renderDrawLobby(); });
    box.querySelectorAll("#dl-r button").forEach(b => b.onclick = () => { drawLobbyRounds = +b.dataset.v; renderDrawLobby(); });
    box.querySelectorAll("#dl-mode button").forEach(b => b.onclick = () => { drawLobbyMode = b.dataset.v; renderDrawLobby(); });
    $("#dl-create").onclick = drawCreateRoom;
    box.querySelectorAll("[data-join]").forEach(b => b.onclick = () => bellJoin(b.dataset.join));
  }

  // ===== [추가] 🏎️ 카트 레이스 (2~4인 실시간 + AI · 맵 5개 무작위 · 3바퀴) =====
  //  - 방을 만들어 친구를 기다리고(빈자리는 일반전이면 AI로 채울 수 있어요), 방장이 시작하면 4초 카운트다운 뒤 출발!
  //  - 내 카트는 내 화면이 움직이고 위치를 karts/{경기}/p 에 0.1초마다 올려요. AI 카트는 '운전 담당'(남아 있는 첫 번째 사람)이 움직여요.
  //  - 아이템 효과(바나나·미사일·번개)는 karts/{경기}/fx 로 주고받아요. 결승 기록은 games/{경기}/fin/{자리}.
  const KT = () => window.Kart;
  let kartLobbyN = 4, kartLobbyMode = "rank",   /* [변경 12-23] 카트는 일반전 없이 랭크전만 */ kartLobbyMap = -1, kartLobbyAi = "normal", kartFillAi = true;
  let kartSub = null, kartRemote = {}, kartFx = {}, kartSeen = {};
  const KART_COUNT = 4000;
  const KART_SYNC = 15000;   // [추가] 사람이 2명 이상이면 모두 화면에 들어올 때까지(최대 15초) 기다렸다가 함께 카운트다운
  const kartHumanN = g => (g.players || []).filter(u => !isAiUid(u)).length;
  // [변경 12-16] 🚦 혼자 달려도 화면이 다 뜬 뒤에 카운트다운(3 · 2 · 1)이 시작돼요 (예전: 화면이 뜨는 동안 카운트다운이 지나가 버렸어요)
  const kartSync = g => kartHumanN(g) >= 1 && !g.goAt;
  const kartStartAt = g => kartHumanN(g) >= 1 ? (g.goAt || (g.startedAt || 0) + KART_SYNC) + KART_COUNT : (g.startedAt || 0) + KART_COUNT;
  // 운전 담당이 '모두 들어왔다'를 확인하면 출발 시각(goAt)을 정해요 — 늦게 들어온 친구도 같은 순간에 출발해요
  function kartGate(g) {
    if (!g || g.kind !== "kart" || g.status !== "active" || !kartSync(g) || !kartIsDriver(g)) return;
    const now = B.now(), left = g.left || {}, hs = (g.players || []).map((u, i) => [u, i]).filter(([u]) => !isAiUid(u) && !left[u]);
    const all = hs.every(([, i]) => kartSeen[i]), late = now > (g.startedAt || 0) + KART_SYNC;
    if ((all || late) && !kartGate.sent) { kartGate.sent = g.id; D.update("", { [`games/${g.id}/goAt`]: Math.min(now, (g.startedAt || 0) + KART_SYNC) }).catch(() => { kartGate.sent = null; }); }
  }
  const kartPool = () => KT().TRACK_DEFS.map((d, i) => d.grantOnly || d.gone ? -1 : i).filter(i => i >= 0);   // [변경 12-14] 무작위 맵 (☃️ 스노우 희희 같은 지급 전용 맵은 빼고)
  const shGranted = uid => true;   // [변경 12-15] ☃️ 스노우 희희: 모든 학생에게 기본 지급 (무작위 맵에는 그대로 안 나와요)   // [추가 12-14] ☃️ 스노우 희희 (선생님 지급)
  const mapAllowed = (d, uid, tour) => !d.gone && (!d.tourOnly || !!tour) && (!d.grantOnly || (d.id === "snowhee" && shGranted(uid)));   // [변경 12-28] ⛄ 회장맵(tourOnly)은 카트 토너먼트에서만   // [변경 12-14] 🍭 사탕 나라(gone)는 삭제   // [변경 12-14] 무작위 맵: 엽엽 빌리지도 나와요
  const kartPick = () => { const D0 = KT().TRACK_DEFS, w = D0.map(d => d.grantOnly || d.gone || d.tourOnly ? 0 : d.id === "snowday" ? 1.8 : 1), sum = w.reduce((a, b) => a + b, 0); let x = Math.random() * sum; for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return 0; };   // 엽엽 빌리지는 다른 맵보다 1.8배 잘 나와요
  const kartSnowIdx = () => KT().TRACK_DEFS.findIndex(d => d.id === "snowday");
  const kartMapOf = (m, free, tour) => { m = m == null ? m : +m; const d = KT().TRACK_DEFS[m]; if (m == null || m < 0 || !d) return kartPick(); if (tour && !d.gone) return m; /* [고침 12-30] 카트 토너먼트는 선생님이 고른 맵 그대로 (특별 · 지급 맵이어도 바꾸지 않아요) */ if (!mapAllowed(d, S.uid, tour)) return kartPick(); if (tour && d.tourOnly) return m; if (!free && d.special && !(d.id === "snowday" ? kmGranted(S.uid) : mapAllowed(d, S.uid))) return kartPick(); return m; };
  const kartShIdx = () => KT().TRACK_DEFS.findIndex(d => d.id === "snowhee");
  const kartRankMap = () => (kartLobbyMap === kartSnowIdx() && kmGranted(S.uid)) || (kartLobbyMap === kartShIdx() && shGranted(S.uid)) ? kartLobbyMap : -1;   // 랭크전: 무작위 또는 엽엽 빌리지 · 스노우 희희 (모든 학생)
  async function createKartGame(players, mode, matchType, autoStart = true, n = players.length, map = -1) {
    dayGuard(players, matchType);   // [추가 12-18] 📅
    const gid = B.newKey(), now = B.now(), full = players.length >= n;
    const gm = {
      id: gid, kind: "kart", mode, matchType, n, players, host: players[0], black: players[0], white: players[1] || null, map: kartMapOf(map, mode === "normal" || mode === "ta" || mode === "airank", matchType === "ktour"), laps: mode === "ta" ? TA_LAPS : mode === "rank" || mode === "airank" || matchType === "ktour" ? KART_RANK_LAPS :   /* [변경 12-24] 🏁 카트 토너먼트도 모든 맵 2바퀴 */ Math.max(1, Math.min(5, Math.round(Number(settings().kLaps) || 3))),
      status: full && autoStart ? "active" : "waiting", ready: {}, fin: {},
      pre: Object.fromEntries(players.filter(u => !isAiUid(u)).map(u => [u, { score: (S.users[u] || {}).score ?? R.START_SCORE, placed: (S.users[u] || {}).placed || 0 }])),
      createdAt: now, turnAt: now
    };
    { const td = KT().TRACK_DEFS[gm.map]; if (td && td.laps && mode !== "ta") gm.laps = td.laps; }
    { const td = KT().TRACK_DEFS[gm.map]; if (td) gm.mapId = td.id; }   // [고침 12-29] 🗺️ 맵을 번호가 아니라 이름(id)으로도 저장 → 학생마다 다른 맵이 뜨지 않아요   // [추가 12-29] 🎶 맵마다 바퀴 수 (라라랜드 = 1바퀴)
    if (gm.status === "active") gm.startedAt = now;
    const up = { [`games/${gid}`]: gm, [`live/${gid}`]: { createdAt: now } };
    for (const u of players) if (!isAiUid(u)) up[`active/${u}`] = gid;
    if (matchType === "room" && !full) up[`rooms/${gid}`] = bellRoomInfo(gm);
    await D.update("", up);
    return gid;
  }
  async function kartCreateRoom() {
    if (S.active[S.uid]) { toast(e("이미 참여 중인 경기가 있어요."), "bad"); return; }
    try { await createKartGame([S.uid], kartLobbyMode, "room", true, kartLobbyN, kartLobbyMode === "normal" ? kartLobbyMap : kartRankMap()); }   // [변경 12-14] 일반전은 방장이 고른 맵
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  // [추가] 🤖 AI 랭크전 — 나 + AI. 4인 · AI 보통 · 골드 기준 1등 +20 · 2등 +10 · 3등 0 · 4등 -10
  //  인원이 달라도 1등 +20 ~ 꼴찌 -10 사이를 고르게 나눠요. 티어가 높을수록 얻는 점수는 줄고 잃는 점수는 늘어요.
  //  AI 실력: 쉬움(얻는 점수 ½ · 잃는 점수 1.5배) · 어려움(얻는 점수 1.5배 · 잃는 점수 0.7배). 도중에 나가면 -30점.
  //  배치고사도 AI 랭크전으로 할 수 있어요(배치 중엔 골드 기준으로 계산 · 배치 가중치 적용).
  const KAI_LVL = { easy: [.5, 1.5], normal: [1, 1], hard: [1.5, .7] };
  const KAI_LEAVE = 30;
  function kartAiDelta(u, place, N, lvl, left, now) {
    const usr = S.users[u] || {}, st = R.mergeSettings(settings()), placing = false;
    if (left) return { delta: -KAI_LEAVE, counted: true, placement: placing, note: e("레이스 도중 나가서 -{0}점", KAI_LEAVE), place, n: N, left: true };
    const base = N > 1 ? Math.round(20 - 30 * (place - 1) / (N - 1)) : 0;
    // [변경 12-15] 🧤 장갑이 높을수록 얻는 점수는 줄고(×1.3 → ×0.64) 잃는 점수는 늘어요(×0.6 → ×1.48) · 지난 시즌 보너스 · 배치고사 없음
    const gi = window.Glove ? window.Glove.tierOf(usr.score ?? kStartScore()).gi : 0, tg = 1.3 - .06 * gi, tl = .6 + .08 * gi, [lg, ll] = KAI_LVL[lvl] || [1, 1], mult = glovePrevMult(usr);
    let d = base > 0 ? Math.max(1, Math.round(base * tg * lg * mult * gloveStarMult(usr.score))) : base < 0 ? -Math.round(-base * tl * ll) : 0;
    d = kLossCap(usr.score, d);   // [추가 12-23] 🧤 검정 장갑 아래는 -3점까지만
    const over = !placing && st.dailyLimit > 0 && R.dayCount(usr, now) >= st.dailyLimit;
    if (over) return { delta: 0, counted: false, placement: false, note: e("하루 {0}경기 초과 — 연습 경기로 기록", st.dailyLimit), place, n: N };
    return { delta: d, counted: true, placement: placing, note: "", place, n: N };
  }
  function kartAiRate(fresh, gid, ranks, humans, left, now, updates) {
    const N = ranks.length, deltas = {}, lvl = fresh.aiLevel || "normal";
    for (const u of humans) {
      const place = ranks.indexOf(u) + 1, d = kartAiDelta(u, place, N, lvl, !!left[u], now);
      const won = !d.left && place <= N / 2, nextUser = gloveApply(u, d, won, "ai", now);   // [변경 12-15] 🧤 승급전 없음
      deltas[u] = d; updates[`users/${u}`] = nextUser;
      updates[`userGames/${u}/${gid}`] = { ts: now, mode: "rank", opp: ranks.find(x => x !== u) || "ai", won: place === 1, draw: false, delta: d.delta, counted: d.counted, note: `🤖 AI ${N}인 중 ${place}등` + ((d.promo && " · " + d.promo.note) || (d.note ? " · " + d.note : "")) };
    }
    updates[`games/${gid}/deltas`] = deltas;
    return deltas;
  }
  async function kartAiRank() {
    if (S.active[S.uid]) { toast(e("이미 참여 중인 경기가 있어요."), "bad"); return; }
    const n = Math.max(2, Math.min(4, kartLobbyN)), pl = [S.uid]; for (let i = 1; i < n; i++) pl.push(`ai:${kartLobbyAi}:${i}`);
    try { const gid = await createKartGame(pl, "airank", "ai", true, n, kartLobbyMap);   /* [변경 12-23] AI 랭크전은 고른 맵 */ await D.update("", { [`games/${gid}/aiLevel`]: kartLobbyAi }); }
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  // ===== [추가 12-17] ⏱ 타임 어택 (쟌동원 하드 전용) =====
  //  - 일반전에서 맵을 「쟌동원 (하드)」로 고르면 AI 랭크전 아래에 [타임 어택] 버튼이 생겨요
  //  - 혼자 1바퀴(TA_LAPS) · 아이템 상자 없음 · 모두 「타임 어택 카트」만 타요 (점수 · 전적에는 들어가지 않아요)
  //  - 기록은 kta/<맵>/<학생> = { ms, c(레이서), ts } · 자기 최고 기록만 남아요
  //  - 달리는 동안 왼쪽에 랭킹(1~3등 메달), 맨 위에 현재 1등의 이름 · 레이서 · 카트 그림이 크게 떠요
  const KART_RANK_LAPS = 2;   // [추가 12-21] 🏆 카트 랭크전 · AI 랭크전은 모든 맵 2바퀴 (일반전은 설정의 바퀴 수)
  const TA_LAPS = 1, TA_TRACKS = ["jandong_h", "snowday", "snowhee", "jandong", "snowday_h"];   // [변경 12-17] 모든 타임 어택 1바퀴 (예전 2바퀴 기록은 랭킹에서 빠져요) · ⛄ 엽엽 빌리지 (하드) 추가   // [추가 12-17] 🌈 쟌동원 (이지) 타임 어택   // [추가 12-17] ☃️ 스노우 희희 타임 어택
  // [추가 12-17] 하루 도전 횟수 (세 맵 합계 · 설정 「⏱ 카트: 타임 어택 하루 도전 횟수」 · 기본 5 · 0이면 제한 없음) — 시작할 때 1회 써요
  const taDay = () => new Date(B.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜 기준
  const taLim = () => { const v = Number(R.mergeSettings(settings()).taDaily); return isFinite(v) && v >= 0 ? Math.round(v) : 5; };
  const taUsed = u => { const r = (S.ktaday || {})[u]; return r && r.d === taDay() ? (r.n || 0) : 0; };   // [추가 12-17] ⛄ 엽엽 빌리지 타임 어택
  const taIdx = () => KT().TRACK_DEFS.findIndex(d => d.id === "jandong_h");
  const taTrackOk = m => { const d = KT().TRACK_DEFS[m]; return !!d && TA_TRACKS.includes(d.id); };
  function taBoard(tid) { return Object.entries((S.kta || {})[tid] || {}).filter(([u, r]) => r && r.ms > 0 && (r.laps || 1) === TA_LAPS && S.users[u]).sort((a, b) => a[1].ms - b[1].ms || (a[1].ts || 0) - (b[1].ts || 0)); }
  const taMedal = i => i < 3 ? `<span class="ta-medal m${i + 1}"><b>${i + 1}</b></span>` : `<span class="ta-num">${i + 1}</span>`;
  function taRankHtml(tid, max, hi) {
    const L = taBoard(tid).slice(0, max);
    return L.length ? `<ol class="ta-rank">${L.map(([u, r], i) => `<li class="${i < 3 ? "top" + (i + 1) : ""}${u === hi ? " me" : ""}">${taMedal(i)}<span class="ta-nm">${nameTag(u, "sm")}</span><span class="ta-tm">${KT().fmtMs(r.ms)}</span></li>`).join("")}</ol>` : `<p class="empty" style="margin:6px 0">${e("아직 기록이 없어요. 첫 기록의 주인공이 되어 보세요!")}</p>`;
  }
  function taChampHtml(tid) {
    const top = taBoard(tid)[0];
    if (!top) return `<div class="ta-top empty"><div class="ta-crown">👑</div><div class="ta-tx"><small>${e("현재 1등")}</small><b>${e("아직 없어요")}</b><span>${e("가장 먼저 완주하면 여기에 크게 떠요!")}</span></div></div>`;
    const [u, r] = top, c = r.c != null && KT().CHARS[+r.c] ? +r.c : kartLook(u, 0).c;
    return `<div class="ta-top" data-u="${esc(u)}" data-c="${c}"><canvas class="ta-champ" width="260" height="200"></canvas><div class="ta-tx"><small>👑 ${e("현재 1등")}</small><b>${esc(nameOf(u))}</b><span class="ta-ttl">${ttlHtml(Object.values(TA_TITLES).find(t => t.track === tid) || TA_TITLE_DEF)}</span><span>${esc(kartCharName(c))} · ${e("타임 어택 카트")}</span><em>⏱ ${KT().fmtMs(r.ms)}</em></div></div>`;
  }
  // 게임 화면: 맨 위 1등 카드 + 왼쪽 랭킹 (타임 어택이 아니면 치워요)
  function taPaint(g) {
    const on = !!(g && g.kind === "kart" && g.mode === "ta" && S.curGame && S.curGame.id === g.id);
    document.body.classList.toggle("ta-mode", on);
    let top = $("#ta-head"), side = $("#ta-side");
    if (!on) { top && top.remove(); side && side.remove(); return; }
    const stage = $("#view-game .board-stage"); if (!stage) return;
    if (!top) { top = document.createElement("div"); top.id = "ta-head"; stage.parentElement.insertBefore(top, stage); }
    if (!side) { side = document.createElement("aside"); side.id = "ta-side"; side.className = "ta-side panel"; stage.insertBefore(side, stage.firstChild); }
    const tid = KT().TRACK_DEFS[kMap(g)].id, th = taChampHtml(tid);
    if (top._h !== th) { top._h = th; top.innerHTML = th; const cv = top.querySelector(".ta-champ"), box = top.querySelector(".ta-top"); if (cv && box) KT().preview(cv, +box.dataset.c, "ta", "both"); }   // 1등이 바뀌면 그림도 바뀌어요
    const sh = `<h4>🏁 ${e("타임 어택 랭킹")}</h4>${taRankHtml(tid, 20, S.uid)}`;
    if (side._h !== sh) { side._h = sh; side.innerHTML = sh; }
  }
  function taKingNote() {   // ⚡ 칭호를 얻거나 잃으면 알려 줘요 (처음 불러올 때는 조용히)
    if (!Object.keys(S.users || {}).length) return;
    const now = taLiveTitles(S.uid), was = taKingNote.k; taKingNote.k = now;
    if (was === undefined || !S.uid) return;
    const got = now.filter(id => !was.includes(id)), lost = was.filter(id => !now.includes(id)), nm = ids => ids.map(id => `「${TA_TITLES[id].name}」`).join(" · ");
    if (got.length) toast(e("👑 타임 어택 1등! 칭호 {0}를 얻었어요 (1등을 지키는 동안만 가져요)", nm(got)), "good");
    if (lost.length) toast(e("⏱ 타임 어택 1등을 뺏겨서 칭호 {0}가 사라졌어요", nm(lost)), "bad");
  }
  async function kartTimeAttack(mm) {
    if (S.active[S.uid]) { toast(e("이미 참여 중인 경기가 있어요."), "bad"); return; }
    const m = typeof mm === "number" && taTrackOk(mm) ? mm : taTrackOk(kartLobbyMap) ? kartLobbyMap : taIdx(); if (m < 0) return;
    const lim = taLim();
    if (lim > 0) {
      let ok = false;
      try { const r = await D.tx(`ktaday/${S.uid}`, cur => { const d = taDay(), n = cur && cur.d === d ? (cur.n || 0) : 0; if (n >= lim) return; return { d, n: n + 1 }; }); ok = !!(r && r.committed); } catch (_) {}
      if (!ok) { toast(e("⏱ 오늘 타임 어택은 {0}번 모두 했어요. 내일 다시 도전해요!", lim), "bad"); return; }
    }
    try { await createKartGame([S.uid], "ta", "ai", true, 1, m); }
    catch (err) { toast(friendlyErr(err), "bad"); }
  }
  // 3명 이상이거나 꽉 차면 잠시 뒤 자동 시작 (2명이면 20초 뒤)
  function kartAutoAt(cur) {
    const c = (cur.players || []).length;
    if (c >= cur.n) cur.autoAt = B.now() + 3000;
    else if (c >= 2) { if (!cur.autoAt) cur.autoAt = B.now() + (c >= 3 ? 10000 : 20000); }
    else cur.autoAt = null;
  }
  async function kartStart(g, auto = false) {
    const r = await D.tx(`games/${g.id}`, cur => {
      if (cur === null) return null;
      if (cur.status !== "waiting" || (cur.players || []).length < ((cur.mode !== "rank" && kartFillAi && !auto) || auto ? 1 : 2)) return;   // [고침 12-14] 혼자 + AI 채우기로도 출발해요
      if (!auto && cur.host !== S.uid) return;
      if (auto && !(cur.autoAt && B.now() >= cur.autoAt && (cur.players || []).includes(S.uid))) return;
      const pl = (cur.players || []).slice();
      if (cur.mode !== "rank" && kartFillAi && !auto) { let i = pl.length; while (pl.length < 4) pl.push(`ai:${kartLobbyAi}:${i++}`); }
      if (pl.length < 2) return;
      cur.players = pl; cur.white = pl[1]; cur.n = pl.length; cur.status = "active"; cur.startedAt = B.now(); cur.turnAt = B.now(); cur.fin = {};
      return cur;
    });
    if (r && r.committed) await D.update("", { [`rooms/${g.id}`]: null });
  }
  function kartWaitDrive(g) {
    if (!g || g.kind !== "kart" || g.status !== "waiting" || g.matchType !== "room" || !g.autoAt) return;
    const i = (g.players || []).indexOf(S.uid); if (i < 0) return;
    const hi = (g.players || []).indexOf(g.host), rank = i === hi ? 0 : 1 + i;
    if (B.now() >= g.autoAt + rank * 2000) bellSchedule(`ks${g.id}`, 50, () => kartStart(g, true));
  }
  // 실시간 위치 · 효과 구독
  function kartSubscribe(g) {
    if (kartSub && kartSub.gid === g.id) return;
    kartUnsubscribe();
    kartRemote = {}; kartFx = {}; kartSeen = {};
    const offP = D.on(`karts/${g.id}/p`, v => { kartRemote = v || {}; const t = Date.now(); for (const [k, p] of Object.entries(kartRemote)) if (p && (!kartSeen[k] || kartSeen[k].t !== p.t)) kartSeen[k] = { t: p.t, at: t }; boardView && boardView.set && boardView.set({ remote: kartRemote }); kartGate(S.curGame); });
    const offF = D.on(`karts/${g.id}/fx`, v => { kartFx = v || {}; boardView && boardView.set && boardView.set({ fx: kartFx }); });
    kartSub = { gid: g.id, off: () => { offP(); offF(); } };
  }
  function kartUnsubscribe() { if (kartSub) { kartSub.off(); kartSub = null; } kartRemote = {}; kartFx = {}; }
  function kartPub(out) { const g = S.curGame; if (!g || g.kind !== "kart" || g.status !== "active" || S.spectate) return; D.update(`karts/${g.id}/p`, out).catch(() => {}); }
  function kartSendFx(ev) { const g = S.curGame; if (!g || g.kind !== "kart" || g.status !== "active") return; D.update("", { [`karts/${g.id}/fx/${B.newKey()}`]: ev }).catch(() => {}); }
  function kartFxHit(key, seat) { const g = S.curGame; if (!g) return; D.update("", { [`karts/${g.id}/fx/${key}/hit`]: seat + 1 }).catch(() => {}); }
  function kartFinish(seat, ms) { const g = S.curGame; if (!g || g.status !== "active") return; D.update("", { [`games/${g.id}/fin/${seat}`]: Math.round(ms) }).catch(() => {}); }
  // 사람 자리 중 남아 있는(나가지 않고 접속 중인) 자리
  function kartAlive(g) {
    const pl = g.players || [], left = g.left || {}, now = Date.now(), st = kartStartAt(g);
    return pl.map((u, i) => ({ u, i })).filter(({ u, i }) => {
      if (isAiUid(u) || left[u]) return false;
      if (u === S.uid) return true;
      const seen = kartSeen[i];
      if (B.now() < st + 12000) return true;                       // 출발 직후에는 기다려요
      return !!(seen && now - seen.at < 12000);
    });
  }
  // [추가] 레이서 · 카트 고르기 (친구 화면에도 보여요)
  const kartHash = u => { let h = 0; for (const ch of String(u)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  // [추가] 카트 · 히든 캐릭터 획득 조건 (카트 게임 전적 기준 · AI 연습은 세지 않아요)
  const NORMAL_CHARS = () => KT().CHARS.filter(c => !c.hidden).length;
  function kartProg(u) {
    const usr = S.users[u] || {}, R = window.Rating, placed = (usr.placed || 0) >= R.PLACEMENT_GAMES;
    const wins = (usr.wins || 0) + (usr.nWins || 0), games = wins + (usr.losses || 0) + (usr.nLosses || 0) + (usr.draws || 0);
    const peak = Math.max(usr.kpeak || 0, usr.gprevS === "e" ? (usr.gprev || 0) : 0);   // [변경 12-15] 예전 티어 점수 기준 최고 점수 (이미 연 카트는 그대로)
    const gpeak = Math.max(usr.gpeak || 0, usr.score ?? 0);                              // 🧤 장갑 점수 기준 최고 점수
    return { wins, games, peak, gpeak, placed: true };
  }
  function kartReqOk(u, req) {
    if (!req) return true;
    if (req.t === "ta") return false;   // [추가 12-17] ⏱ 타임 어택 카트는 타임 어택에서만 (고르기 창에서는 잠겨 있어요)
    if (req.t === "grant") return !!(S.ktcgrant || {})[u];   // 🏁 토너먼트 우승 카트는 선생님이 따로 줘요
    if (req.t === "grantbox") return !!(S.kboxgrant || {})[u];   // [추가 12-16] 📦 카트라넵은 선생님이 체크한 학생만
    if (req.t === "box") return boxOwn(u, req.id) || !!((S.kbxgrant || {})[u] || {})[req.id];   // [추가 12-16] 🎁 랜덤박스에서 나온 카트 · 선생님 지급
    if (req.t !== "vic" && (S.kgrant || {})[u]) return true;   // 선생님이 모든 카트를 열어 줬어요
    const p = kartProg(u), R = window.Rating;
    if (req.t === "wins") return p.wins >= req.n;
    if (req.t === "games") return p.games >= req.n;
    if (req.t === "vic") return hasVictory(u);
    if (req.t === "glove") return kartProg(u).gpeak >= req.min || S.champion === u || !!(S.users[u] || {}).kchamp;   // [추가 12-21] 🌈 무지개 장갑 이상 (한 번 닿으면 계속 열려요)
    if (req.t === "tier") { const mn = kartTierMin(req.id); return (mn != null && p.peak > 0 && p.peak >= mn) || p.gpeak >= kartGloveMin(req.id); }   // [변경 12-15] 예전 기록 또는 🧤 장갑 점수
    if (req.t === "champ") return S.champion === u || !!(S.users[u] || {}).kchamp;   // 한 번이라도 챔피언이 되면 계속 열려 있어요
    return false;
  }
  // [추가] 카트 티어 — 에메랄드(플래티넘~다이아 사이) · 그랜드마스터(마스터~챌린저 사이)는 카트만의 중간 단계예요
  const KART_GLOVE_REQ = { bronze: 0, silver: 600, gold: 700, platinum: 900, emerald: 1100, diamond: 1200, master: 1400, grandmaster: 1500, challenger: 1700 };   // [추가 12-15] 🧤 카트 잠금 해제 = 장갑 점수
  function kartGloveMin(id) { return KART_GLOVE_REQ[id] ?? Infinity; }
  function kartGloveName(id) { const mn = kartGloveMin(id); if (!window.Glove || !isFinite(mn)) return ""; const g = window.Glove.tierOf(mn); return g.name; }
  function kartTierMin(id) {
    const T = window.Rating.TIERS, m = x => { const t = T.find(t => t.id === x); return t ? t.min : null; };
    if (id === "bronze") return -Infinity;
    if (id === "emerald") return Math.round((m("platinum") + m("diamond")) / 2);
    if (id === "grandmaster") return Math.round((m("master") + m("challenger")) / 2);
    return m(id);
  }
  function kartReqText(req, u) {
    if (!req) return e("처음부터 탈 수 있어요");
    const p = u ? kartProg(u) : null, R = window.Rating;
    if (req.t === "wins") return e("카트 {0}승 달성", req.n) + (p ? ` (${Math.min(p.wins, req.n)}/${req.n})` : "");
    if (req.t === "games") return e("카트 {0}판 달리기", req.n) + (p ? ` (${Math.min(p.games, req.n)}/${req.n})` : "");
    if (req.t === "vic") return e("승리의 스킨을 받으면 열려요");
    if (req.t === "ta") return e("⏱ 쟌동원 (하드) 타임 어택에서만 타요");
    if (req.t === "glove") { const gn = window.Glove ? window.Glove.tierOf(req.min).name : e("무지개 장갑"); const pp = u ? kartProg(u) : null; return e("🧤 {0} 이상 달성", gn) + (pp ? ` (${pp.gpeak}/${req.min})` : ""); }
    if (req.t === "grant") return e("카트 토너먼트 우승 보상 (선생님 지급)");
    if (req.t === "grantbox") return e("선생님이 주는 특별 카트");
    if (req.t === "box") return e("🎁 랜덤박스에서 아주 드물게 나오거나 선생님이 줘요");
    if (req.t === "tier") { if (req.id === "bronze") return e("처음부터 탈 수 있어요"); const gm = kartGloveMin(req.id); return e("🧤 {0} 달성 ({1}점)", kartGloveName(req.id), gm) + (p ? ` · ${e("최고 {0}점", p.gpeak)}` : ""); }   // [변경 12-15]
    if (req.t === "champ") return e("카트 챔피언(전체 1등)이 되면 열려요");
    return "";
  }
  function kartLook(u, seat) {
    const K = KT(); if (isAiUid(u)) return { c: (kartHash(u) + seat * 3) % NORMAL_CHARS(), k: K.KARTS[(seat + 1) % 5].id };
    const usr = S.users[u] || {}, kd = K.KARTS.find(k => k.id === usr.kkart);
    const kid = kd && kartReqOk(u, kd.req) ? kd.id : "practice";
    const open = K.CHARS.map((ch, i) => i).filter(i => kartReqOk(u, K.CHARS[i].req));   // [변경] 레이서도 티어에 닿아야 열려요
    let c = usr.kchar != null && K.CHARS[+usr.kchar] ? +usr.kchar : open[kartHash(u) % open.length];
    if (!kartReqOk(u, K.CHARS[c].req)) c = open[kartHash(u) % open.length];
    const tu = tierOfUid(u), t = tu.id, gl = tu.glove ? [tu.glove.gi, tu.glove.f] : null;   // [추가 12-16] 🧤 출발 감정 표현용 장갑
    return { c, k: kid, t: ["placement", "none", "ai"].includes(t) ? null : t, crown: !!S.champion && u === S.champion, gl };
  }
  const kartCharName = c => (KT().CHARS[c] || {}).name || "";
  function kartLooks(g) {   // 사람 먼저 정하고, AI는 겹치지 않는 레이서로
    const pl = g.players || [], K = KT(), out = pl.map((u, i) => isAiUid(u) ? null : kartLook(u, i)), used = new Set(out.filter(Boolean).map(l => l.c).filter(c => typeof c === "number"));
    if (g.mode === "ta") out.forEach(l => { if (l) l.k = "ta"; });
    if (g.matchType === "ktour") out.forEach(l => { if (l) l.k = "practice"; });   // [추가 12-21] 🏁 카트 토너먼트는 모두 연습 카트로 (공평하게)   // [추가 12-17] ⏱ 타임 어택은 타임 어택 카트만
    pl.forEach((u, i) => { if (out[i]) return; let c = (kartHash(g.id || "") + i * 3) % NORMAL_CHARS(); for (let n = 0; used.has(c) && n < 20; n++) c = (c + 1) % NORMAL_CHARS(); used.add(c); out[i] = { c, k: K.KARTS[(i + 1) % 5].id }; });
    return out;
  }
  // [추가 12-22] ?? 카드 둘레에서 작은 번개가 번갈아 쳐요 (CSS 애니메이션 · 색은 카드 등급 클래스로)
  const KQ_BOLT = `<svg viewBox="0 0 20 40"><path d="M12 0 L4 18 L10 18 L6 40 L17 14 L11 14 L15 0 Z"/></svg>`;
  const kqBolts = () => `<span class="kq-bolts">${[0, 1, 2, 3, 4, 5].map(i => `<i class="kq-b kq-b${i}">${KQ_BOLT}</i>`).join("")}</span>`;
  function openKartPick() {
    const K = KT(), me = kartLook(S.uid, 0), st = { c: me.c, k: me.k };
    const okC = i => kartReqOk(S.uid, K.CHARS[i].req), okK = kd => kartReqOk(S.uid, kd.req);
    const STATS = [["sp", "최고 속도"], ["ac", "가속"], ["tu", "핸들링"], ["dr", "드리프트"], ["gr", "잔디 주행"], ["bo", "부스터"]];
    const m = modal(`<h3>🏎️ ${e("레이서 · 카트 고르기")}</h3>
      <div class="kp-top"><canvas id="kp-big" width="260" height="200"></canvas><div style="flex:1;min-width:0"><b id="kp-name"></b><p class="muted" id="kp-desc" style="margin:4px 0 6px"></p><div class="kp-stats" id="kp-stats"></div></div></div>
      <h4 style="margin:10px 0 6px">${e("레이서")}</h4><div class="kp-grid" id="kp-chars">${K.CHARS.map((c, i) => okC(i)
        ? `<button type="button" class="kp-it${c.hidden ? " hid" : ""}" data-c="${i}"><canvas width="110" height="96"></canvas><small>${c.hidden ? "✨ " : ""}${esc(c.name)}</small></button>`
        : c.hidden ? `<button type="button" class="kp-it locked secret" disabled title="${esc(c.hint || "")}"><div class="kp-q">?</div><small>🔒 ???</small><em>${esc(c.hint || "")}</em></button>`
        : `<button type="button" class="kp-it locked" disabled data-cl="${i}"><canvas width="110" height="96"></canvas><small>🔒 ${esc(c.name)}</small><em>${esc(kartReqText(c.req, S.uid))}</em></button>`).join("")}</div>
      <h4 style="margin:12px 0 6px">${e("카트")}</h4><div class="kp-grid" id="kp-karts">${K.KARTS.map(k => { const ok = okK(k); const tq = k.id === "bx_ek_god" ? "god" : /^bx_ek_/.test(k.id) ? "emp" : /^(bx_kfrog|bx_kspider|bx_linlin|bx_linlin2|bx_kpencil|bx_kdonut)$/.test(k.id) ? "sp" : "";
          if (!ok && tq) return `<button type="button" class="kp-it locked secret kq-${tq}" disabled><div class="kp-q">??</div>${tq === "sp" ? "" : kqBolts()}<small>🔒 ???</small><em>???</em></button>`;   /* [추가 12-22] ✨ 특별 · 👑 사황 · GOD 카트는 뽑기 전엔 정체를 숨겨요 (사황 = 빨간 번개 · GOD = 노란 번개) */ return `<button type="button" class="kp-it${ok ? "" : " locked"}" data-k="${k.id}"><canvas width="110" height="96"></canvas><small>${ok ? "" : "🔒 "}${esc(k.name)}</small>${ok ? "" : `<em>${esc(kartReqText(k.req, S.uid))}</em>`}</button>`; }).join("")}</div>
      <div class="foot"><button type="button" class="btn ghost" data-close>${e("취소")}</button><button type="button" class="btn primary" id="kp-save">${e("저장")}</button></div>`);
    const el = m.el; let view = st.k;
    const redraw = () => {
      K.preview(el.querySelector("#kp-big"), st.c, view, "both");
      const kd = K.KARTS.find(k => k.id === view) || K.KARTS[0], ok = okK(kd);
      el.querySelector("#kp-name").textContent = `${K.CHARS[st.c].name} · ${kd.name}${ok ? "" : " 🔒"}`;
      el.querySelector("#kp-desc").textContent = kd.desc + " · " + (ok ? (kd.req ? e("획득 완료!") : e("기본 카트")) : kartReqText(kd.req, S.uid));
      const kst = K.withChar ? K.withChar(kd.st, st.c) : kd.st; el.querySelector("#kp-stats").innerHTML = STATS.map(([key, lb]) => { const v = (kst || {})[key] || 1, pc = Math.max(8, Math.min(100, 50 + (v - 1) * 160)); return `<div class="kp-st"><span>${e(lb)}</span><i><b style="width:${pc}%;background:${v > 1.001 ? "#22c55e" : v < .999 ? "#f97316" : "#60a5fa"}"></b></i></div>`; }).join("");
      el.querySelectorAll("[data-c]").forEach(b => { b.classList.toggle("on", +b.dataset.c === st.c); K.preview(b.querySelector("canvas"), +b.dataset.c, st.k, "char"); });
      el.querySelectorAll("[data-cl]").forEach(b => K.preview(b.querySelector("canvas"), +b.dataset.cl, st.k, "char"));   // 잠긴 레이서도 모습은 보여요
      el.querySelectorAll("[data-k]").forEach(b => { b.classList.toggle("on", b.dataset.k === st.k); b.classList.toggle("view", b.dataset.k === view && view !== st.k); K.preview(b.querySelector("canvas"), st.c, b.dataset.k, "kart"); });
    };
    el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { st.c = +b.dataset.c; redraw(); });
    el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { const kd = K.KARTS.find(k => k.id === b.dataset.k); view = kd.id; if (okK(kd)) st.k = kd.id; redraw(); });
    el.querySelector("#kp-save").onclick = async () => {
      try { await D.update("", { [`users/${S.uid}/kchar`]: st.c, [`users/${S.uid}/kkart`]: st.k === "practice" ? null : st.k }); m.close(); toast(e("레이서와 카트를 바꿨어요 🏎️"), "good"); }
      catch (err) { toast(friendlyErr(err), "bad"); }
    };
    redraw();
  }
  function kartIsDriver(g) { const a = kartAlive(g); return !S.spectate && a.length > 0 && a[0].u === S.uid; }
  function kartDrive() {
    const g = S.curGame;
    if (!g || g.kind !== "kart" || g.status !== "active" || S.spectate || !kartIsDriver(g)) return;
    if (kartGate.sent && kartGate.sent !== g.id) kartGate.sent = null;
    if (kartSync(g)) { kartGate(g); return; }
    const now = B.now(), st = kartStartAt(g), fin = g.fin || {}, alive = kartAlive(g);
    if (kartHumanN(g) >= 2 && now > st) {   // [추가] 나머지가 모두 [나가기]를 눌렀거나 오래(40초) 끊겨서 1명만 남으면 끝
      // [수정] 예전엔 12초만 안 보여도(화면을 잠깐 내리거나 늦게 들어오면) '나간 사람'으로 세서 출발하자마자 경기가 끝났어요
      const left = g.left || {}, t = Date.now(), here = i => { const sn = kartSeen[i]; return sn ? t - sn.at < 40000 : now < st + 40000; };
      const stay = (g.players || []).filter((u, i) => !isAiUid(u) && !left[u] && (u === S.uid || fin[i] != null || here(i)));
      if (stay.length <= 1) { finishKart(g); return; }
    }
    const humansDone = alive.every(({ i }) => fin[i] != null);
    const firstFin = Object.values(fin).length ? Math.min(...Object.values(fin)) : null;
    if (!alive.length || (humansDone && (g.doneAt || 0) && now > g.doneAt + 2500) || (firstFin != null && now > st + firstFin + 45000) || now > st + 360000) { finishKart(g); return; }
    if (humansDone && !g.doneAt) D.update("", { [`games/${g.id}/doneAt`]: now }).catch(() => {});
  }
  async function finishKart(g) {
    if (finishing.has(g.id)) return;
    finishing.add(g.id);
    const fresh = await D.get(`games/${g.id}`).catch(() => null);
    if (!fresh || fresh.status !== "active") { if (!fresh) finishing.delete(g.id); return; }
    const now = B.now(), pl = fresh.players || [], fin0 = fresh.fin || {}, left = fresh.left || {}, N = KT().track(kMap(fresh)).N;
    const fin = Object.fromEntries(Object.entries(fin0).filter(([, v]) => v >= (fresh.laps || 3) * 8000));   // [추가] 말이 안 되게 빠른 기록은 빼요
    const prog = i => { const p = kartRemote[i] || {}; return (p.l || 0) === 0 ? (p.i || 0) - N : ((p.l || 1) - 1) * N + (p.i || 0); };
    const seats = pl.map((u, i) => i);
    seats.sort((a, b) => (!!left[pl[a]] - !!left[pl[b]]) || ((fin[a] == null) - (fin[b] == null)) || (fin[a] != null && fin[b] != null ? fin[a] - fin[b] : prog(b) - prog(a)));
    const ranks = seats.map(i => pl[i]), times = Object.fromEntries(seats.filter(i => fin[i] != null).map(i => [pl[i], fin[i]]));
    const humans = pl.filter(u => !isAiUid(u));
    const result = { winner: ranks[0], reason: "kart_end", moves: 3, ranks, times, map: kMap(fresh) };
    const updates = {
      [`games/${g.id}/status`]: "finished", [`games/${g.id}/result`]: result, [`games/${g.id}/endedAt`]: now,
      [`live/${g.id}`]: null, [`rooms/${g.id}`]: null, [`karts/${g.id}`]: null
    };
    for (const u of humans) updates[`active/${u}`] = null;
    if (fresh.mode === "ta") {   // [추가 12-17] ⏱ 타임 어택: 점수 · 연승 · 전적 없이 최고 기록만 남겨요
      const u = pl[0], ms = fin[0], tid = KT().TRACK_DEFS[kMap(fresh)].id;
      if (u && ms != null && !left[u]) {
        const old = await D.get(`kta/${tid}/${u}`).catch(() => null), same = old && old.ms > 0 && (old.laps || 1) === TA_LAPS, best = !same || ms < old.ms;
        if (best) updates[`kta/${tid}/${u}`] = { ms, c: kartLook(u, 0).c, ts: now, laps: TA_LAPS };
        result.ta = { ms, prev: same ? old.ms : null, best };
      }
      updates[`games/${g.id}/deltas`] = {};
      await D.update("", updates); return;
    }
    streakUpd(updates, fresh, result);   // [추가 12-14] 🔥 연승
    const fake = Object.assign({}, fresh, { players: humans.length === pl.length ? pl : pl });
    const ghostSeat = i => fin[i] == null && !left[pl[i]] && !kartRemote[i] && !kartSeen[i];   // 한 번도 안 들어온 자리
    const dnf = fresh.ktour ? seats.filter(i => left[pl[i]] || ghostSeat(i)).map(i => pl[i]) : [];
    if (fresh.ktour) result.dnf = dnf;
    const deltas = fresh.ktour ? {} : fresh.mode === "airank" ? kartAiRate(fresh, g.id, ranks, humans, left, now, updates) : rateKart(fake, g.id, ranks, humans, now, updates);   // [추가] 토너먼트 레이스는 티어 점수 없이 대회 포인트만
    // [변경 12-15] kpeak(예전 티어 점수)는 더 이상 올리지 않아요 — 🧤 장갑 최고 점수는 gpeak   // [추가] 최고 점수 기억 (티어 카트)
    if (humans.length >= 1) updates[`log/${g.id}`] = { ts: now, mode: fresh.mode, matchType: fresh.matchType, black: ranks[0], white: ranks[1] || null, players: pl, ranks, winner: ranks[0], reason: "kart_end", moves: 3, deltas, kind: "kart", times };
    await D.update("", updates);
    if (fresh.ktour) ktReport(fresh.ktour, ranks, dnf, times).catch(() => {});
  }
  async function kartLeave(g) {
    if (g.status === "waiting") return bellLeave(g);
    if (g.status === "active" && myColor(g)) {
      const mySeat = myColor(g) - 1, myFin = (g.fin || {})[mySeat];
      if (myFin != null) {   // [추가] 이미 완주했으면 순위 그대로 두고 나가요
        const others = kartAlive(g).filter(a => a.u !== S.uid && (g.fin || {})[a.i] == null);
        await D.update("", { [`active/${S.uid}`]: null }).catch(() => {});
        if (!others.length) await finishKart(g).catch(() => {});
        leaveGame(); return;
      }
      if (!await confirmBox(e("레이스를 그만둘까요?"), g.mode === "airank" ? e("AI 랭크전에서 나가면 {0}점이 깎여요.", KAI_LEAVE) : g.mode === "ta" ? e("지금 나가면 이번 기록은 남지 않아요.") : e("나가면 이 레이스에서 가장 낮은 순위가 돼요."), e("나가기"), true)) return;
      const others = kartAlive(g).filter(a => a.u !== S.uid);
      const left0 = g.left || {}, stay = (g.players || []).filter(u => !isAiUid(u) && u !== S.uid && !left0[u]);
      await D.update("", { [`games/${g.id}/left/${S.uid}`]: B.now(), [`active/${S.uid}`]: null }).catch(() => {});
      // [수정] 마지막 사람이 나가면(AI 연습 포함) 그 자리에서 레이스를 끝내요 — 예전엔 아무도 끝내 주지 않아 실시간 경기에 계속 남았어요
      // [추가] 사람이 2명 이상이던 경기에서 1명만 남으면 바로 끝내요
      if (!others.length || (kartHumanN(g) >= 2 && stay.length <= 1)) await finishKart(Object.assign({}, g, { left: Object.assign({}, left0, { [S.uid]: B.now() }) })).catch(() => {});
    }
    leaveGame();
  }
  function renderKart(g) {
    bellStartTick();
    kartRenderCommon(g);
  }
  function kartRenderCommon(g) {
    const mc = myColor(g), seat = mc - 1;
    const modeTxt = g.mode === "rank" ? e("🏆 랭크전") : g.mode === "ta" ? e("⏱ 타임 어택") : e("🎮 일반전"), T = KT().track(kMap(g));
    $("#g-title").textContent = g.mode === "ta" ? `${modeTxt} · ${T.icon} ${T.name}` : `${modeTxt} · ${(g.players || []).length}${e("인 카트")} · ${T.icon} ${T.name}`;
    taPaint(g);
    $("#g-spec-tag").classList.toggle("hidden", !S.spectate);
    $("#g-num-btn").classList.add("hidden"); $("#g-resign-btn").classList.add("hidden");
    $("#g-void-btn").classList.toggle("hidden", !(S.isMaster && (g.status === "active" || g.status === "waiting")));
    $("#g-confirm-btn").classList.add("hidden");
    renderEmojiBar(g);
    const rb = $("#g-ready-btn");
    if (rb) rb.classList.toggle("hidden", !(g.status === "waiting" && g.matchType !== "room" && mc && !(g.ready && g.ready[S.uid])));
    const stEl = $("#g-status"), foot = $("#g-foot");
    // 대기실
    let room = $("#bell-room");
    if (!room) { room = document.createElement("div"); room.id = "bell-room"; room.className = "bell-room"; foot.parentElement.insertBefore(room, foot); }
    if (g.status === "waiting" && g.matchType === "room") {
      const c = (g.players || []).length;
      stEl._h = ""; stEl.textContent = g.autoAt ? e("🏎️ {0}명 모였어요! {1}초 뒤 자동 출발 ({0}/{2}명)", c, Math.max(0, Math.ceil((g.autoAt - B.now()) / 1000)), g.n) : e("친구를 기다리는 중… ({0}/{1}명)", c, g.n);
      const isHost = g.host === S.uid, seats = [];
      for (let i = 0; i < g.n; i++) { const u = (g.players || [])[i]; seats.push(`<div class="br-seat${u ? "" : " empty"}"><i class="kt-dot" style="background:${KT().COLORS[i % KT().COLORS.length]}"></i>${u ? nameTag(u) : e("빈자리")}${u && u === g.host ? ` <span class="pill">${e("방장")}</span>` : ""}</div>`); }
      const html = `<div class="panel"><h3>${g.mode === "rank" ? "🏆" : g.mode === "airank" ? "🤖" : "🎮"} ${esc(nameOf(g.host))}${e("의 방")} · ${g.n}${e("인")} · ${T.icon} ${esc(T.name)}</h3>
        <div class="br-seats">${seats.join("")}</div>
        ${isHost ? `<div class="foot" style="justify-content:center;flex-wrap:wrap;gap:10px">${g.mode !== "rank" ? `<label class="kt-fill"><input type="checkbox" id="kt-fill" ${kartFillAi ? "checked" : ""}> ${e("빈자리는 AI로 채우기")}</label>` : ""}<button type="button" class="btn primary" id="kt-start" ${c < 2 && !(g.mode !== "rank" && kartFillAi) ? "disabled" : ""}>${e("출발하기")} (${c}${e("명")})</button></div>
          <p class="muted" style="text-align:center;font-size:.85em">${g.mode === "rank" ? e("랭크전은 친구끼리만 달려요 (2명 이상). 꽉 차면 3초 뒤 자동 출발!") : e("일반전은 AI로 빈자리를 채워 바로 출발할 수 있어요.")}</p>` : `<p class="muted" style="text-align:center">${e("방장이 출발하기를 누르거나, 사람이 모이면 자동으로 출발해요.")}</p>`}</div>`;
      if (room._h !== html) { room._h = html; room.innerHTML = html; $("#kt-start")?.addEventListener("click", () => kartStart(g)); $("#kt-fill")?.addEventListener("change", ev => { kartFillAi = ev.target.checked; room._h = ""; renderGame(); }); }
      room.classList.remove("hidden");
    } else { room.classList.add("hidden"); room._h = ""; }
    if (g.status === "waiting" && g.matchType !== "room") { const rd = g.ready || {}, hs = (g.players || []).filter(u => !isAiUid(u)); stEl._h = ""; stEl.textContent = e("모두 [준비 완료]를 누르면 출발해요. ({0}/{1}명 준비)", hs.filter(u => rd[u]).length, hs.length); }
    if (g.status === "active") {
      kartSubscribe(g);
      const fin = g.fin || {}, done = Object.keys(fin).length;
      const myF = !S.spectate && mc ? fin[seat] : null;
      if (myF != null) {   // [추가] 완주했으면 바로 나갈 수 있어요
        const place = Object.values(fin).filter(v => v < myF).length + 1, h = g.mode === "ta" ? `⏱ ${e("완주! 기록 {0} · 랭킹 정리 중…", KT().fmtMs(myF))}` : `🏁 ${e("{0}등으로 완주! ({1})", place, KT().fmtMs(myF))} <button type="button" class="btn sm primary" id="kt-done-leave">${e("나가기 (순위 그대로)")}</button>`;
        if (stEl._h !== h) { stEl._h = h; stEl.innerHTML = h; $("#kt-done-leave").onclick = () => kartLeave(S.curGame || g); }
      } else {
      const t = g.mode === "ta" && !S.spectate ? (B.now() < kartStartAt(g) ? e("⏱ 타임 어택 · 아이템 없이 {0}바퀴! 출발 신호를 기다려요", TA_LAPS) : e("⏱ 타임 어택 · {0}바퀴를 가장 빨리 도세요!", TA_LAPS)) : S.spectate ? e("👀 관전 중 · 1등 카트를 따라가요") : kartSync(g) ? (kartHumanN(g) >= 2 ? e("⏳ 친구들이 모두 들어오면 함께 출발해요…") : e("🚦 출발 준비 중…")) : B.now() < kartStartAt(g) ? e("🚦 곧 출발해요! ← → 방향 · 스페이스 드리프트 · 엔터 아이템") : e("🏁 3바퀴를 먼저 도는 사람이 1등! ({0}명 들어옴)", done);
      if (stEl._h !== t) { stEl._h = t; stEl.textContent = t; }
      }
    } else if (g.status === "finished") { stEl._h = ""; stEl.textContent = e("레이스가 끝났어요!"); }
    const vs = myVskin(g);
    boardView && boardView.set && boardView.set({ gid: g.id, map: kMap(g), seats: g.players || [], me: S.spectate ? -1 : seat, spectate: !!S.spectate, driver: g.status === "active" && kartIsDriver(g),
      startAt: g.status === "active" ? kartStartAt(g) : 0, sync: g.status === "active" && kartSync(g) ? (kartHumanN(g) >= 2 ? true : "solo") : false, names: (() => { const lk = kartLooks(g); return (g.players || []).map((u, i) => isAiUid(u) ? kartCharName(lk[i].c) + " (AI)" : nameOf(u)); })(), laps: g.laps || 3, looks: kartLooks(g), noItems: g.mode === "ta", tour: g.matchType === "ktour",   // [추가 12-22] 🏁 토너먼트 전용 아이템(대포)
       ta: g.mode === "ta", fin: g.fin || {}, over: g.status === "finished", theme: vs === "board" ? "victory" : null, stop: g.status !== "active" });
    // 결과
    const ov = $("#board-overlay");
    if (g.status === "finished" && !ov.dataset.dismissed) {
      const res = g.result || {}, ranks = res.ranks || g.players || [], tm = res.times || {};
      const myPlace = ranks.indexOf(S.uid) + 1, d = g.deltas && S.uid && g.deltas[S.uid];
      const pm = d && d.promo, pmTxt = pm ? `<div class="promo-result ${pm.state}">${esc(pm.note)}${pm.state === "start" || pm.state === "on" || pm.state === "draw" || pm.state === "weak" ? promoDots(pm) : ""}</div>` : "";
      const scHtml = d ? `<div class="score-box">${pmTxt}${d.counted ? `${d.delta >= 0 ? "+" : ""}${d.delta}점 (현재 ${S.users[S.uid]?.score ?? ""}점)` : esc(d.note || "연습 경기")}</div>${whyHtml(g, S.uid, d)}` : "";
      const medal = ["🥇", "🥈", "🥉"];
      ov.classList.remove("hidden", "loss");
      if (g.mode === "ta") {   // [추가 12-17] ⏱ 타임 어택 결과: 내 기록 · 최고 기록 · 랭킹
        const ta = res.ta || null, tid = KT().TRACK_DEFS[kMap(g)].id, L = taBoard(tid), my = L.findIndex(([u]) => u === S.uid);
        $("#ov-card").innerHTML = `<h2 class="${ta && ta.best ? "win" : ""}">${ta ? `⏱ ${KT().fmtMs(ta.ms)}` : e("기록 없음")}</h2>
          ${ta ? `<div class="score-box">${ta.best ? (ta.prev ? e("🎉 새 최고 기록! (이전 {0} → {1}초 단축)", KT().fmtMs(ta.prev), ((ta.prev - ta.ms) / 1000).toFixed(2)) : e("🎉 첫 기록이 등록됐어요!")) : e("내 최고 기록은 {0} 그대로예요", KT().fmtMs(ta.prev))}${my >= 0 ? `<br><b>${e("타임 어택 랭킹 {0}등", my + 1)}</b>${my === 0 ? " 👑" : ""}` : ""}</div>` : `<div class="score-box">${e("완주하지 못해서 기록이 남지 않았어요.")}</div>`}
          <div class="ta-ov">${taRankHtml(tid, 10, S.uid)}</div>
          <div class="foot" style="justify-content:center"><button type="button" class="btn" id="ov-view">${e("닫기")}</button><button type="button" class="btn good" id="ov-again" ${taLim() > 0 && taUsed(S.uid) >= taLim() ? "disabled" : ""}>⏱ ${e("다시 도전")}${taLim() > 0 ? ` (${e("{0}회 남음", Math.max(0, taLim() - taUsed(S.uid)))})` : ""}</button><button type="button" class="btn primary" id="ov-home">${e("홈으로")}</button></div>`;
        $("#ov-view").onclick = () => { ov.dataset.dismissed = "1"; ov.classList.add("hidden"); };
        $("#ov-home").onclick = () => leaveGame();
        $("#ov-again").onclick = () => { leaveGame(); const mm = kMap(g); setTimeout(() => kartTimeAttack(mm), 150); };
      } else {
      $("#ov-card").innerHTML = `<h2 class="${myPlace === 1 ? "win" : ""}">${res.reason === "void" ? e("경기 무효") : myPlace ? e("{0}등!", myPlace) : e("레이스 끝")}</h2>
        ${res.reason === "void" ? "" : `<ol class="bell-rank">${ranks.map((u, i) => `<li class="${u === S.uid ? "me" : ""}">${medal[i] || (i + 1) + "."} ${nameTag(u, "sm", { level: String(u).split(":")[1] })} · ${(g.left || {})[u] ? e("🚪 나감") : tm[u] != null ? "⏱ " + KT().fmtMs(tm[u]) : e("완주 못 함")}</li>`).join("")}</ol>`}
        ${scHtml}
        <div class="foot" style="justify-content:center"><button type="button" class="btn" id="ov-view">${e("닫기")}</button><button type="button" class="btn primary" id="ov-home">${e("홈으로")}</button></div>`;
      $("#ov-view").onclick = () => { ov.dataset.dismissed = "1"; ov.classList.add("hidden"); };
      $("#ov-home").onclick = () => leaveGame();
      }
    } else if (g.status !== "finished") { delete ov.dataset.dismissed; ov.classList.add("hidden"); }
    kartDrive();
  }
  function renderKartLobby() {
    const box = $("#bell-lobby"); if (!box) return;
    // [고침 12-17] 맵 고르기 목록을 연 동안(포커스 중)에는 다시 그리지 않아요 — 예전엔 친구 접속 · 기록 같은 실시간 변화로 화면을 새로 그려서 목록이 저절로 닫혔어요
    { const ae = document.activeElement; if (ae && ae.tagName === "SELECT" && box.contains(ae)) { box._pending = true; return; } }
    const rooms = Object.entries(bellRooms || {}).filter(([, r]) => r && r.cnt < r.n).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
    const seg = (id, items, cur) => `<div class="seg" id="${id}">${items.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${l}</button>`).join("")}</div>`;
    const html = ktLobbyHtml() + `
      <div class="panel bl-main">
        <h3 style="margin-top:0">🏎️ ${e("카트 레이스")}</h3>
        <div class="kp-me"><canvas id="kl-me" width="150" height="116"></canvas><div class="kp-me-tx"><small>${e("내 레이서")}</small><b>${esc(kartCharName(kartLook(S.uid, 0).c))} · ${esc((KT().KARTS.find(k => k.id === kartLook(S.uid, 0).k) || {}).name || "")}</b><button type="button" class="btn primary sm" id="kl-pick">${e("레이서 · 카트 고르기")}</button></div></div>
        <p class="muted" style="margin:0 0 10px;font-size:.88em">${e("하늘에서 내려다보며 {0}바퀴를 달려요! 아이템 상자(?)를 먹고, 드리프트로 부스터를 모으세요. 길 옆 초록 잔디를 밟으면 느려져요.", KART_RANK_LAPS)}</p>
        <div class="bl-row"><span>${e("맵")}</span><select id="kl-mapsel" class="kl-mapsel" aria-label="${e("맵 고르기")}"><option value="-1">🎲 ${e("무작위")}</option>${KT().TRACK_DEFS.map((d, i) => mapAllowed(d, S.uid) ? `<option value="${i}" ${kartLobbyMap === i ? "selected" : ""}>${d.icon} ${esc(e(d.name))}</option>` : "").join("")}</select><small class="muted" style="margin-left:6px">${e("AI 랭크전 · 타임 어택")}</small></div>
        <div class="bl-row"><span>${e("최대 인원")}</span>${seg("kl-n", [[2, "2인"], [3, "3인"], [4, "4인"]], kartLobbyN)}</div>
        <div class="bl-row"><span>${e("AI 실력")}</span>${seg("kl-ai", [["easy", AI_NAMES.easy], ["normal", AI_NAMES.normal], ["hard", AI_NAMES.hard]], kartLobbyAi)}</div>
        <div class="mode-grid" style="margin-top:12px">
          <button class="mode-btn" id="kl-create" type="button"><b>${e("방 만들기")}</b><small>${e("🏆 친구와 실시간 랭크전 · 등수로 티어 점수 (2명 이상 · 맵 무작위)")}</small></button>
          <button class="mode-btn" id="kl-airank" type="button"><b>🤖 ${e("AI 랭크전")}</b><small>${e("나 + AI {0}대 · 등수로 티어 점수 · 고른 맵에서", Math.max(2, Math.min(4, kartLobbyN)) - 1)}</small></button>
          ${taTrackOk(kartLobbyMap) ? (() => { const lim = taLim(), left = lim > 0 ? Math.max(0, lim - taUsed(S.uid)) : null; return `<button class="mode-btn ta-btn" id="kl-ta" type="button" ${left === 0 ? "disabled" : ""}><b>⏱ ${e("타임 어택")}${left != null ? ` <span class="ta-left">${e("오늘 {0}/{1}회 남음", left, lim)}</span>` : ""}</b><small>${left === 0 ? e("오늘 도전을 모두 썼어요. 내일 다시 도전해요!") : e("혼자 {0}바퀴 · 아이템 · 브레이크 없음 · 최고 속도 20% ↑ 타임 어택 카트로 기록 도전!", TA_LAPS)}</small></button>`; })() : ""}
        </div>
        ${taTrackOk(kartLobbyMap) ? `<div class="ta-lobby">${taChampHtml(KT().TRACK_DEFS[kartLobbyMap].id)}<h4>🏁 ${e("타임 어택 랭킹")} · ${esc(KT().TRACK_DEFS[kartLobbyMap].name)}</h4>${taRankHtml(KT().TRACK_DEFS[kartLobbyMap].id, 10, S.uid)}</div>` : ""}
        <p class="muted" style="margin:10px 0 0;font-size:.82em">${e("조작: ← → 방향 · ↓ 브레이크 · 스페이스 드리프트 · 엔터 또는 Shift 아이템 (태블릿은 화면 버튼)")}</p>
      </div>
      <div class="panel">
        <h3 style="margin-top:0">🚪 ${e("들어갈 수 있는 방")} <span class="muted">${rooms.length}</span></h3>
        ${rooms.length ? `<div class="bl-rooms">${rooms.map(([gid, r]) => `<div class="bl-room"><span>${r.mode === "rank" ? "🏆" : "🎮"} ${nameTag(r.host)}${e("의 방")}</span><span class="sp"></span><span class="pill">${r.cnt}/${r.n}${e("명")}</span><button type="button" class="btn sm primary" data-join="${esc(gid)}">${e("참가")}</button></div>`).join("")}</div>`
          : `<p class="empty">${e("열린 방이 없어요. 방을 만들어 친구를 불러 보세요!")}</p>`}
      </div>`;
    if (box._h === html) return;
    box._h = html; box.innerHTML = html;
    box.querySelectorAll("#kl-n button").forEach(b => b.onclick = () => { kartLobbyN = +b.dataset.v; renderKartLobby(); });
    box.querySelectorAll("#kl-ai button").forEach(b => b.onclick = () => { kartLobbyAi = b.dataset.v; renderKartLobby(); });
    const ms = $("#kl-mapsel"); if (ms) { ms.onchange = () => { kartLobbyMap = +ms.value; box._h = ""; ms.blur(); renderKartLobby(); }; ms.onblur = () => { if (box._pending) { box._pending = false; box._h = ""; setTimeout(renderKartLobby, 0); } }; }   // [추가 12-14] 일반전: 방장이 맵 고르기   // [추가 12-14] ⛄ 선생님이 준 맵 고르기
    $("#kl-create").onclick = kartCreateRoom; $("#kl-airank").onclick = kartAiRank; $("#kl-ta")?.addEventListener("click", kartTimeAttack);
    { const tt = box.querySelector(".ta-lobby .ta-top"), cv = tt && tt.querySelector(".ta-champ"); if (cv) KT().preview(cv, +tt.dataset.c, "ta", "both"); }   // [추가 12-17] ⏱ 현재 1등 그림
    $("#kl-pick").onclick = openKartPick; { const lk = kartLook(S.uid, 0); KT().preview($("#kl-me"), lk.c, lk.k, "both"); }
    box.querySelectorAll("[data-join]").forEach(b => b.onclick = () => bellJoin(b.dataset.join));
    box.querySelectorAll("[data-kt]").forEach(b => b.onclick = () => { const a = b.dataset.kt; if (a === "join") ktJoin(); else if (a === "leave") ktLeave(); });
    box.querySelectorAll("details.kt-fold").forEach(d => d.addEventListener("toggle", () => { try { localStorage.setItem("ktDoneFold:" + d.dataset.ktno, d.open ? "0" : "1"); } catch (_) {} const tg = d.querySelector(".kt-fold-tg"); if (tg) tg.textContent = d.open ? e("접기 ▴") : e("펼치기 ▾"); box._h = ""; }));   // [추가 12-17] 🏆 토너먼트 우승 접기
  }
  // ===== [추가] 🏁 카트 토너먼트 (최대 22명 · 조별 리그 → 8~9명 결승) =====
  //  - 선생님: [설정] 탭(카트 게임)에서 회차 · 조별 리그 경기 수 · 참가 방식을 정해 열어요
  //  - 참가 9명 이하: 조 없이 바로 결승(맵 3개)
  //  - 10~16명: 4개 조로 나눠 조별 리그 → 각 조 상위 2명씩 = 결승 8명
  //  - 17~22명: 3개 조로 나눠 조별 리그 → 각 조 상위 3명씩 = 결승 9명
  //  - 조끼리는 학생이 겹치지 않아서 여러 조 레이스를 동시에 시작할 수 있어요
  //  - 포인트: 1등 10 · 2등 8 · 3등 6 · 4등 5 · 5등 4 · 6등 3 · 7등 2 · 8등 1 (9등 · 나가거나 안 들어오면 0)
  //  - 결승: 서로 다른 맵 3개 포인트 합계로 우승. 토너먼트 레이스는 티어 점수에 들어가지 않아요
  const KT_PTS = [10, 8, 6, 5, 4, 3, 2, 1], KT_MAX = 22, KT_RACE = 9;
  const KT_FPTS = [10, 8, 7, 6, 5, 4, 3, 2, 1];   // [변경] 결선 3판: 1등 10 · 2등 8 · 3등 7 · 4등 6 … 9등 1 — 세 판 합계로 우승
  const ktPt = (place, st) => { const T = st === "F" ? KT_FPTS : KT_PTS; return place >= 0 && place < T.length ? T[place] : 0; };
  const ktRaces = (t, st) => Object.entries((t && t.races) || {}).filter(([k, r]) => r && (!st || r.st === st)).sort((a, b) => a[1].n - b[1].n || String(a[1].grp || "").localeCompare(String(b[1].grp || "")));
  const GRP = ["A", "B", "C", "D"];
  // 인원에 따라 조 수 · 조별 진출 인원
  const ktPlan = n => n <= KT_RACE ? { g: 0, k: 0, fin: n } : n <= 16 ? { g: 4, k: 2, fin: 8 } : { g: 3, k: 3, fin: 9 };
  function ktStand(t, st, grp) {   // 순위표: [{ u, p(포인트), w(1등 수), best(최고 순위), lp(리그 포인트) }]
    const us = st === "F" ? (t.finalists || []) : grp ? ((t.groups || {})[grp] || []) : Object.keys(t.entrants || {});
    const row = u => { let p = 0, w = 0, best = 99, lp = 0; for (const [, r] of ktRaces(t)) { const v = (r.pts || {})[u] || 0; if (r.st === st) { p += v; if (r.done && (r.ranks || [])[0] === u) w++; const pl = (r.ranks || []).indexOf(u); if (r.done && pl >= 0 && !(r.dnf || []).includes(u)) best = Math.min(best, pl + 1); } if (r.st === "L") lp += v; } return { u, p, w, best, lp }; };
    return us.map(row).sort((a, b) => b.p - a.p || b.w - a.w || a.best - b.best || (st === "F" ? 0 : b.lp - a.lp));   // [변경] 결승은 결승 포인트만 (예선 포인트는 동점 판정에도 안 써요)
  }
  function ktPickMaps(k, avoid = []) {   // 서로 다른 맵 k개 (가능하면 리그에서 안 쓴 맵부터)
    const all = kartPool(), fresh = all.filter(i => !avoid.includes(i)), pool = (fresh.length >= k ? fresh : all).slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const out = pool.slice(0, k); while (out.length < k) out.push(Math.floor(Math.random() * all.length)); return out;
  }
  const ktShuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function ktMakeFinal(cur, now) {
    const ents = Object.keys(cur.entrants || {}), gs = Object.keys(cur.groups || {});
    if (gs.length) { const k = cur.k || 2; cur.finalists = [].concat(...gs.map(g => ktStand(cur, "L", g).slice(0, k).map(r => r.u))); }
    else cur.finalists = ktShuffle(ents).slice(0, KT_RACE);
    const used = ktRaces(cur, "L").map(([, r]) => r.map), maps = ktPickMaps(3, used);
    cur.races = cur.races || {};
    maps.forEach((m, i) => { cur.races["F" + (i + 1)] = { st: "F", n: 10 + i, map: m, mapId: (KT().TRACK_DEFS[m] || {}).id || null, pl: ktShuffle(cur.finalists) }; });
    cur.status = "final"; cur.finalAt = now;
  }
  // [추가] 조 직접 짜기: cur.man = { g: 조 개수, k: 조마다 결승 진출, as: { uid: "A" } } — 안 정한 학생은 사람이 적은 조로
  function ktManPlan(cur, ents) {
    const m = cur && cur.man; if (!m) return null;
    const g = Math.max(2, Math.min(4, m.g | 0 || 2)), names = GRP.slice(0, g), groups = Object.fromEntries(names.map(n => [n, []]));
    const as = m.as || {}, rest = [];
    for (const u of ents) { const n = as[u]; if (names.includes(n)) groups[n].push(u); else rest.push(u); }
    for (const u of rest) { const n = names.slice().sort((a, b) => groups[a].length - groups[b].length)[0]; groups[n].push(u); }
    const k = Math.max(1, Math.min(m.k | 0 || 2, Math.floor(KT_RACE / g)));
    return { g, k, groups, fin: g * k, ok: names.every(n => groups[n].length >= 1 && groups[n].length <= KT_RACE), names };
  }
  function ktBegin(cur, now) {
    const ents = ktShuffle(Object.keys(cur.entrants || {})).slice(0, KT_MAX), lg = Math.max(1, Math.min(3, cur.lg | 0 || 2)), plan = ktPlan(ents.length);
    cur.entrants = Object.fromEntries(ents.map(u => [u, (cur.entrants || {})[u] || now]));
    cur.races = {}; cur.groups = null; cur.k = plan.k;
    const man = ktManPlan(cur, ents);   // [추가] 선생님이 직접 짠 조
    if (man) { plan.g = man.g; plan.k = man.k; cur.k = man.k; }
    if (plan.g) {
      const groups = man ? man.groups : {}; if (!man) ents.forEach((u, i) => { const g = GRP[i % plan.g]; (groups[g] = groups[g] || []).push(u); });   // 골고루 나눠요
      cur.groups = groups;
      const maps = ktPickMaps(lg);   // 같은 회차는 모든 조가 같은 맵
      maps.forEach((m, i) => { for (const g of Object.keys(groups)) cur.races[g + (i + 1)] = { st: "L", grp: g, n: i + 1, map: m, mapId: (KT().TRACK_DEFS[m] || {}).id || null, pl: ktShuffle(groups[g]) }; });
      cur.status = "league";
    } else ktMakeFinal(cur, now);
    cur.startedAt = now;
  }
  // 레이스 결과 → 포인트 · 다음 단계
  // [추가 12-29] 🏆 제6회부터 결선 진출자에게 결승 최종 순위별 포인트 (1등 1500 → 9등 630, 기린 그림과 같은 표)
  const KT_PAY_FROM = 6;
  function ktPayMap(cur) {
    if ((+cur.no || 0) < KT_PAY_FROM) return null; const out = {};
    ktStand(cur, "F").forEach((r, i) => { if (i < DE_PTS.length) out[r.u] = { pts: DE_PTS[i], place: i + 1 }; });
    return Object.keys(out).length ? out : null;
  }
  async function ktPay(t) {   // 학생마다 회차별로 한 번만 (shop/학생/ktp/회차)
    for (const [u, r] of Object.entries(t.pay || {})) { try { await D.tx(`shop/${u}`, cur => { const c = cur || {}; c.ktp = c.ktp || {}; if (c.ktp[t.no]) return; c.ktp[t.no] = r.pts; c.pts = (c.pts || 0) + r.pts; return c; }); } catch (err) {} }
  }
  function ktPayNotice() {
    const t = S.ktour, r = t && t.status === "done" && t.pay && t.pay[S.uid]; if (!r) return;
    const k = `arena-ktp-${S.cid || ""}-${t.no}-${S.uid}`; try { if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch (err) {}
    toast(e("🏁 제{0}회 카트 토너먼트 결승 {1}등! 🏆 +{2} 포인트를 받았어요", t.no, r.place, r.pts), "good");
  }
  async function ktReport(tk, ranks, dnf, times) {
    let paid = false;
    const res = await D.tx("ktour/cur", cur => {
      if (cur === null) return null;
      const r = cur && cur.no === tk.no && (cur.races || {})[tk.rid]; if (!r || r.done) return;
      const out = (dnf || []), order = (ranks || []).filter(u => (r.pl || []).includes(u));
      r.ranks = order; r.dnf = out; r.times = times || {}; r.done = true; r.at = B.now();
      r.pts = Object.fromEntries((r.pl || []).map(u => [u, out.includes(u) ? 0 : ktPt(order.indexOf(u), r.st)]));
      if (cur.status === "league" && ktRaces(cur, "L").every(([, x]) => x.done)) ktMakeFinal(cur, B.now());
      else if (cur.status === "final" && ktRaces(cur, "F").every(([, x]) => x.done)) { cur.champion = ktStand(cur, "F")[0].u; cur.status = "done"; cur.endedAt = B.now(); const pay = ktPayMap(cur); if (pay) { cur.pay = pay; paid = true; } }
      return cur;
    });
    if (paid && res && res.committed) { const t = await D.get("ktour/cur").catch(() => null); if (t && t.pay && t.no === tk.no) ktPay(t); }
  }
  async function ktJoin() {
    const r = await D.tx("ktour/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open") return; const ent = cur.entrants || {}; if (ent[S.uid] || Object.keys(ent).length >= (cur.max || KT_MAX)) return; ent[S.uid] = B.now(); cur.entrants = ent; return cur; }).catch(() => null);
    toast(r && r.committed ? e("카트 토너먼트에 참가했어요! 선생님이 경기를 시작하면 바로 출발해요 🏁") : e("참가할 수 없어요 (자리가 다 찼거나 신청이 끝났어요)"), r && r.committed ? "good" : "bad");
  }
  async function ktLeave() {
    await D.tx("ktour/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open" || !(cur.entrants || {})[S.uid]) return; delete cur.entrants[S.uid]; return cur; }).catch(() => {});
  }
  // 선생님: 레이스 시작 (그 레이스의 학생을 모두 한 경기에 넣어요 · 학생이 안 겹치면 여러 조를 동시에)
  async function ktStartRace(rid) {
    const t = S.ktour, r = t && (t.races || {})[rid]; if (!r || r.done || r.gid) return;
    const liveP = new Set([].concat(...ktRaces(t).filter(([k, x]) => k !== rid && x.gid && !x.done).map(([, x]) => x.pl || [])));
    if ((r.pl || []).some(u => liveP.has(u))) return toast(e("이 레이스 학생이 다른 레이스를 달리는 중이에요. 끝난 뒤 시작해 주세요."), "bad");
    const busy = (r.pl || []).filter(u => S.active[u] && S.active[u] !== r.gid);
    if (busy.length) return toast(e("다른 경기 중인 학생이 있어요: {0} (실시간 경기 화면에서 무효로 하거나 끝날 때까지 기다려 주세요)", busy.map(nameOf).join(", ")), "bad");
    const lk = await D.tx("ktour/cur", cur => { if (cur === null) return null; const y = cur && cur.no === t.no && (cur.races || {})[rid]; if (!y || y.done || y.gid) return; y.gid = "…"; return cur; }).catch(() => null);
    if (!lk || !lk.committed) return;
    try {
      const gid = await createKartGame(r.pl, "normal", "ktour", true, r.pl.length, ktRMap(r));
      await D.update("", { [`games/${gid}/ktour`]: { no: t.no, rid } });
      await D.tx("ktour/cur", cur => { if (cur === null) return null; const y = cur && cur.no === t.no && (cur.races || {})[rid]; if (!y || y.done) return; y.gid = gid; return cur; });
      toast(e("{0} 레이스를 시작했어요! 학생 화면이 경기로 바뀌어요.", ktRaceName(r)), "good");
    } catch (err) { await D.tx("ktour/cur", cur => { if (cur === null) return null; const y = cur && (cur.races || {})[rid]; if (y && y.gid === "…") delete y.gid; return cur; }).catch(() => {}); toast(friendlyErr(err), "bad"); }
  }
  const ktRaceName = r => r.st === "L" ? e("{0}조 리그 {1}경기", r.grp || "", r.n) : e("결승 {0}경기", r.n - 9);
  const ktRMap = r => { if (r && r.mapId) { const i = KT().TRACK_DEFS.findIndex(d => d.id === r.mapId); if (i >= 0) return i; } return r ? r.map : 0; };   // [고침 12-29] 🗺️ 토너먼트 경기 맵도 이름(id)으로
  const ktMapTxt = m => { const d = KT().TRACK_DEFS[m] || {}; return `${d.icon || ""} ${d.name || ""}`; };
  const ktPlanTxt = n => { const p = ktPlan(n); return n < 2 ? e("2명 이상 모이면 시작할 수 있어요") : p.g ? e("{0}명 → {1}개 조 리그 → 조마다 상위 {2}명 → 결승 {3}명", n, p.g, p.k, p.fin) : e("{0}명 → 조 없이 바로 결승(맵 3개)", n); };
  function ktManHtml(t, ent) {
    const m = ktManPlan(t, ent) || { g: 2, k: 2, groups: {}, names: [] }, as = (t.man && t.man.as) || {};
    const opt = (v, cur) => `<option value="${v}"${v === cur ? " selected" : ""}>${v}</option>`;
    const rows = ent.map(u => `<div class="ktm-row"><span class="ktm-nm">${esc(nameOf(u))}</span><span class="ktm-gs">${m.names.map(n => `<button type="button" class="ktm-g${as[u] === n ? " on" : ""} g${n}" data-kta="man-set" data-rid="${esc(u)}|${n}">${n}</button>`).join("")}${as[u] ? "" : `<small class="muted">${esc(e("자동"))}</small>`}</span></div>`).join("");
    const sum = m.names.map(n => { const c = (m.groups[n] || []).length, bad = c < 1 || c > KT_RACE; return `<div class="ktm-sum g${n}${bad ? " bad" : ""}"><b>${esc(e("{0}조", n))}</b> ${c}${esc(e("명"))}${bad ? ` ⚠️` : ""}<div class="ktm-who">${(m.groups[n] || []).map(u => esc(nameOf(u))).join(", ")}</div></div>`; }).join("");
    return `<div class="ktm">
      <div class="ktm-head"><label>${esc(e("조 개수"))} <select data-ktm="g">${[2, 3, 4].map(v => opt(v, m.g)).join("")}</select></label>
        <label>${esc(e("조마다 결승 진출"))} <select data-ktm="k">${[1, 2, 3, 4].filter(v => v * m.g <= KT_RACE).map(v => opt(v, m.k)).join("")}</select></label>
        <span class="muted">${esc(e("결승 {0}명", m.fin))}</span>
        <button type="button" class="btn sm" data-kta="man-auto">🎲 ${esc(e("고르게 섞어 채우기"))}</button><button type="button" class="btn sm" data-kta="man-clear">${esc(e("모두 지우기"))}</button></div>
      <p class="muted" style="margin:4px 0 8px;font-size:.85em">${esc(e("학생 옆 A·B·C·D를 눌러 조를 정해요. 안 정한 학생은 사람이 적은 조로 자동으로 들어가요. 한 조는 1~{0}명이어야 해요.", KT_RACE))}</p>
      <div class="ktm-sums">${sum}</div>
      <div class="ktm-list">${rows || `<span class="muted">${esc(e("아직 신청한 학생이 없어요"))}</span>`}</div></div>`;
  }
  async function ktTeacher(a, arg) {
    if (a === "man-on") return D.update("", { "ktour/cur/man": { g: ktPlan(Object.keys((S.ktour || {}).entrants || {}).length).g || 2, k: ktPlan(Object.keys((S.ktour || {}).entrants || {}).length).k || 2, as: {} } });
    if (a === "man-off") return D.update("", { "ktour/cur/man": null });
    if (a === "man-set") { const [u, n] = String(arg).split("|"), cur = (((S.ktour || {}).man || {}).as || {})[u]; return D.update("", { [`ktour/cur/man/as/${u}`]: cur === n ? null : n }); }
    if (a === "man-clear") return D.update("", { "ktour/cur/man/as": null });
    if (a === "man-auto") { const t0 = S.ktour, m = t0 && t0.man; if (!m) return; const ents = ktShuffle(Object.keys(t0.entrants || {})), plan = ktManPlan({ man: { g: m.g, k: m.k, as: {} } }, ents), as = {}; for (const n of plan.names) for (const u of plan.groups[n]) as[u] = n; return D.update("", { "ktour/cur/man/as": as }); }
    const t = S.ktour, box = $("#kt-admin-box");
    if (a === "host") {
      if (t && ["open", "league", "final"].includes(t.status)) return toast(e("지금 진행 중인 카트 토너먼트가 있어요. 먼저 끝내거나 취소해 주세요."), "bad");
      const no = Math.max(1, Math.round(+box.querySelector("#kth-no").value || 1)), lg = +box.querySelector("#kth-lg").value;
      const pick = box.querySelector('[name="kth-mode"][value="pick"]').checked, picks = [...box.querySelectorAll("[data-kth-pick]:checked")].map(i => i.dataset.kthPick);
      if (pick && (picks.length < 2 || picks.length > KT_MAX)) return toast(e("참가 학생을 2~{0}명 골라 주세요. (지금 {1}명)", KT_MAX, picks.length), "bad");
      if (!(await confirmBox(e("카트 토너먼트 개최"), esc(pick ? e("제{0}회 카트 토너먼트를 시작할까요? {1}", no, ktPlanTxt(picks.length)) : e("제{0}회 카트 토너먼트 신청을 열까요? (최대 {1}명)", no, KT_MAX)), e("개최")))) return;
      const manual = !!(box.querySelector("#kth-man") || {}).checked;
      const now = B.now(), cur = { no, status: "open", max: KT_MAX, lg, entrants: pick ? Object.fromEntries(picks.map(u => [u, now])) : {}, createdAt: now, prev: champPrevOf(t) };
      if (manual) { const pl = ktPlan(pick ? picks.length : 16); cur.man = { g: pl.g || 2, k: pl.k || 2, as: {} }; }
      if (pick && !manual) ktBegin(cur, now);
      await D.update("", { "ktour/cur": cur });
      return toast(pick && !manual ? e("카트 토너먼트를 시작했어요! 아래에서 레이스를 시작해 주세요.") : manual ? e("아래에서 학생마다 조를 정하고 [토너먼트 시작]을 눌러 주세요.") : e("신청을 열었어요. 학생 카트 로비에 참가 버튼이 나와요."), "good");
    }
    if (a === "start") { const r = await D.tx("ktour/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open" || Object.keys(cur.entrants || {}).length < 2) return; ktBegin(cur, B.now()); return cur; }).catch(() => null); return toast(r && r.committed ? e("토너먼트를 시작했어요!") : e("2명 이상 모여야 시작할 수 있어요."), r && r.committed ? "good" : "bad"); }
    if (a === "race") return ktStartRace(arg);
    if (a === "round") { for (const [k, r] of ktRaces(S.ktour, "L").filter(([, r]) => !r.done && !r.gid)) { if (r.n === +arg) await ktStartRace(k); } return; }
    if (a === "cancel") { if (!(await confirmBox(e("카트 토너먼트 취소"), esc(e("지금 카트 토너먼트를 없앨까요? 포인트와 참가 명단이 모두 지워져요.")), e("취소하기"), true))) return; await D.update("", { "ktour/cur": t ? { no: t.no, status: "cancelled", cancelledAt: B.now() } : null }); return; }
    if (a === "title") return;   // [변경 12-15] 「최초의 드라이버」 지급 마감
    if (a === "kart" && t && t.champion) { await D.update("", { [`ktcgrant/${t.champion}`]: true }); return toast(e("블루골드 승리의 카트를 줬어요 🏎️"), "good"); }
  }
  // 순위표 · 레이스 목록 (학생 로비 · 선생님 설정 같이 써요)
  // ===== [추가 12-21] 📺 결승 2경기가 끝나고 3경기 전에: 중계 화면처럼 현재 순위가 꼴찌부터 '뚜르르' 하나씩 떠요 =====
  const ktMidCond = t => !!t && t.status === "final" && (() => { const r = t.races || {}; return r.F1 && r.F1.done && r.F2 && r.F2.done && r.F3 && !r.F3.done && !r.F3.gid; })();
  let ktMidOpen = false, ktMidAc = null;
  function ktMidSnd(kind, i) {   // 효과음 (뚜르르 북소리 · 딱 · 1등 팡파르)
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = ktMidAc || (ktMidAc = new AC()); if (ac.state === "suspended") ac.resume().catch(() => {});
      const t0 = ac.currentTime, out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
      const noise = (t, dur, vol, hp) => { const n = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 2);
        const s0 = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s0.buffer = b; f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol; s0.connect(f); f.connect(g); g.connect(out); s0.start(t); };
      const tone = (t, fr, dur, vol, type = "square") => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = fr; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur); };
      if (kind === "roll") { for (let k = 0; k < 26; k++) noise(t0 + k * .042, .05, .08 + k * .012, 900); }
      else if (kind === "hit") { noise(t0, .35, .5, 300); tone(t0, 70, .3, .5, "sine"); }
      else if (kind === "tick") tone(t0, 880 + (i || 0) * 40, .04, .06);
      else if (kind === "fan") [523, 659, 784, 1047].forEach((fr, k) => tone(t0 + k * .11, fr, k === 3 ? .6 : .18, .12));
    } catch (err) {}
  }
  function ktMidShow() {
    const t = S.ktour; if (!t || ktMidOpen) return; ktMidOpen = true;
    const st = ktStand(t, "F"), top = st[0] ? st[0].p : 0, f3 = (t.races || {}).F3 || {};
    const ov = document.createElement("div"); ov.className = "ktm-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", e("결승 현재 순위"));
    ov.innerHTML = `<div class="ktm-box"><div class="ktm-head"><span class="ktm-no">${esc(e("제{0}회 카트 토너먼트", t.no))}</span><b class="ktm-title">GRAND FINAL</b><span class="ktm-sub">${esc(e("2경기 끝 · 현재 순위"))}</span></div>
      <div class="ktm-cards">${st.map((r, i) => { const lk = kartLook(r.u, i); return `<div class="ktm-card r${i + 1}${r.u === S.uid ? " me" : ""}" data-i="${i}"><div class="ktm-rk">${i === 0 ? "👑 " : ""}${i + 1}${e("위")}</div><canvas width="150" height="150" data-c="${lk.c}"></canvas>
        <div class="ktm-name">${esc(nameOf(r.u))}</div><div class="ktm-pts"><b data-p="${r.p}">0</b><small>${e("점")}</small></div><div class="ktm-gap">${i === 0 ? e("1등 {0}번", r.w) : e("1위와 {0}점 차", top - r.p)}</div></div>`; }).join("")}</div>
      <div class="ktm-foot"><span>🏁 ${esc(e("다음: 결승 3경기 (마지막)"))} · ${esc(ktMapTxt(ktRMap(f3)))}</span><span class="muted">${esc(e("마지막 경기 1등은 10점! 아직 뒤집을 수 있어요"))}</span><button type="button" class="btn primary" id="ktm-ok">${e("확인")}</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelectorAll("canvas[data-c]").forEach(cv => { try { KT().preview(cv, +cv.dataset.c, "practice", "char", { noBg: true }); } catch (err) {} });
    const close = () => { ov.classList.add("bye"); setTimeout(() => ov.remove(), 300); ktMidOpen = false; clearTimeout(ov._t); };
    ov.querySelector("#ktm-ok").onclick = close;
    const cards = [...ov.querySelectorAll(".ktm-card")], roll = (el, to) => { const t0 = performance.now(), b = el.querySelector("[data-p]"), dur = 800;
      (function f(now) { const k = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - k, 3))); if (b.textContent !== String(v)) { b.textContent = v; if (k < 1) ktMidSnd("tick", v % 6); } if (k < 1) requestAnimationFrame(f); })(t0); };
    let delay = 700;   // 꼴찌부터 하나씩 · 3위부터는 북소리 뚜르르 후 쾅
    for (let i = cards.length - 1; i >= 0; i--) {
      const c = cards[i], big = i < 3, at = delay;
      if (big) { setTimeout(() => { c.classList.add("wait"); ktMidSnd("roll"); }, at); delay += 1150; }
      setTimeout(() => { c.classList.remove("wait"); c.classList.add("on"); ktMidSnd(big ? "hit" : "tick", 3); roll(c, +c.querySelector("[data-p]").dataset.p); if (i === 0) setTimeout(() => ktMidSnd("fan"), 250); }, delay);
      delay += big ? 900 : 420;
    }
    ov._t = setTimeout(close, delay + 25000);
  }
  function ktMidAuto() {   // 한 번만 자동으로 (기기마다) · 경기 중에는 기다렸다가
    const t = S.ktour; if (!ktMidCond(t) || ktMidOpen) return;
    if (!S.isMaster && game() !== "kart") return;
    const vp = $("#view-pick"), vs = $(S.isMaster ? "#view-admin" : "#view-student"), vg = $("#view-game");
    if ((vp && !vp.classList.contains("hidden")) || !((vs && !vs.classList.contains("hidden")) || (vg && !vg.classList.contains("hidden")))) return;   // 게임 고르기 화면에서는 기다려요
    const g = S.curGame; if (g && g.status === "active" && !S.spectate) return;
    const key = "ktMid:" + t.no; try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch (err) {}
    setTimeout(ktMidShow, 900);
  }
  document.addEventListener("click", ev => { if (ev.target.closest && ev.target.closest("[data-ktmid]")) ktMidShow(); });
  function ktTable(t, st, grp, title) {
    const stand = ktStand(t, st, grp), medal = ["🥇", "🥈", "🥉"], k = st === "L" ? (t.k || 2) : 0;
    const rows = stand.map((r, i) => `<tr class="${r.u === S.uid ? "me" : ""}${st === "L" && i < k ? " adv" : ""}"><td>${medal[i] || i + 1}</td><td>${nameTag(r.u, "sm")}</td><td class="num"><b>${r.p}</b>${st === "F" && (t.pay || {})[r.u] ? ` <em class="de-pay">+${t.pay[r.u].pts}P</em>` : ""}</td><td class="num">${r.w}</td></tr>`).join("");
    return `<div class="kt-tblbox"><h4>${title}</h4><table class="tbl kt-tbl"><thead><tr><th></th><th>${e("이름")}</th><th class="num">${e("포인트")}</th><th class="num">${e("1등")}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  function ktBoardHtml(t, teacher) {
    const st = t.status === "league" ? "L" : "F", gs = Object.keys(t.groups || {});
    const liveP = new Set([].concat(...ktRaces(t).filter(([, x]) => x.gid && !x.done).map(([, x]) => x.pl || [])));
    const races = ktRaces(t, t.status === "league" ? "L" : null).map(([k, r]) => {
      const state = r.done ? `✅ ${(r.ranks || [])[0] ? nameTag(r.ranks[0], "sm") + " " + e("1등") : ""}` : r.gid ? `🏎️ ${e("달리는 중")}` : `⏳ ${e("대기")}`;
      const can = teacher && !r.done && !r.gid && !(r.pl || []).some(u => liveP.has(u));
      const mapSel = teacher && !r.done && !r.gid ? `<select class="kt-mapsel" data-ktmap="${k}" title="${esc(e("맵 고르기"))}">${KT().TRACK_DEFS.map((d, i) => d.gone ? "" : `<option value="${i}"${i === ktRMap(r) ? " selected" : ""}>${esc(ktMapTxt(i))}</option>`).join("")}</select>` : `<span class="muted">${esc(ktMapTxt(ktRMap(r)))}</span>`;   // [추가 12-21] 🗺️ 선생님이 맵을 직접 골라요
      return `<li class="${r.st === "F" ? "fin" : ""}${r.done ? " done" : ""}"><b>${esc(ktRaceName(r))}</b> ${mapSel} <span class="muted">· ${(r.pl || []).length}${e("명")}</span> <span class="sp"></span>${state}${can ? ` <button type="button" class="btn sm primary" data-kta="race" data-rid="${k}">▶ ${e("시작")}</button>` : ""}</li>`;
    }).join("");
    const rounds = teacher && t.status === "league" && gs.length > 1 ? [...new Set(ktRaces(t, "L").filter(([, r]) => !r.done && !r.gid).map(([, r]) => r.n))].slice(0, 1).map(n => `<button type="button" class="btn sm" data-kta="round" data-rid="${n}">▶▶ ${e("리그 {0}경기 모든 조 한꺼번에 시작", n)}</button>`).join("") : "";
    const tables = st === "L" ? gs.map(g => ktTable(t, "L", g, `📊 ${e("{0}조", g)} <small class="muted">${e("상위 {0}명 결승", t.k || 2)}</small>`)).join("")
      : ktTable(t, "F", null, `📊 ${t.status === "done" ? e("결승 최종 순위") : e("결승 순위 (맵 3개 포인트 합계)")}`);
    const mid = ktMidCond(t) ? `<div class="foot" style="justify-content:flex-start;margin:6px 0"><button type="button" class="btn primary" data-ktmid="1">📺 ${e("결승 현재 순위 크게 보기")}</button></div>` : "";   // [추가 12-21]
    return `${mid}<div class="kt-grid">${tables}</div><div class="kt-racebox"><h4>🏁 ${e("레이스")} ${rounds}</h4><ol class="kt-races">${races}</ol><p class="muted kt-ptxt">${t.status === "league" ? e("예선 포인트: 1등 10 · 2등 8 · 3등 6 · 4등 5 · 5등 4 · 6등 3 · 7등 2 · 8등 1 (나가면 0)") : e("결선 포인트(판마다): 1등 10 · 2등 8 · 3등 7 · 4등 6 · 5등 5 · 6등 4 · 7등 3 · 8등 2 · 9등 1 (나가면 0) — 결선 3판 합계로 우승을 정해요")}</p></div>`;
  }
  function ktLobbyHtml() {
    const t = S.ktour; if (!t || t.status === "cancelled") return "";
    if (t.status === "done") { if (B.now() - (t.endedAt || 0) > 7 * 864e5) return ""; let fold = false; try { fold = localStorage.getItem("ktDoneFold:" + t.no) === "1"; } catch (_) {}   // [추가 12-17] 접기 · 펼치기 (회차마다 기억)
      return `<details class="panel kt-panel done kt-fold" data-ktno="${esc(String(t.no))}" ${fold ? "" : "open"}><summary><h3>🏆 ${e("제{0}회 카트 토너먼트 우승", t.no)} ${nameTag(t.champion)}</h3><span class="kt-fold-tg">${fold ? e("펼치기 ▾") : e("접기 ▴")}</span></summary>${ktBoardHtml(t, false)}</details>`; }
    if (t.status === "open") {
      const ent = Object.keys(t.entrants || {}), me = !!(t.entrants || {})[S.uid], full = ent.length >= (t.max || KT_MAX);
      return `<div class="panel kt-panel"><h3>🏁 ${e("제{0}회 카트 토너먼트 참가 신청", t.no)} <span class="pill">${ent.length}/${t.max || KT_MAX}${e("명")}</span></h3>
        <p class="muted" style="margin:0 0 8px">${esc(e("조별 리그(조마다 {0}경기)에서 포인트를 모아 조 상위권이 결승에 올라가요. 결승(8~9명)은 맵 3개 포인트 합계로 우승!", t.lg || 2))}<br><b>${esc(t.man && t.status === "open" ? e("선생님이 조를 직접 짜요 ({0}명 신청)", ent.length) : ktPlanTxt(ent.length))}</b></p>
        <div class="tn-ent">${ent.map(u => `<span class="tn-chip">${esc(nameOf(u))}</span>`).join("") || `<span class="muted">${e("아직 아무도 없어요")}</span>`}</div>
        <div class="foot" style="justify-content:flex-start">${me ? `<button type="button" class="btn" data-kt="leave">${e("참가 취소")}</button> <span class="muted">${e("✅ 참가 완료! 선생님이 시작하면 바로 출발해요")}</span>` : `<button type="button" class="btn primary" data-kt="join"${full ? " disabled" : ""}>🏁 ${e("참가하기")}</button>`}</div></div>`;
    }
    const myG = Object.entries(t.groups || {}).find(([, us]) => us.includes(S.uid));
    const myTxt = t.status === "league" ? (myG ? ` <span class="pill">${e("나는 {0}조", myG[0])}</span>` : "") : (t.finalists || []).includes(S.uid) ? ` <span class="pill">🏁 ${e("결승 진출!")}</span>` : "";
    return `<div class="panel kt-panel"><h3>🏁 ${esc(t.status === "league" ? e("제{0}회 카트 토너먼트 · 조별 리그", t.no) : e("제{0}회 카트 토너먼트 · 결승", t.no))}${myTxt}</h3>${ktBoardHtml(t, false)}</div>`;
  }
  // [추가] 설정 탭 맨 위: 카트 게임이면 토너먼트 개최 칸, 다른 게임이면 카트로 바로 가는 버튼
  function ktTopHtml() {
    if (!S.isMaster && !(S.users[S.uid] || {}).role) { /* 선생님 화면에서만 불려요 */ }
    if (game() === "kart") return ktAdminWrap();
    if (game() === "draw") return deAdminWrap();   // [추가 12-15] 🦒
    const t = S.ktour, live = t && ["open", "league", "final"].includes(t.status);
    return `<div class="panel kt-admin-panel kt-mini"><h3>🏁 ${esc(e("카트 토너먼트"))}${live ? ` <span class="pill">${esc(t.status === "open" ? e("제{0}회 신청 중", t.no) : e("제{0}회 진행 중", t.no))}</span>` : ""}</h3>
      <p class="muted" style="margin:0 0 8px;font-size:.88em">${esc(e("카트 토너먼트는 카트 게임 설정에서 열고 진행해요."))}</p>
      <button type="button" class="btn primary" data-ktgo>🏎️ ${esc(e("카트 게임으로 가서 토너먼트 열기"))}</button></div>`;
  }
  function ktAdminWrap() { return `<div class="panel tn-admin-panel kt-admin-panel"><h3>🏁 ${esc(e("카트 토너먼트 개최"))}</h3><p class="muted" style="margin:-6px 0 10px;font-size:.85em">${esc(e("최대 22명 · 조별 리그 → 조 상위 2~3명씩 모여 8~9명이 결승(맵 3개 포인트 합계)을 달려요. 토너먼트 레이스는 티어 점수에 들어가지 않아요."))}</p><div id="kt-admin-box"></div></div>`; }
  function ktAdminInner() {
    const t = S.ktour;
    if (!t || t.status === "done" || t.status === "cancelled") {
      const nextNo = t ? (t.status === "cancelled" ? t.no : t.no + 1) : 1;
      const studs = Object.entries(S.users || {}).filter(([u, d]) => d && d.role !== "teacher").sort((a, b) => String(a[1].loginId || "").localeCompare(String(b[1].loginId || ""), "ko", { numeric: true }));
      const last = t && t.status === "done" ? `<div class="kt-champ"><p>👑 ${esc(e("제{0}회 우승", t.no))} ${nameTag(t.champion)}</p>
        <div class="foot" style="justify-content:flex-start;gap:8px"><button class="btn" data-kta="kart"${(S.ktcgrant || {})[t.champion] ? " disabled" : ""}>🏎️ ${esc((S.ktcgrant || {})[t.champion] ? e("카트 지급 완료") : e("블루골드 승리의 카트 주기"))}</button></div>${ktBoardHtml(t, true)}</div>` : "";
      return last + `<div class="tnh">
        <div class="tnh-row"><label>${esc(e("회차"))}<span class="tnh-in">${esc(e("제"))} <input id="kth-no" type="number" min="1" max="999" value="${nextNo}"> ${esc(e("회"))}</span></label>
          <label>${esc(e("조별 리그 경기 수"))}<span class="tnh-in"><select id="kth-lg"><option value="1">1</option><option value="2" selected>2</option><option value="3">3</option></select></span></label></div>
        <p class="muted kt-plan">${esc(e("인원에 맞춰 자동으로 나눠요: 9명 이하 = 바로 결승 · 10~16명 = 4개 조 × 상위 2명 = 결승 8명 · 17~22명 = 3개 조 × 상위 3명 = 결승 9명"))}</p>
        <div class="tnh-mode">
          <label><input type="radio" name="kth-mode" value="apply" checked> <b>${esc(e("학생 신청 받기"))}</b><small>${esc(e("카트 로비에 참가 버튼이 나와요(최대 22명). 다 모이면 [토너먼트 시작]을 눌러 주세요."))}</small></label>
          <label><input type="radio" name="kth-mode" value="pick"> <b>${esc(e("선생님이 직접 고르기"))}</b><small>${esc(e("아래에서 고른 학생(2~22명)으로 바로 시작해요."))}</small></label>
        </div>
        <label class="kth-man"><input type="checkbox" id="kth-man"> <b>${esc(e("조 직접 짜기"))}</b> <small class="muted">${esc(e("시작하기 전에 선생님이 학생마다 A·B·C·D 조를 정해요"))}</small></label>
        <div class="tnh-picks"><div class="tnh-ph"><span>${esc(e("참가 학생 고르기"))} <b id="kth-cnt">0</b>/${KT_MAX}${esc(e("명"))}</span><button type="button" class="btn sm" data-kth-all>${esc(e("전체 선택"))}</button></div>
          <div class="tnh-list">${studs.map(([u, d]) => `<label class="tnh-st"><input type="checkbox" data-kth-pick="${esc(u)}"> ${esc(d.name || d.loginId || "")}</label>`).join("") || `<span class="muted">${esc(e("학생이 없어요"))}</span>`}</div><p class="muted kt-plan" id="kth-plan"></p></div>
        <div class="foot"><button class="btn primary" data-kta="host">🏁 ${esc(e("카트 토너먼트 개최"))}</button></div></div>`;
    }
    if (t.status === "open") {
      const ent = Object.keys(t.entrants || {});
      return `<p style="margin-top:0"><b>${esc(e("제{0}회 신청 중", t.no))}</b> · ${ent.length} / ${KT_MAX}${esc(e("명"))} · ${esc(e("조마다 리그 {0}경기", t.lg || 2))}</p>
        ${t.man ? ktManHtml(t, ent) : `<p class="muted kt-plan">${esc(ktPlanTxt(ent.length))}</p>
        <div class="tn-ent">${ent.map(u => `<span class="tn-chip">${esc(nameOf(u))}</span>`).join("") || `<span class="muted">${esc(e("아직 신청한 학생이 없어요"))}</span>`}</div>`}
        <div class="foot"><button class="btn primary" data-kta="start"${ent.length < 2 || (t.man && !(ktManPlan(t, ent) || {}).ok) ? " disabled" : ""}>${esc(e("토너먼트 시작"))}</button>${t.man ? `<button class="btn" data-kta="man-off">${esc(e("자동으로 나누기로 바꾸기"))}</button>` : `<button class="btn" data-kta="man-on">🧩 ${esc(e("조 직접 짜기"))}</button>`}<button class="btn danger" data-kta="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
    }
    return `<p style="margin-top:0"><b>${esc(t.status === "league" ? e("제{0}회 조별 리그 진행 중", t.no) : e("제{0}회 결승 진행 중", t.no))}</b> · ${esc(e("{0}명 참가", Object.keys(t.entrants || {}).length))}${t.status === "final" ? " · " + esc(e("결승 {0}명", (t.finalists || []).length)) : ""}</p>
      <p class="muted" style="font-size:.86em">${esc(e("레이스를 [▶ 시작]하세요. 조끼리는 학생이 겹치지 않아 여러 조를 한꺼번에 달릴 수 있어요. 레이스가 멈췄다면 실시간 경기 화면에서 무효로 하면 다시 시작할 수 있어요."))}</p>
      ${ktBoardHtml(t, true)}
      <div class="foot"><button class="btn danger" data-kta="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
  }
  function renderKtAdmin() {
    renderDeAdmin();   // [추가 12-15] 🦒
    const go = document.querySelector("[data-ktgo]");
    if (go) go.onclick = async () => { await setGame("kart"); setTimeout(() => { const tb = document.querySelector('[data-tab="settings"]'); tb && tb.click(); }, 150); };
    const box = $("#kt-admin-box"); if (!box) return;
    const html = ktAdminInner();
    if (box._h !== html) {
      const keep = {}; box.querySelectorAll("input,select").forEach(i => { keep[i.id || i.dataset.kthPick || i.value] = i.type === "checkbox" || i.type === "radio" ? i.checked : i.value; });
      box.innerHTML = html; box._h = html;
      box.querySelectorAll("input,select").forEach(i => { const k = i.id || i.dataset.kthPick || i.value; if (k in keep) { if (i.type === "checkbox" || i.type === "radio") i.checked = keep[k]; else i.value = keep[k]; } });
    }
    const cnt = () => { const n = box.querySelectorAll("[data-kth-pick]:checked").length, c = box.querySelector("#kth-cnt"), pl = box.querySelector("#kth-plan"); if (c) c.textContent = n; if (pl) pl.textContent = n ? ktPlanTxt(n) : ""; };
    cnt();
    box.onchange = ev => {
      const mp = ev.target.closest("[data-ktmap]");   // [추가 12-21] 🗺️ 레이스 맵 바꾸기 (예선은 같은 회차의 모든 조가 같은 맵)
      if (mp) { const t = S.ktour, r0 = t && (t.races || {})[mp.dataset.ktmap]; if (!r0) return; const v = +mp.value, up = {};
        for (const [k, r] of ktRaces(t)) if (!r.done && !r.gid && (k === mp.dataset.ktmap || (r0.st === "L" && r.st === "L" && r.n === r0.n))) { up[`ktour/cur/races/${k}/map`] = v; up[`ktour/cur/races/${k}/mapId`] = (KT().TRACK_DEFS[v] || {}).id || null; }   /* [고침 12-30] 중괄호가 빠져서 맵 바꾸기가 저장되지 않던 문제 */
        D.update("", up).then(() => toast(e("🗺️ 맵을 바꿨어요: {0}", ktMapTxt(v)), "good")).catch(err => toast(friendlyErr(err), "bad")); return; }
      const ms = ev.target.closest("[data-ktm]"); if (ms) { const v = +ms.value, m = (S.ktour || {}).man || {}, up = { [`ktour/cur/man/${ms.dataset.ktm}`]: v }; if (ms.dataset.ktm === "g") { up["ktour/cur/man/k"] = Math.max(1, Math.min(m.k || 2, Math.floor(KT_RACE / v))); const as = Object.assign({}, m.as || {}); for (const u of Object.keys(as)) if (!GRP.slice(0, v).includes(as[u])) as[u] = null; up["ktour/cur/man/as"] = as; } D.update("", up); return; } if (ev.target.matches("[data-kth-pick]")) { const r = box.querySelector('[name="kth-mode"][value="pick"]'); if (r) r.checked = true; } cnt(); };
    box.onclick = ev => {
      if (ev.target.closest("[data-kth-all]")) { const cs = [...box.querySelectorAll("[data-kth-pick]")], on = cs.some(c => !c.checked); cs.forEach(c => { c.checked = on; }); const r = box.querySelector('[name="kth-mode"][value="pick"]'); if (r && on) r.checked = true; cnt(); return; }
      const b = ev.target.closest("[data-kta]"); if (b && !b.disabled) ktTeacher(b.dataset.kta, b.dataset.rid);
    };
  }


  // --- 화면 렌더링 ---

  // ===== [추가] 알까기·오목 토너먼트 =====
  //  - 선생님: [설정] 탭 「토너먼트 개최」에서 회차·최대 인원·방식·참가 방식을 정해 열어요
  //  - 방식 1) 단판 토너먼트: 싱글 엘리미네이션, 한 판 승부
  //  - 방식 2) [추가] 스위스 + 본선(롤드컵 방식): 같은 전적끼리 단판 → 먼저 N승 진출 / N패 탈락
  //           16명 이상: 3승 진출 → 8강 / 8~15명: 2승 진출 → 4강 / 7명 이하: 스위스 없이 바로 본선
  //           본선은 단판 싱글 엘리미네이션 · 진출자가 본선 자리보다 많으면 같은 전적끼리 「본선 진출전」
  //  - 우승자는 다음 토너먼트가 열리기 전까지 이름에 「챔피언 테두리」가 붙어요
  //  - 경기: 두 학생이 모두 [경기 시작]을 누르면 일반전(랭크 점수 반영 없음)으로 열려요
  //  - [변경] 불참패 규칙 없음: 두 학생이 모두 [경기 시작]을 눌러야 경기가 열려요 (안 오면 선생님 [승리 처리])
  const TN_MAX = 22, TN_CAP = 32, TN_WAIT = 180000;
  const tnOn = () => game() === "alkkagi" || game() === "omok" || game() === "baseball";   // [추가] ⚾ 야구 토너먼트
  const tnG = () => GAME_KO[game()] || "";
  const tnMax = t => Math.max(2, Math.min(TN_CAP, Number(t && t.max) || TN_MAX));
  const tnTid = no => game() === "omok" ? `tw_omok_${no}` : game() === "baseball" ? `tw_baseball_${no}` : `tw_${no}`;
  // [변경] 🏆 지난 대회(전 시즌) 챔피언 — 다음 대회가 열려도 그 대회가 끝날 때까지 테두리를 유지해요 (무효 대회는 빼요)
  function champPrevOf(t) { if (!t) return null; if (t.status === "done" && t.champion && !t.void) return { uid: t.champion, no: t.no }; return t.prev || null; }
  function champInfo() {
    if (game() === "draw") { const d = S.devent; if (!d) return null;   // [추가 12-15] 🦒 이벤트 매치 우승자 테두리 (다음 이벤트가 끝날 때까지)
      if (d.status === "done") return (d.ranks || [])[0] ? { uid: d.ranks[0], no: d.no } : null;
      return d.prev && d.prev.uid ? d.prev : null; }
    const t = game() === "kart" ? S.ktour : tnOn() ? S.tourney : null;
    if (!t) return null;
    if (t.status === "done") return t.champion && !t.void ? { uid: t.champion, no: t.no } : null;
    if (t.prev && t.prev.uid) return t.prev;
    const h = S.tnPrevHist; return h && h.g === game() && h.no === t.no - 1 && h.champion && !h.void ? { uid: h.champion, no: h.no } : null;
  }
  const tnChamp = () => { const c = champInfo(); return c ? c.uid : null; };
  const tnKey = (r, i) => `r${r}m${i}`;
  const tnSKey = (r, i) => `s${r}m${i}`;
  const tnPKey = (r, i) => `p${r}m${i}`;   // [추가] 본선 진출전
  const tnGet = (t, key) => !t || !key ? null : key[0] === "s" ? (t.sw && t.sw.m && t.sw.m[key]) || null : key[0] === "p" ? (t.pi && t.pi.m && t.pi.m[key]) || null : (t.m && t.m[key]) || null;
  const tnIsSwiss = t => !!(t && t.phase === "swiss" && t.sw);
  function tnSeedOrder(size) { let o = [1]; while (o.length < size) { const n = o.length * 2; o = o.flatMap(v => [v, n + 1 - v]); } return o; }
  function tnRoundName(t, r) { const n = (t.size || 2) >> r; return n === 2 ? e("결승") : n === 4 ? e("준결승") : e("{0}강", n); }
  // 본선(싱글 엘리미네이션) 경기 하나가 끝남
  function tnWin(t, x, uid, now, how) {
    x.w = uid; x.how = how; x.at = now; delete x.cr; delete x.gid;
    if (x.r >= t.nr - 1) { t.status = "done"; t.champion = uid; t.endedAt = now; return; }
    const nx = t.m[tnKey(x.r + 1, x.i >> 1)];
    if (x.i % 2 === 0) nx.a = uid; else nx.b = uid;
    if (nx.a && nx.b) nx.openAt = now;
  }
  // 경기(매치) 전체의 승자가 정해짐 — 스위스/본선 공통
  function tnRes(t, key, uid, now, how) {
    const x = tnGet(t, key); if (!x || x.w) return;
    if (key[0] === "s") tnSwWin(t, x, uid, now, how); else if (key[0] === "p") tnPiWin(t, x, uid, now, how); else tnWin(t, x, uid, now, how);
  }
  // 한 판이 끝남: 본선 3판 2선승이면 2승까지 이어서
  function tnGameWin(t, key, uid, now) {
    const x = tnGet(t, key); if (!x || x.w) return;
    const bo = key[0] === "r" ? (t.bo || 1) : 1;
    if (bo > 1) {
      x.sc = Object.assign({}, x.sc, { [uid]: ((x.sc || {})[uid] || 0) + 1 });
      if (x.sc[uid] < Math.ceil(bo / 2)) { delete x.gid; delete x.cr; x.ready = {}; x.openAt = now; return; }   // 다음 판
    }
    tnRes(t, key, uid, now, "game");
  }
  function tnSorted(t) {
    const ent = Object.keys(t.entrants || {});
    const sc = u => (S.users[u] && S.users[u].score != null ? S.users[u].score : R.START_SCORE);
    return ent.sort((a, b) => sc(b) - sc(a) || (t.entrants[a] - t.entrants[b]));
  }
  function tnBracket(t, list, now, bo) {
    let size = 2; while (size < list.length) size *= 2;
    const order = tnSeedOrder(size), nr = Math.round(Math.log2(size)), m = {};
    for (let r = 0; r < nr; r++) for (let i = 0; i < (size >> (r + 1)); i++) m[tnKey(r, i)] = { r, i };
    for (let i = 0; i < size / 2; i++) {
      const x = m[tnKey(0, i)], A = list[order[2 * i] - 1], Bq = list[order[2 * i + 1] - 1];
      if (A) x.a = A; if (Bq) x.b = Bq;
    }
    Object.assign(t, { size, nr, m, bo: bo || 1, phase: "bracket", status: "running", bracketAt: now });
    for (let i = 0; i < size / 2; i++) {
      const x = m[tnKey(0, i)];
      if (x.a && !x.b) tnWin(t, x, x.a, now, "bye");
      else if (!x.a && x.b) tnWin(t, x, x.b, now, "bye");
      else if (x.a && x.b) x.openAt = now;
    }
    return t;
  }
  // 스위스 몇 승 진출 · 본선 몇 강: 인원에 맞춰 자동 (선생님이 8강/4강을 고를 수도 있어요)
  function tnSwPlan(n, bsz) {
    const B = Number(bsz) === 8 ? 8 : Number(bsz) === 4 ? 4 : n >= 16 ? 8 : n >= 8 ? 4 : 0;
    if (!B || n <= B) return null;                    // 인원이 본선 자리 이하면 스위스 없이 바로 본선
    return { W: B === 8 ? 3 : 2, B };
  }
  function tnBuild(t, now) {
    const ent = tnSorted(t);
    const seed = {}; ent.forEach((u, k) => { seed[u] = k + 1; });
    Object.assign(t, { seed, status: "running", startedAt: now });
    if (t.fmt === "swiss") {
      const plan = tnSwPlan(ent.length, t.bsz);
      if (plan) {
        const rec = {}; ent.forEach(u => { rec[u] = { w: 0, l: 0 }; });
        t.phase = "swiss"; t.sw = { W: plan.W, B: plan.B, round: 0, rec, m: {} };
        tnSwPair(t, now);
        return t;
      }
      return tnBracket(t, ent, now, 1);   // [변경] 본선도 단판
    }
    return tnBracket(t, ent, now, 1);
  }
  const tnBuch = (t, u) => Object.keys((t.sw.rec[u] || {}).op || {}).reduce((a, o) => a + ((t.sw.rec[o] || {}).w || 0), 0);   // 만난 상대들의 승수 합
  function tnSwRank(t) {
    const W = t.sw.W, rec = t.sw.rec, seed = t.seed || {};
    return Object.keys(rec).sort((a, b) => {
      const A = rec[a], Bq = rec[b];
      return ((Bq.w >= W) - (A.w >= W)) || (Bq.w - A.w) || (A.l - Bq.l) || (tnBuch(t, b) - tnBuch(t, a)) || ((seed[a] || 99) - (seed[b] || 99));
    });
  }
  // 다음 라운드 짝짓기: 같은 전적끼리, 이미 만난 친구와는 되도록 다시 안 만나게, 홀수면 한 명 부전승
  function tnSwPair(t, now) {
    const sw = t.sw, W = sw.W, rec = sw.rec, seed = t.seed || {};
    for (let guard = 0; guard < 12; guard++) {
      const act = Object.keys(rec).filter(u => rec[u].w < W && rec[u].l < W)
        .sort((a, b) => (rec[b].w - rec[a].w) || (rec[a].l - rec[b].l) || ((seed[a] || 99) - (seed[b] || 99)));
      if (!act.length) return tnSwFinish(t, now);
      sw.round = (sw.round || 0) + 1;
      const r = sw.round, ms = sw.m = sw.m || {};
      let i = 0;
      if (act.length % 2) {   // 부전승: 아래쪽에서 아직 부전승을 안 받은 친구
        let k = act.length - 1; while (k > 0 && rec[act[k]].bye) k--;
        const u = act.splice(k, 1)[0];
        ms[tnSKey(r, i)] = { r, i: i++, a: u, pool: `${rec[u].w}-${rec[u].l}`, w: u, how: "bye", at: now };
        rec[u].w++; rec[u].bye = 1;
      }
      for (const [p, q] of tnSwMatch(act, rec)) ms[tnSKey(r, i)] = { r, i: i++, a: p, b: q, pool: `${rec[p].w}-${rec[p].l}`, openAt: now };
      if (Object.values(ms).some(x => x.r === r && !x.w)) return;   // 이번 라운드 경기 시작
    }
  }
  // 짝 찾기: 같은 전적끼리 먼저, 이미 만난 친구와는 다시 만나지 않게 (안 되면 그때만 재대결 허용)
  function tnSwMatch(list, rec) {
    const cost = (p, q) => Math.abs(rec[p].w - rec[q].w) + Math.abs(rec[p].l - rec[q].l);
    let steps = 0;
    const dfs = (left, allowRe) => {
      if (!left.length) return [];
      if (++steps > 40000) return null;
      const p = left[0], op = rec[p].op || {};
      const cands = left.slice(1).filter(q => allowRe || !op[q]).sort((x, y) => cost(p, x) - cost(p, y));
      for (const q of cands) {
        const rest = left.filter(u => u !== p && u !== q), sub = dfs(rest, allowRe);
        if (sub) return [[p, q]].concat(sub);
      }
      return null;
    };
    let res = dfs(list.slice(), false);
    if (!res) {   // 재대결을 피할 수 없으면 가까운 전적끼리
      res = []; const left = list.slice();
      while (left.length >= 2) { const p = left.shift(); let k = left.findIndex(q => !(rec[p].op || {})[q]); if (k < 0) k = 0; res.push([p, left.splice(k, 1)[0]]); }
    }
    return res;
  }
  function tnSwWin(t, x, uid, now, how) {
    const sw = t.sw, lo = x.a === uid ? x.b : x.a;
    x.w = uid; x.how = how; x.at = now; delete x.cr; delete x.gid;
    const ru = sw.rec[uid], rl = sw.rec[lo];
    ru.w++; ru.op = Object.assign({}, ru.op, { [lo]: 1 });
    if (rl) { rl.l++; rl.op = Object.assign({}, rl.op, { [uid]: 1 }); }
    if (!Object.values(sw.m).some(y => y.r === sw.round && !y.w)) tnSwPair(t, now);   // 라운드가 다 끝나면 다음 라운드
  }
  function tnSwFinish(t, now) {
    const sw = t.sw, rank = tnSwRank(t), W = sw.W, B = sw.B;
    sw.done = now;
    const adv = rank.filter(u => sw.rec[u].w >= W);
    if (adv.length <= B) {   // 진출자가 본선 자리 이하면 바로 본선 (모자라면 전적 순으로 채움)
      sw.qual = rank.slice(0, Math.min(B, rank.length));
      return tnBracket(t, sw.qual, now, 1);
    }
    // [추가] 진출자가 본선 자리보다 많으면: 패가 적은 조부터 확정, 넘치는 조(보통 3승 2패)끼리 「본선 진출전」
    let sure = [];
    for (let l = 0; l < W; l++) {
      const grp = adv.filter(u => sw.rec[u].l === l);
      if (sure.length + grp.length <= B) sure = sure.concat(grp); else break;
    }
    const cut = adv.filter(u => !sure.includes(u));   // 나머지 진출자 모두 진출전 (패가 적은 학생이 부전승을 먼저 받아요)
    if (sure.length >= B) { sw.qual = sure.slice(0, B); return tnBracket(t, sw.qual, now, 1); }   // 패가 적은 학생만으로 꽉 차면 진출전 없음
    t.phase = "playin";
    t.pi = { round: 0, m: {}, pool: cut, k: B - sure.length, sure, next: [] };
    tnPiNext(t, now);
    return t;
  }
  // 진출전 다음 라운드: 남은 자리(k)만큼 남을 때까지 단판으로 겨뤄요 (모자란 짝은 스위스 순위가 높은 학생 부전승)
  function tnPiNext(t, now) {
    const pi = t.pi, k = pi.k;
    let pool = pi.pool || [];
    if (k <= 0) pool = [];   // 확정 인원만으로 본선이 꽉 찼으면 진출전 없음
    if (pool.length <= k || Math.min(Math.floor(pool.length / 2), pool.length - k) <= 0) {
      const order = tnSwRank(t).filter(u => pool.includes(u)).slice(0, Math.max(0, k));
      t.sw.qual = (pi.sure || []).concat(order);
      return tnBracket(t, t.sw.qual, now, 1);
    }
    pi.round = (pi.round || 0) + 1;
    const r = pi.round, p = pool.length, n = Math.min(Math.floor(p / 2), p - k);
    const order = tnSwRank(t).filter(u => pool.includes(u)), byes = order.slice(0, p - 2 * n), play = order.slice(p - 2 * n);
    pi.m = pi.m || {}; pi.next = byes.slice(); pi.byes = Object.assign({}, pi.byes, { [r]: byes });
    for (let i = 0; i < n; i++) pi.m[tnPKey(r, i)] = { r, i, a: play[i], b: play[play.length - 1 - i], openAt: now, pin: 1 };
  }
  function tnPiWin(t, x, uid, now, how) {
    x.w = uid; x.how = how; x.at = now; delete x.cr; delete x.gid;
    const pi = t.pi; pi.next = (pi.next || []).concat(uid);
    if (!Object.values(pi.m || {}).some(y => y.r === pi.round && !y.w)) { pi.pool = pi.next; pi.next = []; tnPiNext(t, now); }
  }
  // 지금 내가 해야 하는 경기
  function tnMy(t, uid) {
    if (!t || t.status !== "running") return null;
    if (t.phase === "playin" && t.pi) {
      const x = Object.values(t.pi.m || {}).find(v => v.r === t.pi.round && !v.w && v.a && v.b && (v.a === uid || v.b === uid));
      return x ? { key: tnPKey(x.r, x.i), x } : null;
    }
    if (tnIsSwiss(t)) {
      const x = Object.values(t.sw.m || {}).find(v => v.r === t.sw.round && !v.w && v.a && v.b && (v.a === uid || v.b === uid));
      return x ? { key: tnSKey(x.r, x.i), x } : null;
    }
    const x = Object.values(t.m || {}).find(v => !v.w && v.a && v.b && (v.a === uid || v.b === uid));
    return x ? { key: tnKey(x.r, x.i), x } : null;
  }
  async function tnArchive(t) {
    if (t && t.status === "done") await D.update("", { [`tourneyHist/${t.no}`]: { no: t.no, champion: t.champion || null, endedAt: t.endedAt || null, n: Object.keys(t.entrants || {}).length, fmt: t.fmt || "single" } }).catch(() => {});
  }
  // [변경] 오목: 「최초의 대적자」는 없앴어요. 제2회 우승자만 「태초에 다섯 바둑알이 있었다」 (제1회는 무효)
  const tnTitleName = no => { const ti = titleInfo(tnTid(no)); return ti ? ti.name : null; };
  // 제2회 오목 토너먼트 우승자가 아직 칭호가 없으면 (이미 끝난 대회 포함) 자기 화면에서 받아요
  function omGenesisCheck() {
    if (game() !== "omok" || !S.uid || S.isMaster) return;
    const t = S.tourney, champ = (t && t.no === 2 && t.status === "done" && t.champion) || (S.tnHist2 && S.tnHist2.champion) || null;
    if (champ !== S.uid || ((S.atitles || {})[S.uid] || {}).tw_omok_2 || omGenesisCheck.sent) return;
    omGenesisCheck.sent = true; D.update("", { [`atitles/${S.uid}/tw_omok_2`]: B.now() }).then(() => toast(e("🌌 칭호 「태초에 다섯 바둑알이 있었다」를 받았어요!"), "good")).catch(() => { omGenesisCheck.sent = false; });
  }
  // 지난 대회 기록이 cur.prev 에 없으면 (예전에 열린 대회) 기록 보관함에서 한 번 읽어요
  function tnPrevLoad() {
    const t = S.tourney, g = game(); if (!t || t.status === "done" || t.prev || !(t.no > 1)) return;
    if (S.tnPrevHist && S.tnPrevHist.g === g && S.tnPrevHist.no === t.no - 1) return;
    S.tnPrevHist = { g, no: t.no - 1 };
    D.get(`tourneyHist/${t.no - 1}`).then(h => { S.tnPrevHist = Object.assign({ g, no: t.no - 1 }, h || {}); render(); }).catch(() => {});
  }
  // [추가] 제1회 오목 토너먼트는 무효: 선생님 화면에서 한 번 기록을 무효로 바꿔요 (우승자 · 챔피언 표시 없음)
  function omVoidT1() {
    if (game() !== "omok" || !S.isMaster || omVoidT1.done) return;
    omVoidT1.done = true;
    const t = S.tourney, up = { "tourneyHist/1/void": true, "tourneyHist/1/champion": null };
    if (t && t.no === 1 && t.status === "done" && !t.void) { up["tourney/cur/void"] = true; up["tourney/cur/champion"] = null; }
    D.update("", up).catch(() => { omVoidT1.done = false; });
  }
  async function tnGrant(no, uid) {
    if (uid && titleInfo(tnTid(no))) await D.update("", { [`atitles/${uid}/${tnTid(no)}`]: B.now() }).catch(() => {}); }
  async function tnJoin() {
    if (!S.uid || S.isMaster) return;
    await tnArchive(S.tourney);
    const lastNo = (S.tourney && S.tourney.no) || 0;
    const r = await D.tx("tourney/cur", cur => {
      const now = B.now();
      if (!cur) cur = { no: lastNo + 1, status: "open", entrants: {}, openedAt: now, max: TN_MAX, fmt: "swiss" };   // 한 번도 없었을 때만 학생이 제1회를 열어요
      if (cur.status !== "open") return;
      cur.entrants = cur.entrants || {};
      if (cur.entrants[S.uid] || Object.keys(cur.entrants).length >= tnMax(cur)) return;
      cur.entrants[S.uid] = now;
      if (Object.keys(cur.entrants).length >= tnMax(cur)) tnBuild(cur, now);   // 최대 인원이 차면 바로 시작
      return cur;
    }).catch(() => ({ committed: false }));
    if (!r || !r.committed) return toast(e("참여할 수 없어요. (이미 시작했거나 자리가 다 찼어요)"), "bad");
    toast(e("토너먼트에 참여했어요! 대진표가 나오면 로비에 알려 줄게요."), "good");
  }
  async function tnLeave() {
    await D.tx("tourney/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open" || !(cur.entrants || {})[S.uid]) return; delete cur.entrants[S.uid]; return cur; }).catch(() => {});
  }
  async function tnReady(key) {
    if (S.active[S.uid]) return toast(e("이미 참여 중인 경기가 있어요."), "bad");
    const lk = key + ":" + ((tnGet(S.tourney, key) || {}).openAt || 0);
    if (!tnReadyLocal[lk]) tnReadyLocal[lk] = Date.now();
    // [수정] 많은 학생이 한꺼번에 눌러서 저장이 밀려도 될 때까지 다시 시도
    for (let k = 0; k < 4; k++) {
      const r = await D.tx("tourney/cur", cur => {
        if (cur === null) return null;
        const x = cur && cur.status === "running" && tnGet(cur, key);
        if (!x || x.w || x.gid || (x.a !== S.uid && x.b !== S.uid) || (x.ready || {})[S.uid]) return;
        x.ready = Object.assign({}, x.ready, { [S.uid]: B.now() });
        return cur;
      }).catch(() => null);
      if (r) break;
      await new Promise(res => setTimeout(res, 300 + Math.random() * 700));
    }
    tnTick();
  }
  let tnBusy = false;
  const TAB_ID = Math.random().toString(36).slice(2, 10);   // 같은 학생이 화면 두 개를 켜도 경기가 두 번 만들어지지 않게
  const tnReadyLocal = {}, tnRetryAt = {};   // 이 화면에서 [경기 시작]을 누른 시각 (기기 시계 차이와 상관없이 3분을 재요)
  // [추가] 두 학생 모두 [경기 시작]을 6분 넘게 안 누른 경기(둘 다 결석 등)는 접속한 누구의 화면에서든 자동으로 넘겨요
  //        → 시드가 높은 학생이 올라가요 (선생님 [승리 처리]로 바꿀 수 있어요)
  const tnSeenOpen = {};
  const TN_AUTO_IDLE = false, TN_WALKOVER = false;   // [변경] 불참패(3분 부전승)도 없앴어요
    // [변경] 둘 다 안 누른 경기는 자동으로 넘기지 않아요 → 선생님 [승리 처리]로만 넘겨요
  async function tnAutoIdle(t) {
    if (!TN_AUTO_IDLE) return;
    const now = B.now(), list = tnIsSwiss(t) ? Object.values(t.sw.m || {}).filter(x => x.r === t.sw.round).map(x => [tnSKey(x.r, x.i), x])
      : t.phase === "playin" && t.pi ? Object.values(t.pi.m || {}).filter(x => x.r === t.pi.round).map(x => [tnPKey(x.r, x.i), x])
      : Object.values(t.m || {}).map(x => [tnKey(x.r, x.i), x]);
    for (const [key, x] of list) {
      if (x.w || !x.a || !x.b || x.gid || Object.keys(x.ready || {}).length) continue;
      const lk = key + ":" + (x.openAt || 0); if (!tnSeenOpen[lk]) tnSeenOpen[lk] = Date.now();
      if (now - (x.openAt || now) < TN_WAIT * 2 || Date.now() - tnSeenOpen[lk] < TN_WAIT * 2) continue;
      let champ = null;
      await D.tx("tourney/cur", cur => {
        if (cur === null) return null;
        const y = tnGet(cur, key); if (!y || y.w || y.gid || Object.keys(y.ready || {}).length) return;
        const sd = cur.seed || {}, w = (sd[y.a] || 99) <= (sd[y.b] || 99) ? y.a : y.b;
        tnRes(cur, key, w, B.now(), "absent2"); champ = cur.status === "done" ? cur.champion : null; return cur;
      }).catch(() => {});
      if (champ) await tnGrant(t.no, champ);
      return;
    }
  }
  async function tnTick() {
    const t = S.tourney;
    if (t && t.status === "running" && S.uid && !tnBusy) await tnAutoIdle(t).catch(() => {});
    if (!t || t.status !== "running" || !S.uid || S.isMaster || tnBusy) return;
    const my = tnMy(t, S.uid); if (!my) return;
    const { key, x } = my, opp = x.a === S.uid ? x.b : x.a, rd = x.ready || {}, now = B.now();
    const lk = key + ":" + (x.openAt || 0);
    if (!rd[S.uid]) {   // 눌렀는데 저장이 안 됐으면 다시 보내요 (3초에 한 번)
      if (tnReadyLocal[lk] && !x.gid && Date.now() - (tnRetryAt[lk] || 0) > 3000) { tnRetryAt[lk] = Date.now(); tnReady(key); }
      return;
    }
    if (!tnReadyLocal[lk]) tnReadyLocal[lk] = Date.now();
    tnBusy = true;
    try {
      if (rd[opp] && !x.gid) {
        // 두 명 다 준비 → 먼저 자리를 잡은 쪽이 경기를 만들어요
        const r = await D.tx("tourney/cur", cur => {
          if (cur === null) return null;
          const y = tnGet(cur, key);
          if (!y || y.w || y.gid) return;
          if (y.cr && y.cr.by !== TAB_ID && B.now() - y.cr.at < 20000) return;
          y.cr = { by: TAB_ID, at: B.now() };
          return cur;
        }).catch(() => ({ committed: false }));
        if (r && r.committed && !S.active[S.uid] && !S.active[opp]) {
          const [bl, wh] = Math.random() < 0.5 ? [x.a, x.b] : [x.b, x.a];
          const gid = await createPvp(bl, wh, "normal", "tourney");
          await D.update("", { [`games/${gid}/tourney`]: { no: t.no, key } });
          await D.tx("tourney/cur", cur => { if (cur === null) return null; const y = tnGet(cur, key); if (!y || y.w) return; y.gid = gid; return cur; }).catch(() => {});
        }
      } else if (TN_WALKOVER && !rd[opp] && now - rd[S.uid] > TN_WAIT && Date.now() - tnReadyLocal[lk] > TN_WAIT) {   // [수정] 이 화면에서도 정말 3분이 지났을 때만
        // 3분 기다려도 상대가 오지 않으면 부전승
        let champ = null;
        await D.tx("tourney/cur", cur => {
          if (cur === null) return null;
          const y = tnGet(cur, key);
          if (!y || y.w || y.gid || (y.ready || {})[opp]) return;
          tnRes(cur, key, S.uid, B.now(), "walkover");
          champ = cur.status === "done" ? cur.champion : null;
          return cur;
        }).catch(() => {});
        if (champ) await tnGrant(t.no, champ);
        toast(e("상대가 오지 않아 부전승으로 올라갔어요."), "good");
      } else if (S.view === "student") render();   // 남은 시간 표시
    } finally { tnBusy = false; }
  }
  setInterval(() => { tnTick().catch(() => {}); }, 4000);
  async function tnReport(g, result) {
    const tk = g && g.tourney; if (!tk) return;
    let champ = null;
    await D.tx("tourney/cur", cur => {
      if (cur === null) return null;
      if (!cur || cur.no !== tk.no) return;
      const y = tnGet(cur, tk.key);
      if (!y || y.w || (y.gid && y.gid !== g.id) || (y.gd || {})[g.id]) return;   // 같은 판 결과가 두 번 들어와도 한 번만
      y.gd = Object.assign({}, y.gd, { [g.id]: 1 });
      const w = result && result.winner;
      if (!w || (w !== y.a && w !== y.b)) { delete y.gid; delete y.cr; y.ready = {}; return cur; }   // 무승부면 다시 경기
      tnGameWin(cur, tk.key, w, B.now());
      champ = cur.status === "done" ? cur.champion : null;
      return cur;
    }).catch(() => {});
    if (champ) await tnGrant(tk.no, champ);
  }
  // 선생님 조작
  async function tnTeacher(act, arg) {
    const t = S.tourney;
    if (act === "host") {
      // [추가] 선생님이 직접 토너먼트 개최
      const box = $("#tn-admin"); if (!box) return;
      const no = Math.floor(Number(box.querySelector("#tnh-no").value));
      const max = Math.floor(Number(box.querySelector("#tnh-max").value));
      const pick = (box.querySelector('[name="tnh-mode"]:checked') || {}).value === "pick";
      const fmt = (box.querySelector('[name="tnh-fmt"]:checked') || {}).value === "single" ? "single" : "swiss";
      const bsz = (box.querySelector("#tnh-bsz") || {}).value || "auto";
      const picks = pick ? [...box.querySelectorAll("[data-tnh-pick]:checked")].map(c => c.dataset.tnhPick) : [];
      if (!(no >= 1 && no <= 999)) return toast(e("회차를 1 이상 숫자로 적어 주세요."), "bad");
      if (!pick && !(max >= 2 && max <= TN_CAP)) return toast(e("최대 인원은 2~{0}명으로 정해 주세요.", TN_CAP), "bad");
      if (pick && (picks.length < 2 || picks.length > TN_CAP)) return toast(e("참가할 학생을 2~{0}명 골라 주세요.", TN_CAP), "bad");
      if (t && (t.status === "open" || t.status === "running")) return toast(e("지금 진행 중인 토너먼트가 있어요. 먼저 끝내거나 취소해 주세요."), "bad");
      const fmtTxt = fmt === "swiss" ? e("스위스 + 본선") : e("단판 토너먼트");
      const ok = await confirmBox(e("토너먼트 개최"), esc(pick ? e("제{0}회 {1} 토너먼트({2})를 고른 학생 {3}명으로 바로 시작할까요?", no, tnG(), fmtTxt, picks.length) : e("제{0}회 {1} 토너먼트({2}) 신청을 열까요? (최대 {3}명)", no, tnG(), fmtTxt, max)) + (tnChamp() ? `<br><small>${esc(e("지금 챔피언 테두리는 새 대회가 열리면 사라져요."))}</small>` : ""), e("개최하기"));
      if (!ok) return;
      await tnArchive(t);
      const now = B.now();
      let cur = { no, status: "open", entrants: {}, openedAt: now, max: pick ? Math.max(2, picks.length) : max, host: "teacher", fmt, bsz, prev: champPrevOf(t) };
      if (pick) { picks.forEach((u, k) => { cur.entrants[u] = now + k; }); cur = tnBuild(cur, now); }
      await D.update("", { "tourney/cur": cur });
      toast(pick ? e("토너먼트를 시작했어요! 학생 로비에 대진이 나와요.") : e("토너먼트 신청을 열었어요. 학생 로비에 참여 버튼이 나와요."), "good");
    } else if (act === "start") {
      const r = await D.tx("tourney/cur", cur => { if (cur === null) return null; if (!cur || cur.status !== "open" || Object.keys(cur.entrants || {}).length < 2) return; return tnBuild(cur, B.now()); }).catch(() => ({ committed: false }));
      if (!r || !r.committed) return toast(e("참여한 학생이 2명 이상이어야 시작할 수 있어요."), "bad");
      toast(e("토너먼트를 시작했어요!"), "good");
    } else if (act === "cancel") {
      if (!(await confirmBox(e("토너먼트 취소"), esc(e("지금 토너먼트를 없앨까요? 대진표와 참여 명단이 모두 지워져요.")), e("취소하기"), true))) return;
      await D.update("", { "tourney/cur": t ? { no: t.no, status: "cancelled", cancelledAt: B.now() } : null });
    } else if (act === "force") {
      const [key, uid] = String(arg).split("|");
      if (!(await confirmBox(e("승리 처리"), esc(e("{0} 학생을 이 경기의 승자로 올릴까요?", nameOf(uid))) + (key[0] === "r" && (t && t.bo) > 1 ? `<br><small>${esc(e("3판 2선승 경기 전체를 이긴 것으로 처리해요."))}</small>` : ""), e("승리 처리")))) return;
      let champ = null;
      await D.tx("tourney/cur", cur => { if (cur === null) return null; const y = tnGet(cur, key); if (!y || y.w || (uid !== y.a && uid !== y.b)) return; tnRes(cur, key, uid, B.now(), "teacher"); champ = cur.status === "done" ? cur.champion : null; return cur; }).catch(() => {});
      if (champ) await tnGrant(S.tourney.no, champ);
    } else if (act === "shuffle") {
      // [추가] 대진표 섞기: 아직 시작 안 한 경기들의 짝을 무작위로 다시 지어요
      if (!(await confirmBox(e("대진표 섞기"), esc(e("아직 시작하지 않은 경기들의 짝을 무작위로 다시 지을까요?")) + `<br><small>${esc(e("스위스는 같은 전적끼리, 이미 만난 친구와는 다시 안 만나게 섞어요. 이미 [경기 시작]을 누른 학생도 다시 눌러야 해요. 경기 중이거나 끝난 경기는 그대로예요."))}</small>`, e("섞기")))) return;
      let out = null;
      await D.tx("tourney/cur", cur => { if (cur === null) return null; out = tnShuffle(cur, B.now()); return out.n ? cur : undefined; }).catch(() => {});
      if (!out || !out.n) return toast(out && out.why ? out.why : e("섞을 수 있는 경기가 없어요."), "bad");
      toast(e("경기 {0}개의 짝을 새로 지었어요!", out.n), "good");
    } else if (act === "bracket") tnOpenBracket();
  }
  function tnShuffleArr(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function tnShuffle(t, now) {
    if (!t || t.status !== "running") return { n: 0, why: e("진행 중인 토너먼트가 없어요.") };
    const free = x => x && x.a && x.b && !x.w && !x.gid;
    const reset = (x, a, b) => { x.a = a; x.b = b; x.ready = {}; delete x.cr; delete x.sc; delete x.gd; x.openAt = now; };
    if (tnIsSwiss(t) || (t.phase === "playin" && t.pi)) {
      const sw = tnIsSwiss(t), ms = sw ? Object.values(t.sw.m || {}).filter(x => x.r === t.sw.round && free(x)) : Object.values(t.pi.m || {}).filter(x => x.r === t.pi.round && free(x));
      if (ms.length < 2) return { n: 0, why: e("이번 라운드에 아직 시작 안 한 경기가 2개 이상 있어야 섞을 수 있어요.") };
      const players = tnShuffleArr(ms.flatMap(x => [x.a, x.b]));
      const pairs = sw ? tnSwMatch(players, t.sw.rec) : players.reduce((a, u, k) => (k % 2 ? a[a.length - 1].push(u) : a.push([u]), a), []);
      ms.sort((a, b) => a.i - b.i).forEach((x, k) => { const [a, b] = pairs[k]; reset(x, a, b); if (sw) x.pool = `${t.sw.rec[a].w}-${t.sw.rec[a].l}`; });
      return { n: ms.length };
    }
    // 본선: 아직 한 경기도 안 했을 때만 대진표 전체를 무작위로 다시 짜요
    const played = Object.values(t.m || {}).some(x => (x.w && x.how !== "bye") || x.gid || Object.keys(x.ready || {}).length);
    if (played) return { n: 0, why: e("본선은 경기가 시작되기 전에만 섞을 수 있어요.") };
    const list = tnShuffleArr((t.sw && t.sw.qual ? t.sw.qual : Object.keys(t.entrants || {})).slice());
    tnBracket(t, list, now, t.bo || 1);
    return { n: Object.values(t.m).filter(x => x.r === 0 && x.a && x.b).length || 1 };
  }
  function tnMatchHtml(t, x, opt = {}) {
    const sw = x.pool != null, key = sw ? tnSKey(x.r, x.i) : x.pin ? tnPKey(x.r, x.i) : tnKey(x.r, x.i), seed = t.seed || {};
    const bo = sw || x.pin ? 1 : (t.bo || 1), sc = x.sc || {};
    const row = u => {
      const cls = x.w && u ? (x.w === u ? " win" : " lose") : (u ? "" : " empty");
      const nm = u ? nameOf(u) : (x.r === 0 && !sw ? e("부전승 자리") : e("승자 대기"));
      const badge = u ? (seed[u] ? seed[u] : esc(String(nm).slice(0, 1))) : "?";
      const force = S.isMaster && !x.w && x.a && x.b && u ? `<button type="button" class="tn-mini" data-force="${esc(key)}|${esc(u)}">${esc(e("승리 처리"))}</button>` : "";
      const tag = u && x.w === u ? `<span class="tn-w">${esc(x.how === "bye" ? e("부전승") : x.how === "walkover" ? e("불참승") : x.how === "teacher" ? e("선생님") : x.how === "absent2" ? e("둘 다 불참") : e("승"))}</span>` : (u && x.w ? `<span class="tn-l">${esc(e("패"))}</span>` : "");
      const score = bo > 1 && u && x.sc ? `<span class="tn-sc">${sc[u] || 0}</span>` : "";
      return `<div class="tn-p${cls}"><span class="tn-seed${seed[u] ? "" : " ini"}">${badge}</span><span class="tn-nm">${esc(nm)}</span>${score}${tag}${force}</div>`;
    };
    const games = bo > 1 ? Object.values(sc).reduce((a, v) => a + v, 0) : 0;
    const state = x.w ? e("경기 끝") : x.gid ? (bo > 1 ? e("{0}번째 판 중", games + 1) : e("경기 중")) : x.a && x.b ? (bo > 1 && games ? e("{0}번째 판 대기", games + 1) : e("경기 대기")) : e("상대 기다리는 중");
    const live = x.gid && !x.w ? `<button type="button" class="tn-mini watch" data-watch="${esc(x.gid)}">👀 ${esc(e("관전"))}</button>` : "";
    const mine = x.a === S.uid || x.b === S.uid;
    const label = opt.label || (bo > 1 ? e("{0}경기 · 3판 2선승", x.i + 1) : e("{0}경기", x.i + 1));
    if (sw && !x.b) return `<div class="tn-m done bye${mine ? " mine" : ""}"><div class="tn-mh"><span>${esc(label)}</span><span class="tn-st">${esc(e("부전승"))}</span></div>${row(x.a)}</div>`;
    return `<div class="tn-m${mine ? " mine" : ""}${x.gid && !x.w ? " live" : ""}${x.w ? " done" : ""}">
      <div class="tn-mh"><span>${esc(label)}</span><span class="tn-st">${x.gid && !x.w ? "● " : ""}${esc(state)}</span></div>
      ${row(x.a)}<div class="tn-vsl">VS</div>${row(x.b)}${live}</div>`;
  }
  // [추가] 스위스 스테이지 화면: 라운드마다 같은 전적끼리 모인 조 + 오른쪽에 진출/탈락
  function tnSwissHtml(t) {
    const sw = t.sw, W = sw.W, rec = sw.rec, all = Object.values(sw.m || {}), cols = [];
    for (let r = 1; r <= (sw.round || 0); r++) {
      const ms = all.filter(x => x.r === r);
      const pools = [...new Set(ms.map(x => x.pool))].sort((a, b) => { const [aw, al] = a.split("-").map(Number), [bw, bl] = b.split("-").map(Number); return (bw - aw) || (al - bl); });
      cols.push(`<div class="tn-col sw"><h4><b>${esc(e("{0}라운드", r))}</b><small>${esc(e("{0}경기", ms.filter(x => x.b).length))}</small></h4><div class="tn-sw-body">${pools.map(pl => {
        const [pw, plo] = pl.split("-").map(Number), hot = pw === W - 1 || plo === W - 1;
        return `<div class="tn-pool${hot ? " hot" : ""}"><div class="tn-pool-h">${esc(e("{0}승 {1}패", pw, plo))}${pw === W - 1 && plo === W - 1 ? ` · ${esc(e("진출 결정전"))}` : pw === W - 1 ? ` · ${esc(e("이기면 진출"))}` : plo === W - 1 ? ` · ${esc(e("지면 탈락"))}` : ""}</div>${ms.filter(x => x.pool === pl).sort((a, b) => a.i - b.i).map(x => tnMatchHtml(t, x, { label: x.b ? e("{0}경기", x.i + 1) : e("쉬는 차례") })).join("")}</div>`;
      }).join("")}</div></div>`);
    }
    if (t.pi) {   // [추가] 본선 진출전
      const pm = Object.values(t.pi.m || {});
      for (let r = 1; r <= (t.pi.round || 0); r++) {
        const ms = pm.filter(x => x.r === r).sort((a, b) => a.i - b.i), byes = ((t.pi.byes || {})[r] || []);
        cols.push(`<div class="tn-col sw pin"><h4><b>${esc(e("{0}강 진출전", sw.B))}${t.pi.round > 1 ? " " + esc(e("{0}라운드", r)) : ""}</b><small>${esc(e("남은 본선 자리 {0}개", t.pi.k))}</small></h4><div class="tn-sw-body"><div class="tn-pool hot"><div class="tn-pool-h">${esc(e("{0}승 {1}패끼리 · 이기면 본선!", W, ms[0] ? sw.rec[ms[0].a].l : W - 1))}</div>${ms.map(x => tnMatchHtml(t, x, { label: e("진출전 {0}경기", x.i + 1) })).join("")}${byes.map(u => `<div class="tn-m done bye${u === S.uid ? " mine" : ""}"><div class="tn-mh"><span>${esc(e("스위스 순위가 높아서"))}</span><span class="tn-st">${esc(e("부전승"))}</span></div><div class="tn-p win"><span class="tn-seed ini">${esc(String(nameOf(u)).slice(0, 1))}</span><span class="tn-nm">${esc(nameOf(u))}</span><span class="tn-w">${esc(e("통과"))}</span></div></div>`).join("")}</div></div></div>`);
      }
    }
    const rank = tnSwRank(t);
    const adv = rank.filter(u => rec[u].w >= W), out = rank.filter(u => rec[u].l >= W && rec[u].w < W), act = rank.filter(u => rec[u].w < W && rec[u].l < W);
    const qual = sw.qual || [];
    const li = (u, cls) => `<li class="${cls}${u === S.uid ? " me" : ""}"><span class="tn-nm">${esc(nameOf(u))}</span><b>${rec[u].w}-${rec[u].l}</b>${sw.done && qual.includes(u) ? `<i>${esc(e("본선"))}</i>` : ""}</li>`;
    cols.push(`<div class="tn-col sw-st"><h4><b>${esc(e("전적"))}</b><small>${esc(e("{0}승 진출 · {0}패 탈락", W))}</small></h4><div class="tn-sw-body">
      <div class="tn-st-h adv">✅ ${esc(e("진출 {0}명", adv.length))}</div><ul class="tn-st-l">${adv.map(u => li(u, "adv")).join("") || `<li class="none">-</li>`}</ul>
      ${act.length ? `<div class="tn-st-h">⚔️ ${esc(e("진행 중 {0}명", act.length))}</div><ul class="tn-st-l">${act.map(u => li(u, "")).join("")}</ul>` : ""}
      <div class="tn-st-h out">❌ ${esc(e("탈락 {0}명", out.length))}</div><ul class="tn-st-l">${out.map(u => li(u, "out")).join("") || `<li class="none">-</li>`}</ul>
      ${t.pi ? `<p class="tn-st-note">${esc(e("{0}승 진출자가 본선 자리보다 많아서, 패가 적은 학생 {1}명은 바로 본선, 같은 전적끼리 진출전으로 남은 {2}자리를 정해요.", W, (t.pi.sure || []).length, t.pi.k))}</p>` : sw.done ? `<p class="tn-st-note">${esc(e("본선 {0}강: 진출 순 → 동점이면 만난 상대들의 승수 합이 높은 순", sw.B))}</p>` : ""}</div></div>`);
    return `<div class="tn-bracket"><div class="tn-grid tn-sw-grid">${cols.join("")}</div></div>`;
  }
  function tnBracketHtml(t) {
    const all = Object.values(t.m), cols = [];
    const rowH = Math.max(1, t.size / 2) * 122;
    for (let r = 0; r < t.nr; r++) {
      const ms = all.filter(x => x.r === r).sort((a, b) => a.i - b.i), pairs = [];
      if (ms.length === 1) pairs.push(`<div class="tn-pair solo"><div class="tn-slot">${tnMatchHtml(t, ms[0])}</div></div>`);
      else for (let k = 0; k < ms.length; k += 2) pairs.push(`<div class="tn-pair"><div class="tn-slot">${tnMatchHtml(t, ms[k])}</div><div class="tn-slot">${tnMatchHtml(t, ms[k + 1])}</div></div>`);
      cols.push(`<div class="tn-col${r === 0 ? " first" : ""}${r === t.nr - 1 ? " last" : ""}"><h4><b>${esc(tnRoundName(t, r))}</b><small>${esc((t.bo || 1) > 1 ? e("{0}경기 · 3판 2선승", ms.length) : e("{0}경기", ms.length))}</small></h4><div class="tn-col-body">${pairs.join("")}</div></div>`);
    }
    const champ = t.champion ? `<span class="tn-crown">👑</span><b>${esc(nameOf(t.champion))}</b>` : `<span class="tn-crown">🏆</span><b>CHAMPION</b>`;
    cols.push(`<div class="tn-col champ"><h4><b>${esc(e("우승"))}</b><small>${t.champion ? esc(e("결정!")) : esc(e("누가 될까요?"))}</small></h4><div class="tn-col-body"><div class="tn-pair solo"><div class="tn-slot"><div class="tn-cbox${t.champion ? " on" : ""}">${champ}</div></div></div></div></div>`);
    return `<div class="tn-bracket"><div class="tn-grid" style="min-height:${rowH}px">${cols.join("")}</div></div>`;
  }
  let tnTab = "";
  function tnOpenBracket(tab) {
    const t = S.tourney;
    if (!t || (!t.m && !t.sw)) return toast(e("아직 대진표가 없어요. 토너먼트가 시작되면 나와요."), "bad");
    const hasSw = !!t.sw, hasBr = !!t.m;
    const cur = tab || (hasSw && (!hasBr || t.phase === "playin" || tnTab === "swiss") ? "swiss" : "bracket");
    tnTab = cur;
    const d = t.startedAt ? new Date(t.startedAt) : null;
    const dt = d ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}` : "";
    const nMatch = (hasBr ? Object.values(t.m) : []).concat(hasSw ? Object.values(t.sw.m || {}).filter(x => x.b) : []).concat(t.pi ? Object.values(t.pi.m || {}) : []);
    const done = nMatch.filter(x => x.w).length;
    const fmtTxt = hasSw ? e("스위스 {0}승 진출 → 본선 단판", t.sw.W) : (t.bo || 1) > 1 ? e("3판 2선승") : e("단판 승부");
    const tabs = hasSw ? `<div class="tn-tabs"><button type="button" class="${cur === "swiss" ? "on" : ""}" data-tntab="swiss">${esc(e("스위스 스테이지"))}${t.phase === "swiss" ? ` · ${esc(e("{0}라운드", t.sw.round))}` : t.phase === "playin" ? ` · ${esc(e("진출전"))}` : " ✔"}</button><button type="button" class="${cur === "bracket" ? "on" : ""}" data-tntab="bracket"${hasBr ? "" : " disabled"}>${esc(hasBr ? e("본선 {0}강", t.size) : e("본선 (스위스가 끝나면 열려요)"))}</button></div>` : "";
    const m = modal(`<div class="tn-hero">
        <div class="tn-logo">🏆</div>
        <div class="tn-title">${esc(e("제{0}회 {1} 토너먼트", t.no, tnG()))}</div>
        <div class="tn-band">${esc(cur === "swiss" ? e("스위스 스테이지") : hasSw ? e("본선 토너먼트") : e("토너먼트 대진표"))}</div>
        <div class="tn-meta"><span>${esc(e("{0}명 참가", Object.keys(t.entrants || {}).length))}</span><span>${dt ? esc(e("{0} 시작", dt)) : ""}</span></div>
      </div>${tabs}
      ${cur === "swiss" ? tnSwissHtml(t) : tnBracketHtml(t)}
      <div class="tn-info">
        <div><i>🎯</i><small>${esc(e("경기 방식"))}</small><b>${esc(fmtTxt)}${game() === "alkkagi" ? `<br>${esc(e("아이템전 · 돌 5개"))}` : game() === "omok" ? `<br>${esc(e("오목 아이템전"))}` : game() === "baseball" ? `<br>${esc(e("3회 경기 · 동점이면 다시"))}` : ""}</b></div>
        <div><i>🤝</i><small>${esc(e("시작"))}</small><b>${esc(e("둘 다 준비하면 시작"))}</b></div>
        <div><i>📊</i><small>${esc(e("진행"))}</small><b>${esc(e("{0} / {1}경기", done, nMatch.length))}</b></div>
        <div><i>👑</i><small>${esc(tnTitleName(t.no) ? e("우승 칭호") : e("우승 보상"))}</small><b>${esc(tnTitleName(t.no) || e("챔피언 테두리"))}</b></div>
      </div>
      <p class="tn-hint">${esc(e("내 경기는 금색 테두리로 보여요. 진행 중인 경기는 👀 관전할 수 있어요."))}</p>
      <div class="foot"><button class="btn" data-close>${esc(e("닫기"))}</button></div>`);
    m.el.querySelector(".modal").classList.add("tn-modal");
    m.el.addEventListener("click", ev => {
      const tb = ev.target.closest("[data-tntab]"); if (tb && !tb.disabled) { m.close(); tnOpenBracket(tb.dataset.tntab); return; }
      const w = ev.target.closest("[data-watch]"); if (w) { m.close(); openGame(w.dataset.watch, { spectate: true }); return; }
      const f = ev.target.closest("[data-force]"); if (f) { m.close(); tnTeacher("force", f.dataset.force); }
    });
  }
  function tnCardHtml() {
    const t = S.tourney, me = S.uid;
    const head = (no, sub) => `<div class="tn-head"><b>🏆 ${esc(e("제{0}회 {1} 토너먼트", no, tnG()))}</b><span>${sub}</span></div>`;
    const fmtLine = t2 => t2 && t2.fmt === "single" ? e("단판 토너먼트") : e("스위스 + 본선");
    if (!t) {
      return `<div class="tn-box">${head(1, esc(e("최대 {0}명 · 랭크 점수와 상관없어요", TN_MAX)))}
        <div class="tn-act"><button type="button" class="btn primary" data-tn="join">${esc(e("제{0}회 토너먼트 참여", 1))}</button></div></div>`;
    }
    if (t.status === "done" || t.status === "cancelled") {
      const champ = t.status === "done" && t.champion;
      return `<div class="tn-box${champ ? " champ" : ""}">${head(t.no, champ ? esc(e("대회 끝")) : esc(e("취소된 대회")))}
        ${champ ? `<p class="tn-sub tn-champ-line">👑 ${esc(e("챔피언"))} ${nameTag(t.champion)}${champ === me ? ` <b>${esc(e("축하해요! 다음 대회가 열리기 전까지 챔피언 테두리가 붙어요."))}</b>` : ""}</p>` : ""}
        <p class="tn-sub">${esc(e("다음 대회는 선생님이 열어 주시면 여기에 참여 버튼이 나와요."))}</p>
        ${t.m || t.sw ? `<div class="tn-act"><button type="button" class="btn" data-tn="bracket">${esc(e("지난 대진표"))}</button></div>` : ""}</div>`;
    }
    if (t.status === "open") {
      const ent = Object.keys(t.entrants || {}), inn = !!(t.entrants || {})[me];
      return `<div class="tn-box">${head(t.no, esc(e("신청 {0} / {1}명 · {2}", ent.length, tnMax(t), fmtLine(t))))}
        <div class="tn-ent">${ent.map(u => `<span class="tn-chip${u === me ? " me" : ""}">${esc(nameOf(u))}</span>`).join("") || `<span class="muted">${esc(e("아직 신청한 친구가 없어요"))}</span>`}</div>
        <div class="tn-act">${inn ? `<button type="button" class="btn" data-tn="leave">${esc(e("참여 취소"))}</button>` : `<button type="button" class="btn primary" data-tn="join"${ent.length >= tnMax(t) ? " disabled" : ""}>${esc(e("제{0}회 토너먼트 참여", t.no))}</button>`}</div>
        <p class="tn-sub">${esc(e("{0}명이 모이면 바로 시작해요. 그 전에 선생님이 시작할 수도 있어요.", tnMax(t)))}</p></div>`;
    }
    const swiss = tnIsSwiss(t), rec = swiss ? t.sw.rec[me] : null, W = swiss ? t.sw.W : 0;
    let st = "";
    if ((t.entrants || {})[me] == null) st = `<p class="tn-sub">${esc(e("이번 대회에는 참여하지 않았어요. 대진표에서 친구들 경기를 볼 수 있어요."))}</p>`;
    else {
      const my = tnMy(t, me), cur = my && my.x;
      const recLine = rec ? `<div class="tn-rec"><b>${esc(e("내 전적"))}</b> <span class="w">${rec.w}${esc(e("승"))}</span> <span class="l">${rec.l}${esc(e("패"))}</span> <small>${esc(e("{0}승 진출 · {0}패 탈락", W))}</small></div>` : "";
      const pin = t.phase === "playin" && t.pi, sr = t.sw && t.sw.rec[me];
      const swLine = sr ? `<div class="tn-rec"><b>${esc(e("스위스 전적"))}</b> <span class="w">${sr.w}${esc(e("승"))}</span> <span class="l">${sr.l}${esc(e("패"))}</span></div>` : "";
      if (pin && (t.pi.sure || []).includes(me)) st = swLine + `<p class="tn-sub tn-good">🎉 ${esc(e("본선 {0}강 진출 확정! 진출전이 끝나면 본선이 열려요.", t.sw.B))}</p>`;
      else if (pin && !cur && Object.values(t.pi.m || {}).some(m => m.w && m.w !== me && (m.a === me || m.b === me))) st = swLine + `<p class="tn-sub">${esc(e("진출전에서 아쉽게 졌어요. 본선 진출은 못 했지만 잘 싸웠어요!"))}</p>`;
      else if (pin && !cur && (t.pi.next || []).includes(me)) st = swLine + `<p class="tn-sub tn-good">${esc(e("진출전 통과! 다른 진출전이 끝나길 기다리는 중이에요."))}</p>`;
      else if (pin && !cur && (t.pi.pool || []).includes(me)) st = swLine + `<p class="tn-sub">${esc(e("진출전 상대를 기다리는 중이에요."))}</p>`;
      else if (pin && !cur) st = swLine + `<p class="tn-sub">${esc(e("아쉽게 본선 진출을 못 했어요. 다음 대회를 노려 봐요!"))}</p>`;
      else if (swiss && rec && rec.w >= W) st = recLine + `<p class="tn-sub tn-good">🎉 ${esc(e("{0}승! 본선 진출 확정이에요. 다른 친구들의 스위스가 끝나면 본선이 열려요.", W))}</p>`;
      else if (swiss && rec && rec.l >= W) st = recLine + `<p class="tn-sub">${esc(e("{0}패로 스위스에서 탈락했어요. 다음 대회를 노려 봐요!", W))}</p>`;
      else if (!cur && swiss) {
        const bye = Object.values(t.sw.m || {}).find(x => x.r === t.sw.round && x.a === me && !x.b);
        st = recLine + `<p class="tn-sub">${esc(bye ? e("이번 라운드는 부전승(1승)이에요. 다음 라운드를 기다려요.") : e("{0}라운드 — 다른 친구들의 경기가 끝나길 기다리는 중이에요", t.sw.round))}</p>`;
      } else if (!cur && !swiss && Object.values(t.m || {}).some(x => !x.w && (x.a === me || x.b === me))) {
        // [수정] 부전승·먼저 이긴 학생: 다음 상대가 정해지길 기다리는 중 (탈락으로 잘못 보이던 문제)
        const wx = Object.values(t.m || {}).find(x => !x.w && (x.a === me || x.b === me));
        st = `<p class="tn-sub tn-good">${esc(e("{0} 진출! 상대가 정해지길 기다리는 중이에요", tnRoundName(t, wx.r)))}</p>`;
      } else if (!cur) {
        const inQual = !t.sw || (t.sw.qual || []).includes(me);
        st = `<p class="tn-sub">${esc(inQual ? e("아쉽게 탈락했어요. 다음 대회를 노려 봐요!") : e("아쉽게 본선 진출을 못 했어요. 다음 대회를 노려 봐요!"))}</p>`;
        if (!inQual && t.sw) st = `<div class="tn-rec"><b>${esc(e("스위스 전적"))}</b> <span class="w">${t.sw.rec[me].w}${esc(e("승"))}</span> <span class="l">${t.sw.rec[me].l}${esc(e("패"))}</span></div>` + st;
      } else {
        const opp = cur.a === me ? cur.b : cur.a, rd = cur.ready || {}, key = my.key;
        const bo = swiss ? 1 : (t.bo || 1), sc = cur.sc || {};
        const rname = swiss ? e("스위스 {0}라운드", t.sw.round) : pin ? e("{0}강 진출전", t.sw.B) : tnRoundName(t, cur.r);
        const extra = pin ? e("이기면 본선 진출!") : swiss ? (rec.w === W - 1 && rec.l === W - 1 ? e("진출 결정전!") : rec.w === W - 1 ? e("이기면 본선 진출!") : rec.l === W - 1 ? e("지면 탈락…") : "") : bo > 1 ? e("3판 2선승 · {0} : {1}", sc[me] || 0, sc[opp] || 0) : "";
        const vs = (pin ? swLine : recLine) + `<div class="tn-vs"><b>${esc(rname)}</b> ${nameTag(me)} <span>vs</span> ${nameTag(opp)}${extra ? ` <em>${esc(extra)}</em>` : ""}</div>`;
        if (cur.gid) st = vs + `<p class="tn-sub">${esc(e("경기가 열렸어요!"))}</p>`;
        else if (rd[me]) {
          st = vs + `<p class="tn-sub">${rd[opp] ? esc(e("경기를 여는 중…")) : esc(e("✅ 준비 완료! 상대가 [경기 시작]을 누르면 바로 열려요."))}</p>`;
        } else {
          const nth = bo > 1 ? Object.values(sc).reduce((a, v) => a + v, 0) + 1 : 0;
          st = vs + `<div class="tn-act"><button type="button" class="btn primary" data-tn="ready" data-key="${esc(key)}">${esc(nth > 1 ? e("{0}번째 판 시작", nth) : e("경기 시작"))}</button></div><p class="tn-sub">${esc(e("둘 다 [경기 시작]을 누르면 경기가 열려요."))}</p>`;
        }
      }
    }
    const phase = swiss ? e("스위스 {0}라운드", t.sw.round) : t.phase === "playin" ? e("{0}강 진출전", t.sw.B) : t.sw ? e("본선 진행 중") : e("진행 중");
    return `<div class="tn-box running">${head(t.no, esc(e("{0}명 참가 · {1}", Object.keys(t.entrants || {}).length, phase)))}${st}
      <div class="tn-act"><button type="button" class="btn" data-tn="bracket">${esc(e("대진표 보기"))}</button></div></div>`;
  }
  function tnBindCard(root) {
    (root || document).querySelectorAll("[data-tn]").forEach(b => b.onclick = () => {
      const a = b.dataset.tn;
      if (a === "join") tnJoin(); else if (a === "leave") tnLeave(); else if (a === "ready") tnReady(b.dataset.key); else if (a === "bracket") tnOpenBracket();
    });
  }
  function tnHostForm(t) {
    const nextNo = t ? (t.status === "cancelled" ? t.no : t.no + 1) : 1;
    const studs = Object.entries(S.users || {}).filter(([u, d]) => d && d.role !== "teacher").sort((a, b) => String(a[1].loginId || "").localeCompare(String(b[1].loginId || ""), "ko", { numeric: true }));
    return `<div class="tnh">
      <div class="tnh-row"><label>${esc(e("회차"))}<span class="tnh-in">${esc(e("제"))} <input id="tnh-no" type="number" min="1" max="999" value="${nextNo}"> ${esc(e("회"))}</span></label>
        <label>${esc(e("최대 인원"))}<span class="tnh-in"><input id="tnh-max" type="number" min="2" max="${TN_CAP}" value="${TN_MAX}"> ${esc(e("명"))}</span></label></div>
      <div class="tnh-mode tnh-fmt">
        <label><input type="radio" name="tnh-fmt" value="swiss" checked> <b>${esc(e("스위스 + 본선 (롤드컵 방식)"))}</b><small>${esc(e("같은 전적끼리 단판 → 16명 이상은 3승 진출·3패 탈락 후 8강, 8~15명은 2승 진출·2패 탈락 후 4강. 진출자가 많으면 같은 전적끼리 진출전을 하고, 본선도 단판이에요."))}</small>
          <span class="tnh-bsz">${esc(e("본선"))} <select id="tnh-bsz"><option value="auto">${esc(e("인원에 맞춰 자동"))}</option><option value="8">${esc(e("8강 (3승 진출)"))}</option><option value="4">${esc(e("4강 (2승 진출)"))}</option></select></span></label>
        <label><input type="radio" name="tnh-fmt" value="single"> <b>${esc(e("단판 토너먼트"))}</b><small>${esc(e("처음부터 한 판 승부 싱글 엘리미네이션이에요. 빨리 끝나요."))}</small></label>
      </div>
      <div class="tnh-mode">
        <label><input type="radio" name="tnh-mode" value="apply" checked> <b>${esc(e("학생 신청 받기"))}</b><small>${esc(e("로비에 참여 버튼이 나와요. 최대 인원이 차면 자동으로 시작하고, 그 전에 [토너먼트 시작]도 할 수 있어요."))}</small></label>
        <label><input type="radio" name="tnh-mode" value="pick"> <b>${esc(e("선생님이 직접 고르기"))}</b><small>${esc(e("아래에서 고른 학생으로 바로 대진표를 짜요."))}</small></label>
      </div>
      <div class="tnh-picks"><div class="tnh-ph"><span>${esc(e("참가 학생 고르기"))} <b id="tnh-cnt">0</b>${esc(e("명"))}</span><button type="button" class="btn sm" data-tnh-all>${esc(e("전체 선택"))}</button></div>
        <div class="tnh-list">${studs.map(([u, d]) => `<label class="tnh-st"><input type="checkbox" data-tnh-pick="${esc(u)}"> ${esc(d.name || d.loginId || "")}</label>`).join("") || `<span class="muted">${esc(e("학생이 없어요"))}</span>`}</div></div>
      <div class="foot"><button class="btn primary" data-tna="host">🏆 ${esc(e("토너먼트 개최"))}</button>${t && (t.m || t.sw) ? `<button class="btn" data-tna="bracket">${esc(e("지난 대진표"))}</button>` : ""}</div>
    </div>`;
  }
  function tnAdminInner() {
    const t = S.tourney;
    if (!t || t.status === "done" || t.status === "cancelled") {
      const last = t && t.status === "done" && t.champion ? `<p class="tnh-last">👑 ${esc(e("제{0}회 챔피언", t.no))} ${nameTag(t.champion)} <small class="muted">${esc(e("(새 대회를 열면 챔피언 테두리가 사라져요)"))}</small></p>` : t && t.status === "cancelled" ? `<p class="muted" style="margin-top:0">${esc(e("제{0}회는 취소됐어요.", t.no))}</p>` : "";
      return last + tnHostForm(t);
    }
    if (t.status === "open") {
      const ent = Object.keys(t.entrants || {});
      return `<p style="margin-top:0"><b>${esc(e("제{0}회 신청 중", t.no))}</b> · ${ent.length} / ${tnMax(t)}${esc(e("명"))}</p>
        <div class="tn-ent">${ent.map(u => `<span class="tn-chip">${esc(nameOf(u))}</span>`).join("") || `<span class="muted">${esc(e("아직 신청한 학생이 없어요"))}</span>`}</div>
        <p class="muted" style="font-size:.86em">${esc(e("{0}명이 차면 자동으로 시작해요. 그 전에 [토너먼트 시작]을 누르면 지금 인원으로 대진표를 짜요.", tnMax(t)))}</p>
        <div class="foot"><button class="btn primary" data-tna="start"${ent.length < 2 ? " disabled" : ""}>${esc(e("토너먼트 시작"))}</button><button class="btn danger" data-tna="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
    }
    if (tnIsSwiss(t)) {
      const rec = t.sw.rec, W = t.sw.W, us = Object.keys(rec), cur = Object.values(t.sw.m || {}).filter(x => x.r === t.sw.round && x.b);
      return `<p style="margin-top:0"><b>${esc(e("제{0}회 스위스 {1}라운드", t.no, t.sw.round))}</b> · ${esc(e("{0}명 참가 · 이번 라운드 {1}/{2}경기 끝남", us.length, cur.filter(x => x.w).length, cur.length))}</p>
        <p class="muted" style="font-size:.86em">${esc(e("진출 {0}명 · 탈락 {1}명 · 진행 중 {2}명 ({3}승 진출 · {3}패 탈락 → 본선 {4}강)", us.filter(u => rec[u].w >= W).length, us.filter(u => rec[u].l >= W && rec[u].w < W).length, us.filter(u => rec[u].w < W && rec[u].l < W).length, W, t.sw.B))}</p>
        <p class="muted" style="font-size:.86em">${esc(e("둘 다 오지 않은 경기는 대진표에서 [승리 처리]로 넘길 수 있어요."))}</p>
        <div class="foot"><button class="btn primary" data-tna="bracket">${esc(e("대진표 보기"))}</button><button class="btn" data-tna="shuffle">🔀 ${esc(e("대진표 섞기"))}</button><button class="btn danger" data-tna="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
    }
    if (t.phase === "playin" && t.pi) {
      const pm = Object.values(t.pi.m || {}).filter(x => x.r === t.pi.round);
      return `<p style="margin-top:0"><b>${esc(e("제{0}회 {1}강 진출전", t.no, t.sw.B))}</b> · ${esc(e("본선 확정 {0}명 · 남은 자리 {1}개 · 진출전 {2}/{3}경기 끝남", (t.pi.sure || []).length, t.pi.k, pm.filter(x => x.w).length, pm.length))}</p>
        <p class="muted" style="font-size:.86em">${esc(e("{0}승 진출자가 본선 자리보다 많아서 같은 전적끼리 단판 진출전을 해요.", t.sw.W))}</p>
        <div class="foot"><button class="btn primary" data-tna="bracket">${esc(e("대진표 보기"))}</button><button class="btn" data-tna="shuffle">🔀 ${esc(e("대진표 섞기"))}</button><button class="btn danger" data-tna="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
    }
    const ms = Object.values(t.m || {}), done = ms.filter(x => x.w).length;
    return `<p style="margin-top:0"><b>${esc(t.sw ? e("제{0}회 본선 {1}강 진행 중", t.no, t.size) : e("제{0}회 진행 중", t.no))}</b> · ${esc(e("{0}명 참가 · 경기 {1}/{2} 끝남", Object.keys(t.entrants || {}).length, done, ms.length))}${(t.bo || 1) > 1 ? " · " + esc(e("3판 2선승")) : ""}</p>
      <p class="muted" style="font-size:.86em">${esc(e("둘 다 오지 않은 경기는 대진표에서 [승리 처리]로 넘길 수 있어요."))}</p>
      <div class="foot"><button class="btn primary" data-tna="bracket">${esc(e("대진표 보기"))}</button><button class="btn" data-tna="shuffle"${Object.values(t.m || {}).some(x => (x.w && x.how !== "bye") || x.gid) ? " disabled" : ""}>🔀 ${esc(e("대진표 섞기"))}</button><button class="btn danger" data-tna="cancel">${esc(e("토너먼트 취소"))}</button></div>`;
  }
  function tourneyAdminHtml() { if (game() === "kart") return ""; return tnOn() ? `<div class="panel tn-admin-panel"><h3>🏆 ${esc(e("{0} 토너먼트 개최", tnG()))}</h3><p class="muted" style="margin:-6px 0 10px;font-size:.85em">${esc(e("지금 고른 게임({0})의 토너먼트예요. 다른 게임은 위 [게임 바꾸기]로 바꾼 뒤 열어요.", tnG()))}</p><div id="tn-admin">${tnAdminInner()}</div></div>` : ""; }
  function renderTourneyAdmin() {
    const box = $("#tn-admin"); if (!box) return;
    const html = tnAdminInner();
    if (box._h !== html) {
      // 다시 그려도 선생님이 적던 값·체크는 그대로 두어요
      const keep = {}; box.querySelectorAll("input").forEach(i => { keep[i.id || i.dataset.tnhPick || i.value] = i.type === "checkbox" || i.type === "radio" ? i.checked : i.value; });
      box.innerHTML = html; box._h = html;
      box.querySelectorAll("input").forEach(i => { const k = i.id || i.dataset.tnhPick || i.value; if (k in keep) { if (i.type === "checkbox" || i.type === "radio") i.checked = keep[k]; else i.value = keep[k]; } });
    }
    const cnt = () => { const c = box.querySelector("#tnh-cnt"); if (c) c.textContent = box.querySelectorAll("[data-tnh-pick]:checked").length; };
    cnt();
    box.onchange = ev => { if (ev.target.matches("[data-tnh-pick]")) { const r = box.querySelector('[name="tnh-mode"][value="pick"]'); if (r) r.checked = true; } cnt(); };
    box.onclick = ev => {
      if (ev.target.closest("[data-tnh-all]")) { const cs = [...box.querySelectorAll("[data-tnh-pick]")], on = cs.some(c => !c.checked); cs.forEach(c => { c.checked = on; }); const r = box.querySelector('[name="tnh-mode"][value="pick"]'); if (r && on) r.checked = true; cnt(); return; }
      const b = ev.target.closest("[data-tna]"); if (b && !b.disabled) tnTeacher(b.dataset.tna);
    };
  }

  // [추가 12-24] ⚡ 렉 줄이기: 실시간 데이터(접속 표시 · 점수 · 상점 등)가 바뀔 때마다 화면 전체를 다시 그리던 것을
  //   0.15초에 한 번으로 모아서 그려요 (학생 30명이 동시에 움직여도 한 번만) · 창이 가려져 있으면 다시 보일 때 그려요
  let rsT = 0, rsHidden = false;
  function renderSoon() {
    if (rsT) return;
    rsT = setTimeout(() => { rsT = 0; if (document.hidden) { rsHidden = true; return; } render(); }, 150);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && rsHidden) { rsHidden = false; renderSoon(); } });
  function render() {
    if (rsT) { clearTimeout(rsT); rsT = 0; }   // 바로 그리면 기다리던 것은 취소
    try { if (S.ktour && S.ktour.status === "final") ktMidAuto(); } catch (err) {}   // [추가 12-21] 📺
    try { dayBanner(); } catch (err) {}   // [추가 12-18] 📅
    try { idleCheck(); } catch (err) {}   // [추가 12-21] 💤
    try { vAutoCheck(); } catch (err) {}   // [추가 12-21] 🏆
    try { renderTourneyAdmin(); } catch (err) {}
    try { renderKtAdmin(); } catch (err) {}
    if (S.view === "auth") {
      const isDemo = B.mode === "demo";
      $("#demo-banner").classList.toggle("hidden", !isDemo);
      const savedCid = localStorage.getItem("omokClassCode");
      if (savedCid && !$("#login-cid").value) $("#login-cid").value = savedCid;
    } else if (S.view === "pick") {
      renderPick();
    } else if (S.view === "student") {
      renderStudent();
    } else if (S.view === "game") {
      renderGame();
    } else if (S.view === "admin" && window.Admin) {
      window.Admin.render();
    }
    window.I18N && window.I18N.apply();
  }

  function renderStudent() {
    const me = S.users[S.uid];
    if (!me) return;
    $("#stu-class-name").textContent = (S.classMeta && S.classMeta.name) || S.cid || "";
    $("#stu-me-tag").innerHTML = nameTag(S.uid);

    const st = settings();
    const dCount = R.dayCount(me, B.now());
    $("#stu-daily-pill").textContent = st.dailyLimit > 0 ? `오늘 ${dCount}/${st.dailyLimit}판` : "무제한";
    $("#stu-rank-desc").textContent = `랜덤 매치 ×${st.multRandom} · 1:1 선택 매치 ×${st.multSelect}`;
    { const b = $("#btn-hr-derby"); if (b) { b.classList.toggle("hidden", game() !== "baseball"); const bd = (me.bbDerby || {}).best; b.querySelector("small").textContent = bd ? e("혼자 연습 · 내 최고 기록 홈런 {0}개", bd) : e("혼자 연습 · 아웃 10개까지 홈런 몇 개?"); } }   // [추가] 🏟️ 홈런 더비
    { const b = $("#btn-rank-ai"), c = aiRankCheck(S.users[S.uid]);
      if (b) { b.classList.toggle("locked", !c.ok); b.querySelector("small").textContent = !c.ok ? c.why : aiIsDia(S.users[S.uid]) ? e("다이아 · 어려움 AI만 · 이기면 +{0} · 지면 −{1}", aiRankWin(S.users[S.uid]).hard, AI_RANK_LOSS_DIA) : e("다이아까지 · 이기면 쉬움 +{0} · 보통 +{1} · 어려움 +{2}", aiRankWin(S.users[S.uid]).easy, aiRankWin(S.users[S.uid]).normal, aiRankWin(S.users[S.uid]).hard); } }

    const disp = tierOfUid(S.uid);
    const placing = (me.placed || 0) < R.PLACEMENT_GAMES;
    let pct = 100, subText = "";
    if (game() === "kart" && disp.glove) {   // [추가 12-15] 🧤 카트 장갑: 다음 손가락 · 다음 장갑까지
      const g = disp.glove, sc = me.score ?? kStartScore();
      if (g.champ) subText = e("👑 우리 반 카트 챔피언!");
      else if (g.nextMin != null) { pct = Math.max(4, Math.min(100, Math.round((sc - g.stepMin) / Math.max(1, g.nextMin - g.stepMin) * 100)));
        subText = g.nextGloveMin != null && g.nextMin !== g.nextGloveMin ? e("다음 손가락까지 {0}점 · {1}까지 {2}점", Math.max(0, g.nextMin - sc), g.nextGlove, Math.max(0, g.nextGloveMin - sc)) : g.nextGlove ? e("{0}까지 {1}점", g.nextGlove, Math.max(0, g.nextMin - sc)) : e("다음 손가락까지 {0}점", Math.max(0, g.nextMin - sc)); }
      else subText = e("무지개 별 장갑 최고 단계! 반 1등이 되면 👑 챔피언 장갑");
      const mult = glovePrevMult(me); if (mult > 1) subText += " · " + e("🔥 지난 시즌 보너스: 얻는 점수 ×{0}", mult);
      { const sm = gloveStarMult(sc); if (sm < 1) subText += " · " + e("⭐ 별 장갑: 얻는 점수 ×{0}", sm); }   // [추가 12-16]
    } else if (!placing && me.promo) {
      const to = R.TIERS.find(t => t.id === me.promo.to);
      pct = 100;
      subText = e("{0} 승급전 진행 중 — 3판 중 2판을 이기면 승급!", to ? to.name : "");
      if (to && tierRank(to.id) >= tierRank("diamond")) subText += " " + e("(플래티넘 이상 친구와 한 판만 인정돼요)");
    } else if (placing) {
      pct = Math.round(((me.placed || 0) / R.PLACEMENT_GAMES) * 100);
      subText = `${e("배치고사 진행 중")} (${me.placed || 0}/${R.PLACEMENT_GAMES}판 완료)`;
    } else {
      const idx = Math.max(0, R.TIERS.findIndex(t => t.id === (disp.id === "champion" ? "challenger" : disp.id)));
      const curTier = R.TIERS[idx];
      const nextTier = R.TIERS[idx + 1];
      const chs = S.challengers || [];
      if (disp.id === "master" && R.tierOf(me.score).id === "challenger") {
        // 챌린저 점수는 넘었지만 상위 3명 밖
        const third = S.users[chs[CHALLENGER_MAX - 1]];
        pct = 96; subText = e("챌린저는 {0}명까지! 3위 {1}({2}점)보다 높아지면 바로 챌린저", CHALLENGER_MAX, nameOf(chs[CHALLENGER_MAX - 1]), third ? third.score : "");
      } else if (disp.id === "challenger") {
        const top = S.users[chs[0]];
        pct = 90; subText = e("챔피언 {0}까지 {1}점 · 챌린저는 상위 {2}명만!", nameOf(chs[0]), Math.max(1, (top ? top.score : me.score) - me.score), CHALLENGER_MAX);
      } else if (nextTier && nextTier.id === "challenger" && disp.id === "master") {
        const chMin = nextTier.min, third = chs.length >= CHALLENGER_MAX ? S.users[chs[CHALLENGER_MAX - 1]] : null;
        const need = Math.max(chMin, third ? third.score + 1 : chMin);
        const base = curTier.min;
        pct = Math.max(4, Math.min(100, Math.round(((me.score - base) / (need - base)) * 100)));
        subText = e("챌린저까지 {0}점 (승급전 없이 바로! 상위 {1}명만)", Math.max(0, need - me.score), CHALLENGER_MAX);
      } else if (nextTier && disp.id !== "champion") {   // [수정] 챔피언에게 "다이아까지 ○점"이 뜨던 문구 정리
        const base = curTier.min === -Infinity ? Math.min(me.score, nextTier.min - 100) : curTier.min;
        pct = Math.max(4, Math.min(100, Math.round(((me.score - base) / (nextTier.min - base)) * 100)));
        subText = e("{0}까지 {1}점", nextTier.name, Math.max(0, nextTier.min - me.score));
      } else {
        subText = disp.id === "champion" ? e("챌린저 중 1위 — 우리 반 챔피언!") : e("최고 티어 달성!");
      }
    }

    $("#stu-profile").innerHTML = `
      <div class="profile-top">
        <div class="big-emb${tnChamp() === S.uid ? " tn-champ-emb" : ""}">${emblem(disp.id, disp.div)}${tnChamp() === S.uid ? `<i class="tnf-crown" aria-hidden="true">👑</i>` : ""}</div>
        <div>
          ${tnChamp() === S.uid ? `<div class="tn-champ-badge tnb-${game()}">👑 ${esc(game() === "draw" ? e("제{0}회 기린 그림 이벤트 매치 우승", champInfo().no) : e("제{0}회 {1} 토너먼트 챔피언", champInfo().no, tnG()))}</div>` : ""}
          <div class="muted" style="font-size:.82em;font-weight:700">${e("현재 티어")}</div>
          <div class="tier-name tier-color-${disp.id}">${esc(disp.id === "diamond" ? String(disp.name).replace("다이아", e("다이아몬드")) : disp.name)}</div>
          ${titleBadge(S.uid) ? `<div style="margin:2px 0 4px">${titleBadge(S.uid)}</div>` : ""}
          <div class="score-num">${placing ? e("배치고사 {0}/{1}", me.placed || 0, R.PLACEMENT_GAMES) : e("{0}점", me.score)}</div>
        </div>
        ${game() === "kart" && window.Kart ? (() => { const lk = kartLook(S.uid, 0), C = KT().CHARS[lk.c] || {}; return `<button type="button" class="prof-racer tier-bg-${esc(C.tier || "practice")}" id="prof-racer" title="${esc(e("레이서 · 카트 고르기"))}"><canvas width="132" height="132"></canvas><small>${esc(C.name || "")}</small></button>`; })() : ""}
      </div>
      <div class="progress${me.promo ? " promo" : ""}"><i style="width:${pct}%"></i></div>
      ${me.promo && !placing ? `<div class="promo-box"><b class="tier-color-${esc(me.promo.to)}">🔥 ${esc((R.TIERS.find(t => t.id === me.promo.to) || {}).name || "")} ${e("승급전")}</b>${promoDots(me.promo)}</div>` : ""}
      ${me.shield && !placing && !me.promo ? `<div class="shield-box">🛡️ ${(() => { const nm = R.tierOf(Math.max(0, (me.score ?? R.START_SCORE) - 1)).name || "", last = nm.slice(-1); const c = nm.charCodeAt(nm.length - 1) - 0xac00, j = /[IVX]$/.test(nm) ? (/III$/.test(nm) ? 1 : 0) : (c >= 0 ? c % 28 : 0); return e("강등 방어전 — 다음 랭크전에서 지면 {0}{1} 내려가요. 이기면 방어 성공!", nm, j === 0 || j === 8 ? "로" : "으로"); })()}</div>` : ""}
      <div class="muted" style="font-size:.84em">${esc(subText)}</div>
      <div class="stats">
        <div><b>${me.wins || 0}승 ${me.losses || 0}패</b><span>랭크 전적</span></div>
        <div><b>${me.nWins || 0}승 ${me.nLosses || 0}패</b><span>일반 전적</span></div>
        <div><b>${(me.wins || 0) + (me.losses || 0) ? Math.round(((me.wins || 0) / ((me.wins || 0) + (me.losses || 0))) * 100) + "%" : "-"}</b><span>랭크 승률</span></div>
      </div>`;
    { const pr = $("#prof-racer"); if (pr) { const lk = kartLook(S.uid, 0); KT().preview(pr.querySelector("canvas"), lk.c, lk.k, "char", { crown: lk.crown }); pr.onclick = openKartPick; } }   // [추가] 🏎️ 프로필에 내 레이서
    { const cd = seasonCdHtml(); if (cd) $("#stu-profile").insertAdjacentHTML("beforeend", cd); }   // [추가 12-24] ⏳ 시즌 종료까지 남은 시간 (바둑돌 · 스킨 고르기 위)
    // [추가] 바둑돌 스킨 미리보기 (오목·알까기)
    if ((game() === "omok" || game() === "alkkagi") && window.StoneSkin) {
      const mySkin = stoneSkinOf(S.uid);
      // [추가 12-14] 🏅 승리의 바둑돌 · 🌌 시즌 2 · 🎄 린린돌 (선생님 지급) — 티어 바둑돌 옆에서 골라요
      const special = [csGranted(S.uid) ? ["champ", (game() === "omok" ? "🔥 " : "🏆 ") + e(csCfg().name), csCfg().skin] : null, vsGranted(S.uid) ? ["victory", "🏅 " + e("승리의 바둑돌")] : null, vs2Granted(S.uid) ? ["victory2", "🌌 " + e("시즌 2 승리")] : null, xmGranted(S.uid) ? ["xmas", "🎄 " + e("린린돌")] : null, ...BOX_SPECIAL.filter(d => d.kind === "skin" && d.id !== "bx_xmas" && boxOwn(S.uid, d.id)).map(d => [d.id, "🎁 " + e(d.name)]), ...BOX_EMPEROR.filter(d => d.kind === "skin" && boxOwn(S.uid, d.id)).map(d => [d.id, "👑 " + e(d.name)])].filter(Boolean);
      const skOf = x => x[2] || x[0];
      const champAk = game() === "alkkagi" && tierOfUid(S.uid).id === "champion";   // [추가 12-16] 👑 알까기 챔피언: 챌린저 · 챔피언 바둑알 중에서 골라요
      const tb = id => special.length || (champAk && (id === "challenger" || id === "champion")), tsel = id => champAk && id === "challenger" ? "chal" : "tier";
      const row = window.StoneSkin.SKINS.map(id => `<${tb(id) ? `button type="button" data-stsel="${tsel(id)}"` : "span"} class="skin-item${id === mySkin ? " on" : ""}" title="${esc(window.StoneSkin.NAME[id])}"><canvas data-skin="${id}" width="64" height="64"></canvas><small>${esc(window.StoneSkin.NAME[id])}</small></${tb(id) ? "button" : "span"}>`).join("")
        + special.map(x => `<button type="button" class="skin-item sp${skOf(x) === mySkin ? " on" : ""}" data-stsel="${x[0]}" title="${esc(x[1])}"><canvas data-skin="${skOf(x)}" width="64" height="64"></canvas><small>${esc(x[1])}</small></button>`).join("");
      $("#stu-profile").insertAdjacentHTML("beforeend", `<div class="skin-box"><div class="skin-head"><b>${e("바둑돌 스킨")}</b><span class="muted">${mySkin ? e("지금 내 돌: {0} 스킨 ✨", (special.find(x => skOf(x) === mySkin) || [])[1] || window.StoneSkin.NAME[mySkin] || "") : (e("골드부터 내 돌에 티어 표시가 생겨요"))}${special.length ? " · " + e("눌러서 고를 수 있어요 (티어 바둑돌을 누르면 티어 표시로 돌아가요)") : ""}${champAk ? " · 👑 " + e("챔피언은 챌린저 바둑알도 쓸 수 있어요") : ""}</span></div><div class="skin-row">${row}</div></div>`);
      $$("#stu-profile [data-stsel]").forEach(b => b.onclick = async () => { try { await D.update("", { [`users/${S.uid}/stoneSel`]: b.dataset.stsel }); toast(b.dataset.stsel === "chal" ? e("챌린저 바둑알로 바꿨어요 ✨") : b.dataset.stsel === "tier" ? e("티어 바둑돌로 바꿨어요") : e("바둑돌을 바꿨어요 ✨"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); } });
      $$("#stu-profile canvas[data-skin]").forEach(cv => {
        const ctx = cv.getContext("2d"), r = 17, cx = 32, cy = 37, black = true;
        const sg = ctx.createRadialGradient(cx - r * .3, cy - r * .3, r * .08, cx, cy, r);
        sg.addColorStop(0, "#6a6a70"); sg.addColorStop(.55, "#19191c"); sg.addColorStop(1, "#050507");
        ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent";
        window.StoneSkin.draw(ctx, cx, cy, r, 1, cv.dataset.skin);
        const dz = game() === "alkkagi" && window.StoneDeco ? decoOf(S.uid) : null; if (dz) window.StoneDeco.draw(ctx, cx, cy, r, dz, 1200);   // [추가 12-14] 티어 테두리(뒤) + 장신구(위)
      });
      // [추가 12-14] 🎒 내 장식 — 상점에서 산 장신구 · 바둑판 꾸미기를 바로 바꿔 끼워요 (알까기)
      if (game() === "alkkagi" && window.StoneDeco) {
        const sh = shopOf(S.uid), own = sh.own || {}, L = shopAll().filter(d => own[d.id]);
        const st = L.filter(d => d.kind !== "board"), bd = L.filter(d => d.kind === "board"), curS = decoOf(S.uid), curB = bdecoOf(S.uid);
        const item = (d, key, on) => `<button type="button" class="skin-item inv-item t-${esc(d ? d.tier : "")}${on ? " on" : ""}" data-inv="${key}" data-id="${d ? d.id : ""}" title="${esc(d ? e(d.name) : e("안 끼기"))}"><canvas data-invpv="${d ? d.id : ""}" data-kind="${key}" width="64" height="64"></canvas><small>${esc(d ? e(d.name) : e("안 끼기"))}</small></button>`;
        const sec = (lab, key, arr, cur) => `<div class="inv-sub">${lab}</div><div class="skin-row">${item(null, key, !cur)}${arr.map(d => item(d, key, cur === d.id)).join("")}</div>`;
        $("#stu-profile").insertAdjacentHTML("beforeend", `<div class="skin-box inv-box"><div class="skin-head"><b>🎒 ${e("내 장식")}</b><span class="muted">${L.length ? e("눌러서 바꿔 끼워요 · 장신구는 티어 바둑돌 위에 얹혀요") : e("상점에서 장식을 사면 여기서 바꿔 낄 수 있어요")}</span><button type="button" class="btn xs" id="inv-shop">🛍️ ${e("상점")}</button></div>
          ${st.length ? sec("⚫ " + e("바둑돌 장신구"), "deco", st, curS) : ""}${bd.length ? sec("🟫 " + e("바둑판 꾸미기"), "bdeco", bd, curB) : ""}</div>`);
        $("#inv-shop").onclick = openShop;
        $$("#stu-profile [data-inv]").forEach(b => b.onclick = async () => { const key = b.dataset.inv, id = b.dataset.id || null; if ((shopOf(S.uid)[key] || null) === id) return;
          try { await D.set(`shop/${S.uid}/${key}`, id); toast(id ? e("✨ 「{0}」 장착했어요", e((shopAll().find(d => d.id === id) || {}).name || "")) : e("장식을 뺐어요"), "good"); } catch (err) { toast(friendlyErr(err), "bad"); } });
        const tierSk = stoneSkinOf(S.uid);
        $$("#stu-profile canvas[data-invpv]").forEach(cv => { const d = shopAll().find(x => x.id === cv.dataset.invpv);
          if (cv.dataset.kind === "bdeco") { if (d) shopPreview(cv, d); else { const c = cv.getContext("2d"), W = cv.width, m = W * .08; c.fillStyle = "#dcb06a"; c.fillRect(m, m, W - 2 * m, W - 2 * m); } return; }
          stonePv(cv.getContext("2d"), 32, 37, 17, tierSk, d ? d.id : null); });
      }
    }
    // [추가] 챔피언 바둑돌 (선생님이 지급한 학생만 — 알까기: 파랑 / 오목: 빨강)
    if (false && csCfg() && csGranted(S.uid) && window.StoneSkin) {   // [변경 12-14] 챔피언 바둑돌은 「바둑돌 스킨」 칸에서 골라요
      const on = csUsing(S.uid), cc = csCfg(), red = game() === "omok";
      $("#stu-profile").insertAdjacentHTML("beforeend", `<div class="cs-box${red ? " red" : ""}"><div class="cs-head"><b>${red ? "🔥" : "🏆"} ${e(cc.name)}</b><span>${red ? e("선생님이 주신 특별한 돌이에요. 오목에서 쓸 수 있고, 상대 화면에도 보여요.") : e("선생님이 주신 특별한 돌이에요. 알까기에서 쓸 수 있고, 상대 화면에도 보여요.")}</span></div>
        <div class="cs-opts"><button type="button" class="cs-opt${on ? "" : " on"}" data-cs-on="0"><canvas data-csprev="tier" width="72" height="72"></canvas><small>${e("티어 바둑돌")}</small></button>
        <button type="button" class="cs-opt${on ? " on" : ""}" data-cs-on="1"><canvas data-csprev="tchamp" width="72" height="72"></canvas><small>${e("챔피언 바둑돌")}</small></button></div></div>`);
      $$("#stu-profile canvas[data-csprev]").forEach(cv => {
        const ctx = cv.getContext("2d"), r = 22, cx = 36, cy = 37;
        [[1, cx]].forEach(([col]) => {
          const sg = ctx.createRadialGradient(cx - r * .3, cy - r * .3, r * .08, cx, cy, r);
          sg.addColorStop(0, "#6a6a70"); sg.addColorStop(.55, "#19191c"); sg.addColorStop(1, "#050507");
          ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
          ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowColor = "transparent";
          const id = cv.dataset.csprev === "tchamp" ? cc.skin : ((S.users[S.uid] || {}).placed || 0) >= R.PLACEMENT_GAMES ? window.StoneSkin.skinOf(tierOfUid(S.uid).id) : null;
          if (id) window.StoneSkin.draw(ctx, cx, cy, r, col, id);
        });
      });
      $$("#stu-profile [data-cs-on]").forEach(b => b.onclick = () => D.update("", { [`${cc.on}/${S.uid}`]: b.dataset.csOn === "1" }).catch(err => toast(friendlyErr(err), "bad")));
    }

    // [추가] 알까기 토너먼트
    if (tnOn()) { $("#stu-profile").insertAdjacentHTML("beforeend", tnCardHtml()); tnBindCard($("#stu-profile")); }

    // [추가] 칭호 고르기
    checkAutoTitles();
    { const own = ownedTitles(S.uid), cur = titleOf(S.uid);
      let fold = true; try { fold = localStorage.getItem("arena-ttl-fold") !== "0"; } catch (err) {}   // [추가 12-24] 칭호 접기 (기본 접힘 · 고른 칭호만 보여요)
      $("#stu-profile").insertAdjacentHTML("beforeend", `<div class="ttl-box${fold && own.length > 1 ? " folded" : ""}"><div class="ttl-head"><b>🏷️ ${e("칭호")}</b><span class="muted">${own.length ? e("이름 아래에 달 칭호를 골라요") : e("게임에서 첫 승리를 하면 칭호가 생겨요")}</span>${own.length > 1 ? `<button type="button" class="btn sm ttl-fold" aria-expanded="${!fold}">${fold ? e("▼ 펼치기 ({0}개)", own.length) : e("▲ 접기")}</button>` : ""}</div>
        ${own.length ? `<div class="ttl-opts"><button type="button" class="ttl-opt${cur ? "" : " on"}" data-ttl="">${e("달지 않기")}</button>${own.map(id => { const t = titleInfo(id); return `<button type="button" class="ttl-opt${cur === id ? " on" : ""}" data-ttl="${esc(id)}">${ttlHtml(t)}</button>`; }).join("")}</div>` : ""}</div>`);
      $$("#stu-profile [data-ttl]").forEach(b => b.onclick = () => setTitle(b.dataset.ttl));
      { const fb = $("#stu-profile .ttl-fold"); if (fb) fb.onclick = () => { const box = fb.closest(".ttl-box"), f = !box.classList.contains("folded"); box.classList.toggle("folded", f); fb.setAttribute("aria-expanded", String(!f)); fb.textContent = f ? e("▼ 펼치기 ({0}개)", own.length) : e("▲ 접기"); try { localStorage.setItem("arena-ttl-fold", f ? "1" : "0"); } catch (err) {} }; } }

    // [추가] 승리의 스킨 고르기
    if (VSKIN_OPTS[game()]) {
      const pres = game() === "alkkagi" && presGranted(S.uid);
      const xm = (game() === "omok" || game() === "alkkagi") && xmGranted(S.uid);
      const vsea = victorySeasons(S.uid), gift = vGranted(S.uid), s0 = s0Granted(S.uid), vst = (game() === "omok" || game() === "alkkagi") && vsGranted(S.uid), vst2 = (game() === "omok" || game() === "alkkagi") && vs2Granted(S.uid), vic = vsea.length > 0 || gift;
      const opts = [VSKIN_OPTS[game()][0]].concat(vic ? VSKIN_OPTS[game()].slice(1) : [], s0 ? [["s0", "🐉 " + S0_LABEL[game()]]] : [], pres ? [["pres", "❄️ 전교회장 에디션"]] : []);
      const cur = (opts.some(o => o[0] === me.vskin) && me.vskin) || "";
      const why = [vsea.length ? `${esc(vsea.join(", "))} ${e("시즌 다이아 이상 달성!")}` : "", gift ? e("선생님이 주신 스킨 🎁") : "",  s0 ? e("🐉 시즌 0 한정판") : "", pres ? e("❄️ 전교회장 에디션 (선생님 지급)") : ""].filter(Boolean).join(" · ");
      const html = (vic || s0 || pres)
        ? `<div class="vic-box"><div class="vic-head"><b>🏆 ${e("승리의 스킨")}</b><span>${why}</span></div>
            <div class="vic-opts">${opts.map(([v, l]) => `<button type="button" class="vic-opt${cur === v ? " on" : ""}${v === "s0" ? " s0" : ""}${v === "pres" ? " pres" : ""}" data-vskin="${v}"><canvas data-vprev="${v}" width="96" height="96"></canvas><small>${esc(l)}</small></button>`).join("")}</div>
            ${vic && game() === "baseball" ? `<div class="vic-sub">${e("승리의 장비 — 눌러서 켜고 끄기 (여러 개 함께 쓸 수 있어요)")}</div><div class="vic-opts">${[["vuni", "👕 " + e("승리의 유니폼")], ["vgear", "🏏 " + e("승리의 야구배트")]].map(([f, l]) => `<button type="button" class="vic-opt vic-eq${me[f] ? " on" : ""}" data-vequip="${f}"><canvas data-veq="${f}" width="96" height="96"></canvas><small>${esc(l)}${me[f] ? " ✓" : ""}</small></button>`).join("")}</div>` : ""}
            <p class="vic-note">${(game() === "omok" || game() === "alkkagi") ? e("바둑판은 내 화면에서만, 승리의 바둑돌은 상대 화면에도 보여요. (❄️ 전교회장 에디션 판은 상대 화면에도 보여요)") : game() === "baseball" ? e("구장은 내 화면에서만, 승리의 유니폼·장비는 상대 화면에도 보여요.") : e("고른 스킨은 내 화면에서만 보여요.")}</p></div>`
        : `<div class="vic-box locked"><div class="vic-head"><b>🔒 ${e("승리의 스킨")}</b><span>${game() === "kart" ? e("시즌을 🧤 노란 별 장갑 이상으로 마치면 받을 수 있어요") : e("시즌을 다이아 이상으로 마치면 받을 수 있어요")}</span></div></div>`;
      $("#stu-profile").insertAdjacentHTML("beforeend", html);
      $$("#stu-profile [data-vskin]").forEach(b => b.onclick = () => setVskin(b.dataset.vskin));
      $$("#stu-profile canvas[data-vprev]").forEach(cv => drawVictoryPreview(cv, game(), cv.dataset.vprev));
      $$("#stu-profile [data-vequip]").forEach(b => b.onclick = () => setVequip(b.dataset.vequip, !me[b.dataset.vequip]));
      $$("#stu-profile canvas[data-veq]").forEach(cv => drawEquipPreview(cv, cv.dataset.veq));
      if (game() === "baseball") {   // [추가] ⚾ 내 선수 카드
        const k = BB().kitOf(bbKitRaw(S.uid), 1);
        $("#stu-profile").insertAdjacentHTML("beforeend", `<div class="bb-card"><canvas id="bb-me-cv" data-sport="bb" width="120" height="120"></canvas>
          <div class="bb-card-tx"><small>${e("⚾ 내 야구 선수")}</small><b>#${k.num} ${esc(k.name || nameOf(S.uid))}</b>${k.team ? `<span class="bb-team">${"⚾"} ${esc(k.team)}</span>` : ""}<span>${k.gold ? e("🏆 황금 유니폼") : e("유니폼 색과 선수·팀 이름을 직접 정해요")}</span></div>
          <button type="button" class="btn primary sm" id="bb-edit">${e("선수 꾸미기")}</button>${` <button type="button" class="btn sm" id="bb-team-btn">🏟️ ${e("팀 관리 (타순 · 구장)")}</button>`}</div>`);
        bbDrawPreview($("#bb-me-cv"), k);
        $("#bb-edit").onclick = openBbKit;
        const tb = $("#bb-team-btn"); if (tb) tb.onclick = openBbTeam;
      }
    }

    const isBell = game() === "draw" || game() === "kart";   // 여러 명이 하는 게임 로비
    $$("#view-student .panel.mode").forEach(el => el.classList.toggle("hidden", isBell));
    $("#bell-lobby")?.classList.toggle("hidden", !isBell);
    if (isBell) (game() === "kart" ? renderKartLobby() : renderDrawLobby());

    const side = $("#stu-side-body");
    let sideHtml = null;   // [수정] 순위창을 다시 그려도 스크롤 위치가 튀지 않게
    if (S.stuSideTab === "rank") {
      const { placed, placing: pl } = rankingOrder();
      sideHtml = `<ul class="rank-list">
        ${placed.map((uid, i) => {
          const u = S.users[uid];
          return `<li class="${uid === S.uid ? "me" : ""}"><span class="no">${i + 1}</span>${statusDot(uid)}<span class="rk-nm"><span class="rk-line">${nameTag(uid, "", { withTitle: 1 })}${seasonBadges(uid)}</span>${titleBadge(uid, "xs")}</span><span class="sp"></span>${u.promo ? `<span class="pill promo-pill">${e("승급전 {0}-{1}", u.promo.w || 0, u.promo.l || 0)}</span>` : ""}<b>${e("{0}점", u.score)}</b></li>`;
        }).join("")}
        ${pl.map(uid => `<li class="${uid === S.uid ? "me" : ""}"><span class="no muted">-</span>${statusDot(uid)}<span class="rk-nm"><span class="rk-line">${nameTag(uid, "", { withTitle: 1 })}${seasonBadges(uid)}</span>${titleBadge(uid, "xs")}</span><span class="sp"></span><span class="muted">${e("배치고사 {0}/{1}", S.users[uid].placed || 0, R.PLACEMENT_GAMES)}</span></li>`).join("")}
      </ul>${!placed.length && !pl.length ? `<p class="empty">등록된 학생이 없습니다.</p>` : ""}`;
    } else if (S.stuSideTab === "hist") {
      const list = Object.entries(userGames || {}).map(([gid, r]) => Object.assign({ gid }, r)).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 30);
      sideHtml = list.length ? `<ul class="hist">
        ${list.map(r => {
          const cls = r.draw ? "draw" : r.won ? "win" : "loss";
          const lbl = r.draw ? "무" : r.won ? "승" : "패";
          const dStr = r.mode === "rank" ? (r.counted ? `${r.note ? `<span class="muted" style="font-size:.8em">${esc(r.note)}</span> ` : ""}<span class="delta ${r.delta > 0 ? "up" : r.delta < 0 ? "down" : ""}">${r.delta > 0 ? "+" : ""}${r.delta}</span>` : `<span class="muted">${esc(r.note || "연습")}</span>`) : `<span class="muted">${r.note ? esc(r.note) + " · " : ""}일반</span>`;
          return `<li><span class="res ${cls}">${lbl}</span>${nameTag(r.opp, "", { level: String(r.opp).split(":")[1] })}<span class="sp"></span>${dStr}<button type="button" class="btn xs ghost" data-replay="${esc(r.gid)}">기보</button></li>`;
        }).join("")}
      </ul>` : `<p class="empty">아직 완료한 경기가 없습니다.</p>`;
    } else if (game() === "kart") {
      sideHtml = `<div class="rules">
        <p><b>🏎️ 카트 레이스 규칙</b> — 하늘에서 내려다보는 화면으로 정해진 바퀴(기본 3바퀴 · 선생님이 1~5바퀴로 바꿀 수 있어요)를 먼저 도는 사람이 1등!</p>
        <ul>
          <li><b>맵:</b> 🏘️ 빌리지 손가락(손가락 같은 급커브 3개) · 🌴 야자수 해변(바닷가 직선과 S자 커브) · ❄️ 눈꽃 산길(지그재그 산길) · 🏜️ 선인장 협곡(긴 직선과 오아시스) · 🍭 사탕 나라(구불구불 사탕 길) · ⚔️ 소환사의 협곡(퍼플 넥서스 → 탑 → 바론 쪽 강 → 레드 → 늑대 → 블루 → 두꺼비 → 바텀 → 블루 넥서스 → 미드. 미드 한복판의 금빛 동상은 부딪히면 막혀요!). 고르지 않고, 게임에 들어가면 무작위로 정해져요!</li>
          <li><b>조작:</b> 카트는 저절로 달려요. ← → 방향 · ↓ 브레이크 · <b>스페이스바</b> 드리프트 · <b>엔터</b> 또는 <b>Shift</b> 아이템. 태블릿은 화면 아래 버튼.</li>
          <li><b>잔디:</b> 길 양옆 <b>초록 잔디를 밟으면 확 느려져요.</b> 그 바깥은 울타리!</li>
          <li><b>드리프트:</b> 커브에서 스페이스바를 누른 채 꺾으면 미끄러지며 게이지가 차요. 게이지가 가득 차면 🔥 부스터, 드리프트를 놓는 순간 짧은 순간 부스터!</li>
          <li><b>아이템 상자(?):</b> 🔥 부스터 · 🔥×3 트리플 부스터(부스터 3번) · 🧲 자석(3초 동안 바로 앞 카트에게 끌려가며 빨라짐) · 🍌 바나나(뒤에 놓기) · 🚀 미사일(바로 앞 카트) · 🛡️ 실드(한 번 막기) · ⚡ 번개(나 빼고 모두 느려짐) · 💥 대포(카트 토너먼트에서 2등부터 가끔 · 뒤로 갈수록 더 자주: 4초 동안 대포로 변신해 시속 250km로 길을 따라 자동 주행 · 무적) · ⭐ 엽스타(7초 동안 무지개빛 무적 + 빨라지고, 부딪힌 카트는 빙글 · 아주 드물게). 뒤에 있을수록 좋은 아이템이 잘 나와요.</li>
          <li><b>바퀴:</b> 코스를 제대로 돌아야 한 바퀴로 세요. 거꾸로 달리면 「역주행!」이 떠요.</li>
          <li><b>🧤 장갑 티어:</b> 카트는 장갑 티어예요! 모두 500점 흰 장갑에서 시작 (배치고사 없음) → 노란 550 · 초록 600 · 빨간 700 · 검정 900 · 무지개 1100 → 별 장갑: 노란 1200 · 초록 1300 · 파란 1400 · 빨간 1500 · 검정 1700 · 무지개 2000. 한 장갑 안에서 손가락 3개 → 2개(브이) → 1개로 올라가요. 무지개 별 장갑 이상 중 반 1등은 👑 챔피언 장갑! 지난 시즌 티어가 높았던 친구는 점수가 더 잘 올라요. ⭐ 별 장갑부터는 점수 올리기가 더 어려워요 (얻는 점수: 노란 ~ 파란 별 ×0.7 · 빨간 별부터 ×0.6).</li>
          <li><b>점수:</b> 랭크전 방(친구끼리 2~4명) · AI 랭크전은 등수에 따라 장갑 점수가 바뀌어요. AI와 연습 · 일반전은 점수 없음.</li>
        </ul>
      </div>`;
    } else if (game() === "draw") {
      sideHtml = `<div class="rules">
        <p><b>내가 그린 기린 그림 규칙</b> — 한 명이 그리고, 나머지가 맞혀요!</p>
        <p>🏁 <b>카트 토너먼트</b> — 선생님이 열면 로비에 참가 버튼이 나와요. 최대 22명이 조를 나눠 조별 리그에서 포인트를 모으고, 조 상위 2~3명씩 모인 8~9명이 결승(맵 3개 포인트 합계)을 달려 우승을 가려요! 우승자는 블루골드 승리의 카트를 받을 수 있어요.</p>
        <ul>
          <li><b>차례:</b> 한 사람씩 돌아가며 그려요. 그릴 단어는 자동으로 정해져서 그리는 사람 화면 위에만 보여요.</li>
          <li><b>그리기:</b> 80초 동안 그려요. <b>글자·숫자·손가락으로 가리키기는 반칙!</b> 색·굵기·지우개를 쓸 수 있어요.</li>
          <li><b>맞히기:</b> 아래 칸에 답을 쓰고 [맞히기]를 눌러요. <b>가장 먼저 맞힌 사람만</b> 점수를 받고, 정답을 3초 보여 준 뒤 자동으로 다음 문제로 넘어가요! 한 글자만 틀리면 "거의 맞았어요!"라고 알려 줘요.</li>
          <li><b>힌트:</b> 글자 수만 보여 줘요 (초성 힌트는 없어요). 2바퀴째부터는 글자 수도 안 보여요.</li>
          <li><b>맞히기 기회:</b> 한 문제에 7번까지 · 이벤트 매치는 한 문제에 2번까지.</li>
          <li><b>점수:</b> 가장 먼저 맞힌 한 사람이 10점, 그린 사람이 5점! 누군가 맞히면 바로 다음 문제로 넘어가요.</li>
          <li><b>끝:</b> 모두 정해진 바퀴만큼 그리면 끝나요. 랭크전 방에서는 등수에 따라 티어 점수가 바뀌어요.</li>
        </ul>
      </div>`;
    } else if (game() === "baseball") {
      sideHtml = `<div class="rules">
        <p><b>⚾ 1:1 투타 대결 규칙</b> — 투수와 타자를 번갈아 하며, 3회까지 점수가 높은 쪽이 이겨요.</p>
        <ul>
          <li><b>공수:</b> 원정이 먼저 공격(초), 홈이 나중에 공격(말)해요. 내가 공격할 땐 타자, 수비할 땐 투수예요.</li>
          <li><b>투수:</b> 구종(🔥직구 · ↪️슬라이더 · 🌙커브 · 🐢체인지업)을 고르고, 존 판 <b>아무 곳이나 눌러 ⚾ 공 표시</b>를 놓으면 바로 파워 게이지가 나와요 (구종은 먼저 골라요 · 100%는 실투!). 가운데 굵은 네모가 스트라이크 존, 바깥은 볼이에요. 테두리에 걸치게 던질 수도 있어요.</li>
          <li><b>타자:</b> 존 위의 <b>🏏 배트 표시</b>를 공이 올 곳에 맞추고(마우스로 옮기기), 공이 도착하는 순간 <b>클릭 또는 스페이스바</b>로 휘둘러요. 태블릿은 공이 올 곳을 그 순간에 탭! 배트 동그라미 안에 공이 들어올수록, 타이밍이 정확할수록 안타·장타·홈런이 나와요. 안 치면 그냥 보내요(스트라이크 존이면 스트라이크).</li>
          <li><b>구종:</b> 슬라이더는 끝에서 옆으로, 커브는 높게 오다 뚝 떨어져요. 체인지업은 직구처럼 오다가 느려져요!</li>
          <li><b>카운트:</b> 볼 4개면 볼넷, 스트라이크 3개면 삼진, 3아웃이면 공수 교대. 파울은 2스트라이크까지만 세요.</li>
          <li><b>교실 규칙:</b> <b>3회까지만</b> 해요. 한 이닝(초·말)에 <b>5점</b>이 나면 바로 공수 교대. 연장 없이 3회 끝에 동점이면 무승부.</li>
          <li><b>시간:</b> 투수는 공 하나마다 25초 안에 던져야 해요. 넘기면 시간 초과로 져요.</li>
        </ul>
      </div>`;
    } else if (game() === "alkkagi") {
      sideHtml = `<div class="rules">
        <p><b>알까기 규칙</b> — 흑과 백이 4개씩 가지고, 상대 알을 모두 판 밖으로 떨어뜨리면 이겨요.</p>
        <ul>
          <li><b>튕기기:</b> 내 알(초록 테두리)을 누른 채 <b>뒤로 당겨 방향</b>을 정해요. 누르고 있는 동안 파워 게이지가 1~100%로 빠르게 오르내리니, <b>원하는 파워일 때 손을 떼세요!</b> 당긴 거리는 힘과 상관없어요.</li>
          <li><b>게이지 속도:</b> 처음엔 아주 빠르고, 내 알이 적게 남을수록 느려져서 맞추기 쉬워져요. (4개 0.7초 → 3개 0.8초 → 2개 1.0초 → 1개 1.2초에 한 바퀴)</li>
          <li><b>차례:</b> 한 번 튕기면 상대 차례예요. 흑이 먼저 해요.</li>
          <li><b>탈락:</b> 판 밖으로 나간 알은 내 알이든 상대 알이든 사라져요. 너무 세게 쏘면 내 알도 떨어져요!</li>
          <li><b>무승부:</b> 한 번에 두 사람 알이 모두 떨어지면 무승부예요.</li>
          <li><b>시간:</b> 한 번 튕길 때마다 제한 시간이 있고, 넘기면 시간 초과로 져요.</li>
        </ul>
      </div>`;
    } else if (game() === "omok") {
      sideHtml = `<div class="rules">
        <p><b>렌주룰 요약</b> — 흑이 먼저 두고, 가로·세로·대각선으로 정확히 5개를 먼저 이으면 이깁니다.</p>
        <ul>
          <li><b>흑의 금수:</b> 삼삼(열린 3을 두 개 동시에), 사사(4를 두 개 동시에), 장목(다섯 개보다 길게 이어짐)은 둘 수 없어요. 두면 반칙패예요.</li>
          <li><b>백:</b> 금수가 없고, 다섯 개보다 길게 이어도 이겨요.</li>
          <li><b>금수 표시:</b> 설정에 따라 빨간 X로 금수 자리가 표시돼요.</li>
          <li><b>시간:</b> 한 수마다 제한 시간이 있고, 넘기면 시간 초과로 져요.</li>
        </ul>
      </div>`;
    }
    if (sideHtml != null && side && side._h !== sideHtml) {
      const sc = side.querySelector(".rank-list,.hist"), st = sc ? sc.scrollTop : 0, pst = side.scrollTop;
      side.innerHTML = sideHtml; side._h = sideHtml;
      const sc2 = side.querySelector(".rank-list,.hist"); if (sc2) sc2.scrollTop = st; side.scrollTop = pst;
    }
  }

  // ===== [추가 12-14] 🛍️ 포인트 상점: 경기로 포인트를 모아 바둑돌 꾸미기 장식을 사요 (먼저 알까기 돌에 보여요) =====
  //  - [변경 12-14] 경기를 끝까지 하면 1포인트, 이기면 3포인트 · 하루 최대 30포인트
  //  - shop/{uid} = { pts, tot, d(날짜), dn(오늘 받은 포인트), got: { 경기id: 1 }, own: { 장식id: 1 }, deco: 바둑돌 장식, bdeco: 바둑판 꾸미기 }
  //  - 🎁 랜덤박스 15포인트: 일반 80% · 희귀 17% · 영웅 2.5% · 전설 0.5% (이미 가진 것이 나오면 5포인트 돌려받아요)
  const BOX_PITY = 50;   // [추가 12-18] 🎯 랜덤박스 천장: 50번째까지 전설 · 특별이 없으면 50번째에 확정
  const SHOP_DAY_MAX = 30, BOX_PRICE0 = 30, BOX_REFUND = 5, BOX_ODDS = [["일반", .8015], ["희귀", .17], ["영웅", .025], ["전설", .0035]];   /* [변경 12-29] 전설 0.5% → 0.35% (70%) */
  // [추가 12-16 · 변경 12-17] 🎁 랜덤박스 특별 보상 (상점에서는 안 팔아요): 학생이 그린 바둑돌 4개 · 카트 2개는 각각 0.5% · 🎄 린린돌 · ⛄ 별별돌 · 🌊 찬찬돌 각 0.25% (확률은 화면에 적지 않아요)
  // [변경 12-23] 특별 전체 확률 4.25% → 3.95% (0.5%짜리 6종을 0.45%로)
  const BOX_SPECIAL = [
    { id: "bx_bungeo", kind: "skin", name: "붕어빵", p: .0045 }, { id: "bx_gem", kind: "skin", name: "태풍 바둑돌", p: .0045 },
    { id: "bx_kpencil", kind: "kart", name: "연필 차", p: .001875 }, { id: "bx_kdonut", kind: "kart", name: "도넛 차", p: .001875 }, { id: "bx_gaping", kind: "skin", name: "가핑돌", p: .001875 }, { id: "bx_linlin2", kind: "kart", name: "New! 린린차", p: .001875 },   // [추가 12-28] ✏️🍩🛷 새 특별 4종 — 기존 특별(0.25%)의 3/4 = 각 0.1875%
    { id: "bx_sun", kind: "skin", name: "태양 바둑돌", p: .0045 }, { id: "bx_galaxy", kind: "skin", name: "오로라 바둑돌", p: .0045 },
    { id: "bx_kfrog", kind: "kart", name: "개굴 카트", p: .0045 }, { id: "bx_kspider", kind: "kart", name: "스파이더 카트", p: .0045 },
    { id: "bx_xmas", kind: "skin", skin: "xmas", name: "린린돌", p: .0025 },   // [변경 12-17] 0.5% → 0.25%
    { id: "bx_snow", kind: "skin", name: "별별돌", p: .0025 }, { id: "bx_sea", kind: "skin", name: "찬찬돌", p: .0025 }, { id: "bx_ring", kind: "skin", name: "링링돌", p: .0025 }, { id: "bx_linlin", kind: "kart", name: "린린차", p: .0025 }];   // [추가 12-21] 🛷 린린차 0.25%   // [추가 12-17] 🍩 링링돌 0.25%   // [변경 12-17] ⛄ 별별돌 · 🌊 찬찬돌 0.5% → 0.25%   // [추가 12-16] ⛄ 별별돌 · 🌊 찬찬돌 각 0.5%
  // [추가 12-22] 👑 사황(가장 높은 등급): 카트 4종 · 바둑돌 4종 — 각각 0.04% (특별보다 먼저 뽑아요 · 천장 · 재조합에는 안 나와요)
  const BOX_EMPEROR = [
    { id: "bx_ek_dragon", kind: "kart", name: "적룡황", p: .0004 }, { id: "bx_ek_thunder", kind: "kart", name: "뇌신황", p: .0004 },
    { id: "bx_ek_frost", kind: "kart", name: "빙결황", p: .0004 }, { id: "bx_ek_abyss", kind: "kart", name: "심연황", p: .0004 },
    { id: "bx_es_dragon", kind: "skin", name: "적룡황 바둑돌", p: .0004 }, { id: "bx_es_thunder", kind: "skin", name: "뇌신황 바둑돌", p: .0004 },
    { id: "bx_es_frost", kind: "skin", name: "빙결황 바둑돌", p: .0004 }, { id: "bx_es_abyss", kind: "skin", name: "심연황 바둑돌", p: .0004 }];
  // [추가 12-23] 중복 처리: 전설 · 특별은 「재조합 재료」로 쌓이고(spare), 영웅 30 · 희귀 15 · 일반 10포인트를 돌려받아요 (사황 등은 5)
  const DUP_REFUND = { "영웅": 30, "희귀": 15, "일반": 10 };
  function giveDup(c, item) { if (item.tier === "전설" || item.tier === "특별") { c.spare = c.spare || {}; c.spare[item.id] = (c.spare[item.id] || 0) + 1; return { spare: c.spare[item.id] }; } const r = DUP_REFUND[item.tier] ?? BOX_REFUND; c.pts = (c.pts || 0) + r; return { refund: r }; }
  const dupText = dup => dup && dup.spare ? e("이미 가진 것이라 🔁 재조합 재료로 쌓였어요 (재료 {0}개)", dup.spare) : dup && dup.refund ? e("이미 가진 것이라 {0}포인트를 돌려받았어요", dup.refund) : "";
  const BOX_CHARS = [{ id: "bx_char_bro", kind: "char", name: "브로", tier: "전설", p: .0021 },
    // [추가 12-24] 🌟 전설 카트 5종: 전설 등급 확률(0.5%)의 절반 = 5종 합계 0.25% (한 종에 0.05%)
    { id: "bx_lk_phoenix", kind: "kart", name: "불사조 카트", tier: "전설", p: .00035 }, { id: "bx_lk_tide", kind: "kart", name: "해일 카트", tier: "전설", p: .00035 }, { id: "bx_lk_blossom", kind: "kart", name: "벚꽃 카트", tier: "전설", p: .00035 },
    { id: "bx_lk_neon", kind: "kart", name: "네온 카트", tier: "전설", p: .00035 }, { id: "bx_lk_jungle", kind: "kart", name: "정글 카트", tier: "전설", p: .00035 },
    // [추가 12-29] 🌟 전설 5종 추가: 카트 3 (은하 · 빙하 · 사탕) + 레이서 2 (여우 · 판다) — 각 0.035% · 기존 전설도 모두 70%로 (브로 0.21% · 전설 카트 각 0.035%)
    { id: "bx_lk_galaxy", kind: "kart", name: "은하 카트", tier: "전설", p: .00035 }, { id: "bx_lk_glacier", kind: "kart", name: "빙하 카트", tier: "전설", p: .00035 }, { id: "bx_lk_candy", kind: "kart", name: "사탕 카트", tier: "전설", p: .00035 },
    { id: "bx_char_fox", kind: "char", name: "여우 레이서", tier: "전설", p: .00035 }, { id: "bx_char_panda", kind: "char", name: "판다 레이서", tier: "전설", p: .00035 }];   // [추가 12-22] 🐭 전설 레이서 「브로」 0.3% (하이퍼 버닝이면 2배 · 선생님 지급도 돼요)
  const boxPrice = () => hyperOn() ? Math.ceil(BOX_PRICE0 / 2) : BOX_PRICE0;   // 🔥 하이퍼 버닝: 반값
  const hyMul = () => hyperOn() ? 2 : 1;   // 🔥 전설 · 특별 · 사황 확률 2배
  const boxOddsNow = () => { if (!hyperOn()) return BOX_ODDS; const L = BOX_ODDS[3][1] * 2, H = BOX_ODDS[2][1], R0 = BOX_ODDS[1][1]; return [["일반", 1 - L - H - R0], ["희귀", R0], ["영웅", H], ["전설", L]]; };
  const BOX_GOD = [{ id: "bx_ek_god", kind: "kart", name: "GOD", p: .000001 }];   // [추가 12-22] ✨ 「신」 등급: 0.0001% (사황보다 먼저 뽑아요 · 하이퍼 버닝과 상관없이 늘 같아요)
  const boxOwn = (uid, id) => !!uid && !!((((S.shop || {})[uid] || {}).own || {})[id]);
  const shopAll = () => [].concat(window.StoneDeco ? window.StoneDeco.LIST.map(d => Object.assign({ kind: "stone" }, d)) : [], window.BoardDeco ? window.BoardDeco.LIST : []);
  const shopDay = () => new Date(B.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 한국 날짜
  const shopOf = uid => (S.shop || {})[uid] || {};
  const decoOf = uid => { if (!uid || isAiUid(uid)) return null; const sh = shopOf(uid); return sh.deco && (sh.own || {})[sh.deco] ? sh.deco : null; };
  const bdecoOf = uid => { if (!uid || isAiUid(uid)) return null; const sh = shopOf(uid); return sh.bdeco && (sh.own || {})[sh.bdeco] ? sh.bdeco : null; };
  const shopCredited = new Set();
  function shopCredit(g) {
    if (!g || g.status !== "finished" || !S.uid || S.spectate || shopCredited.has(g.id)) return;
    if ((g.kind || game()) !== "alkkagi") return;   // [변경 12-14] 포인트는 알까기에서만
    const pl = (g.players && g.players.length ? g.players : [g.black, g.white]).filter(Boolean);
    if (!pl.includes(S.uid) || (shopOf(S.uid).got || {})[g.id]) { shopCredited.add(g.id); return; }
    shopCredited.add(g.id);
    const r = g.result || {}, won = r.winner === S.uid || (Array.isArray(r.ranks) && r.ranks[0] === S.uid) || (Array.isArray(g.ranks) && g.ranks[0] === S.uid);
    const add = won ? 3 : 1;   // [변경 12-14] 끝까지 하면 1 · 이기면 3
    const today = shopDay();
    D.tx(`shop/${S.uid}`, cur => {
      cur = cur || {}; cur.got = cur.got || {}; if (cur.got[g.id]) return;
      if (cur.d !== today) { cur.d = today; cur.dn = 0; }
      const give = Math.max(0, Math.min(add, SHOP_DAY_MAX - (cur.dn || 0)));
      cur.got[g.id] = 1; const ks = Object.keys(cur.got); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete cur.got[k];   // 오래된 기록은 정리
      cur.pts = (cur.pts || 0) + give; cur.tot = (cur.tot || 0) + give; cur.dn = (cur.dn || 0) + give;
      return cur;
    }).then(res => { const sh = shopOf(S.uid); if (res && res.committed) toast((sh.dn || 0) >= SHOP_DAY_MAX ? e("🛍️ 오늘 포인트를 다 모았어요 ({0}/{0})", SHOP_DAY_MAX) : e("🛍️ +{0} 포인트! (상점에서 꾸며요)", add), "good"); }).catch(() => shopCredited.delete(g.id));
  }
  let shopModal = null, shopTab = "stone", mixSel = [];
  function stonePv(c, x, y, r, skin, deco, t = 1200) {   // [추가 12-14] 미리보기: 내 바둑돌(티어 테두리 = 뒤) + 장신구(위)
    const full = skin && window.StoneSkin && window.StoneSkin.full && window.StoneSkin.full(skin, 1);
    c.save(); c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = r * .3; c.shadowOffsetY = r * .12;
    if (full) window.StoneSkin.draw(c, x, y, r, 1, skin);
    else { const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .08, x, y, r); g.addColorStop(0, "#6a6a70"); g.addColorStop(.55, "#19191c"); g.addColorStop(1, "#050507"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.restore();
    if (!full && skin && window.StoneSkin) window.StoneSkin.draw(c, x, y, r, 1, skin);
    if (deco && window.StoneDeco) window.StoneDeco.draw(c, x, y, r, deco, t);
  }
  function shopPreview(cv, d, t = 1200) {   // 작은 미리보기 (바둑돌 / 바둑판)
    const c = cv.getContext("2d"), W = cv.width; c.clearRect(0, 0, W, W);
    if (d.kind === "board") {
      const m = W * .08, S = W - 2 * m, wd = c.createLinearGradient(m, m, m + S, m + S); wd.addColorStop(0, "#ecc683"); wd.addColorStop(1, "#c89448"); c.fillStyle = wd; c.fillRect(m, m, S, S);
      window.BoardDeco.under(c, m, m, S, d.id, t); c.strokeStyle = "rgba(50,30,8,.5)"; c.lineWidth = 1; for (let k = 0; k < 7; k++) { const p = m + S * (.08 + k * .14); c.beginPath(); c.moveTo(m + S * .08, p); c.lineTo(m + S * .92, p); c.stroke(); c.beginPath(); c.moveTo(p, m + S * .08); c.lineTo(p, m + S * .92); c.stroke(); }
      window.BoardDeco.over(c, m, m, S, d.id, t);
    } else stonePv(c, W / 2, W * .56, W * .26, game() === "alkkagi" ? stoneSkinOf(S.uid) : null, d.id, t);   // [변경 12-14] 내 티어 바둑돌 위에 얹어서 보여 줘요
  }
  function boxSpPreview(cv, d) {   // [추가 12-16] 🎁 특별 보상 미리보기 (바둑돌 · 카트)
    const c = cv.getContext("2d"), W = cv.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W);
    if (d.kind === "kart" && window.Kart) { window.Kart.preview(cv, 0, d.id, "kart"); return; }
    if (d.kind === "char" && window.Kart) { const ci = window.Kart.CHARS.findIndex(c => c.req && c.req.id === d.id); window.Kart.preview(cv, Math.max(0, ci), "practice", "char"); return; }   // [추가 12-22] 🐭 레이서
    if (window.StoneSkin) { const sk = d.skin || d.id, r = W * .34; c.save(); c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = r * .3; c.shadowOffsetY = r * .1; window.StoneSkin.draw(c, W / 2, W / 2, r, 1, sk); c.restore(); }
  }
  // ===== [추가 12-18] 🎬 전설 · 특별 뽑기 연출 (축구 게임 특별 카드처럼) =====
  //  [변경 12-18] ⓪ 어두운 하늘에 폭죽이 펑펑 터지다가 번쩍! → ① 큰 창 가득 「전설」 / 「특별」 글자가 쾅! 떨어지고 잠시 머물며 불꽃이 솟아요
  //  → ② 글자가 사라진 뒤에야 바둑알은 위에서 빙글빙글 떨어지고, 카트는 왼쪽 화면 밖에서 달려 들어와요 → ③ 카드 테두리 · 이름 · [확인] (모두 약 6초)
  //  화면을 누르면 바로 마지막 장면으로 넘어가요.
  let empBoltNext = 0, empBolt = null;
  function empBolts(ctx, t, W, H, gold) {   // [추가 12-22] 👑 사황 연출: 하늘을 가르는 붉은 번개
    if (t < .2) { empBoltNext = .3; empBolt = null; }
    if (t > empBoltNext) { const x0 = W * (.1 + Math.random() * .8), pts = [[x0, -10]]; let x = x0, y = -10; while (y < H * (.55 + Math.random() * .35)) { y += 30 + Math.random() * 50; x += (Math.random() - .5) * 120; pts.push([x, y]); } empBolt = { pts, at: t }; empBoltNext = t + (t < 4.2 ? .35 + Math.random() * .5 : 1.2 + Math.random() * 1.5); }
    if (!empBolt) return; const age = t - empBolt.at; if (age > .28) return; const a = 1 - age / .28;
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineJoin = "round";
    for (const [w, c] of gold ? [[14, `rgba(255,200,0,${.3 * a})`], [6, `rgba(255,230,120,${.85 * a})`], [2, `rgba(255,255,255,${a})`]] : [[14, `rgba(255,0,0,${.25 * a})`], [6, `rgba(255,60,40,${.8 * a})`], [2, `rgba(255,255,255,${a})`]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); empBolt.pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    if (age < .06) { ctx.fillStyle = gold ? `rgba(255,220,80,${.22 * a})` : `rgba(255,30,30,${.18 * a})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
  }
  function boxCinema(item, sp, dup) {
    const god = item.tier === "신", emp = item.tier === "사황" || god, sp0 = item.tier === "특별" || emp, kart = !!(sp && sp.kind === "kart");   // [추가 12-22] ✨ 신: 금빛 연출   // [추가 12-22] 👑 사황: 붉은 연출
    const root = document.createElement("div"); root.className = `bxc ${god ? "god" : emp ? "emp" : sp0 ? "sp" : "leg"}${kart ? " kart" : ""}`; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", e("{0} 등장!", e(item.tier)));
    root.innerHTML = `<canvas class="bxc-fx" aria-hidden="true"></canvas><div class="bxc-tunnel" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="bxc-beam l" aria-hidden="true"></div><div class="bxc-beam r" aria-hidden="true"></div>
      <div class="bxc-flash" aria-hidden="true"></div>
      ${emp ? `<div class="bxc-crack" aria-hidden="true"></div><div class="bxc-sigil" aria-hidden="true"><i></i><i></i></div>` : ""}<div class="bxc-tier" aria-hidden="true"><b>${esc(e(item.tier))}</b><small>${god ? "GOD" : emp ? "EMPEROR" : sp0 ? "SPECIAL" : "LEGEND"}</small></div>
      <div class="bxc-card"><div class="bxc-rays" aria-hidden="true"></div><div class="bxc-frame" aria-hidden="true"></div><div class="bxc-badge">${god ? "✨ " + esc(e("신")) : emp ? "🩸 " + esc(e("사황")) : sp0 ? "✨ " + esc(e("특별")) : "👑 " + esc(e("전설"))}</div>
        <div class="bxc-item"><canvas width="300" height="300"></canvas><i class="bxc-trail" aria-hidden="true"></i></div>
        <div class="bxc-name">${esc(e(item.name))}</div><div class="bxc-kind">${god ? e("✨ 신 등급 카트") : emp ? (kart ? e("👑 사황 카트") : e("👑 사황 바둑돌")) : kart ? (item.tier === "전설" ? e("🌟 전설 카트") : e("🏎️ 특별 카트")) : sp && sp.kind === "char" ? e("🐭 전설 카트 레이서") : sp ? e("⚫ 특별 바둑알") : item.kind === "board" ? e("🟫 바둑판 꾸미기") : e("⚫ 바둑돌 장식")}</div></div>
      <div class="bxc-info"><p>${dup ? dupText(dup) : god ? e("✨ 신 등급! 백만 번에 한 번 나오는 황금 카트예요. 카트 게임 「레이서 · 카트 고르기」에서 탈 수 있어요") : emp ? (kart ? e("👑 사황 카트! 가장 높은 등급이에요. 카트 게임 「레이서 · 카트 고르기」에서 탈 수 있어요") : e("👑 사황 바둑돌! 가장 높은 등급이에요. 프로필 「바둑돌 스킨」에서 골라요")) : sp && sp.kind === "char" ? e("👑 전설 레이서! 카트 게임 「레이서 · 카트 고르기」에서 고를 수 있어요") : sp ? (kart ? e("✨ 아주 드문 카트예요! 카트 게임에서 「레이서 · 카트 고르기」로 탈 수 있어요") : e("✨ 아주 드문 바둑돌이에요! 프로필 「바둑돌 스킨」에서 고를 수 있어요")) : e("새 장식을 얻었어요! 상점에서 장착할 수 있어요")}</p>
        <button type="button" class="btn primary lg bxc-ok">${e("확인")}</button></div>
      <button type="button" class="bxc-skip">${e("건너뛰기 ⏭")}</button>`;
    document.body.appendChild(root);
    const fx = root.querySelector(".bxc-fx"), ctx = fx.getContext("2d"), cv = root.querySelector(".bxc-item canvas");
    let W = 0, H = 0, dpr = 1; const fit = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; fx.width = W * dpr; fx.height = H * dpr; }; fit(); addEventListener("resize", fit);
    const pal = god ? ["#ffd700", "#fff3b0", "#ffffff", "#e8b520", "#ffe066"] : emp ? ["#ff1a1a", "#b30000", "#ff5a1f", "#ffffff", "#ffcf3f"] : sp0 ? ["#ff4fd8", "#b14bff", "#5ad1ff", "#ffffff", "#ffd36b"] : ["#ffcf3f", "#ff8a1f", "#ff4b1f", "#fff2b0", "#ffffff"];
    const P = []; let run = true, t0 = performance.now(), last = t0, done = false, burst = false;
    const emitFlame = (n, x0, x1, y, pw) => { for (let i = 0; i < n; i++) P.push({ x: x0 + Math.random() * (x1 - x0), y: y + Math.random() * 20, vx: (Math.random() - .5) * 40, vy: -(160 + Math.random() * 260) * pw, life: 0, max: .6 + Math.random() * .8, r: 18 + Math.random() * 40, c: pal[Math.random() * 3 | 0], fl: 1 }); };
    const RK = []; let nextRk = .05;   // [변경 12-18] 🎆 폭죽: 아래에서 솟아올라 하늘에서 펑!
    const fwCols = god ? ["#ffd700", "#ffffff", "#fff3b0", "#ffe066", "#ffb300", "#b8860b"] : emp ? ["#ff1a1a", "#ff3b3b", "#ffcf3f", "#ffffff", "#ff6b00", "#8b0000"] : sp0 ? ["#ff4fd8", "#c084fc", "#5ad1ff", "#ffffff", "#fde68a", "#f472b6"] : ["#ffd84a", "#ff8a1f", "#ff4b4b", "#ffffff", "#fff2b0", "#4ade80"];
    const launch = () => RK.push({ x: W * (.15 + Math.random() * .7), y: H + 10, vx: (Math.random() - .5) * 80, vy: -(H * (.95 + Math.random() * .45)), ty: H * (.12 + Math.random() * .35), c: fwCols[Math.random() * fwCols.length | 0] });
    const boom = (x, y, c) => { const n = 60 + (Math.random() * 30 | 0), c2 = fwCols[Math.random() * fwCols.length | 0], v0 = 180 + Math.random() * 160; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * .1, v = v0 * (.85 + Math.random() * .3); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1 + Math.random() * .6, r: 1.6 + Math.random() * 1.6, c: i % 3 ? c : c2, sp: 1, fw: 1 }); } P.push({ x, y, vx: 0, vy: 0, life: 0, max: .25, r: 46, c: "#ffffff", fl: 1 }); };
    const emitSpark = (n, x, y) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 700; P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0, max: .6 + Math.random() * .9, r: 1.5 + Math.random() * 2.5, c: pal[3 + (Math.random() * 2 | 0)], sp: 1 }); } };
    const draw = now => {
      if (!run) return; const dt = Math.min(.05, (now - last) / 1000), t = (now - t0) / 1000; last = now;
      if (!done && t > 1.25 && t < 3.6) { emitFlame(Math.round(W / 60), 0, W, H + 10, 1); emitFlame(4, 0, W * .12, H * .7, 1.3); emitFlame(4, W * .88, W, H * .7, 1.3); }
      else if (t > 3.6 || done) emitFlame(Math.round(W / 220), 0, W, H + 10, .7);
      if (!burst && t > 4.55) { burst = true; emitSpark(140, W / 2, H * .45); }
      if (t > nextRk && (t < 1.3 || (!done && t < 4) || Math.random() < .4)) { launch(); if (t < 1.3) launch(); nextRk = t + (t < 1.3 ? .22 : .75 + Math.random() * .6); }
      for (let i = RK.length - 1; i >= 0; i--) { const q = RK[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += H * .55 * dt; if (q.y <= q.ty || q.vy >= 0) { boom(q.x, q.y, q.c); RK.splice(i, 1); } }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = "rgba(0,0,0,.42)"; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = "lighter";   // 지난 장면을 살짝 남겨 꼬리가 생겨요
      for (const q of RK) { ctx.fillStyle = "#fff"; ctx.shadowColor = q.c; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = .6; ctx.fillStyle = q.c; ctx.fillRect(q.x - 1, q.y, 2, 22); ctx.globalAlpha = 1; }
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.life += dt; if (q.life > q.max) { P.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; if (q.fw) { q.vx *= 1 - 1.6 * dt; q.vy = q.vy * (1 - 1.6 * dt) + 140 * dt; } else if (q.sp) q.vy += 600 * dt; else { q.vx += (Math.random() - .5) * 120 * dt; q.r *= 1 - .5 * dt; }
        const k = 1 - q.life / q.max, g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * (q.sp ? 3 : 1)); g.addColorStop(0, q.c); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = k * (q.sp ? 1 : .3); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (q.sp ? 3 : 1), 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (emp) empBolts(ctx, t, W, H, god);   // ⚡ 붉은 번개
      if (kart && window.Kart) { if (!cv._k || emp) { cv._k = 1; window.Kart.preview(cv, 0, sp.id, "bare"); } } else if (sp) boxSpPreview(cv, sp); else shopPreview(cv, item, now);
      requestAnimationFrame(draw);
    };
    const finish = () => { if (done) return; done = true; root.classList.add("end"); setTimeout(() => root.querySelector(".bxc-ok")?.focus(), 50); };
    const close = () => { run = false; removeEventListener("resize", fit); root.classList.add("out"); setTimeout(() => root.remove(), 320); };
    root.querySelector(".bxc-ok").onclick = close; root.querySelector(".bxc-skip").onclick = ev => { ev.stopPropagation(); finish(); };
    root.addEventListener("click", ev => { if (!done && !ev.target.closest(".bxc-ok")) finish(); });
    root.addEventListener("keydown", ev => { if (ev.key === "Escape") { done ? close() : finish(); } });
    requestAnimationFrame(() => root.classList.add("go")); setTimeout(finish, 6000);   // [고침 12-18] 컴퓨터의 「애니메이션 효과 끄기(동작 줄이기)」가 켜져 있어도 연출을 보여 줘요 (예전엔 바로 마지막 장면으로 건너뛰었어요)
    requestAnimationFrame(draw);
    root.tabIndex = -1; root.focus();
  }
  // [추가 12-23] 🎯 확정 뽑기: 사황 확정 100,000 · 전설 확정 10,000 (가지고 있지 않은 것 중에서 나와요 · 다 가지면 못 뽑아요)
  const SURE = { emp: { price: 100000, tier: "사황", name: "사황 확정 뽑기", icon: "👑" }, leg: { price: 10000, tier: "전설", name: "전설 확정 뽑기", icon: "🌟" } };
  const surePool = (k, own) => (k === "emp" ? BOX_EMPEROR.map(d => ({ d, sp: 1 })) : shopAll().filter(d => d.tier === "전설").map(d => ({ d })).concat(BOX_CHARS.map(d => ({ d, sp: 1 })))).filter(x => !own[x.d.id]);
  function sureHtml(pts, own) {
    return `<div class="shop-sure">${Object.entries(SURE).map(([k, c]) => { const left = surePool(k, own).length; return `<button type="button" class="sure-btn sure-${k}" data-sure="${k}" ${pts < c.price || !left ? "disabled" : ""}><span class="sure-ic" aria-hidden="true">${c.icon}</span><span class="sure-tx"><b>${e(c.name)}</b><small>${left ? e("안 가진 {0} {1}가지 중 하나 확정", c.tier, left) : e("{0} 등급을 모두 가졌어요", c.tier)}</small></span><span class="sure-pr">⭐ ${c.price.toLocaleString()}</span></button>`; }).join("")}</div>`;
  }
  async function sureDraw(k) {
    const c = SURE[k]; let item = null, sp = null;
    if (!confirm(e("⭐ {0}포인트로 「{1}」을 뽑을까요?", c.price.toLocaleString(), c.name))) return;
    const rP = Math.random();
    try {
      const r = await D.tx(`shop/${S.uid}`, cur0 => { const cs = cur0 || {}; cs.own = cs.own || {}; if ((cs.pts || 0) < c.price) return; const L = surePool(k, cs.own); if (!L.length) return;
        const pick = L[Math.floor(rP * L.length)]; sp = pick.sp ? pick.d : null; item = pick.sp ? Object.assign({ tier: c.tier }, pick.d) : pick.d;
        cs.pts -= c.price; cs.own[item.id] = 1; cs.boxN = (cs.boxN || 0) + 1; if (k === "emp") cs.empN = (cs.empN || 0) + 1; else cs.legN = (cs.legN || 0) + 1; cs.sureN = (cs.sureN || 0) + 1; return cs; });
      if (!(r && r.committed) || !item) return toast(e("포인트가 모자라거나 더 뽑을 게 없어요"), "bad");
    } catch (err) { return toast(friendlyErr(err), "bad"); }
    if (shopModal && shopModal.result) shopModal.result(item, sp);
  }
  function openShop() {
    if (!S.uid || !S.cid) return toast(e("로그인한 뒤 상점을 열 수 있어요"), "bad");
    const m = modal(`<div class="shop"><div class="shop-head"><h3>🛍️ ${e("포인트 상점")}</h3><div class="shop-pts" id="shop-pts"></div></div>
      <p class="muted shop-rule">${e("알까기 경기를 끝까지 하면 1포인트, 이기면 3포인트 · 하루 최대 {0}포인트 (다른 게임은 포인트가 없어요). 바둑돌 장식은 알까기 돌에 붙어 상대에게도 보이고, 바둑판 꾸미기는 내 알까기 판에 보여요.", SHOP_DAY_MAX)}</p>
      <div id="shop-sure"></div>
      <div class="seg shop-tabs" id="shop-tabs"><button type="button" data-st="stone">⚫ ${e("바둑돌 장식")}</button><button type="button" data-st="board">🟫 ${e("바둑판 꾸미기")}</button><button type="button" data-st="box">🎁 ${e("랜덤박스")}</button><button type="button" data-st="mix">🔁 ${e("재조합")}</button></div>
      <div class="shop-grid" id="shop-grid"></div><div class="foot"><button type="button" class="btn" data-close>${e("닫기")}</button></div></div>`);
    m.el.querySelector(".modal").classList.add("shop-modal");
    const draw = () => {
      const sh = shopOf(S.uid), own = sh.own || {}, pts = sh.pts || 0;
      m.el.querySelector("#shop-pts").innerHTML = `⭐ <b>${pts}</b> ${e("포인트")}<small>${e("오늘 {0}/{1}", sh.d === shopDay() ? (sh.dn || 0) : 0, SHOP_DAY_MAX)}</small>`;
      m.el.querySelector("#shop-sure").innerHTML = sureHtml(pts, own); m.el.querySelectorAll("[data-sure]").forEach(b => b.onclick = () => sureDraw(b.dataset.sure));
      m.el.querySelectorAll("#shop-tabs button").forEach(b => { b.classList.toggle("on", b.dataset.st === shopTab); b.onclick = () => { shopTab = b.dataset.st; draw(); }; });
      const grid = m.el.querySelector("#shop-grid");
      if (shopTab === "box") {
        const nOwn = shopAll().filter(d => own[d.id]).length;
        grid.innerHTML = `<div class="shop-box"><div class="shop-box-art" aria-hidden="true">🎁</div><b>${e("랜덤박스")}</b>
          <p class="muted">${e("바둑돌 장식 · 바둑판 꾸미기 {0}가지 중 하나가 나와요.", shopAll().length)}<br>${e("일반 80% · 희귀 17% · 영웅 2.5% · 전설 0.5%")}<br>✨ ${e("아주 드물게: 학생이 그린 특별 바둑돌 · 특별 카트 · 🎄 린린돌 · ⛄ 별별돌 · 🌊 찬찬돌 · 🍩 링링돌")}<br>👑 ${e("전설 레이서 「브로」 0.21% · 전설 카트 · 레이서 각 0.035%")}<br>${e("이미 가진 것이 나오면: 영웅 30 · 희귀 15 · 일반 10포인트를 돌려받고, 전설 · 특별은 🔁 재조합 재료로 쌓여요.")}</p>
          ${(() => { const pv = Math.min(BOX_PITY - 1, sh.pity || 0), nx = pv + 1, left = BOX_PITY - nx; return `<div class="box-pity"><div class="bp-top"><span>🎯 ${e("이번이 {0}번째 뽑기", nx)}</span><b>${left === 0 ? e("이번엔 전설 · 특별 확정!") : e("{0}번째에 전설 · 특별 확정 (앞으로 {1}번)", BOX_PITY, BOX_PITY - pv)}</b></div><div class="bp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${BOX_PITY}" aria-valuenow="${pv}"><i style="width:${(pv / (BOX_PITY - 1) * 100).toFixed(1)}%"></i></div><small>${e("{0}번째 뽑기까지 전설 · 특별이 안 나오면 {0}번째에는 무조건 나와요 (나오면 처음부터 다시 세요)", BOX_PITY)}</small></div>`; })()}
          ${hyperOn() ? `<div class="hy-shop">🔥 ${e("하이퍼 버닝! 반값 · 전설 · 특별 · 사황 확률 2배")}</div>` : ""}<button type="button" class="btn good lg" id="shop-box-open" ${pts < boxPrice() ? "disabled" : ""}>⭐ ${hyperOn() ? `<s>${BOX_PRICE0}</s> ` : ""}${boxPrice()} ${e("열기")}</button><small class="muted">${e("모은 장식 {0}/{1}", nOwn, shopAll().length)}</small></div>`;
        grid.querySelector("#shop-box-open").onclick = openBox; return;
      }
      if (shopTab === "mix") {   // [변경 12-23] 🔁 재조합: 가진 장식 + 쌓인 전설 · 특별 재료(중복) 5~10개를 녹여요 · 이미 가진 건 안 나와요
        const spare = sh.spare || {}, E = mixEntries(own, spare), cnt = tk => mixSel.filter(x => x === tk).length;
        mixSel = mixSel.filter(tk => { const en = E.find(x => x.tk === tk); return en && cnt(tk) <= en.max; });
        const sel = mixSel, mo = mixOdds(sel), pct = x => (x * 100).toFixed(x < .1 ? 1 : 0) + "%", okN = sel.length >= MIX_MIN && sel.length <= MIX_MAX;
        grid.innerHTML = `<div class="shop-mix-head"><div><b>🔁 ${e("재조합")}</b><p class="muted">${e("가진 장식이나 🔁 재료(중복으로 쌓인 전설 · 특별) {0}~{1}개를 골라 녹이면 새 것이 하나 나와요. 고른 것은 사라지고, 이미 가진 것은 나오지 않아요.", MIX_MIN, MIX_MAX)}<br>${e("👑 전설 · 특별 5개 이상이면 내가 없는 전설 · 특별 확정! ✨ 같은 특별 재료 5개를 넣으면 내가 없는 다른 특별 확정!")}</p>
            <div class="mix-odds">${mo.sp5 ? `<b class="mix-sure">✨ ${e("다른 특별 확정!")}</b>` : mo.leg5 ? `<b class="mix-sure">✨ ${e("전설 · 특별 확정!")}</b>` : sel.length ? `${e("지금 확률")}: <span class="t-전설">${e("전설")} ${pct(mo.odds[3][1])}</span> · <span class="t-영웅">${e("영웅")} ${pct(mo.odds[2][1])}</span> · <span class="t-희귀">${e("희귀")} ${pct(mo.odds[1][1])}</span> · ✨ ${e("특별 {0}배", mo.spMul.toFixed(1).replace(/\.0$/, ""))}` : ""}</div></div>
          <div class="shop-mix-go"><button type="button" class="btn" id="shop-mix-auto" title="${e("낮은 등급부터 10개를 골라요 (끼고 있는 장식은 빼요)")}">⚡ ${e("자동으로 10개 고르기")}</button><span class="mix-n">${sel.length}/${MIX_MAX}</span><button type="button" class="btn good lg" id="shop-mix-go" ${okN ? "" : "disabled"}>🔁 ${sel.length < MIX_MIN ? e("{0}개 더 골라요", MIX_MIN - sel.length) : e("재조합하기")}</button></div></div>
          ${E.length ? E.map(en => { const n = cnt(en.tk); return `<button type="button" class="shop-item mix t-${esc(en.tier)}${n ? " picked" : ""}${en.spare ? " spare" : ""}" data-mix="${esc(en.tk)}" aria-pressed="${!!n}"><canvas data-pv="${esc(en.tk)}" width="120" height="120"></canvas><b>${esc(e(en.d.name))}</b><span class="shop-tier">${esc(e(en.tier))}${en.spare ? " · 🔁 " + e("재료 ×{0}", en.max) : ""}</span>${n ? `<i class="mix-chk">${en.spare ? n + "/" + en.max : sel.indexOf(en.tk) + 1}</i>` : ""}</button>`; }).join("") : `<p class="empty" style="grid-column:1/-1">${e("아직 가진 장식이 없어요. 랜덤박스나 상점에서 먼저 모아 보세요!")}</p>`}`;
        grid.querySelectorAll("canvas[data-pv]").forEach(cv => { const en = E.find(x => x.tk === cv.dataset.pv); if (!en) return; if (en.sp) boxSpPreview(cv, en.d); else shopPreview(cv, en.d); });
        grid.querySelectorAll("[data-mix]").forEach(b => b.onclick = () => { const tk = b.dataset.mix, en = E.find(x => x.tk === tk), n = cnt(tk); if (!en) return;
          if (n >= en.max) mixSel = mixSel.filter(x => x !== tk);   // 다 골랐으면 한 번 더 누를 때 모두 빼요
          else if (mixSel.length < MIX_MAX) mixSel.push(tk); else return toast(e("{0}개까지만 고를 수 있어요", MIX_MAX), ""); draw(); });
        grid.querySelector("#shop-mix-auto")?.addEventListener("click", () => {   // [추가 12-29] ⚡ 낮은 등급부터 10개 자동 고르기 (끼고 있는 바둑알 · 바둑판 장식은 빼요)
          const RK = { "일반": 0, "희귀": 1, "영웅": 2, "전설": 3, "특별": 4 }, worn = new Set([sh.deco, sh.bdeco].filter(Boolean)), pick = [];
          const L = E.filter(en => !(en.tk.startsWith("o:") && worn.has(en.d.id))).sort((a, b) => (RK[a.tier] ?? 9) - (RK[b.tier] ?? 9) || (a.spare ? 1 : 0) - (b.spare ? 1 : 0));
          for (const en of L) for (let k = 0; k < en.max && pick.length < MIX_MAX; k++) pick.push(en.tk);
          if (!pick.length) return toast(e("고를 수 있는 장식이 없어요"), "");
          mixSel = pick; draw(); if (pick.length < MIX_MIN) toast(e("재조합하려면 {0}개 이상 있어야 해요", MIX_MIN), "");
        });
        grid.querySelector("#shop-mix-go")?.addEventListener("click", doMix); return;
      }
      const L = shopAll().filter(d => d.kind === shopTab), cur = shopTab === "board" ? sh.bdeco : sh.deco;
      grid.innerHTML = L.map(d => { const has = !!own[d.id], on = cur === d.id; return `<div class="shop-item t-${esc(d.tier)}${on ? " on" : ""}"><canvas data-pv="${d.id}" width="120" height="120"></canvas><b>${esc(e(d.name))}</b><span class="shop-tier">${esc(e(d.tier))}</span>
        ${has ? `<button type="button" class="btn sm ${on ? "" : "primary"}" data-equip="${d.id}">${on ? e("장착 중 ✓") : e("장착하기")}</button>` : `<button type="button" class="btn sm good" data-buy="${d.id}" ${pts < d.price ? "disabled" : ""}>⭐ ${d.price}</button>`}</div>`; }).join("");
      grid.querySelectorAll("canvas[data-pv]").forEach(cv => { const d = L.find(x => x.id === cv.dataset.pv); d && shopPreview(cv, d); });
      grid.querySelectorAll("[data-buy]").forEach(b => b.onclick = async () => {
        const d = L.find(x => x.id === b.dataset.buy); if (!d) return;
        if (!(await confirmBox(e("장식 사기"), e("「{0}」을(를) ⭐ {1} 포인트에 살까요?", e(d.name), d.price), e("사기")))) return;
        try { const r = await D.tx(`shop/${S.uid}`, cur0 => { const c = cur0 || {}; c.own = c.own || {}; if (c.own[d.id] || (c.pts || 0) < d.price) return; c.pts -= d.price; c.own[d.id] = 1; if (d.kind === "board") c.bdeco = d.id; else c.deco = d.id; return c; });
          if (r && r.committed) toast(e("✨ 「{0}」 샀어요! 바로 장착했어요", e(d.name)), "good"); else toast(e("포인트가 모자라요"), "bad"); } catch (err) { toast(friendlyErr(err), "bad"); }
      });
      grid.querySelectorAll("[data-equip]").forEach(b => b.onclick = async () => { const key = shopTab === "board" ? "bdeco" : "deco", curId = shopOf(S.uid)[key], id = b.dataset.equip; try { await D.set(`shop/${S.uid}/${key}`, curId === id ? null : id); } catch (err) { toast(friendlyErr(err), "bad"); } });
    };
    // [변경 12-23] 🔁 재조합 5~10개 · 고르는 단위(토큰): "o:id" = 가진 장식(사라져요) · "s:id" = 쌓인 전설/특별 재료 한 개
    //  · 높은 등급을 많이 넣을수록 높은 등급이 잘 나와요 · 전설/특별 5개 이상이면 없는 전설/특별 확정 · 같은 특별 재료 5개면 없는 다른 특별 확정 · 이미 가진 건 안 나와요
    const mixDef = id => shopAll().find(d => d.id === id) || BOX_SPECIAL.find(d => d.id === id) || BOX_CHARS.find(d => d.id === id) || null;
    const mixTier = d => !d ? "" : BOX_SPECIAL.includes(d) ? "특별" : d.tier;
    function mixEntries(own, spare) {
      const out = shopAll().filter(d => own[d.id]).map(d => ({ tk: "o:" + d.id, d, tier: d.tier, max: 1 }));
      for (const [id, n] of Object.entries(spare || {})) { const d = mixDef(id); if (d && n > 0) out.push({ tk: "s:" + id, d, tier: mixTier(d), max: n, spare: true, sp: !shopAll().includes(d) }); }
      return out.filter(x => x.spare).concat(out.filter(x => !x.spare));   // 🔁 재료가 맨 앞
    }
    function mixOdds(tks) {
      const W0 = { "일반": 0, "희귀": 1, "영웅": 2, "전설": 4, "특별": 4 }, L = tks.map(tk => mixDef(tk.slice(2))).filter(Boolean), T = L.map(mixTier);
      const q = Math.min(1, T.reduce((a, t) => a + (W0[t] || 0), 0) / 40), leg5 = T.filter(t => t === "전설" || t === "특별").length >= 5;
      const sc = {}; tks.forEach(tk => { if (tk.startsWith("s:") && BOX_SPECIAL.some(d => "s:" + d.id === tk)) sc[tk] = (sc[tk] || 0) + 1; }); const sp5 = Object.entries(sc).find(([, n]) => n >= 5);
      const pL = .01 + .01 * q, pH = .025 + .075 * q, pR = .17 + .13 * q, spMul = 2 + 2 * q;
      return { q, leg5, sp5: sp5 ? sp5[0].slice(2) : null, spMul, odds: [["일반", 1 - pL - pH - pR], ["희귀", pR], ["영웅", pH], ["전설", pL]] };
    }
    const MIX_MIN = 5, MIX_MAX = 10;
    async function doMix() {
      const tks = mixSel.slice(0, MIX_MAX); if (tks.length < MIX_MIN) return;
      const mo = mixOdds(tks), nm = [...new Set(tks)].map(tk => { const d = mixDef(tk.slice(2)), n = tks.filter(x => x === tk).length; return e((d || {}).name || tk) + (n > 1 ? " ×" + n : ""); });
      if (!(await confirmBox(e("재조합"), e("「{0}」 {1}개를 녹여서 새 것 하나를 만들까요? 고른 것은 사라져요.", nm.join(" · "), tks.length) + (mo.sp5 ? " " + e("✨ 같은 특별 5개! 내가 없는 다른 특별이 확정으로 나와요.") : mo.leg5 ? " " + e("✨ 전설 · 특별 5개 이상! 내가 없는 전설 · 특별이 확정으로 나와요.") : ""), e("재조합하기")))) return;
      const r0 = Math.random(), roll = Math.random(), r2 = Math.random();
      let sp = null, tier = "일반";
      if (!mo.leg5) {
        { let a0 = 0; for (const d of BOX_SPECIAL) { a0 += d.p * mo.spMul; if (r0 < a0) { sp = d; break; } } }
        { let acc = 0; for (const [t, p] of mo.odds) { acc += p; if (roll < acc) { tier = t; break; } } }
      }
      let item = null, refund = 0, fail = "";
      try {
        const r = await D.tx(`shop/${S.uid}`, cur0 => {
          const c = cur0 || {}; c.own = c.own || {}; c.spare = c.spare || {}; fail = "";
          const need = {}; tks.forEach(tk => need[tk] = (need[tk] || 0) + 1);
          for (const [tk, n] of Object.entries(need)) { const id = tk.slice(2); if (tk.startsWith("o:") ? !c.own[id] : (c.spare[id] || 0) < n) return; }
          const usedO = tks.filter(tk => tk.startsWith("o:")).map(tk => tk.slice(2));
          const freshS = d => !c.own[d.id], freshL = d => !c.own[d.id] && !usedO.includes(d.id);
          let pick = null, ps = null;
          if (mo.sp5) { const L = BOX_SPECIAL.filter(d => freshS(d) && d.id !== mo.sp5); if (!L.length) { fail = "sp"; return; } ps = L[Math.floor(r2 * L.length)]; }
          else if (mo.leg5) { const L = shopAll().filter(d => d.tier === "전설" && freshL(d)).map(d => ({ d })).concat(BOX_SPECIAL.filter(freshS).map(d => ({ d, sp: 1 }))); if (L.length) { const x = L[Math.floor(r2 * L.length)]; if (x.sp) ps = x.d; else pick = x.d; } else tier = "전설"; }
          if (!ps && !pick && sp && !mo.leg5) { if (freshS(sp)) ps = sp; else { const L = BOX_SPECIAL.filter(freshS); if (L.length) ps = L[Math.floor(r2 * L.length)]; } }   // 가진 특별이 나오면 안 가진 특별로 바꿔요
          if (!ps && !pick) { const inTier = shopAll().filter(d => d.tier === tier && freshL(d)), any = shopAll().filter(freshL), pool = inTier.length ? inTier : any; if (pool.length) pick = pool[Math.floor(r2 * pool.length)]; }
          for (const [tk, n] of Object.entries(need)) { const id = tk.slice(2); if (tk.startsWith("o:")) { delete c.own[id]; if (c.deco === id) c.deco = null; if (c.bdeco === id) c.bdeco = null; } else { c.spare[id] -= n; if (c.spare[id] <= 0) delete c.spare[id]; } }
          refund = 0; sp = ps;
          if (ps) { item = Object.assign({ tier: "특별" }, ps); c.own[ps.id] = 1; c.spN = (c.spN || 0) + 1; }
          else if (pick) { item = pick; c.own[pick.id] = 1; if (pick.tier === "전설") c.legN = (c.legN || 0) + 1; }
          else { item = { id: "_none", tier: "일반", name: "모두 모았어요!", kind: "stone" }; c.pts = (c.pts || 0) + BOX_REFUND * 3; refund = BOX_REFUND * 3; }
          c.mixN = (c.mixN || 0) + 1; return c;
        });
        if (fail === "sp") { return toast(e("다른 특별을 이미 모두 가지고 있어서 만들 수 없어요"), "bad"); }
        if (!(r && r.committed)) { mixSel = []; draw(); return toast(e("고른 장식을 찾을 수 없어요. 다시 골라 주세요"), "bad"); }
      } catch (err) { return toast(friendlyErr(err), "bad"); }
      mixSel = []; draw();
      if (item.id === "_none") return toast(e("모든 장식을 이미 모았어요! {0}포인트를 돌려받았어요", refund), "good");
      boxResult(item, sp, false);
    }
    async function openBox() {
      let sp = null, emp = null, god = null; { const r0 = Math.random(); let a0 = 0; for (const d of BOX_GOD) { a0 += d.p; if (r0 < a0) { god = d; break; } }   /* [변경 12-22] 신 등급은 하이퍼 버닝 2배 없음 */ if (!god) for (const d of BOX_EMPEROR) { a0 += d.p * hyMul(); if (r0 < a0) { emp = d; break; } } if (!emp) for (const d of BOX_SPECIAL) { a0 += d.p * hyMul(); if (r0 < a0) { sp = d; break; } } if (!emp && !sp) for (const d of BOX_CHARS) { a0 += d.p * hyMul(); if (r0 < a0) { sp = d; break; } } }   // [추가 12-16] ✨ 특별 보상 먼저 · [추가 12-22] 👑 사황은 그보다 먼저
      if (god) { sp = god; emp = god; }
      const roll = Math.random(); let acc = 0, tier = "일반"; for (const [t, p] of boxOddsNow()) { acc += p; if (roll < acc) { tier = t; break; } }
      const pool = shopAll().filter(d => d.tier === tier), item0 = sp ? Object.assign({ tier: god ? "신" : emp ? "사황" : "특별" }, sp) : pool[Math.floor(Math.random() * pool.length)] || shopAll()[0], rP = Math.random();
      let dup = false, item = item0, sp0 = sp, pityHit = false;
      try {
        const r = await D.tx(`shop/${S.uid}`, cur0 => { const c = cur0 || {}; const price = boxPrice(); if ((c.pts || 0) < price) return; c.own = c.own || {}; c.pts -= price;
          item = item0; sp = sp0; pityHit = false;
          if ((c.pity || 0) + 1 >= BOX_PITY && item.tier !== "전설" && item.tier !== "특별" && item.tier !== "사황" && item.tier !== "신") {   // [추가 12-18] 🎯 천장: 50번째 뽑기는 전설 · 특별 확정 (가능하면 내가 없는 것)
            const cand = shopAll().filter(d => d.tier === "전설" && !c.own[d.id]).map(d => ({ d })).concat(BOX_SPECIAL.filter(d => !c.own[d.id]).map(d => ({ d, sp: 1 })));
            const L0 = cand.length ? cand : shopAll().filter(d => d.tier === "전설").map(d => ({ d })), pick = L0[Math.floor(rP * L0.length)];
            sp = pick.sp ? pick.d : null; item = pick.sp ? Object.assign({ tier: "특별" }, pick.d) : pick.d; pityHit = true;
          }
          c.pity = item.tier === "전설" || item.tier === "특별" || item.tier === "사황" || item.tier === "신" ? 0 : (c.pity || 0) + 1; if (item.tier === "사황") c.empN = (c.empN || 0) + 1; if (item.tier === "신") c.godN = (c.godN || 0) + 1;   // 전설 · 특별이 나오면 천장 숫자가 처음부터
          dup = c.own[item.id] ? giveDup(c, item) : false; if (!dup) c.own[item.id] = 1; c.boxN = (c.boxN || 0) + 1; if (item.tier === "전설") c.legN = (c.legN || 0) + 1; if (sp) c.spN = (c.spN || 0) + 1; return c; });   // [추가 12-17] 특별 뽑은 횟수 (칭호용)   // [추가 12-16] 전설 뽑은 횟수 (칭호용)
        if (!(r && r.committed)) return toast(e("포인트가 모자라요"), "bad");
      } catch (err) { return toast(friendlyErr(err), "bad"); }
      if (pityHit) toast(e("🎯 천장 {0}번째! 전설 · 특별 확정이에요", BOX_PITY), "good");
      boxResult(item, sp, dup);
    }
    function boxResult(item, sp, dup) {   // [변경 12-18] 랜덤박스 · 재조합 결과 창 (같이 써요)
      const hiT = item.tier === "전설" || item.tier === "특별" || item.tier === "사황" || item.tier === "신";
      if (hiT && dup) { toast(`🔁 ${e(item.name)} — ${dupText(dup)}`, "good"); return; }   // [변경 12-29] 이미 가진 전설 · 특별은 등장 장면 없이 바로 (재조합 재료로)
      if (hiT) return boxCinema(item, sp, dup);   // [추가 12-18] 🎬 전설 · 특별은 특별 카드 연출 (내가 없던 것을 뽑았을 때만)
      const big = item.tier === "전설" || item.tier === "영웅" || item.tier === "특별";
      const rm = modal(`<div class="box-reveal t-${esc(item.tier)}${big ? " big" : ""}"><div class="box-burst" aria-hidden="true"></div><canvas width="200" height="200" id="box-cv"></canvas>
        <b class="box-tier">${esc(e(item.tier))}${big ? " !!!" : ""}</b><h3>${esc(e(item.name))}</h3><p class="muted">${dup ? dupText(dup) : sp ? (sp.kind === "kart" ? e("✨ 아주 드문 카트예요! 카트 게임에서 「레이서 · 카트 고르기」로 탈 수 있어요") : e("✨ 아주 드문 바둑돌이에요! 프로필 「바둑돌 스킨」에서 고를 수 있어요")) : e("새 장식을 얻었어요! 상점에서 장착할 수 있어요")}</p>
        <div class="foot" style="justify-content:center"><button type="button" class="btn primary" data-close>${e("확인")}</button></div></div>`);
      const cv = rm.el.querySelector("#box-cv"); let run = true; const t0 = performance.now(); const loop = () => { if (!run || !document.body.contains(cv)) return; if (sp) boxSpPreview(cv, sp); else shopPreview(cv, item, performance.now()); requestAnimationFrame(loop); }; loop();
    }
    draw();
    shopModal = { refresh: draw, result: (item, sp) => boxResult(item, sp, false) };
    const obs = new MutationObserver(() => { if (!document.body.contains(m.el)) { shopModal = null; obs.disconnect(); } }); obs.observe($("#modal-root"), { childList: true });
  }

  function renderGame() {
    const g = S.curGame;
    if (!g) return;
    shopCredit(g);   // [추가 12-14] 🛍️ 경기가 끝나면 포인트
    if (game() === "draw") { $(".players-row")?.classList.add("hidden"); return renderDraw(g); }
    if (game() === "kart") { $(".players-row")?.classList.add("hidden"); $("#dr-side")?.classList.add("hidden"); $("#dr-pick")?.classList.add("hidden"); return renderKart(g); }
    $("#dr-side")?.classList.add("hidden"); $("#dr-pick")?.classList.add("hidden");
    $(".players-row")?.classList.remove("hidden");
    const moves = g.moves || [];
    const bbt = game() === "baseball" ? window.Baseball.turn(g) : null;   // [추가] 야구는 투수·타자 차례가 번갈아 와요
    const turnColor = bbt ? bbt.color : moves.length % 2 === 0 ? 1 : 2;
    const mc = myColor(g);
    const st = settings();
    const kind = game(), isOmok = kind === "omok", isAk = kind === "alkkagi", isBb = kind === "baseball";
    $("#g-num-btn").textContent = e("번호");
    $("#g-num-btn").classList.toggle("hidden", !isOmok);

    const modeTxt = g.mode === "rank" ? e("🏆 랭크전") : e("🎮 일반전");
    const typeTxt = g.matchType === "ai" ? `AI ${AI_NAMES[g.aiLevel] || ""}` : (MATCH_NAMES[g.matchType] || "");
    $("#g-title").textContent = `${modeTxt} · ${typeTxt}`;
    $("#g-spec-tag").classList.toggle("hidden", !S.spectate);
    $("#g-num-btn").classList.toggle("on", S.showNumbers);
    $("#g-resign-btn").classList.toggle("hidden", S.spectate || g.status !== "active" || !mc);
    $("#g-void-btn").classList.toggle("hidden", !(S.isMaster && (g.status === "active" || g.status === "waiting")));
    renderEmojiBar(g);
    if (!isAk && !(isOmok && g.item)) { const ab = $("#ak-dice"); ab && ab.classList.add("hidden"); document.querySelectorAll(".ak-roll").forEach(x => x.remove()); }   // [수정 12-24] 아이템전이 아닌 화면(카트 등)에는 주사위 장면이 남지 않게

    const renderPcard = (el, uid, color) => {
      const isTurn = g.status === "active" && turnColor === color;
      el.classList.toggle("turn", isTurn);
      const isMe = !S.spectate && uid === S.uid;
      const left = g.tm ? g.tm[color === 1 ? "f" : "s"] - (isTurn ? B.now() - (g.turnAt || g.createdAt) : 0)
        : g.moveLimit ? (isTurn ? omLimit(g, color) - (B.now() - (g.turnAt || g.createdAt)) : g.moveLimit) : null;
      const full = g.tm ? (g.tm0 || 600000) : ((isTurn ? omLimit(g, color) : g.moveLimit) || 1);
      const pct = left === null ? 100 : Math.max(0, Math.min(100, Math.round(left / full * 100)));
      el.innerHTML = `
        <div class="top">
          ${isBb ? `<span class="bb-side ${color === 1 ? "away" : "home"}">${color === 1 ? e("원정") : e("홈")}</span>` : `<span class="stone ${color === 1 ? "b" : "w"}"></span>`}${isAk ? `<span class="ak-left">×${window.Alkkagi.aliveCount(akIsRevealed(g) ? akPos(g) : window.Alkkagi.posOf(moves, g.init), color)}</span>` : ""}
          ${nameTag(uid, "", { level: g.aiLevel, withTitle: 1 })}
          ${isMe ? `<span class="you">나</span>` : ""}
          <span class="sp"></span>
          <span class="muted" style="font-size:.82em">${scoreText(uid)}</span>
          <span class="clk">${left === null ? "∞" : fmt(left)}</span>
        </div>
        ${titleBadge(uid, "sm") ? `<div class="pc-ttl">${titleBadge(uid, "sm")}</div>` : ""}
        <div class="timer"><i style="width:${pct}%"></i></div>`;
    };
    renderPcard($("#pcard-black"), g.black, 1);
    renderPcard($("#pcard-white"), g.white, 2);

    const statusEl = $("#g-status");
    { const gd = $("#bb-guide"); if (gd && !(isBb && g.status === "active")) gd.classList.add("hidden"); }
    statusEl.classList.remove("warn");
    if (g.status === "waiting") {
      const iAmReady = !!(g.ready && g.ready[S.uid]);
      statusEl.textContent = !mc ? "선수들의 준비를 기다리는 중…" : iAmReady ? "상대방의 준비 완료를 기다리는 중…" : "경기가 배정되었어요! 아래 [준비 완료!]를 눌러 시작하세요.";
    } else if (g.status === "active") {
      const turnUid = turnColor === 1 ? g.black : g.white;
      if (isBb) {
        const bs = bbt.st, inn = e("{0}회 {1}", bs.inn, bs.half ? e("말") : e("초"));
        const pit = bbt.pitColor === 1 ? g.black : g.white, bat = bbt.batColor === 1 ? g.black : g.white, nm = u => nameOf(u, { level: g.aiLevel });
        if (bbt.phase === "play") statusEl.textContent = g.play && g.play.res && BBPlay.stageOf(g.play, B.now()) === "res" ? e("⚾ {0} · 인플레이 결과!", inn) : g.play && g.play.res ? e("⚾ {0} · 인플레이!", inn) : mc === bbt.batColor ? e("🏃 {0} · 인플레이! 방향키 ↑ 2루 · ← 3루 · ↓ 홈 · → 귀루 (Space 출발)", inn) : mc === bbt.pitColor ? e("🧤 {0} · 인플레이! 수비는 자동으로 송구해요", inn) : e("{0} · 인플레이!", inn);
        else statusEl.textContent = mc === bbt.pitColor ? (bbt.phase === "pitch" ? e("⚾ {0} · 내가 투수! 구종을 고르고 던질 곳을 눌러요", inn) : e("⚾ {0} · 공이 날아가요! {1} 타석", inn, nm(bat)))
          : mc === bbt.batColor ? (bbt.phase === "pitch" ? e("🏏 {0} · 내가 타자! {1} 투수가 공을 고르는 중…", inn, nm(pit)) : e("🏏 {0} · 지금! 🏏를 공 위치에 맞추고 타이밍 맞춰 휘둘러!", inn))
          : e("{0} · {1} 투수 vs {2} 타자", inn, nm(pit), nm(bat));
        bbGuide(g, bbt, mc);
      } else if (isAk) {
        statusEl.textContent = mc === turnColor ? (g.item && !akIsRevealed(g) ? e("내 차례예요! 🎲 행운 주사위가 굴러가요 ({0}수)", moves.length + 1) : e("내 차례예요! 알을 뒤로 당겨 방향을 정하고, 게이지가 원하는 파워일 때 놓으세요 ({0}수)", moves.length + 1))
          : e("{0} 차례예요 ({1}수)", nameOf(turnUid, { level: g.aiLevel }), moves.length + 1);
      } else if (mc === turnColor && g.item && !akIsRevealed(g)) {
        statusEl.textContent = e("내 차례예요! 🎲 행운 주사위가 굴러가요 ({0}수)", moves.length + 1);
      } else if (mc === turnColor && g.six && akDiceNow(g) && akDiceNow(g).pick === "rm" && akDiceNow(g).picked == null) {
        statusEl.textContent = e("✂️ 없앨 상대 돌을 골라 눌러 주세요! (빨간 동그라미)");
      } else if (mc === turnColor && g.six) {
        statusEl.textContent = S.ghost != null ? e("같은 자리를 한 번 더 누르거나 아래 [착수]를 누르세요!") : e("내 차례예요! 5개를 이으면 이겨요 ({0}수)", moves.length + 1);
      } else if (mc === turnColor) {
        statusEl.textContent = S.ghost != null ? (isOmok ? "같은 자리를 한 번 더 누르거나 아래 [착수]를 누르세요!" : "도착 칸을 한 번 더 누르거나 아래 [착수]를 누르세요!") : `내 차례입니다 (${moves.length + 1}수)`;
      } else {
        statusEl.textContent = `${nameOf(turnUid, { level: g.aiLevel })} 차례입니다 (${moves.length + 1}수)`;
      }
    } else if (g.status === "finished") {
      const res = g.result || {};
      statusEl.textContent = res.reason === "void" ? e("선생님이 이 경기를 무효 처리했어요. 점수에 반영되지 않아요.") : res.reason === "selfdrop" ? e("🚨 고의 낙구가 반복되어 경기가 끝났어요. 두 사람 모두 −{0}점이에요.", SD_PEN) : res.winner ? `${nameOf(res.winner, { level: g.aiLevel })} 승리! (${REASON_NAMES[res.reason] || ""})` : `무승부로 종료되었습니다. (${REASON_NAMES[res.reason] || ""})`;
    } else {
      statusEl.textContent = "취소된 경기입니다.";
    }

    // [추가] 바둑돌 스킨: 플래티넘 이상 티어면 돌에 티어 표시
    const skins = { 1: stoneSkinOf(g.black), 2: stoneSkinOf(g.white) };
    const vs = myVskin(g);                          // 승리의 스킨은 내 화면에서만 보여요
    { const bw = $("#view-game .board-wrap"); bw && bw.classList.remove("vic-sketch", "s0-sketch"); }
    // [변경] ❄️ 전교회장 에디션은 두 사람(그리고 관전자) 화면 모두에 보여요
    const presOn = g.kind === "alkkagi" && [g.black, g.white].some(u => u && presGranted(u) && (S.users[u] || {}).vskin === "pres");
    const boardTheme = presOn ? "pres" : vs === "board" ? "victory" : vs === "s0" ? "s0" : vs === "pres" ? "pres" : null;
    if (isBb) {
      boardView && boardView.set(Object.assign(bbViewProps(g), { role: !mc ? "watch" : mc === bbt.pitColor ? "pitch" : "bat", canAct: g.status === "active" && !S.spectate && mc === bbt.color, theme: boardTheme,
        aiSwing: g.matchType === "ai" && bbAiSw && g.pitch && bbAiSw.n === g.pitch.n ? bbAiSw : null }));
    } else if (isAk) {
      const dz = akDiceNow(g);
      const rv = !!dz && akIsRevealed(g);
      boardView && boardView.set({ decos: { 1: decoOf(g.black), 2: decoOf(g.white) }, boardDeco: bdecoOf(S.uid), moves, init: g.init || null, pre: rv && dz.pre ? dz.pre : null, preShot: rv && dz.ms ? dz.ms : null, blind: !!(akCurseOn(g, mc) && akCurseOn(g, mc).blind && mc === turnColor && !S.spectate), myColor: mc, canShoot: g.status === "active" && mc === turnColor && !S.spectate && (!g.item || (rv && !akItem(dz.id).skip)), flip: mc === 2, skins, boardTheme });
      akDiceBar(g);
    } else if (isOmok && g.six) {
      // [추가] 오목 아이템전
      const dz = akDiceNow(g), rv = !!dz && akIsRevealed(g), myTurn = g.status === "active" && mc === turnColor && !S.spectate;
      const cu = akCurseOn(g, mc);
      let ob = g.status === "finished" ? omBd(g) : omCur(g);
      if (myTurn && cu && cu.hide) ob = ob.map(v => v === 3 - mc ? 0 : v);   // 눈가리개: 상대 돌이 안 보여요
      const tc = akCurseOn(g, turnColor), picking = rv && myTurn && dz.pick === "rm" && dz.picked == null;
      boardView && boardView.set({ moves, board: ob, forbidden: g.status === "active" && g.item && g.curse && g.curse.ban ? g.curse.ban : [],
        hint: picking ? ob.map((v, i) => v === 3 - mc ? { i, lv: 9 } : null).filter(Boolean) : rv && myTurn && dz.hint ? dz.hint : [],
        blind: myTurn && cu && cu.ink ? cu.ink : null,
        ghost: g.status === "active" && S.ghost != null ? S.ghost : -1, ghostColor: turnColor, numbers: false, skins, boardTheme });
      akDiceBar(g);
    } else if (isOmok) {
      const showF = g.status === "active" && turnColor === 1 && mc === 1 && forbidShown(g);
      boardView && boardView.set({ moves, board: null, hint: [], blind: null, forbidden: showF ? window.Renju.forbiddenPoints(window.Renju.boardFromMoves(moves)) : [],
        ghost: g.status === "active" && S.ghost != null ? S.ghost : -1, ghostColor: turnColor, numbers: S.showNumbers, skins, boardTheme });
    }

    $("#g-confirm-btn").classList.toggle("hidden", !(g.status === "active" && mc === turnColor && st.confirmMove && S.ghost != null));
    const rb = $("#g-ready-btn");
    if (rb) rb.classList.toggle("hidden", !(g.status === "waiting" && mc && !(g.ready && g.ready[S.uid])));

    const ov = $("#board-overlay");
    if (g.status === "finished" && (isAk || isBb) && boardView && boardView.busy) {
      ov.classList.add("hidden");               // 알이 다 멈춘 뒤에 결과 창을 보여 줘요
    } else if (g.status === "finished" && !ov.dataset.dismissed) {
      const res = g.result || {};
      const iWon = mc && res.winner === S.uid;
      const iLost = mc && res.winner && res.winner !== S.uid;
      ov.classList.remove("hidden", "loss");
      if (iLost) ov.classList.add("loss");
      const title = res.reason === "void" ? e("경기 무효") : res.reason === "selfdrop" ? e("🚨 고의 낙구 제재") : !mc ? (res.winner ? `${nameOf(res.winner, { level: g.aiLevel })} 승리` : "무승부") : (iWon ? e("승리!") : iLost ? e("패배") : e("무승부"));
      const d = g.deltas && S.uid && g.deltas[S.uid];
      const pm = d && d.promo, pmTxt = pm ? `<div class="promo-result ${pm.state}">${esc(pm.note)}${pm.state === "start" || pm.state === "on" || pm.state === "draw" || pm.state === "weak" ? promoDots(pm) : ""}</div>` : "";
      const scHtml = d ? `<div class="score-box">${pmTxt}${d.counted ? `${d.delta >= 0 ? "+" : ""}${d.delta}점 (현재 ${S.users[S.uid]?.score ?? ""}점)` : esc(d.note || "연습 경기")}</div>${whyHtml(g, S.uid, d)}` : "";
      $("#ov-card").innerHTML = `
        <h2 class="${iWon ? "win" : iLost ? "loss" : ""}">${esc(title)}</h2>
        <p class="muted" style="margin:4px 0">${esc(REASON_NAMES[res.reason] || "")}</p>
        ${scHtml}
        <div class="foot" style="justify-content:center">
          <button type="button" class="btn" id="ov-view">${e("판 보기")}</button>
          <button type="button" class="btn primary" id="ov-home">${e("홈으로")}</button>
        </div>`;
      $("#ov-view").onclick = () => { ov.dataset.dismissed = "1"; ov.classList.add("hidden"); };
      $("#ov-home").onclick = () => leaveGame();
    } else if (g.status !== "finished") {
      delete ov.dataset.dismissed;
      ov.classList.add("hidden");
    }
  }

  function leaveGame() {
    if (S.reloadAfter) setTimeout(needReload, 400);   // [고침 12-29] 경기 중에 새 버전이 나왔으면 경기를 마치고 새로고침
    bellClearTimers(); drawUnsubscribe(); kartUnsubscribe(); taPaint(null); $("#bell-room")?.classList.add("hidden"); $("#bell-flip-btn")?.classList.add("hidden"); $("#dr-side")?.classList.add("hidden"); $("#dr-pick")?.classList.add("hidden");
    if (gameUnsub) { gameUnsub(); gameUnsub = null; }
    if (aiTimeout) { clearTimeout(aiTimeout); aiTimeout = null; }
    S.curGameId = null; S.curGame = null; S.selSq = -1; S.ghost = null;
    show(S.isMaster ? "admin" : "student");
  }

  // --- 매칭 · 초대 모달 ---
  // [추가] 다이아몬드 I은 다이아몬드 이상 학생과만 랭크전(랜덤 매치 · 1:1 선택 매치)을 할 수 있어요 (양쪽 모두)
  function isDia1(uid) {
    const u = S.users[uid]; if (!u || (u.placed || 0) < R.PLACEMENT_GAMES || !R.diamondDivs) return false;
    const sc = u.score ?? R.START_SCORE, mMin = (R.TIERS.find(t => t.id === "master") || { min: Infinity }).min;
    return sc >= R.diamondDivs()[2] && sc < mMin;
  }
  function isDiaUp(uid) { if (game() === "kart") return false; const u = S.users[uid]; return !!u && (u.placed || 0) >= R.PLACEMENT_GAMES && tierRank(R.tierOf(u.score ?? R.START_SCORE).id) >= tierRank("diamond"); }
  function rankPairOk(a, b) { return !((isDia1(a) && !isDiaUp(b)) || (isDia1(b) && !isDiaUp(a))); }

  function startRandomQueue() {
    if (!S.cid || !S.uid || queueInterval) return;   // [수정] 버튼을 여러 번 눌러도 매칭이 겹치지 않게
    if (dayOut()) return toast(e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", dayLimOf(S.uid)), "bad");   // [추가 12-18] 📅
    D.set(`queue/${S.uid}`, { at: B.now(), score: S.users[S.uid]?.score ?? R.START_SCORE });
    const m = modal(`<div class="searching">
      <div class="rings"><i></i><i></i></div>
      <h3>상대를 찾는 중…</h3>
      <p class="muted" style="font-size:.9em">비슷한 티어의 학생이 들어오면 바로 대국이 시작됩니다.${isDia1(S.uid) ? "<br>💎 다이아몬드 I은 다이아몬드 이상 학생과만 매칭돼요." : ""}</p>
      <button type="button" class="btn ghost" id="q-cancel">매칭 취소</button>
    </div>`);
    const stop = () => {
      if (queueInterval) { clearInterval(queueInterval); queueInterval = null; }
      D.remove(`queue/${S.uid}`).catch(() => {});
      m.close();
    };
    m.el.querySelector("#q-cancel").onclick = stop;
    // [수정] 바깥을 눌러 창이 닫혀도 매칭이 몰래 계속되던 문제 → 함께 취소
    m.el.addEventListener("click", ev => { if (ev.target === m.el) stop(); });
    queueInterval = setInterval(async () => {
      if (S.active[S.uid]) { stop(); return; }
      const entries = Object.entries(S.queue || {}).filter(([u]) => u !== S.uid && !S.active[u] && rankPairOk(S.uid, u));
      if (!entries.length) return;
      entries.sort((a, b) => a[0].localeCompare(b[0]));
      const [opp] = entries[0];
      if (S.uid < opp) {
        await D.update("", { [`queue/${S.uid}`]: null, [`queue/${opp}`]: null });
        const meFirst = Math.random() < 0.5;   // 동전은 한 번만 던져야 해요 (원본은 두 번 던져 "나 vs 나"가 생기는 버그가 있었음)
        const gid = await createPvp(meFirst ? S.uid : opp, meFirst ? opp : S.uid, "rank", "random", true);
        stop();
        openGame(gid, { spectate: false });
      }
    }, 1200);
  }

  function openChallengeModal(mode) {
    const idleList = Object.keys(S.users).filter(u => u !== S.uid && status(u) === "idle");
    const m = modal(`<h3>${mode === "rank" ? "1:1 선택 매치 상대 고르기" : "친구와 대전 상대 고르기"}</h3>
      <div class="pick-list">
        ${mode === "rank" && isDia1(S.uid) ? `<p class="muted" style="margin:0 0 8px">💎 ${e("다이아몬드 I은 다이아몬드 이상 학생과만 랭크전을 할 수 있어요.")}</p>` : ""}
        ${idleList.length ? idleList.map(u => { const no = mode === "rank" && !rankPairOk(S.uid, u);
          return `<button type="button" class="pick-item${no ? " locked" : ""}" data-opp="${u}"${no ? ` disabled title="${esc(e("다이아몬드 I은 다이아몬드 이상과만 랭크전을 할 수 있어요"))}"` : ""}><span>${nameTag(u)}</span><span class="muted">${no ? "🔒 " + esc(e("다이아몬드 이상만")) : scoreText(u)}</span></button>`; }).join("") : `<p class="empty">지금 도전할 수 있는 접속 중인 친구가 없습니다.</p>`}
      </div>
      <div class="foot"><button type="button" class="btn ghost" data-close>${e("닫기")}</button></div>`);
    m.el.querySelectorAll("[data-opp]").forEach(btn => {
      btn.onclick = async () => {
        const opp = btn.dataset.opp;
        if (mode === "rank" && !rankPairOk(S.uid, opp)) return toast(e("다이아몬드 I은 다이아몬드 이상 학생과만 랭크전을 할 수 있어요."), "bad");
        if (dayOut()) return toast(e("오늘 게임 {0}판을 모두 했어요. 내일 다시 만나요!", dayLimOf(S.uid)), "bad");   // [추가 12-18] 📅
        m.close();
        const invId = B.newKey();
        await D.set(`invites/${opp}`, { id: invId, from: S.uid, mode, at: B.now() });
        toast(`${nameOf(opp)} 학생에게 대결 신청을 보냈습니다!`, "good");
      };
    });
  }

  // [추가 12-14] 💎 다이아몬드 II 이상은 1:1 선택 매치(랭크전)를 거절할 수 없어요 — 10초 뒤 자동으로 시작
  function isDia2Up(uid) { if (game() === "kart") return false; const u = S.users[uid]; if (!u || (u.placed || 0) < R.PLACEMENT_GAMES || !R.diamondDivs) return false; return (u.score ?? R.START_SCORE) >= R.diamondDivs()[1]; }
  function showIncomingInvite(inv) {
    D.remove(`invites/${S.uid}`).catch(() => {});
    if (!S.users[inv.from] || S.active[S.uid] || S.active[inv.from]) return;
    const forced = inv.mode === "rank" && isDia2Up(S.uid) && rankPairOk(S.uid, inv.from);
    const m = modal(`<h3>대결 신청이 왔어요!</h3>
      <p style="line-height:1.6">${nameTag(inv.from)} 학생이 <b>${inv.mode === "rank" ? "🏆 랭크전 (1:1 선택 매치)" : "🎮 일반전"}</b>을 신청했습니다.</p>
      ${forced ? `<p class="inv-forced">💎 ${e("다이아몬드 II부터는 1:1 매치를 거절할 수 없어요.")} <b id="inv-cd">10</b>${e("초 뒤에 자동으로 시작해요!")}</p>` : ""}
      <div class="foot">
        ${forced ? "" : `<button type="button" class="btn ghost" id="inv-no">거절</button>`}
        <button type="button" class="btn primary" id="inv-yes">수락하고 시작!</button>
      </div>`, { lock: forced });
    let cdT = null;
    if (forced) { let left = 10; cdT = setInterval(() => { left--; const el = m.el.querySelector("#inv-cd"); if (el) el.textContent = left; if (left <= 0 || !m.el.isConnected) { clearInterval(cdT); if (m.el.isConnected) m.el.querySelector("#inv-yes").click(); } }, 1000); }
    const no = m.el.querySelector("#inv-no"); if (no) no.onclick = () => m.close();
    m.el.querySelector("#inv-yes").onclick = async () => {
      clearInterval(cdT); m.close();
      if (S.active[inv.from]) return toast("상대방이 이미 다른 경기를 시작했습니다.", "bad");
      if (inv.mode === "rank" && !rankPairOk(S.uid, inv.from)) return toast(e("다이아몬드 I은 다이아몬드 이상 학생과만 랭크전을 할 수 있어요."), "bad");
      const blackFirst = Math.random() < 0.5;
      let gid; try { gid = await createPvp(blackFirst ? inv.from : S.uid, blackFirst ? S.uid : inv.from, inv.mode, "select", true); } catch (err) { return toast(friendlyErr(err), "bad"); }   // [추가 12-18] 📅 오늘 다 했으면 여기서 막혀요
      openGame(gid, { spectate: false });
    };
  }

  // [추가] AI 랭크전 (플래티넘까지)
  // 이기면 얻는 점수: 브론즈·실버는 초급 15 / 중급 30 / 고급 40, 골드부터는 초급 0 / 중급 17 / 고급 30
  // 다이아(III·II·I)는 쉬움 0 / 보통 6 / 어려움 15 — 마스터 승급전은 친구와만
  const AI_RANK_WIN_LOW = { easy: 15, normal: 30, hard: 40 }, AI_RANK_WIN_HIGH = { easy: 0, normal: 17, hard: 30 }, AI_RANK_WIN_DIA = { easy: 0, normal: 0, hard: 10 }, AI_RANK_WIN_DIA1 = { easy: 0, normal: 0, hard: 5 }, AI_RANK_LOSS = 10, AI_RANK_LOSS_DIA = 15;
  // [수정] 다이아부터는 AI 어려움만 가능 — 이기면 +10, 지면 −15
  const aiIsDia = u => (u && u.score != null ? u.score : R.START_SCORE) >= aiDiaMin();
  const aiRankLoss = u => aiIsDia(u) ? AI_RANK_LOSS_DIA : AI_RANK_LOSS;
  const aiGoldMin = () => (R.TIERS.find(t => t.id === "gold") || { min: 1000 }).min;
  const aiRankWin = u => { const sc = u && u.score != null ? u.score : R.START_SCORE; return sc >= aiDia1Min() ? AI_RANK_WIN_DIA1 : sc >= aiDiaMin() ? AI_RANK_WIN_DIA : sc < aiGoldMin() ? AI_RANK_WIN_LOW : AI_RANK_WIN_HIGH; };
  const aiDia1Min = () => (R.diamondDivs ? R.diamondDivs()[2] : Infinity);   // [추가] 다이아 I: 어려움 AI 이기면 +5
  const aiDiaMin = () => (R.TIERS.find(t => t.id === "diamond") || { min: Infinity }).min;
  const aiMasterMin = () => (R.TIERS.find(t => t.id === "master") || { min: Infinity }).min;
  // AI로 올라갈 수 있는 한계: 플래티넘은 다이아 바로 아래까지(다이아 승급전은 친구와), 다이아는 마스터 바로 아래까지
  const aiRankCap = u => ((u && u.score != null ? u.score : R.START_SCORE) >= aiDiaMin() ? aiMasterMin() : aiDiaMin());
  function aiRankCheck(u) {
    if (!u) return { ok: false, why: e("학생 정보가 없어요.") };
    if ((u.placed || 0) < R.PLACEMENT_GAMES) return { ok: false, why: e("배치고사({0}판)는 친구와의 랭크전으로 먼저 끝내요.", R.PLACEMENT_GAMES) };
    if (u.promo && tierRank(u.promo.to) >= tierRank("diamond")) return { ok: false, why: e("다이아·마스터 승급전은 친구와의 랭크전에서만 할 수 있어요.") };
    const sc = u.score ?? R.START_SCORE;
    if (sc >= aiMasterMin() - 1) return { ok: false, why: e("마스터 승급전부터는 친구와의 랭크전에서만 할 수 있어요.") };
    if (sc >= aiDiaMin() - 1 && sc < aiDiaMin()) return { ok: false, why: e("다이아 승급전은 친구와의 랭크전에서만 할 수 있어요.") };
    return { ok: true };
  }
  function openAiRankModal() {
    if (S.active[S.uid]) return toast(e("이미 참여 중인 경기가 있어요."), "bad");
    const c = aiRankCheck(S.users[S.uid]);
    if (!c.ok) return toast(c.why, "bad");
    const W = aiRankWin(S.users[S.uid]), low = W === AI_RANK_WIN_LOW, dia = W === AI_RANK_WIN_DIA || W === AI_RANK_WIN_DIA1;
    const m = modal(`<h3>${e("AI 랭크전")}</h3>
      <p class="muted" style="margin:0 0 10px">${dia ? e("다이아부터는 어려움 AI와만 랭크전을 할 수 있어요. 이기면 +{0}점, 지면 −{1}점이에요.", W.hard, AI_RANK_LOSS_DIA) : e("다이아까지는 AI를 이겨도 점수를 올릴 수 있어요. 지면 {0}점이 깎여요.", AI_RANK_LOSS) + "<br>" + (low ? e("브론즈·실버는 AI를 이기면 점수를 더 많이 받아요.") : e("골드부터는 쉬움 AI를 이겨도 점수가 오르지 않아요."))}</p>
      <div class="pick-list">
        ${dia ? "" : `<button type="button" class="pick-item" data-lv="easy"><b>🌱 ${e("쉬움")} · ${W.easy ? e("이기면 +{0}점", W.easy) : e("이겨도 점수 없음")}</b><span class="muted">${e("초급 · 가끔 실수해요")}</span></button>
        <button type="button" class="pick-item" data-lv="normal"><b>⚔️ ${e("보통")} · ${e("이기면 +{0}점", W.normal)}</b><span class="muted">${e("중급 · 몇 수 앞을 읽어요")}</span></button>`}
        <button type="button" class="pick-item" data-lv="hard"><b>🔥 ${e("어려움")} · ${e("이기면 +{0}점", W.hard)}${dia ? " · " + e("지면 −{0}점", AI_RANK_LOSS_DIA) : ""}</b><span class="muted">${e("고급 · 깊게 읽는 강한 AI")}</span></button>
      </div>
      <p class="muted" style="font-size:.85em;margin:8px 0 0">${e("다이아 승급전과 마스터 승급전은 친구와의 랭크전에서만 할 수 있어요.")}</p>
      <div class="foot"><button type="button" class="btn ghost" data-close>${e("닫기")}</button></div>`);
    m.el.querySelectorAll("[data-lv]").forEach(btn => { btn.onclick = () => { m.close(); if (dia && btn.dataset.lv !== "hard") return toast(e("다이아부터는 어려움 AI와만 랭크전을 할 수 있어요."), "bad"); startAiGame("rank", btn.dataset.lv); }; });
  }
  function openAiModal() {
    const m = modal(`<h3>AI 난이도 선택</h3>
      <div class="pick-list">
        <button type="button" class="pick-item" data-lv="easy"><b>🌱 쉬움</b><span class="muted">입문 · 가끔 실수해요</span></button>
        <button type="button" class="pick-item" data-lv="normal"><b>⚔️ 보통</b><span class="muted">중급 · 몇 수 앞을 읽어요</span></button>
        <button type="button" class="pick-item" data-lv="hard"><b>🔥 어려움</b><span class="muted">고급 · 깊게 읽는 강한 AI</span></button>
      </div>
      <div class="foot"><button type="button" class="btn ghost" data-close>${e("닫기")}</button></div>`);
    m.el.querySelectorAll("[data-lv]").forEach(btn => {
      btn.onclick = () => { m.close(); startAiGame("normal", btn.dataset.lv); };
    });
  }

  // --- 이벤트 연결 & 부팅 ---
  window.addEventListener("DOMContentLoaded", async () => {
    // 제한 시간 갱신 (두 선수 중 누구 화면에서든 시간 초과 처리)
    timerInterval = setInterval(() => {
      const g = S.curGame;
      if (!g || g.status !== "active" || !(g.tm || g.moveLimit)) return;
      if (g.kind === "baseball" && g.play && g.play.n === (g.moves || []).length) return;   // [추가] 야구장 화면(주루 · 송구) 중에는 시간을 재지 않아요
      const moves = g.moves || [], turn = g.kind === "baseball" && window.Baseball ? window.Baseball.turn(g).color : moves.length % 2 === 0 ? 1 : 2;
      const el = turnElapsed(g);   // [수정] 기기 시계 차이로 바로 시간 초과되지 않게
      const leftOf = c => g.tm ? g.tm[c === 1 ? "f" : "s"] - (c === turn ? el : 0) : (c === turn ? omLimit(g, c) - el : g.moveLimit);   // [추가] 시간 폭탄
      const full = g.tm ? (g.tm0 || 600000) : (omLimit(g, turn) || g.moveLimit);
      for (const c of [1, 2]) {
        const left = leftOf(c);
        const box = $(c === 1 ? "#pcard-black" : "#pcard-white");
        const t = box && box.querySelector(".clk"), bar = box && box.querySelector(".timer");
        const pct = Math.max(0, Math.min(100, Math.round(left / full * 100)));
        if (t) { t.textContent = fmt(left); t.classList.toggle("low", left < (g.tm ? 30000 : 10000)); }
        if (bar) {
          bar.classList.toggle("warn", pct <= 35 && pct > 15); bar.classList.toggle("crit", pct <= 15);
          const bi = bar.querySelector("i"); if (bi) bi.style.width = pct + "%";
        }
      }
      if (leftOf(turn) <= 0 && myColor(g)) {
        finishGame(g, moves, { winner: turn === 1 ? g.white : g.black, reason: "timeout", moves: moves.length });
      }
    }, 250);

    $("#auth-role-tabs")?.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-role]");
      if (!btn) return;
      $$("#auth-role-tabs button").forEach(b => b.classList.toggle("on", b === btn));
      const role = btn.dataset.role;
      $("#login-form").classList.toggle("hidden", role === "join");
      $("#join-form").classList.toggle("hidden", role !== "join");
      $("#auth-cid-hint").textContent = role === "teacher" ? "(총관리자는 비워두세요)" : "";
      $("#login-id").placeholder = role === "teacher" ? "master (또는 admin)" : "예: kim01";
    });

    $("#demo-fill-master")?.addEventListener("click", () => {
      $("#auth-role-tabs [data-role='teacher']").click();
      $("#login-cid").value = ""; $("#login-id").value = "master"; $("#login-pw").value = "123456";
    });
    $("#demo-fill-stu")?.addEventListener("click", () => {
      $("#auth-role-tabs [data-role='student']").click();
      $("#login-cid").value = "3-2"; $("#login-id").value = "kim01"; $("#login-pw").value = "123456";
    });

    $("#setup-form")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target;
      const tname = f.tname.value.trim() || e("선생님");
      const pw = f.pw.value.trim();
      const cname = f.cname.value.trim();
      const cid = f.cid.value.trim().toLowerCase();
      const errEl = $("#setup-err");
      errEl.textContent = "";
      if (!CODE_RE.test(cid)) { errEl.textContent = "반 코드는 영문 소문자·숫자·하이픈(-) 2~12자여야 합니다."; return; }
      registering = true;
      try {
        const uid = await signUpOrIn("master", pw);
        const now = B.now();
        await B.update("", {
          "config/master": uid, "config/masterName": tname,
          [`classList/${cid}`]: { name: cname, teacherName: tname, createdAt: now },
          [`classes/${cid}/meta`]: { name: cname, teacherName: tname, createdAt: now },
          [`classes/${cid}/pub`]: { name: cname }
        });
        location.reload();
      } catch (err) { registering = false; errEl.textContent = friendlyErr(err); }
    });

    $("#login-form")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target;
      const cid = f.cid.value.trim().toLowerCase();
      const id = f.id.value.trim().toLowerCase();
      const pw = f.pw.value;
      const errEl = $("#login-err");
      errEl.textContent = "";
      const key = (id === "master" && !cid) ? "master" : accountKey(cid, id);
      try {
        if (cid) localStorage.setItem("omokClassCode", cid);
        await B.signIn(key, pw);
      } catch (err) { errEl.textContent = "로그인에 실패했습니다. 반 코드, 아이디, 비밀번호를 확인하세요."; }
    });

    $("#join-form")?.addEventListener("submit", async ev => {
      ev.preventDefault();
      const f = ev.target;
      const jcode = f.jcode.value.trim();
      const tname = f.tname.value.trim();
      const cname = f.cname.value.trim();
      const cid = f.cid.value.trim().toLowerCase();
      const pw = f.pw.value;
      const errEl = $("#join-err");
      errEl.textContent = "";
      if (!CODE_RE.test(cid)) { errEl.textContent = "반 코드 형식을 확인하세요."; return; }
      registering = true;
      try {
        if (await B.get(`classes/${cid}/pub`)) throw new Error("이미 사용 중인 반 코드입니다.");
        // [수정] 가입 코드는 로그인한 사람만 읽을 수 있어요 → 계정을 먼저 만들고 확인 (틀리면 방금 만든 계정 삭제)
        const uid = await signUpOrIn(accountKey(cid, "admin"), pw);
        const realCode = await B.get("config/joinCode");
        if (!realCode || realCode !== jcode) {
          await B.deleteSelf().catch(() => {});
          await B.signOut().catch(() => {});
          throw new Error("가입 코드가 올바르지 않습니다.");
        }
        const now = B.now();
        await B.update("", {
          [`members/${uid}`]: { cid, role: "admin" },
          [`classList/${cid}`]: { name: cname, teacherName: tname, createdAt: now },
          [`classes/${cid}/meta`]: { name: cname, teacherName: tname, owner: uid, createdAt: now },
          [`classes/${cid}/pub`]: { name: cname }
        });
        location.reload();
      } catch (err) { registering = false; errEl.textContent = friendlyErr(err); }
    });

    $$(".game-card").forEach(b => b.addEventListener("click", () => b.dataset.shop ? openShop() : setGame(b.dataset.game)));   // [추가 12-14] 🛍️ 상점 카드
    $("#stu-switch")?.addEventListener("click", () => show("pick"));
    $("#admin-switch")?.addEventListener("click", () => show("pick"));
    $("#pick-logout")?.addEventListener("click", logout);
    applyGameLook();
    $("#stu-logout")?.addEventListener("click", logout);
    $("#admin-logout")?.addEventListener("click", logout);

    $("#btn-rank-random")?.addEventListener("click", startRandomQueue);
    $("#btn-rank-select")?.addEventListener("click", () => openChallengeModal("rank"));
    $("#btn-norm-ai")?.addEventListener("click", openAiModal);
    $("#btn-rank-ai")?.addEventListener("click", openAiRankModal);
    $("#btn-norm-friend")?.addEventListener("click", () => openChallengeModal("normal"));
    $("#btn-hr-derby")?.addEventListener("click", () => window.BBDerby && window.BBDerby.open());

    $("#stu-side-tabs")?.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-stab]");
      if (!btn) return;
      $$("#stu-side-tabs button").forEach(b => b.classList.toggle("on", b === btn));
      S.stuSideTab = btn.dataset.stab;
      renderStudent();
    });

    $("#stu-side-body")?.addEventListener("click", ev => {
      const btn = ev.target.closest("[data-replay]");
      if (btn) openGame(btn.dataset.replay, { spectate: true });
    });

    $("#g-leave")?.addEventListener("click", async () => {
      const g = S.curGame;
      
      if (g && g.kind === "draw" && myColor(g)) { await drawLeave(g); return; }
      if (g && g.kind === "kart" && myColor(g)) { await kartLeave(g); return; }
      if (g && g.status === "waiting" && myColor(g)) {
        if (!await confirmBox("경기를 취소할까요?", "아직 시작하지 않은 배정 경기를 취소하고 나갑니다.", "취소하고 나가기", true)) return;
        await cancelGame(g.id);
      }
      // [수정] 진행 중인 AI 대전에서 나가면 경기가 '진행 중'으로 남아 랜덤 매치·대결 신청이 막히던 문제
      if (g && g.status === "active" && g.matchType === "ai" && myColor(g)) {
        if (!await confirmBox("AI 대전을 그만둘까요?", "진행 중인 AI 대전을 끝내고 나갑니다.", "그만두기", true)) return;
        await cancelGame(g.id);
      }
      leaveGame();
    });
    $("#g-ready-btn")?.addEventListener("click", async () => {
      const g = S.curGame;
      if (!g || g.status !== "waiting" || !myColor(g)) return;
      await D.tx(`games/${g.id}`, cur => {
        if (cur === null) return null;   // 처음엔 서버 값을 모를 수 있어요 → null을 돌려주면 서버 값으로 다시 시도해요
        if (!cur || cur.status !== "waiting") return;
        cur.ready = Object.assign({}, cur.ready, { [S.uid]: true });
        const need = cur.players ? cur.players.filter(u => !String(u).startsWith("ai:")) : [cur.black, cur.white];
        if (need.every(u => cur.ready[u])) { cur.status = "active"; cur.turnAt = B.now(); if (cur.kind === "draw" || cur.kind === "kart") cur.startedAt = B.now(); if (cur.kind === "draw") cur.phaseAt = B.now(); }
        return cur;
      });
    });
    $("#g-num-btn")?.addEventListener("click", () => { S.showNumbers = !S.showNumbers; renderGame(); });
    $("#g-confirm-btn")?.addEventListener("click", () => {
      if (S.ghost == null || !S.curGame) return;
      if (game() === "omok") { const idx = S.ghost; S.ghost = null; commitOmok(idx); return; }
    });
    $("#emo-bar")?.addEventListener("click", ev => { const b = ev.target.closest("[data-emo]"); if (b) sendEmoji(b.dataset.emo); });
    $("#g-void-btn")?.addEventListener("click", async () => {
      const g = S.curGame;
      if (!g || !S.isMaster) return;
      if (!await confirmBox(e("경기 무효"), e("{0} 대 {1} 경기를 지금 끝내고 무효로 처리할까요?<br>두 학생 모두 <b>점수·배치고사·승급전·하루 판수에 반영되지 않아요.</b>", esc(nameOf(g.black, { level: g.aiLevel })), esc(nameOf(g.white, { level: g.aiLevel }))), e("무효 처리"), true)) return;
      await voidGame(g);
    });
    $("#g-resign-btn")?.addEventListener("click", async () => {
      const g = S.curGame;
      if (!g || g.status !== "active") return;
      if (!await confirmBox("기권할까요?", "기권하면 상대방의 승리로 경기가 종료됩니다.", "기권하기", true)) return;
      const winner = g.black === S.uid ? g.white : g.black;
      await finishGame(g, g.moves || [], { winner, reason: "resign", moves: (g.moves || []).length });
    });

    if (window.OMOK_NEEDS_CONNECT) { show("connect"); return; }

    await B.init();
    B.onAuth(async uid => {
      if (registering) return;   // [수정] 계정을 만드는 도중에 '모르는 계정'으로 보고 로그아웃시키던 문제
      clearClassListeners();
      S.uid = uid; S.isSuper = false; S.isMaster = false; lastKnownTier = null; lastPromoKey = undefined; pickedThisLogin = false;

      if (!uid) {
        const masterUid = await B.get("config/master").catch(() => null);
        if (!masterUid && B.mode !== "demo") show("setup"); else show("auth");
        return;
      }

      const masterUid = await B.get("config/master").catch(() => null);
      if (masterUid === uid) {
        S.isSuper = true; S.isMaster = true; S.loginKey = "master";
        S.masterName = (await B.get("config/masterName")) || e("선생님");
        B.on("classList", v => {
          S.classList = v || {};
          if (!S.cid && Object.keys(S.classList).length === 1) enterClass(Object.keys(S.classList)[0]);
          render();
        });
        window.Admin && window.Admin.boot();
        goHome();
        return;
      }

      const mem = await B.get(`members/${uid}`).catch(() => null);
      if (mem && mem.role === "admin" && mem.cid) {
        S.isMaster = true;
        S.loginKey = accountKey(mem.cid, "admin");
        await enterClass(mem.cid);
        window.Admin && window.Admin.boot();
        goHome();
        return;
      }
      if (mem && mem.cid) { await enterClass(mem.cid); goHome(); return; }

      await B.signOut();
      show("auth");
    });
  });

  window.App = {
    finishGame, streakUpd, isDia2Up, showIncomingInvite,   // [추가 12-14] 테스트 · 관리용
    glovePrevMult, gloveStarMult, rateKart, kartAiRate, gloveOf,   // [추가 12-15] 🧤 테스트용
    hyperCfgHtml, cleanCfgHtml, srewCfgHtml, seasonPtsText, seasonRewardMap, paySeasonRewards, hyperOn, titleBadge, ttlHtml, titleInfo, hasVictory, kartReqOk, ownedTitles, taKing, taLiveTitles, taUsed, taLim, boxCinema, openShop, shopAll, dayCfgHtml, dayUsed, dayLim, dayOut, dayLimOf, dayAdminBuild, dayAdminRender, bevicQual,   // [추가 12-17] ⚡ 테스트용
    tourneyAdminHtml, renderTourneyAdmin, ktReport, ktPlan, renderKtAdmin, ktTopHtml, kartSweep, tnOpenBracket, voidAllLive, softSeed, bbViewProps, sdData, sdUndo, sdClear, SD_DAYS, akShot: onShot, seasonBadges, sbadgeNums,
    game, setGame,
    S, B, D, R, $, $$, esc,
    CODE_RE, accountKey, AI_NAMES, MATCH_NAMES, REASON_NAMES, STATUS_KO, GAME_KO, statusText,
    settings, emblem, tierOfUid, nameOf, nameTag, scoreText, status, statusDot, fmtTime,
    toast, modal, confirmBox, show, render, enterClass, rankingOrder,
    createPvp, cancelGame, finalize, openGame, createMultiGame, akRoll, AK_ITEMS, omokTap, OM_ITEMS, bbKitRaw, vicEquip
  };
})();
