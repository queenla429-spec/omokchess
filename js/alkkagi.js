/*! 알까기: 물리 엔진 + 판(드래그로 튕기기) + AI
 *  - 판 좌표는 0~1 정사각형. 돌의 중심이 판 밖으로 나가면 탈락.
 *  - 물리 계산은 덧셈·곱셈·나눗셈·제곱근만 써서 어느 기기에서나 같은 결과가 나와요.
 *  - 쏜 사람의 결과(after)를 함께 저장해서, 다른 화면은 같은 장면을 재생한 뒤 저장된 위치로 맞춰요.
 */
(function(){
  const R = 0.029;            // 돌 반지름 (이전 0.042에서 약 30% 작게)
  const MAXV = 1.667;          // 가장 세게 쐈을 때 속도 (판 길이/초) — 1.755에서 5% 내림
  const FRICTION = 1.3;       // 마찰로 줄어드는 속도 (판 길이/초²) — 약해진 힘으로도 상대 알까지 닿게
  const REST = 0.55;           // 부딪힐 때 튕기는 정도 — 낮을수록 맞은 알이 덜 튕겨 나가요
  const DT = 1 / 240, MAX_STEPS = 240 * 9, REC_EVERY = 4;
  const FALL = 14;            // [추가] 판 밖으로 떨어지는 알을 보여 주는 장면 수 (갑자기 사라지지 않게)
  const r5 = v => Math.round(v * 1e5) / 1e5;
  // 게이지가 1%→100%→1% 한 바퀴 도는 시간(ms). 내 알이 적게 남을수록 느려져요 (지고 있는 쪽이 유리하게)
  const GAUGE_BY_LEFT = { 4: 800, 3: 800, 2: 1000, 1: 1200 };
  const gaugeMs = left => GAUGE_BY_LEFT[Math.max(1, Math.min(4, left))] || 1200;
  const AIM_MIN = 0.035;      // 방향을 정하는 데 필요한 최소 당김 거리

  function initial(n = 4) {
    // 앞 절반 = 흑(선공, 아래쪽) / 뒤 절반 = 백(위쪽). 기본 4개씩, [추가] 아이템전은 5개씩
    const xs = n === 4 ? [.2, .4, .6, .8] : Array.from({ length: n }, (_, k) => r5(.15 + .7 * k / (n - 1)));
    return [...xs.map(x => [x, .8]), ...xs.map(x => [x, .2])].map(([x, y]) => ({ x, y, a: 1 }));
  }
  const colorOf = (i, n = 8) => i < n / 2 ? 1 : 2;   // n = 전체 알 수 (예전 3개씩 경기도 그대로 읽혀요)
  function posOf(moves, init) {
    const last = (moves || [])[(moves || []).length - 1];
    const src = last && last.after ? last.after : init;
    return src ? src.map(p => ({ x: p.x, y: p.y, a: p.a })) : initial();
  }
  const aliveCount = (pos, c) => pos.filter((p, i) => p.a && colorOf(i, pos.length) === c).length;

  // 한 번 튕기기: pos 는 바꾸지 않고 결과를 돌려줘요. record=true 면 그리기용 장면도 함께.
  // [추가] fx(아이템 효과): fr=마찰 배율, rest=튕김, ms/mm=쏜 돌 무게, guard=이 색 돌은 판 밖으로 안 나가고 벽에 튕김
  function simulate(pos0, s, vx, vy, record, fx) {
    fx = fx || {};
    const FR = FRICTION * (fx.fr || 1), RS = fx.rest != null ? fx.rest : REST, guard = fx.guard || 0;
    const n = pos0.length, x = [], y = [], u = [], v = [], a = [], ms = [];
    for (let i = 0; i < n; i++) { x[i] = pos0[i].x; y[i] = pos0[i].y; u[i] = 0; v[i] = 0; a[i] = pos0[i].a ? 1 : 0; ms[i] = 1; }
    if (fx.mm && fx.ms != null && fx.ms >= 0 && fx.ms < n) ms[fx.ms] = fx.mm;
    if (s >= 0 && a[s]) { u[s] = vx; v[s] = vy; }
    const frames = record ? [] : null, hits = [];
    // 떨어진 알: 그리기용으로만 조금 더 미끄러지며 작아지게 (계산 결과에는 영향 없음)
    const fx_ = [], fy_ = [], fu = [], fv = [], fk = [];
    for (let i = 0; i < n; i++) fk[i] = -1;
    const snap = () => {
      frames.push(x.map((_, i) => a[i] || fk[i] < 0 || fk[i] >= FALL ? [x[i], y[i], a[i]] : [x[i], y[i], 0, fx_[i], fy_[i], fk[i]]));
      for (let i = 0; i < n; i++) if (!a[i] && fk[i] >= 0 && fk[i] < FALL) { fx_[i] += fu[i] * DT * REC_EVERY; fy_[i] += fv[i] * DT * REC_EVERY; fu[i] *= .9; fv[i] *= .9; fk[i]++; }
    };
    if (record) snap();
    let step = 0;
    for (; step < MAX_STEPS; step++) {
      let moving = false;
      for (let i = 0; i < n; i++) {
        if (!a[i]) continue;
        const sp = Math.sqrt(u[i] * u[i] + v[i] * v[i]);
        if (sp > 0) {
          const ns = sp - FR * DT;
          if (ns <= 0) { u[i] = 0; v[i] = 0; }
          else { const k = ns / sp; u[i] *= k; v[i] *= k; moving = true; }
          x[i] += u[i] * DT; y[i] += v[i] * DT;
        }
      }
      for (let i = 0; i < n; i++) {
        if (!a[i]) continue;
        for (let j = i + 1; j < n; j++) {
          if (!a[j]) continue;
          const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy, md = 2 * R;
          if (d2 >= md * md || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
          const rel = (u[i] - u[j]) * nx + (v[i] - v[j]) * ny;
          if (rel > 0) {
            const jimp = (1 + RS) * rel / (1 / ms[i] + 1 / ms[j]);
            u[i] -= jimp / ms[i] * nx; v[i] -= jimp / ms[i] * ny; u[j] += jimp / ms[j] * nx; v[j] += jimp / ms[j] * ny;
            if (record) hits.push(step);
            moving = true;
          }
          const push = (md - d) / 2;
          x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
        }
      }
      for (let i = 0; i < n; i++) {
        if (!a[i]) continue;
        if (guard && colorOf(i, n) === guard) {   // 방패: 벽에 튕겨요
          if (x[i] < R) { x[i] = 2 * R - x[i]; u[i] = -u[i] * .6; } else if (x[i] > 1 - R) { x[i] = 2 * (1 - R) - x[i]; u[i] = -u[i] * .6; }
          if (y[i] < R) { y[i] = 2 * R - y[i]; v[i] = -v[i] * .6; } else if (y[i] > 1 - R) { y[i] = 2 * (1 - R) - y[i]; v[i] = -v[i] * .6; }
          continue;
        }
        if (x[i] < 0 || x[i] > 1 || y[i] < 0 || y[i] > 1) {
          if (record) { fx_[i] = x[i]; fy_[i] = y[i]; fu[i] = u[i]; fv[i] = v[i]; fk[i] = 0; }
          a[i] = 0; u[i] = 0; v[i] = 0;
        }
      }
      if (record && step % REC_EVERY === 0) snap();
      if (!moving) break;
    }
    if (record) { snap(); let more = 0; while (fk.some(k => k >= 0 && k < FALL) && more++ < FALL) snap(); }
    const after = x.map((_, i) => ({ x: r5(x[i]), y: r5(y[i]), a: a[i] }));
    return { after, frames, hits, steps: step };
  }

  // ---- AI: 여러 후보 샷을 실제로 시뮬레이션해서 가장 좋은 걸 골라요 ----
  function pickShot(moves, level, init, phys) {   // [추가 12-22] phys: AI전 물리 { fr: 마찰 배율, pw: 힘 배율 } — 그 물리로 계산해서 골라요
    const pos = posOf(moves, init), me = (moves || []).length % 2 === 0 ? 1 : 2, op = 3 - me;
    const mine = pos.map((p, i) => i).filter(i => pos[i].a && colorOf(i, pos.length) === me);
    const theirs = pos.map((p, i) => i).filter(i => pos[i].a && colorOf(i, pos.length) !== me);
    if (!mine.length || !theirs.length) return null;
    const cfg = { easy: { pw: [.75, .9, 1], ang: [0], noise: .22 }, normal: { pw: [.7, .85, 1], ang: [-.04, 0, .04], noise: .12 }, hard: { pw: [.6, .68, .75, .8, .85, .9, .95, 1], ang: [-.09, -.065, -.05, -.035, -.02, -.01, 0, .01, .02, .035, .05, .065, .09], noise: .041, slip: .126 }   /* [변경 12-21] 어려움 30% 강화: 흔들림 · 실수(두 번째 샷 고르기) 30% 줄이고, 살펴보는 세기 · 각도 후보를 늘렸어요 (전: noise .059 · slip .18 · 세기 5 · 각도 7) */ }[level] || null;   // 어려움: 10% 다시 올림 (손떨림 ↓, 실수 확률 18%)
    const c = cfg || { pw: [.7, .85, 1], ang: [-.04, 0, .04], noise: .12 };
    let best = null, second = null;
    const pool = level === 'easy' ? [mine[(Math.random() * mine.length) | 0]] : mine;
    for (const s of pool) for (const t of theirs) {
      const dx = pos[t].x - pos[s].x, dy = pos[t].y - pos[s].y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      for (const da of c.ang) {
        const ca = 1 - da * da / 2, sa = da;            // 작은 각도 회전 (sin/cos 없이)
        const ux = (dx / d) * ca - (dy / d) * sa, uy = (dx / d) * sa + (dy / d) * ca;
        for (const pw of c.pw) {
          const vx = ux * pw * MAXV, vy = uy * pw * MAXV;
          const r = simulate(pos, s, vx * ((phys && phys.pw) || 1), vy * ((phys && phys.pw) || 1), false, phys && phys.fr ? { fr: phys.fr } : undefined).after;
          const score = (aliveCount(pos, op) - aliveCount(r, op)) * 10 - (aliveCount(pos, me) - aliveCount(r, me)) * 13
            - Math.abs(r[s].x - .5) * 2 - Math.abs(r[s].y - .5) * 2;   // 내 돌은 가운데 쪽에 남을수록 좋아요
          if (!best || score > best.score) { second = best; best = { s, vx, vy, score }; } else if (!second || score > second.score) second = { s, vx, vy, score };
        }
      }
    }
    if (!best) return null;
    if (c.slip && second && Math.random() < c.slip) best = second;
    const nz = () => 1 + (Math.random() * 2 - 1) * c.noise;
    const ang = (Math.random() * 2 - 1) * c.noise * .6, ca = 1 - ang * ang / 2;
    const vx = (best.vx * ca - best.vy * ang) * nz(), vy = (best.vx * ang + best.vy * ca) * nz();
    return { s: best.s, vx: r5(vx), vy: r5(vy) };
  }

  // ---- 판 (기존 BoardView 와 같은 모양: set / destroy, onShot 으로 튕기기 전달) ----
  class BoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.opts = opts;
      this.state = { moves: [], myColor: 0, canShoot: false, flip: false };
      this.pos = initial(); this.anim = null; this.aim = null; this.shownLen = 0;
      this._ro = new ResizeObserver(() => this.draw()); this._ro.observe(canvas);
      if (opts.interactive) {
        canvas.style.touchAction = 'none';
        this._down = e => this._onDown(e); this._move = e => this._onMove(e); this._up = e => this._onUp(e);
        canvas.addEventListener('pointerdown', this._down);
        canvas.addEventListener('pointermove', this._move);
        canvas.addEventListener('pointerup', this._up);
        canvas.addEventListener('pointercancel', this._up);
      }
      this.draw();
    }
    destroy() {
      this._ro && this._ro.disconnect(); if (this._decoT) clearInterval(this._decoT);
      if (this._down) { const c = this.canvas; c.removeEventListener('pointerdown', this._down); c.removeEventListener('pointermove', this._move); c.removeEventListener('pointerup', this._up); c.removeEventListener('pointercancel', this._up); }
      if (this.anim) cancelAnimationFrame(this.anim.raf);
      if (this.aim) cancelAnimationFrame(this.aim.raf);
    }
    get busy() { return !!this.anim; }
    _geom() {
      const size = this.canvas.width, m = size * (this.opts.mini ? .05 : .07);
      return { size, m, S: size - 2 * m };
    }
    _toBoard(e) {
      const r = this.canvas.getBoundingClientRect(), { size, m, S } = this._geom();
      let bx = ((e.clientX - r.left) / r.width * size - m) / S, by = ((e.clientY - r.top) / r.height * size - m) / S;
      if (this.state.flip) { bx = 1 - bx; by = 1 - by; }
      return [bx, by];
    }
    _onDown(e) {
      if (!this.state.canShoot || this.anim) return;
      const [bx, by] = this._toBoard(e);
      let pick = -1, bd = (R * 1.6) * (R * 1.6);
      this.pos.forEach((p, i) => {
        if (!p.a || colorOf(i, this.pos.length) !== this.state.myColor) return;
        const d = (p.x - bx) ** 2 + (p.y - by) ** 2; if (d < bd) { bd = d; pick = i; }
      });
      if (pick < 0) return;
      this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
      this.aim = { s: pick, px: bx, py: by, t0: performance.now(), ms: gaugeMs(aliveCount(this.pos, this.state.myColor)) };
      const loop = () => { if (!this.aim) return; this.draw(); this.aim.raf = requestAnimationFrame(loop); };   // 게이지가 계속 움직이게
      this.aim.raf = requestAnimationFrame(loop);
    }
    _onMove(e) { if (!this.aim) return; const [bx, by] = this._toBoard(e); this.aim.px = bx; this.aim.py = by; this.draw(); }
    // [변경] 타이밍 게이지: 누르고 있는 동안 파워가 1% → 100% → 1% 로 빠르게 왕복해요. 당긴 거리는 '방향'만 정해요.
    _gauge(now) {
      const ph = (((now ?? performance.now()) - this.aim.t0) % this.aim.ms) / this.aim.ms;
      const tri = ph < .5 ? ph * 2 : 2 - ph * 2;
      return Math.max(.01, Math.min(1, .01 + .99 * tri));
    }
    _shotFromAim(now) {
      const p = this.pos[this.aim.s], dx = p.x - this.aim.px, dy = p.y - this.aim.py, d = Math.sqrt(dx * dx + dy * dy);
      if (d < AIM_MIN) return null;                    // 방향을 정하려면 조금은 당겨야 해요
      const pw = this._gauge(now);
      return { s: this.aim.s, vx: r5(dx / d * pw * MAXV), vy: r5(dy / d * pw * MAXV), pw, ux: dx / d, uy: dy / d };
    }
    _onUp() {
      if (!this.aim) return;
      const shot = this._shotFromAim(performance.now()); cancelAnimationFrame(this.aim.raf); this.aim = null; this.draw();
      if (shot && this.opts.onShot) this.opts.onShot(shot.s, shot.vx, shot.vy);
    }
    // 지금 보여 줄 위치: 아이템(부활·자리 바꾸기 등)으로 바뀐 위치(pre)가 있으면 그걸 먼저
    _cur() { const st = this.state; return st.pre ? st.pre.map(p => ({ x: p.x, y: p.y, a: p.a })) : posOf(st.moves, st.init); }
    set(n) {
      const prevLen = this.shownLen;
      Object.assign(this.state, n || {});
      { const dc = this.state.decos || {}, sk = this.state.skins || {}, SA = window.StoneSkin && window.StoneSkin.animated, on = !!(dc[1] || dc[2] || (SA && (SA(sk[1]) || SA(sk[2]))) || (this.state.boardDeco && window.BoardDeco && window.BoardDeco.animated(this.state.boardDeco)));   // [추가 12-22] 👑 사황 바둑돌도 살아 움직여요   // [추가 12-14] 움직이는 장식은 가만히 있을 때도 살짝살짝 움직여요
        if (on && !this._decoT) this._decoT = setInterval(() => { if (!this.anim && !this.aim && document.body.contains(this.canvas)) this.draw(); }, 100);
        else if (!on && this._decoT) { clearInterval(this._decoT); this._decoT = null; } }
      const moves = this.state.moves || [], add = moves.length - prevLen;
      // [추가] 아이템으로 알 위치가 바뀌면(부활·폭탄·저격 등) 순간이동하지 않고 장면으로 보여 줘요
      const preKey = this.state.pre ? JSON.stringify(this.state.pre) : "";
      if (preKey !== this._preKey) {
        const had = this._preKey !== undefined; this._preKey = preKey;
        if (preKey && had && add === 0 && !this.anim && !this.opts.mini) {
          const ps = this.state.preShot;
          if (ps && ps.s >= 0) this._play(this.pos.map(p => ({ x: p.x, y: p.y, a: p.a })), { s: ps.s, vx: ps.vx, vy: ps.vy });
          else this._tween(this.pos.map(p => ({ x: p.x, y: p.y, a: p.a })), this._cur());
          return;
        }
      }
      // [추가] 쉬어가기(빈 수)는 건너뛰고, 그 앞의 진짜 샷을 재생해요
      let k = -1;
      if (!this.opts.mini && (add === 1 || add === 2)) for (let i = moves.length - 1; i >= prevLen; i--) { if (moves[i] && moves[i].after && moves[i].s >= 0) { k = i; break; } }
      if (k >= 0) {
        const mv = moves[k], from = mv.pre || posOf(moves.slice(0, k), this.state.init);
        this.shownLen = moves.length;
        this._play(from, mv);
      } else if (moves.length !== prevLen || !this.anim) {
        if (this.anim) { cancelAnimationFrame(this.anim.raf); this.anim = null; }
        this.shownLen = moves.length; this.pos = this._cur(); this.draw();
      } else this.draw();
    }
    _play(from, mv) {
      if (this.anim) cancelAnimationFrame(this.anim.raf);
      const sim = simulate(from, mv.s, mv.vx, mv.vy, true, mv.fx), frames = sim.frames, t0 = performance.now();
      this.lastShot = mv.s;
      const tick = now => {
        const k = Math.max(0, Math.min(frames.length - 1, Math.floor((now - t0) / (1000 / 60))));   // 첫 프레임 시간이 시작보다 살짝 이를 수 있어요
        this.pos = frames[k].map(([x, y, a, fx, fy, fk]) => fk != null ? { x, y, a, fx, fy, fk } : { x, y, a });
        this.draw();
        if (k < frames.length - 1) this.anim.raf = requestAnimationFrame(tick);
        else { this.anim = null; this.pos = this._cur(); this.draw(); this.opts.onAnimEnd && this.opts.onAnimEnd(); }
      };
      this.anim = { raf: requestAnimationFrame(tick) };
    }
    // 위치가 바뀐 알은 미끄러지듯, 사라지는 알은 펑 작아지며, 살아나는 알은 커지며 나타나요
    _tween(from, to) {
      if (this.anim) cancelAnimationFrame(this.anim.raf);
      const t0 = performance.now(), D = 650;
      const tick = now => {
        const k = Math.min(1, (now - t0) / D), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        this.pos = to.map((q, i) => {
          const p = from[i] || q;
          if (p.a && q.a) return { x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e, a: 1 };
          if (p.a && !q.a) return { x: p.x, y: p.y, a: 1, al: 1 - e, sc: 1 + .35 * e };       // 펑!
          if (!p.a && q.a) return { x: q.x, y: q.y, a: 1, al: e, sc: .3 + .7 * e };            // 짠!
          return { x: q.x, y: q.y, a: 0 };
        });
        this.draw();
        if (k < 1) this.anim.raf = requestAnimationFrame(tick);
        else { this.anim = null; this.pos = this._cur(); this.draw(); this.opts.onAnimEnd && this.opts.onAnimEnd(); }
      };
      this.anim = { raf: requestAnimationFrame(tick) };
    }
    _stoneSprite(black, skId, r0) {   // 그림자 + 돌 + 스킨을 미리 그린 그림
      if (typeof document === 'undefined' || r0 < 2 || (window.StoneSkin && window.StoneSkin.animated && window.StoneSkin.animated(skId))) return null;   // 움직이는 돌은 미리 그려 두지 않아요
      const fk = window.StoneSkin && window.StoneSkin.full ? !!window.StoneSkin.full(skId, black ? 1 : 2) : false, key = (black ? 1 : 2) + '|' + (skId || '') + '|' + Math.round(r0) + '|' + fk, C = this._spr || (this._spr = {});
      if (C[key]) return C[key];
      const k = 1, rr = r0, box = Math.ceil(rr * 5), c = document.createElement('canvas'); c.width = c.height = box; c.k = k;
      const g = c.getContext('2d'), cx = box / 2, cy = box / 2, col = black ? 1 : 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = rr * .45; g.shadowOffsetX = rr * .12; g.shadowOffsetY = rr * .22;
      const sg = g.createRadialGradient(cx - rr * .35, cy - rr * .35, rr * .08, cx, cy, rr);
      if (black) { sg.addColorStop(0, '#77777d'); sg.addColorStop(.5, '#1d1d20'); sg.addColorStop(1, '#040405'); }
      else { sg.addColorStop(0, '#ffffff'); sg.addColorStop(.6, '#ece8df'); sg.addColorStop(1, '#b8b2a4'); }
      const fullSk = window.StoneSkin && window.StoneSkin.full && window.StoneSkin.full(skId, col);
      if (fullSk) window.StoneSkin.draw(g, cx, cy, rr, col, skId); else { g.fillStyle = sg; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill(); }
      g.shadowColor = 'transparent';
      if (!fullSk && window.StoneSkin && skId) window.StoneSkin.draw(g, cx, cy, rr, col, skId);
      g.restore();
      const keys = Object.keys(C); if (keys.length > 40) delete C[keys[0]];
      return (C[key] = c);
    }
    _drawBg(ctx, size, m, S) {
      const tb = ctx.createLinearGradient(0, 0, size, size); tb.addColorStop(0, '#3d5a45'); tb.addColorStop(1, '#22342a');
      ctx.fillStyle = tb; ctx.fillRect(0, 0, size, size);
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = m * .7; ctx.shadowOffsetY = m * .25;
      const VIC = window.StoneSkin && window.StoneSkin.theme(this.state.boardTheme);   // [추가] 승리의 바둑판 (내 화면에만)
      if (VIC) { ctx.fillStyle = '#000'; ctx.fillRect(m, m, S, S); ctx.restore(); VIC.bg(ctx, m, m, S, S); }
      else {
      const wd = ctx.createLinearGradient(m, m, m + S, m + S); wd.addColorStop(0, '#ecc683'); wd.addColorStop(.5, '#ddb168'); wd.addColorStop(1, '#c89448');
      ctx.fillStyle = wd; ctx.fillRect(m, m, S, S); ctx.restore();
      ctx.fillStyle = 'rgba(255,240,200,.35)'; ctx.fillRect(m, m, S, Math.max(2, S * .008)); ctx.fillRect(m, m, Math.max(2, S * .008), S);
      ctx.fillStyle = 'rgba(70,40,10,.35)'; ctx.fillRect(m, m + S - Math.max(2, S * .008), S, Math.max(2, S * .008)); ctx.fillRect(m + S - Math.max(2, S * .008), m, Math.max(2, S * .008), S);
      }
      const BD = window.BoardDeco && this.state.boardDeco;   // [추가 12-14] 🟫 상점 바둑판 꾸미기 (내 화면에만)
      if (BD) window.BoardDeco.under(ctx, m, m, S, BD);
      // 바둑판 줄
      const g0 = .04, gs = (1 - 2 * g0) / 18;
      ctx.strokeStyle = VIC ? VIC.line : 'rgba(50,30,8,.55)'; ctx.lineWidth = Math.max(1, S * .0018);
      for (let i = 0; i < 19; i++) {
        const t = g0 + i * gs;
        ctx.beginPath(); ctx.moveTo(m + g0 * S, m + t * S); ctx.lineTo(m + (1 - g0) * S, m + t * S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(m + t * S, m + g0 * S); ctx.lineTo(m + t * S, m + (1 - g0) * S); ctx.stroke();
      }
      ctx.fillStyle = VIC ? VIC.star : 'rgba(40,24,6,.8)';
      for (const a of [3, 9, 15]) for (const b of [3, 9, 15]) { ctx.beginPath(); ctx.arc(m + (g0 + a * gs) * S, m + (g0 + b * gs) * S, Math.max(1.5, S * .006), 0, Math.PI * 2); ctx.fill(); }
      if (BD) window.BoardDeco.over(ctx, m, m, S, BD);
    }
    draw() {
      const cv = this.canvas, ctx = this.ctx;
      const dpr = Math.min(2, window.devicePixelRatio || 1), size = Math.max(120, Math.round((cv.clientWidth || 300) * dpr));
      if (cv.width !== size || cv.height !== size) cv.width = cv.height = size;
      const { m, S } = this._geom(), fl = this.state.flip;
      const X = bx => m + (fl ? 1 - bx : bx) * S, Y = by => m + (fl ? 1 - by : by) * S;

      // 바닥(책상) + 판 — [변경 12-21] 움직이지 않는 판은 한 번만 그려 두고 복사해요 (알까기 렉 줄이기)
      const BD = window.BoardDeco && this.state.boardDeco, VIC = window.StoneSkin && window.StoneSkin.theme(this.state.boardTheme);
      const bgAnim = this.state.boardTheme === 'pres' || (BD && window.BoardDeco.animated(BD)), bgKey = [size, this.state.boardTheme || '', BD || ''].join('|');
      if (!bgAnim && typeof document !== 'undefined') {
        if (this._bgKey !== bgKey || !this._bg || performance.now() - (this._bgAt || 0) > 3000) { this._bgAt = performance.now(); const c = this._bg || (this._bg = document.createElement('canvas')); c.width = c.height = size; this._drawBg(c.getContext('2d'), size, m, S); this._bgKey = bgKey; }
        ctx.drawImage(this._bg, 0, 0);
      } else this._drawBg(ctx, size, m, S);

      // 조준선 (당긴 반대 방향으로 날아가요)
      if (this.aim && !this.opts.mini) {
        const shot = this._shotFromAim(), p = this.pos[this.aim.s], blind = !!this.state.blind;
        ctx.save(); if (blind) ctx.globalAlpha = 0;
        ctx.setLineDash([S * .012, S * .01]); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = Math.max(1.5, S * .004);
        ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(this.aim.px), Y(this.aim.py)); ctx.stroke();
        ctx.restore();
        const gpw = this._gauge();
        if (shot && !blind) {
          const len = .22, ux = shot.ux, uy = shot.uy;
          const ex = p.x + ux * len, ey = p.y + uy * len, col = gpw > .85 ? '#e0392b' : gpw > .5 ? '#f0a020' : '#2f9e55';
          ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(3, S * .012); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(ex), Y(ey)); ctx.stroke();
          const hx = X(ex), hy = Y(ey), ang = Math.atan2(Y(ey) - Y(p.y), X(ex) - X(p.x)), hs = S * .035;
          ctx.beginPath(); ctx.moveTo(hx + Math.cos(ang) * hs, hy + Math.sin(ang) * hs);
          ctx.lineTo(hx + Math.cos(ang + 2.5) * hs, hy + Math.sin(ang + 2.5) * hs); ctx.lineTo(hx + Math.cos(ang - 2.5) * hs, hy + Math.sin(ang - 2.5) * hs); ctx.fill();
        }
        // 파워 게이지 (알 옆 세로 막대)
        const gx = X(p.x) + S * .07, gh = S * .2, gw = S * .028, gy = Y(p.y) - gh / 2;
        ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(gx - 2, gy - 2, gw + 4, gh + 4);
        const gg = ctx.createLinearGradient(0, gy + gh, 0, gy); gg.addColorStop(0, '#2f9e55'); gg.addColorStop(.55, '#f0a020'); gg.addColorStop(1, '#e0392b');
        ctx.fillStyle = gg; ctx.fillRect(gx, gy + gh * (1 - gpw), gw, gh * gpw);
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; ctx.strokeRect(gx, gy, gw, gh);
        ctx.font = `800 ${Math.max(11, S * .035)}px system-ui,sans-serif`; ctx.textAlign = 'center';
        ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 3;
        const lbl = shot ? Math.round(gpw * 100) + '%' : '방향을 정하세요';
        ctx.strokeText(lbl, X(p.x), Y(p.y) - S * .075); ctx.fillText(lbl, X(p.x), Y(p.y) - S * .075);
      }

      // 돌
      const rr = R * S;
      this.pos.forEach((p, i) => {
        let al = p.al != null ? p.al : 1, sc = p.sc != null ? p.sc : 1, px = p.x, py = p.y;
        if (!p.a) {
          if (p.fk == null || p.fk >= FALL) return;
          al = 1 - p.fk / FALL; sc = 1 - .45 * p.fk / FALL; px = p.fx; py = p.fy;   // 판 밖으로 떨어지는 중
        }
        if (al <= 0.01) return;
        const cx = X(px), cy = Y(py), black = colorOf(i, this.pos.length) === 1, rr = R * S * sc;
        const skId = this.state.skins && this.state.skins[black ? 1 : 2], spr = this._stoneSprite(black, skId, R * S);   // [변경 12-21] 돌 그림도 한 번만 그려 두고 복사해요
        if (spr) { ctx.save(); ctx.globalAlpha = al; const w = spr.width / spr.k * sc; ctx.drawImage(spr, cx - w / 2, cy - w / 2, w, w);
          if (window.StoneDeco && this.state.decos && this.state.decos[black ? 1 : 2]) window.StoneDeco.draw(ctx, cx, cy, rr, this.state.decos[black ? 1 : 2]);
          ctx.restore(); }
        else {
        ctx.save(); ctx.globalAlpha = al;
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = rr * .45; ctx.shadowOffsetX = rr * .12; ctx.shadowOffsetY = rr * .22;
        const sg = ctx.createRadialGradient(cx - rr * .35, cy - rr * .35, rr * .08, cx, cy, rr);
        if (black) { sg.addColorStop(0, '#77777d'); sg.addColorStop(.5, '#1d1d20'); sg.addColorStop(1, '#040405'); }
        else { sg.addColorStop(0, '#ffffff'); sg.addColorStop(.6, '#ece8df'); sg.addColorStop(1, '#b8b2a4'); }
        const fullSk = window.StoneSkin && window.StoneSkin.full && window.StoneSkin.full(skId, black ? 1 : 2);   // [추가 12-14] 그림 바둑알
        if (fullSk) window.StoneSkin.draw(ctx, cx, cy, rr, black ? 1 : 2, skId);
        else { ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill(); }
        ctx.shadowColor = 'transparent';
        if (!fullSk && window.StoneSkin && this.state.skins) window.StoneSkin.draw(ctx, cx, cy, rr, black ? 1 : 2, this.state.skins[black ? 1 : 2]);   // [추가] 티어 스킨
        if (window.StoneDeco && this.state.decos && this.state.decos[black ? 1 : 2]) window.StoneDeco.draw(ctx, cx, cy, rr, this.state.decos[black ? 1 : 2]);   // [추가 12-14] 🛍️ 상점 꾸미기 장식
        ctx.restore();
        }
        if (!p.a) return;
        const mineTurn = this.state.canShoot && !this.anim && colorOf(i, this.pos.length) === this.state.myColor && !this.opts.mini;
        if (mineTurn || (this.aim && this.aim.s === i)) {
          ctx.strokeStyle = this.aim && this.aim.s === i ? '#2563eb' : 'rgba(47,158,85,.9)'; ctx.lineWidth = Math.max(2, rr * .14);
          ctx.beginPath(); ctx.arc(cx, cy, rr * 1.2, 0, Math.PI * 2); ctx.stroke();
        } else if (this.lastShot === i && !this.opts.mini) {
          ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.5, rr * .18), 0, Math.PI * 2); ctx.fill();
        }
      });
      // [추가] 먹물 폭탄: 판에 먹물이 번져서 조준선이 안 보여요 (돌은 희미하게 보여요)
      if (this.state.blind && !this.opts.mini) {
        ctx.save(); ctx.globalAlpha = .62; ctx.fillStyle = '#14121f';
        [[.3, .35, .2], [.62, .5, .24], [.42, .68, .18], [.75, .25, .14], [.2, .8, .12], [.85, .78, .15], [.5, .15, .12]].forEach(([bx, by, br]) => {
          ctx.beginPath(); ctx.arc(m + bx * S, m + by * S, br * S, 0, Math.PI * 2); ctx.fill();
          for (let k = 0; k < 5; k++) { const a = k * 1.3 + bx * 7; ctx.beginPath(); ctx.arc(m + (bx + Math.cos(a) * br * 1.05) * S, m + (by + Math.sin(a) * br * 1.05) * S, br * .3 * S, 0, Math.PI * 2); ctx.fill(); }
        });
        ctx.restore();
      }
    }
  }

  window.Alkkagi = { R, MAXV, gaugeMs, initial, colorOf, posOf, aliveCount, simulate, pickShot };
  window.AlkkagiBoardView = BoardView;
})();
