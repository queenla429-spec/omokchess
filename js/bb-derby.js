// =====================================================================
//  [추가 12-13] 🏟️ 홈런 더비 — 혼자서, 아웃 10개가 될 때까지 홈런을 몇 개 칠 수 있을까?
//   · 그냥 보낸 공(볼 · 스트라이크)은 아웃이 아니에요. 휘둘러서 홈런이 아니면 아웃!
//   · 경기 기록 · 점수와 상관없는 연습 모드예요. 최고 기록만 내 정보에 남아요.
// =====================================================================
(() => {
  "use strict";
  const MAX = 10, HIT = ["F", "GO", "FO", "1B", "2B", "3B", "HR", "DP", "IS"];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  let live = null;
  function open() {
    const A = window.App, BB = window.Baseball; if (!A || !BB || !window.BaseballBoardView || live) return;
    const S = A.S, uid = S.uid, me = (S.users || {})[uid] || {};
    let best = Math.max(0, +((me.bbDerby || {}).best) || 0);
    const root = document.createElement("div"); root.className = "derby-bg";
    root.innerHTML = `<div class="derby-box"><div class="derby-top"><b>🏟️ 홈런 더비</b><span class="muted">아웃 ${MAX}개가 될 때까지 홈런 몇 개? · 그냥 보낸 공은 아웃이 아니에요</span><button type="button" class="btn sm" data-x>✕ 그만하기</button></div>
      <div class="derby-stage"><canvas></canvas><div class="derby-end hidden"></div></div></div>`;
    document.body.appendChild(root);
    const cv = root.querySelector("canvas"), endEl = root.querySelector(".derby-end");
    const kit = A.bbKitRaw ? A.bbKitRaw(uid) : null;
    const base = { moves: [], role: "bat", names: [A.nameOf ? A.nameOf(uid) : "나", "더비 투수"], kits: { 1: kit || {}, 2: { cap: "#334155", top: "#e2e8f0", pants: "#334155", num: 99, name: "더비 투수" } }, gear: { 1: A.vicEquip ? A.vicEquip(uid, "vgear") : false }, theme: null };
    let hr = 0, outs = 0, cur = null, over = false, tm = null, popAt = 0, n = 0;
    const derby = () => ({ hr, outs, max: MAX, best, popAt, pa: hr + outs });
    const view = new window.BaseballBoardView(cv, { interactive: true, onSwing: sw => swing(sw) });
    const next = ms => { clearTimeout(tm); tm = setTimeout(pitch, ms); };
    function pitch() {
      if (over || !live) return;
      n++;
      const t = ["fb", "fb", "ch", "sl", "fb", "ts"][Math.floor(Math.random() * 6)];
      const x = clamp(2.5 + gauss() * .5, 1.3, 3.7), y = clamp(2.5 + gauss() * .5, 1.3, 3.7);
      cur = { n: 0, t, x: +x.toFixed(2), y: +y.toFixed(2), z: Math.floor(y) * 5 + Math.floor(x), pw: +(.68 + Math.random() * .17).toFixed(2), lv: 1 };
      view._animKey = ""; view._cN = null; view.swing = null; view.anim = null; view.res = null; view.fly = null;
      view.set(Object.assign({}, base, { pitch: cur, canAct: true, derby: derby() }));
    }
    function swing(sw) {
      if (!cur || over) return;
      const p = cur; cur = null;
      view.set({ canAct: false });
      if (!sw || sw.sw < 0) {
        const r = BB.resolve(p, -1, 0);
        view.showLocal({ text: r === "CS" ? "스트라이크 — 그냥 보냈어요" : "볼 — 그냥 보냈어요", sub: "아웃은 아니에요 · 다음 공!", kind: "mid" });
        return next(1500);
      }
      const sp = { x: +sw.sx, y: +sw.sy };
      let r = BB.resolve(p, sw.sw, sw.te, Math.random, sp, view.batter());   // [추가] 지금 타자(타순)의 능력치
      const at = Math.abs(sw.te || 0), d = Math.hypot(sp.x - p.x, sp.y - p.y);
      if ((r === "2B" || r === "3B") && (at <= 110 || d <= .45)) r = "HR";   // [변경 12-14] 더비 보너스 강화: 장타는 거의 다 담장을 넘겨요
      else if (r === "1B" && at <= 45 && d <= .3) r = "HR";   // 타이밍 · 커서 가운데가 딱 맞으면 단타도 홈런 (보통 실력 기준 홈런 약 3배)
      view.contact(r, 0);
      const isHR = r === "HR"; if (isHR) { hr++; popAt = performance.now(); } else outs++;
      const text = isHR ? "홈런!!!" : r === "SW" ? "헛스윙 — 아웃" : r === "F" ? "파울 — 아웃" : ["1B", "2B", "3B", "IS"].includes(r) ? "안타! 하지만 담장을 못 넘었어요" : "아웃";
      const dir = ((sw.te || 0) < 0 ? -1 : 1) * (view.kit(1).bat === "L" ? -1 : 1);
      setTimeout(() => {
        if (!live) return;
        view.set({ derby: derby() });
        view.showLocal({ text, sub: `홈런 ${hr}개 · 아웃 ${outs}/${MAX}` + (isHR && hr > best ? " · 🆕 최고 기록!" : ""), kind: isHR ? "hr" : r === "SW" ? "bad" : "mid", fly: HIT.includes(r) ? r : null, pt: p, dir });
        if (outs >= MAX) { over = true; setTimeout(finish, 1900); } else next(isHR ? 2300 : 1800);
      }, 330);
    }
    function finish() {
      if (!live) return;
      const newBest = hr > best;
      if (newBest) { best = hr; if (uid && !S.isMaster) A.D.update("", { [`users/${uid}/bbDerby`]: { best: hr, at: A.B.now() } }).catch(() => {}); }
      view.set({ derby: derby() });
      endEl.innerHTML = `<div class="derby-card"><div class="derby-big">🏟️ 홈런 <b>${hr}</b>개!</div>
        <p>${newBest ? "🆕 새 최고 기록이에요! 🎉" : `최고 기록 ${best}개`}</p>
        <div class="foot"><button type="button" class="btn primary" data-again>⚾ 다시 하기</button><button type="button" class="btn ghost" data-x>닫기</button></div></div>`;
      endEl.classList.remove("hidden");
    }
    function restart() { hr = 0; outs = 0; over = false; popAt = 0; endEl.classList.add("hidden"); view.set(Object.assign({}, base, { pitch: null, canAct: false, derby: derby() })); next(900); }
    function close() { clearTimeout(tm); live = null; view.destroy(); root.remove(); }
    root.addEventListener("click", ev => { if (ev.target.closest("[data-x]")) close(); else if (ev.target.closest("[data-again]")) restart(); });
    live = { view, close };
    view.set(Object.assign({}, base, { pitch: null, canAct: false, derby: derby() }));
    view.showLocal({ text: "홈런 더비 시작!", sub: "노란 미트 커서를 공에 맞추고 휘둘러요 (클릭 · 스페이스바)", kind: "hr" });
    next(1600);
  }
  window.BBDerby = { open, get live() { return live; } };
})();
