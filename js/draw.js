/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
/* 내가 그린 기린 그림: 한 명이 그림을 그리면 나머지가 글자로 맞히는 실시간 게임
   - 그림은 선(획) 조각으로 나눠 실시간으로 보내요 (draws/경기/s라운드/키)
   - 정답 단어는 살짝 감춰서 저장해요 (교실용) */
(function () {
  const WORDS = ("기린 사자 호랑이 코끼리 토끼 거북이 강아지 고양이 펭귄 돌고래 상어 문어 나비 개미 거미 달팽이 공룡 원숭이 판다 부엉이 " +
    "사과 바나나 포도 수박 딸기 당근 옥수수 피자 햄버거 김밥 라면 아이스크림 케이크 도넛 떡볶이 " +
    "자동차 자전거 비행기 기차 배 로켓 헬리콥터 버스 " +
    "우산 시계 안경 모자 가방 신발 연필 지우개 가위 책 의자 침대 컵 숟가락 냉장고 텔레비전 컴퓨터 휴대폰 열쇠 풍선 선물 " +
    "해 달 별 구름 비 눈사람 무지개 번개 산 바다 섬 나무 꽃 선인장 화산 " +
    "집 학교 병원 성 다리 등대 텐트 " +
    "축구공 농구 야구 수영 줄넘기 피아노 기타 북 " +
    "왕관 로봇 유령 천사 해적 마법사 경찰 소방관 의사 요리사 " +
    "눈 코 입 귀 손 발 하트 웃음 눈물").split(" ");
  // [추가 12-15] 🦒 이벤트 매치용 「캐치마인드」 스타일 단어 (동물 · 음식 · 물건 · 장소 · 직업 · 놀이 · 자연 · 탈것 · 동작 · 행사 · 몸)
  const CM_WORDS = ("고릴라 캥거루 하마 얼룩말 코알라 다람쥐 고슴도치 너구리 여우 늑대 곰 사슴 낙타 악어 뱀 개구리 올챙이 오리 닭 병아리 공작새 앵무새 독수리 갈매기 박쥐 두더지 햄스터 고래 해파리 불가사리 오징어 꽃게 새우 가재 조개 금붕어 메뚜기 잠자리 꿀벌 무당벌레 지렁이 애벌레 사마귀 " +
    "짜장면 짬뽕 탕수육 비빔밥 불고기 삼겹살 치킨 핫도그 샌드위치 스파게티 초밥 만두 김치 계란후라이 주먹밥 붕어빵 호떡 솜사탕 팝콘 감자튀김 아이스크림콘 컵라면 수박화채 팥빙수 생일케이크 바게트 우유 주스 콜라 파인애플 복숭아 체리 레몬 귤 감 밤 고구마 감자 양파 오이 가지 버섯 브로콜리 " +
    "칫솔 치약 비누 수건 거울 빗 드라이기 세탁기 청소기 선풍기 에어컨 전자레인지 밥솥 프라이팬 냄비 주전자 젓가락 포크 접시 머그컵 빨대 쓰레기통 시소 미끄럼틀 그네 정글짐 리코더 탬버린 실로폰 트라이앵글 바이올린 드럼 마이크 이어폰 카메라 망원경 현미경 돋보기 나침반 지구본 달력 " +
    "필통 공책 크레파스 물감 붓 자 풀 스테이플러 계산기 칠판 분필 책가방 실내화 운동화 장화 슬리퍼 양말 장갑 목도리 털모자 우비 넥타이 리본 단추 지퍼 반지 목걸이 귀걸이 손목시계 지갑 동전 열쇠고리 " +
    "놀이공원 회전목마 롤러코스터 관람차 동물원 수족관 도서관 박물관 미술관 우체국 소방서 경찰서 편의점 빵집 꽃집 미용실 영화관 수영장 운동장 교실 화장실 엘리베이터 에스컬레이터 신호등 횡단보도 지하철 터널 피라미드 에펠탑 " +
    "선생님 과학자 우주비행사 화가 가수 농부 어부 택배기사 경비원 마술사 광대 닌자 공주 왕자 기사 해녀 " +
    "숨바꼭질 술래잡기 줄다리기 팽이치기 딱지치기 제기차기 윷놀이 연날리기 비눗방울 눈싸움 썰매 스키 스케이트 서핑 낚시 캠핑 등산 줄넘기 훌라후프 볼링 탁구 배드민턴 테니스 골프 태권도 씨름 권투 양궁 " +
    "태양 초승달 보름달 별똥별 은하수 혜성 행성 블랙홀 화산 폭포 동굴 사막 오아시스 빙하 파도 소나기 태풍 회오리 안개 무지개다리 단풍잎 낙엽 새싹 해바라기 장미 튤립 민들레 벚꽃 연꽃 클로버 야자수 " +
    "소방차 구급차 경찰차 트럭 포크레인 오토바이 킥보드 유모차 잠수함 요트 열기구 비행선 우주선 " +
    "양치질 세수 샤워 하품 재채기 기지개 박수 윙크 물구나무 달리기 줄서기 낮잠 코골이 " +
    "생일파티 크리스마스트리 산타클로스 눈사람 할로윈 호박등 설날 세배 떡국 송편 보름달 불꽃놀이 졸업식 입학식 운동회 소풍 " +
    "눈썹 이빨 혀 배꼽 무릎 팔꿈치 손톱 발가락 머리카락 콧수염 " +
    "로봇청소기 드론 신호등 허수아비 등대 풍차 성냥 촛불 손전등 모래시계 저금통 자물쇠 사다리 우산꽂이 비상구" +
    // [추가 12-29] 🦒 캐치마인드 단어 300개 더
    " 치타 표범 재규어 하이에나 미어캣 수달 비버 스컹크 아르마딜로 나무늘보 개미핥기 오랑우탄 침팬지 알파카 라마 염소 양 젖소 돼지 말 당나귀 순록 들소 코뿔소 물개" +
    " 바다사자 바다표범 북극곰 백조 까마귀 참새 비둘기 홍학 타조 펠리컨 딱따구리 제비 까치 두루미 키위새 해마 랍스터 가오리 복어 메기 장어 사슴벌레 장수풍뎅이 매미 모기" +
    " 파리 반딧불이 전갈 카멜레온 이구아나 도마뱀 코브라 순대 어묵 튀김 김치찌개 된장찌개 갈비 냉면 칼국수 수제비 잡채 계란말이 마카롱 와플 팬케이크 쿠키 초콜릿 사탕 젤리" +
    " 껌 푸딩 빙수 군고구마 군밤 소시지 치즈 버터 식빵 크루아상 베이글 프레첼 타코 부리또 카레 오므라이스 돈가스 스테이크 샐러드 수프 요거트 오렌지 블루베리 망고 키위" +
    " 멜론 참외 석류 코코넛 아보카도 토마토 마늘 고추 호박 배추 무 리모컨 노트북 키보드 마우스 헤드폰 스피커 지도 액자 화분 꽃병 빗자루 쓰레받기 걸레 양동이" +
    " 다리미 옷걸이 바구니 상자 봉투 편지 우표 택배상자 손거울 립스틱 향수 팔찌 부츠 운동복 잠옷 비옷 수영복 선글라스 머리띠 바늘 실 망치 드라이버 톱 못" +
    " 삽 호미 물뿌리개 야구방망이 글러브 스노보드 자전거타기 인라인스케이트 트램펄린 모래놀이 공기놀이 사방치기 고무줄놀이 끝말잇기 가위바위보 보물찾기 퍼즐 레고 블록쌓기 인형 곰인형 장난감 요요 큐브 주사위" +
    " 카드놀이 체스 바둑 오목 첼로 트럼펫 플루트 하모니카 캐스터네츠 간호사 군인 조종사 기관사 판사 변호사 기자 작가 배우 댄서 운동선수 축구선수 미용사 제빵사 사진작가 건축가" +
    " 목수 정원사 사육사 수의사 약사 치과의사 대통령 왕 여왕 부엌 거실 놀이터 강당 체육관 시장 마트 카페 식당 공항 기차역 정류장 주차장 주유소 공원 캠핑장" +
    " 해수욕장 목장 농장 과수원 논 밭 숲 정글 눈보라 회오리바람 서리 고드름 우박 이슬 노을 일출 일몰 해일 지진 홍수 가뭄 단풍 개나리 진달래 무궁화" +
    " 코스모스 나팔꽃 네잎클로버 대나무 소나무 탱크 전투기 헬멧 낙하산 인공위성 외계인 병따개 국자 도마 칼 그릇 텀블러 도시락 소금 설탕 간장 케첩 마요네즈 지폐 신용카드" +
    " 영수증 전화기 스마트폰 태블릿 충전기 건전지 전구 콘센트 소파 책상 책장 옷장 서랍 커튼 이불 베개 담요 카펫 창문 문 계단 지붕 굴뚝 울타리 우편함").split(" ");
  const CHOOSE_MS = 12000, DRAW_MS = 80000, REVEAL_MS = 3000;
  const COLORS = ["#222222", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5", "#8e24aa", "#8d5524", "#ff80ab", "#ffffff"];
  const SIZES = [4, 9, 18];
  const BAD = ["시발", "씨발", "ㅅㅂ", "ㅆㅂ", "병신", "ㅂㅅ", "개새", "새끼", "ㅅㄲ", "좆", "존나", "ㅈㄴ", "미친", "ㅁㅊ", "닥쳐", "꺼져", "애미", "에미", "니미", "느금", "fuck", "shit", "bitch", "sex", "섹스", "바보", "멍청"];

  const norm = t => String(t || "").toLowerCase().replace(/[\s\-_.,!?~'"]/g, "");
  const enc = w => { try { return btoa(unescape(encodeURIComponent("kr:" + w))).split("").reverse().join(""); } catch { return ""; } };
  const dec = x => { try { return decodeURIComponent(escape(atob(String(x || "").split("").reverse().join("")))).slice(3); } catch { return ""; } };
  const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  const chosung = w => [...String(w)].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join("");
  const clean = t => { const s = String(t || "").slice(0, 14); const n = norm(s); return BAD.some(b => n.includes(b)) ? "🙊" : s; };
  // 한 글자만 다르면 '거의 맞았어요'
  function close(a, b) {
    a = norm(a); b = norm(b);
    if (!a || !b || a === b || Math.abs(a.length - b.length) > 1) return false;
    let diff = 0;
    if (a.length === b.length) { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++; return diff === 1; }
    const [s, l] = a.length < b.length ? [a, b] : [b, a];
    for (let i = 0, j = 0; j < l.length; j++) { if (s[i] === l[j]) i++; else diff++; }
    return diff === 1;
  }
  function pick3(used, list) {
    const L = list || WORDS, pool = L.filter(w => !(used || []).includes(w));
    const src = pool.length >= 3 ? pool : L.slice();
    const out = [];
    while (out.length < 3) { const w = src[Math.floor(Math.random() * src.length)]; if (!out.includes(w)) out.push(w); }
    return out;
  }
  const points = order => [10, 8, 7, 6, 5, 4, 4, 4][Math.max(0, order - 1)] || 3;

  // 귀여운 기린 낙서 (게임 고르기 그림)
  function doodle(ctx, W) {
    const u = W / 100;
    ctx.fillStyle = "#fffdf6"; ctx.fillRect(0, 0, W, W);
    ctx.strokeStyle = "#e8e2d0"; ctx.lineWidth = u * .4;
    for (let y = 12; y < 100; y += 8) { ctx.beginPath(); ctx.moveTo(0, y * u); ctx.lineTo(W, y * u); ctx.stroke(); }
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const st = (c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w * u; };
    ctx.fillStyle = "#ffd54f"; st("#6d4c1d", 1.6);
    ctx.beginPath(); ctx.moveTo(36 * u, 86 * u); ctx.lineTo(40 * u, 40 * u); ctx.quadraticCurveTo(42 * u, 28 * u, 52 * u, 26 * u); ctx.lineTo(56 * u, 30 * u); ctx.lineTo(50 * u, 42 * u); ctx.lineTo(50 * u, 62 * u);
    ctx.quadraticCurveTo(70 * u, 60 * u, 76 * u, 70 * u); ctx.lineTo(76 * u, 86 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#a1662f";
    [[44, 48], [44, 58], [58, 68], [68, 72], [46, 72], [42, 38]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x * u, y * u, 2.6 * u, 0, 7); ctx.fill(); });
    st("#6d4c1d", 1.6); ctx.beginPath(); ctx.moveTo(48 * u, 26 * u); ctx.lineTo(47 * u, 19 * u); ctx.moveTo(53 * u, 26 * u); ctx.lineTo(54 * u, 19 * u); ctx.stroke();
    ctx.fillStyle = "#6d4c1d"; ctx.beginPath(); ctx.arc(50 * u, 30 * u, 1.3 * u, 0, 7); ctx.fill();
    st("#e53935", 2.4); ctx.beginPath(); ctx.moveTo(14 * u, 22 * u); ctx.quadraticCurveTo(20 * u, 12 * u, 26 * u, 20 * u); ctx.stroke();
    st("#1e88e5", 2.4); ctx.beginPath(); ctx.arc(82 * u, 22 * u, 7 * u, 0, 7); ctx.stroke();
    ctx.fillStyle = "#43a047"; ctx.font = `900 ${9 * u}px system-ui,sans-serif`; ctx.textAlign = "center"; ctx.fillText("?", 82 * u, 25 * u);
  }

  class DrawBoardView {
    constructor(canvas, opts = {}) {
      this.cv = canvas; this.ctx = canvas.getContext("2d"); this.opts = opts;
      this.state = { canDraw: false, color: COLORS[0], size: SIZES[1] };
      this.strokes = {}; this.order = []; this.done = new Set(); this.mine = new Set();
      this.cur = null; this.pending = []; this.flushT = null;
      this._ro = new ResizeObserver(() => this.redraw()); this._ro.observe(canvas);
      if (!opts.mini) {
        canvas.style.touchAction = "none";
        this._down = e => this._start(e); this._move = e => this._go(e); this._up = e => this._end(e);
        canvas.addEventListener("pointerdown", this._down);
        canvas.addEventListener("pointermove", this._move);
        window.addEventListener("pointerup", this._up);
        canvas.addEventListener("pointercancel", this._up);
      }
      this.redraw();
    }
    destroy() {
      this._ro && this._ro.disconnect();
      if (this._down) { this.cv.removeEventListener("pointerdown", this._down); this.cv.removeEventListener("pointermove", this._move); window.removeEventListener("pointerup", this._up); this.cv.removeEventListener("pointercancel", this._up); }
      this.cv.style.touchAction = "";
    }
    set(n) { Object.assign(this.state, n || {}); this.cv.classList.toggle("can-draw", !!this.state.canDraw); }
    _size() {
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(120, Math.round((this.cv.clientWidth || 300) * dpr));
      if (this.cv.width !== W || this.cv.height !== W) { this.cv.width = this.cv.height = W; return true; }
      return false;
    }
    _bg() {
      const { ctx, cv } = this, W = cv.width;
      ctx.fillStyle = "#fffdf6"; ctx.fillRect(0, 0, W, W);
    }
    // 새 라운드: 판을 비워요
    reset() { this.strokes = {}; this.order = []; this.done.clear(); this.mine.clear(); this.cur = null; this.redraw(); }
    // 서버에서 받은 획들 (키 순서대로)
    feed(obj) {
      obj = obj || {};
      const keys = Object.keys(obj).sort();
      let needFull = false;
      for (const k of keys) {
        if (this.done.has(k)) continue;
        this.strokes[k] = obj[k]; this.done.add(k);
        if (this.mine.has(k)) continue;           // 내가 그린 건 이미 화면에 있어요
        if (obj[k] && obj[k].x) { needFull = true; continue; }
        if (this.order.length && k < this.order[this.order.length - 1]) needFull = true;
        this.order.push(k);
        if (!needFull) this._paint(obj[k]);
      }
      if (needFull) { this.order = Object.keys(this.strokes).sort(); this.redraw(); }
    }
    redraw() {
      if (this.opts.mini) { this._size(); doodle(this.ctx, this.cv.width); return; }
      this._size(); this._bg();
      const keys = Object.keys(this.strokes).sort();
      let start = 0;
      keys.forEach((k, i) => { if (this.strokes[k] && this.strokes[k].x) start = i + 1; });   // 마지막 '전체 지우기' 뒤부터만
      for (let i = start; i < keys.length; i++) this._paint(this.strokes[keys[i]]);
      if (this.cur) this._paint(this.cur);
    }
    _paint(s) {
      if (!s || s.x || !s.p) return;
      const { ctx, cv } = this, W = cv.width, k = W / 1000;
      const pts = String(s.p).split(" ").map(t => t.split(",").map(Number)).filter(a => a.length === 2 && isFinite(a[0]));
      if (!pts.length) return;
      ctx.strokeStyle = s.c || "#222"; ctx.fillStyle = s.c || "#222";
      ctx.lineWidth = Math.max(1, (s.w || 6) * W / 600); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (pts.length === 1) { ctx.beginPath(); ctx.arc(pts[0][0] * k, pts[0][1] * k, ctx.lineWidth / 2, 0, 7); ctx.fill(); return; }
      ctx.beginPath(); ctx.moveTo(pts[0][0] * k, pts[0][1] * k);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * k, pts[i][1] * k);
      ctx.stroke();
    }
    _pt(e) {
      const r = this.cv.getBoundingClientRect();
      const x = Math.round(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * 1000);
      const y = Math.round(Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) * 1000);
      return [x, y];
    }
    _start(e) {
      if (!this.state.canDraw) return;
      e.preventDefault();
      try { this.cv.setPointerCapture(e.pointerId); } catch {}
      const p = this._pt(e);
      this.cur = { c: this.state.color, w: this.state.size, pts: [p] };
      this.pending = [p];
      this._paint({ c: this.cur.c, w: this.cur.w, p: p.join(",") });
      this._schedule();
    }
    _go(e) {
      if (!this.cur || !this.state.canDraw) return;
      e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const p = this._pt(ev), last = this.cur.pts[this.cur.pts.length - 1];
        if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) continue;
        this._paint({ c: this.cur.c, w: this.cur.w, p: `${last.join(",")} ${p.join(",")}` });
        this.cur.pts.push(p); this.pending.push(p);
      }
      this._schedule();
    }
    _end() {
      if (!this.cur) return;
      this._flush(); this.cur = null;
    }
    _schedule() { if (!this.flushT) this.flushT = setTimeout(() => this._flush(), 90); }
    // 모인 점들을 한 조각으로 보내요 (앞 조각의 마지막 점을 이어 붙여 끊기지 않게)
    _flush() {
      clearTimeout(this.flushT); this.flushT = null;
      if (!this.cur || !this.pending.length) return;
      const pts = this.pending; this.pending = [pts[pts.length - 1]];
      if (pts.length < 1) return;
      const key = this.opts.newKey ? this.opts.newKey() : Date.now().toString(36);
      const s = { c: this.cur.c, w: this.cur.w, p: pts.map(p => p.join(",")).join(" ") };
      this.mine.add(key); this.strokes[key] = s; this.done.add(key);
      this.opts.onStroke && this.opts.onStroke(key, s);
    }
    clearAll() {
      const key = this.opts.newKey ? this.opts.newKey() : Date.now().toString(36);
      this.mine.add(key); this.strokes[key] = { x: 1 }; this.done.add(key);
      this.redraw();
      this.opts.onStroke && this.opts.onStroke(key, { x: 1 });
    }
  }

  // 선생님 화면: 실시간 경기 카드 / 경기 기록 줄
  const DrawUI = {
    liveCard(card, a) {
      const App = window.App, sc = a.scores || {};
      card.querySelector(".vs").innerHTML = (a.players || []).map(u => `<div class="row">${App.nameTag(u)}${a.status === "active" ? ` <span class="muted">${sc[u] || 0}점${a.drawer === u ? " ✏️" : ""}</span>` : ""}</div>`).join("");
      const mode = a.mode === "rank" ? "🏆 랭크" : "🎮 일반";
      const total = (a.rounds || 1) * ((a.players || []).length || 1);
      const stTxt = a.status === "waiting" ? `⏳ 대기 ${(a.players || []).length}/${a.n || 2}` : a.status === "active" ? `${(a.round || 0) + 1}/${total} 라운드` : a.status === "finished" ? "종료" : "취소";
      card.querySelector(".meta").innerHTML = `<span>${mode} · ${(a.players || []).length}인 그림 맞히기</span><span>${stTxt}</span>`;
    },
    logRow(s, m) {   // [이동] 여러 명 경기 기록 줄 (갈리할리 파일에서 옮겨 왔어요)
      const App = window.App, ranks = s.ranks || s.players || [];
      const d = uid => { const x = s.deltas && s.deltas[uid]; return x ? `<span class="delta ${x.delta > 0 ? "up" : x.delta < 0 ? "down" : ""}">${x.delta > 0 ? "+" : ""}${x.delta}</span>${x.counted ? "" : ' <span class="muted">(연습)</span>'}` : ""; };
      return `<tr style="${s.voided ? "opacity:.5" : ""}"><td>${App.fmtTime(s.ts)}</td>
        <td>${s.mode === "rank" ? "🏆 랭크" : s.mode === "airank" ? "🤖 AI 랭크" : "🎮 일반"} · ${ranks.length}인 ${s.kind === "kart" ? "카트" : "그림 맞히기"}</td>
        <td colspan="2">${ranks.map((u, i) => `<span style="white-space:nowrap;margin-right:8px"><b>${i + 1}등</b> ${App.nameTag(u, "", { level: String(u).split(":")[1] })}${s.scores ? ` <span class="muted">${s.scores[u] || 0}점</span>` : s.times && s.times[u] != null && window.Kart ? ` <span class="muted">${window.Kart.fmtMs(s.times[u])}</span>` : ""} ${d(u)}</span>`).join("")}</td>
        <td>${s.reason === "void" ? "<b>경기 무효</b>" : `<b>${App.esc(App.nameOf(s.winner, { level: String(s.winner || "").split(":")[1] }))} 1등</b>`}</td>
        <td class="num">${s.moves || 0}</td><td></td></tr>`;
    }
  };

  window.Draw = { WORDS, CM_WORDS: [...new Set(CM_WORDS)], CHOOSE_MS, DRAW_MS, REVEAL_MS, COLORS, SIZES, norm, enc, dec, chosung, clean, close, pick3, points, doodle };
  window.DrawBoardView = DrawBoardView;
  window.DrawUI = DrawUI;
})();
