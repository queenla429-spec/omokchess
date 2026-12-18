/*! © 2026 삼대710. 교실 내 비영리 사용 외 복제·수정·상업적 이용 금지 */
(function(){
  const N = 15;
  const STARS = [[3,3],[11,3],[7,7],[3,11],[11,11]];
  const LETTERS = 'ABCDEFGHIJKLMNO';

  class BoardView {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.opts = opts;
      this.state = { moves: [], forbidden: [], ghost: -1, ghostColor: 1, numbers: false };
      this._ro = new ResizeObserver(() => this.draw());
      this._ro.observe(canvas);
      if (opts.interactive && opts.onTap) {
        this._onClick = e => {
          const rect = canvas.getBoundingClientRect();
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const pad = this.opts.labels ? 0.065 : 0.05;
          const span = 1 - pad * 2;
          const gx = Math.round(((px - pad) / span) * (N - 1));
          const gy = Math.round(((py - pad) / span) * (N - 1));
          if (gx >= 0 && gx < N && gy >= 0 && gy < N) opts.onTap(gy * N + gx);
        };
        canvas.addEventListener('pointerup', this._onClick);
      }
      this.draw();
    }

    set(next) {
      Object.assign(this.state, next || {});
      this.draw();
    }

    destroy() {
      this._ro && this._ro.disconnect();
      this._onClick && this.canvas.removeEventListener('pointerup', this._onClick);
    }

    draw() {
      const { canvas, ctx, opts, state } = this;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = Math.max(120, Math.round((canvas.clientWidth || 300) * dpr));
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width = canvas.height = size;
      }

      const VIC = window.StoneSkin && window.StoneSkin.theme(state.boardTheme);   // [추가] 승리의 바둑판 (내 화면에만)
      if (VIC) VIC.bg(ctx, 0, 0, size, size);
      else {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#e5bd78');
      grad.addColorStop(0.5, '#d8aa5c');
      grad.addColorStop(1, '#c69546');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      }

      const pad = size * (opts.labels ? 0.065 : 0.05);
      const step = (size - pad * 2) / (N - 1);

      ctx.strokeStyle = VIC ? VIC.line : 'rgba(42, 26, 8, 0.72)';
      ctx.lineWidth = Math.max(1, size * 0.0022);
      for (let i = 0; i < N; i++) {
        const p = pad + i * step;
        ctx.beginPath(); ctx.moveTo(pad, p); ctx.lineTo(size - pad, p); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(p, pad); ctx.lineTo(p, size - pad); ctx.stroke();
      }

      ctx.fillStyle = VIC ? VIC.star : '#2a1a08';
      const starR = Math.max(2, step * 0.11);
      for (const [sx, sy] of STARS) {
        ctx.beginPath();
        ctx.arc(pad + sx * step, pad + sy * step, starR, 0, Math.PI * 2);
        ctx.fill();
      }

      if (opts.labels && !opts.mini) {
        ctx.fillStyle = VIC ? VIC.label : 'rgba(42, 26, 8, 0.75)';
        ctx.font = `700 ${Math.max(9, Math.round(step * 0.34))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < N; i++) {
          const p = pad + i * step;
          ctx.fillText(LETTERS[i], p, pad * 0.42);
          ctx.fillText(String(N - i), pad * 0.42, p);
        }
      }

      const stoneR = step * 0.44;
      const drawStone = (idx, color, alpha = 1) => {
        const cx = pad + (idx % N) * step;
        const cy = pad + Math.floor(idx / N) * step;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = 'rgba(0,0,0,0.42)';
        ctx.shadowBlur = stoneR * 0.25;
        ctx.shadowOffsetY = stoneR * 0.12;
        const sg = ctx.createRadialGradient(cx - stoneR * 0.3, cy - stoneR * 0.3, stoneR * 0.08, cx, cy, stoneR);
        if (color === 3) {   // [추가] 아이템전 바위
          sg.addColorStop(0, '#b9b4a8'); sg.addColorStop(0.55, '#7d776b'); sg.addColorStop(1, '#4a463f');
        } else if (color === 1) {
          sg.addColorStop(0, '#626268');
          sg.addColorStop(0.55, '#19191c');
          sg.addColorStop(1, '#050507');
        } else {
          sg.addColorStop(0, '#ffffff');
          sg.addColorStop(0.65, '#ece9e2');
          sg.addColorStop(1, '#bab5aa');
        }
        const fullSk = window.StoneSkin && state.skins && window.StoneSkin.full && window.StoneSkin.full(state.skins[color], color);   // [추가 12-14] 그림 바둑알
        if (fullSk) { window.StoneSkin.draw(ctx, cx, cy, stoneR, color, state.skins[color]); ctx.restore(); return; }
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, cy, stoneR, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        if (color === 3) {   // 바위 무늬
          ctx.strokeStyle = 'rgba(40,36,30,.55)'; ctx.lineWidth = Math.max(1, stoneR * .08);
          ctx.beginPath(); ctx.moveTo(cx - stoneR * .5, cy - stoneR * .1); ctx.lineTo(cx - stoneR * .05, cy + stoneR * .15); ctx.lineTo(cx + stoneR * .45, cy - stoneR * .25); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx - stoneR * .1, cy + stoneR * .15); ctx.lineTo(cx + stoneR * .05, cy + stoneR * .55); ctx.stroke();
        } else
        if (window.StoneSkin && state.skins) window.StoneSkin.draw(ctx, cx, cy, stoneR, color, state.skins[color]);   // [추가] 티어 스킨
        ctx.restore();
      };

      const moves = (state.moves || []).filter(m => m >= 0);   // [추가] 아이템전의 빈 수(-1)는 빼고
      // [추가] 아이템전(오목): 돌 위치는 판 상태(board)로 그려요 (밀어내기·바꿔치기·바위 등)
      if (state.board) state.board.forEach((c, i) => { if (c) drawStone(i, c, 1); });
      else moves.forEach((m, i) => drawStone(m, (state.moves || []).indexOf(m) % 2 === 0 ? 1 : 2, 1));
      // [추가] 돋보기: 위험한 자리 표시
      if (!opts.mini && (state.hint || []).length) {
        for (const h of state.hint) {
          const cx = pad + (h.i % N) * step, cy = pad + Math.floor(h.i / N) * step;
          ctx.save(); ctx.strokeStyle = h.lv >= 5 ? '#e02020' : '#f08c00'; ctx.fillStyle = h.lv >= 5 ? 'rgba(224,32,32,.18)' : 'rgba(240,140,0,.16)';
          ctx.lineWidth = Math.max(2, step * .08); ctx.setLineDash([step * .12, step * .08]);
          ctx.beginPath(); ctx.arc(cx, cy, stoneR * .9, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        }
      }

      if (!opts.mini && (state.forbidden || []).length) {
        ctx.strokeStyle = '#c82828';
        ctx.lineWidth = Math.max(2, step * 0.09);
        const r = step * 0.22;
        for (const f of state.forbidden) {
          const cx = pad + (f % N) * step;
          const cy = pad + Math.floor(f / N) * step;
          ctx.beginPath(); ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke();
        }
      }

      if (!opts.mini && state.ghost >= 0) {
        drawStone(state.ghost, state.ghostColor || 1, 0.55);
        const cx = pad + (state.ghost % N) * step;
        const cy = pad + Math.floor(state.ghost / N) * step;
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = Math.max(2, step * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, stoneR * 1.06, 0, Math.PI * 2);
        ctx.stroke();
      }

      // [추가] 먹물: 판 일부가 가려져요 (함정에 걸린 학생 화면에서만)
      if (!opts.mini && state.blind) {
        const bx = state.blind.x, by = state.blind.y, rr = state.blind.r || 2.5;
        ctx.save(); ctx.globalAlpha = .9; ctx.fillStyle = '#14121f';
        ctx.beginPath(); ctx.arc(pad + bx * step, pad + by * step, rr * step, 0, Math.PI * 2); ctx.fill();
        for (let k = 0; k < 7; k++) { const a = k * .9 + bx; ctx.beginPath(); ctx.arc(pad + (bx + Math.cos(a) * rr * .95) * step, pad + (by + Math.sin(a) * rr * .95) * step, rr * .38 * step, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (moves.length && state.board) {   // 아이템전: 마지막 수 표시만
        const last = moves[moves.length - 1];
        if (state.board[last] === 1 || state.board[last] === 2) {
          const cx = pad + (last % N) * step, cy = pad + Math.floor(last / N) * step;
          ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.5, stoneR * 0.24), 0, Math.PI * 2); ctx.fill();
        }
      } else if (moves.length) {
        if (state.numbers && !opts.mini) {
          ctx.font = `800 ${Math.max(9, Math.round(stoneR * 0.85))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          moves.forEach((m, i) => {
            const cx = pad + (m % N) * step;
            const cy = pad + Math.floor(m / N) * step;
            ctx.fillStyle = i === moves.length - 1 ? '#ff4d4d' : (i % 2 === 0 ? '#f5f5f5' : '#18181b');
            ctx.fillText(String(i + 1), cx, cy);
          });
        } else {
          const last = moves[moves.length - 1];
          const cx = pad + (last % N) * step;
          const cy = pad + Math.floor(last / N) * step;
          ctx.fillStyle = '#e53935';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(2.5, stoneR * 0.24), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  window.OmokBoardView = BoardView;
})();