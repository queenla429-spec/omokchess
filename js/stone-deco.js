/* ===== [추가 12-14] 🛍️ 바둑돌 꾸미기 (포인트 상점) =====
   - 돌 위에 얹는 장식 30가지: 모자 · 귀 · 안경 · 리본 · 날개 · 반짝이 …
   - draw(ctx, cx, cy, r, id, t): 돌 가운데 (cx, cy) · 반지름 r 기준으로 그려요 (t = 밀리초, 움직이는 장식용)
   - 판정에는 영향이 없어요 (그림만) */
(function () {
  const TAU = Math.PI * 2;
  const INK = "#1f2433";
  const ol = (ctx, r, w = .06) => { ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * w); ctx.stroke(); };
  const circ = (ctx, x, y, rr) => { ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); };
  const ell = (ctx, x, y, a, b, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, rot, 0, TAU); };
  function star(ctx, x, y, R, rIn, n = 5, rot = -Math.PI / 2) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? rIn : R; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.closePath(); }
  function heart(ctx, x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * .35); ctx.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .45); ctx.bezierCurveTo(x + s * .45, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35); ctx.closePath(); }

  const D = {
    bow(ctx, x, y, r) {   // 🎀 빨간 리본
      const yy = y - r * .78;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + s * r * .55, yy - r * .45, x + s * r * .62, yy + r * .05); ctx.quadraticCurveTo(x + s * r * .4, yy + r * .2, x, yy); ctx.fillStyle = "#ef4444"; ctx.fill(); ol(ctx, r); }
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + s * r * .28, yy + r * .42); ctx.lineTo(x + s * r * .12, yy + r * .38); ctx.closePath(); ctx.fillStyle = "#dc2626"; ctx.fill(); ol(ctx, r, .05); }
      circ(ctx, x, yy, r * .13); ctx.fillStyle = "#f87171"; ctx.fill(); ol(ctx, r, .05);
    },
    crown(ctx, x, y, r) {   // 👑 왕관
      const b = y - r * .62, w = r * .62;
      ctx.beginPath(); ctx.moveTo(x - w, b); ctx.lineTo(x - w, b - r * .4); ctx.lineTo(x - w * .5, b - r * .18); ctx.lineTo(x, b - r * .55); ctx.lineTo(x + w * .5, b - r * .18); ctx.lineTo(x + w, b - r * .4); ctx.lineTo(x + w, b); ctx.closePath();
      const g = ctx.createLinearGradient(0, b - r * .55, 0, b); g.addColorStop(0, "#fff3a3"); g.addColorStop(1, "#e0a10b"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r);
      for (const [dx, c] of [[-w * .55, "#ef4444"], [0, "#3b82f6"], [w * .55, "#22c55e"]]) { circ(ctx, x + dx, b - r * .1, r * .07); ctx.fillStyle = c; ctx.fill(); }
    },
    shades(ctx, x, y, r) {   // 🕶️ 선글라스
      const yy = y - r * .05;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + s * r * .08 - (s < 0 ? r * .5 : 0), yy - r * .17, r * .5, r * .32, r * .12) : ctx.rect(x + s * r * .08 - (s < 0 ? r * .5 : 0), yy - r * .17, r * .5, r * .32); const g = ctx.createLinearGradient(0, yy - r * .17, 0, yy + r * .15); g.addColorStop(0, "#334155"); g.addColorStop(1, "#020617"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r, .05); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(x + s * r * .08 - (s < 0 ? r * .42 : -r * .06), yy - r * .12, r * .12, r * .05); }
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * .06); ctx.beginPath(); ctx.moveTo(x - r * .1, yy - r * .08); ctx.quadraticCurveTo(x, yy - r * .14, x + r * .1, yy - r * .08); ctx.stroke();
    },
    flower(ctx, x, y, r) {   // 🌸 꽃 (오른쪽 위)
      const fx = x + r * .55, fy = y - r * .55;
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; ell(ctx, fx + Math.cos(a) * r * .17, fy + Math.sin(a) * r * .17, r * .16, r * .11, a); ctx.fillStyle = "#f9a8d4"; ctx.fill(); ol(ctx, r, .035); }
      circ(ctx, fx, fy, r * .1); ctx.fillStyle = "#facc15"; ctx.fill(); ol(ctx, r, .035);
    },
    star(ctx, x, y, r) {   // ⭐ 별 스티커
      star(ctx, x + r * .45, y - r * .45, r * .36, r * .16); const g = ctx.createRadialGradient(x + r * .4, y - r * .5, r * .02, x + r * .45, y - r * .45, r * .36); g.addColorStop(0, "#fffbe0"); g.addColorStop(1, "#f5b301"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r, .05);
    },
    heart(ctx, x, y, r, t) {   // 💗 두근두근 하트
      const k = 1 + Math.sin(t / 200) * .08; heart(ctx, x + r * .5, y - r * .45, r * .36 * k); ctx.fillStyle = "#f43f5e"; ctx.fill(); ol(ctx, r, .05);
      circ(ctx, x + r * .4, y - r * .58, r * .05); ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fill();
    },
    santa(ctx, x, y, r) {   // 🎅 산타 모자
      const b = y - r * .55;
      ctx.beginPath(); ctx.moveTo(x - r * .62, b); ctx.quadraticCurveTo(x - r * .1, b - r * 1.05, x + r * .62, b - r * .7); ctx.quadraticCurveTo(x + r * .3, b - r * .3, x + r * .6, b); ctx.closePath(); ctx.fillStyle = "#dc2626"; ctx.fill(); ol(ctx, r);
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - r * .7, b - r * .1, r * 1.4, r * .24, r * .12) : ctx.rect(x - r * .7, b - r * .1, r * 1.4, r * .24); ctx.fillStyle = "#fff"; ctx.fill(); ol(ctx, r, .05);
      circ(ctx, x + r * .66, b - r * .7, r * .14); ctx.fillStyle = "#fff"; ctx.fill(); ol(ctx, r, .05);
    },
    wizard(ctx, x, y, r) {   // 🧙 마법사 모자
      const b = y - r * .5;
      ctx.beginPath(); ctx.moveTo(x - r * .45, b); ctx.lineTo(x + r * .12, b - r * 1.05); ctx.lineTo(x + r * .45, b); ctx.closePath(); ctx.fillStyle = "#6d28d9"; ctx.fill(); ol(ctx, r);
      ell(ctx, x, b, r * .72, r * .14); ctx.fillStyle = "#5b21b6"; ctx.fill(); ol(ctx, r, .05);
      star(ctx, x + r * .02, b - r * .42, r * .13, r * .06); ctx.fillStyle = "#fde047"; ctx.fill();
      circ(ctx, x - r * .14, b - r * .2, r * .04); ctx.fill();
    },
    cat(ctx, x, y, r) {   // 🐱 고양이 귀
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .2, y - r * .78); ctx.lineTo(x + s * r * .62, y - r * 1.12); ctx.lineTo(x + s * r * .72, y - r * .55); ctx.closePath(); ctx.fillStyle = "#f5c08a"; ctx.fill(); ol(ctx, r); ctx.beginPath(); ctx.moveTo(x + s * r * .35, y - r * .78); ctx.lineTo(x + s * r * .6, y - r * .98); ctx.lineTo(x + s * r * .64, y - r * .67); ctx.closePath(); ctx.fillStyle = "#fb7185"; ctx.fill(); }
    },
    bunny(ctx, x, y, r) {   // 🐰 토끼 귀
      for (const s of [-1, 1]) { ell(ctx, x + s * r * .3, y - r * 1.05, r * .17, r * .5, s * .18); ctx.fillStyle = "#fff"; ctx.fill(); ol(ctx, r); ell(ctx, x + s * r * .3, y - r * 1.02, r * .08, r * .34, s * .18); ctx.fillStyle = "#fbcfe8"; ctx.fill(); }
    },
    bear(ctx, x, y, r) {   // 🐻 곰 귀
      for (const s of [-1, 1]) { circ(ctx, x + s * r * .62, y - r * .7, r * .27); ctx.fillStyle = "#a16207"; ctx.fill(); ol(ctx, r); circ(ctx, x + s * r * .62, y - r * .7, r * .13); ctx.fillStyle = "#fcd34d"; ctx.fill(); }
    },
    sprout(ctx, x, y, r, t) {   // 🌱 새싹
      const sw = Math.sin(t / 400) * .15; ctx.save(); ctx.translate(x, y - r * .82); ctx.rotate(sw);
      ctx.strokeStyle = "#15803d"; ctx.lineWidth = Math.max(1, r * .08); ctx.beginPath(); ctx.moveTo(0, r * .1); ctx.lineTo(0, -r * .3); ctx.stroke();
      for (const s of [-1, 1]) { ell(ctx, s * r * .2, -r * .38, r * .22, r * .11, s * -.5); ctx.fillStyle = "#4ade80"; ctx.fill(); ol(ctx, r, .045); }
      ctx.restore();
    },
    phones(ctx, x, y, r) {   // 🎧 헤드폰
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * .2); ctx.beginPath(); ctx.arc(x, y, r * .88, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = Math.max(1, r * .12); ctx.stroke();
      for (const s of [-1, 1]) { ell(ctx, x + s * r * .9, y - r * .05, r * .2, r * .3); ctx.fillStyle = "#0ea5e9"; ctx.fill(); ol(ctx, r); }
    },
    mustache(ctx, x, y, r) {   // 👨 콧수염
      ctx.beginPath(); ctx.moveTo(x, y + r * .15); for (const s of [-1, 1]) { ctx.moveTo(x, y + r * .12); ctx.bezierCurveTo(x + s * r * .25, y - r * .08, x + s * r * .5, y + r * .05, x + s * r * .55, y + r * .22); ctx.bezierCurveTo(x + s * r * .4, y + r * .3, x + s * r * .2, y + r * .2, x, y + r * .22); }
      ctx.fillStyle = "#3f2a1d"; ctx.fill(); ol(ctx, r, .03);
    },
    rainbow(ctx, x, y, r) {   // 🌈 무지개
      ["#ef4444", "#f97316", "#facc15", "#22c55e", "#3b82f6", "#8b5cf6"].forEach((c, i) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, r * .08); ctx.beginPath(); ctx.arc(x, y - r * .25, r * (1.05 - i * .08), Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
    },
    bolt(ctx, x, y, r) {   // ⚡ 번개
      ctx.beginPath(); const bx = x + r * .45, by = y - r * .85; ctx.moveTo(bx, by); ctx.lineTo(bx - r * .28, by + r * .45); ctx.lineTo(bx - r * .05, by + r * .42); ctx.lineTo(bx - r * .2, by + r * .85); ctx.lineTo(bx + r * .22, by + r * .3); ctx.lineTo(bx + r * .0, by + r * .32); ctx.lineTo(bx + r * .14, by); ctx.closePath();
      ctx.fillStyle = "#fde047"; ctx.fill(); ol(ctx, r, .05);
    },
    cloud(ctx, x, y, r, t) {   // ☁️ 뭉게구름
      const cx = x + Math.sin(t / 900) * r * .08, cy = y - r * .88;
      ctx.beginPath(); for (const [dx, dy, rr] of [[-.32, .05, .22], [0, -.08, .3], [.32, .05, .22], [.12, .12, .2], [-.12, .12, .2]]) { ctx.moveTo(cx + dx * r + rr * r, cy + dy * r); ctx.arc(cx + dx * r, cy + dy * r, rr * r, 0, TAU); }
      ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "rgba(100,116,139,.6)"; ctx.lineWidth = Math.max(1, r * .04); ctx.stroke();
    },
    flake(ctx, x, y, r, t) {   // ❄️ 눈송이 (빙글)
      ctx.save(); ctx.translate(x + r * .5, y - r * .5); ctx.rotate(t / 1500); ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = Math.max(1, r * .07); ctx.lineCap = "round";
      for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * .3); ctx.moveTo(0, -r * .18); ctx.lineTo(-r * .08, -r * .26); ctx.moveTo(0, -r * .18); ctx.lineTo(r * .08, -r * .26); ctx.stroke(); }
      ctx.restore();
    },
    flame(ctx, x, y, r, t) {   // 🔥 불꽃 오라
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + t / 700, f = 1 + Math.sin(t / 120 + i * 2) * .12; const g = ctx.createRadialGradient(x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95, 0, x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95, r * .35 * f); g.addColorStop(0, "rgba(255,200,60,.8)"); g.addColorStop(1, "rgba(255,60,0,0)"); ctx.fillStyle = g; circ(ctx, x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95, r * .35 * f); ctx.fill(); }
      ctx.restore();
    },
    halo(ctx, x, y, r, t) {   // 😇 천사 고리
      const yy = y - r * 1.02 + Math.sin(t / 500) * r * .04; ctx.save(); ctx.shadowColor = "#fde68a"; ctx.shadowBlur = r * .3;
      ell(ctx, x, yy, r * .5, r * .14); ctx.strokeStyle = "#facc15"; ctx.lineWidth = Math.max(1.5, r * .1); ctx.stroke(); ctx.restore();
    },
    devil(ctx, x, y, r) {   // 😈 악마 뿔
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .25, y - r * .8); ctx.quadraticCurveTo(x + s * r * .45, y - r * 1.25, x + s * r * .72, y - r * 1.1); ctx.quadraticCurveTo(x + s * r * .55, y - r * .95, x + s * r * .6, y - r * .62); ctx.closePath(); ctx.fillStyle = "#dc2626"; ctx.fill(); ol(ctx, r); }
    },
    wings(ctx, x, y, r, t) {   // 🪽 천사 날개 (파닥)
      const fl = Math.sin(t / 180) * .12;
      for (const s of [-1, 1]) { ctx.save(); ctx.translate(x + s * r * .85, y - r * .1); ctx.rotate(s * fl); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * r * .55, -r * .65, s * r * .7, -r * .2); ctx.quadraticCurveTo(s * r * .55, -r * .05, s * r * .6, r * .1); ctx.quadraticCurveTo(s * r * .4, r * .1, s * r * .45, r * .3); ctx.quadraticCurveTo(s * r * .2, r * .3, 0, r * .15); ctx.closePath(); ctx.fillStyle = "#fff"; ctx.fill(); ctx.strokeStyle = "rgba(100,116,139,.8)"; ctx.lineWidth = Math.max(1, r * .045); ctx.stroke(); ctx.restore(); }
    },
    bowtie(ctx, x, y, r) {   // 🎩 나비넥타이 (아래)
      const yy = y + r * .72;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + s * r * .4, yy - r * .2); ctx.lineTo(x + s * r * .4, yy + r * .2); ctx.closePath(); ctx.fillStyle = "#1d4ed8"; ctx.fill(); ol(ctx, r, .05); }
      circ(ctx, x, yy, r * .09); ctx.fillStyle = "#3b82f6"; ctx.fill(); ol(ctx, r, .04);
    },
    glasses(ctx, x, y, r) {   // 👓 동그란 안경
      ctx.strokeStyle = "#7c2d12"; ctx.lineWidth = Math.max(1, r * .07);
      for (const s of [-1, 1]) { circ(ctx, x + s * r * .3, y - r * .05, r * .22); ctx.fillStyle = "rgba(186,230,253,.35)"; ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x - r * .08, y - r * .08); ctx.quadraticCurveTo(x, y - r * .15, x + r * .08, y - r * .08); ctx.stroke();
    },
    cute(ctx, x, y, r) {   // ☺️ 귀여운 얼굴
      for (const s of [-1, 1]) { ell(ctx, x + s * r * .3, y - r * .08, r * .07, r * .1); ctx.fillStyle = INK; ctx.fill(); circ(ctx, x + s * r * .28, y - r * .12, r * .03); ctx.fillStyle = "#fff"; ctx.fill(); ell(ctx, x + s * r * .5, y + r * .15, r * .12, r * .07); ctx.fillStyle = "rgba(251,113,133,.6)"; ctx.fill(); }
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * .06); ctx.beginPath(); ctx.arc(x, y + r * .08, r * .14, .2, Math.PI - .2); ctx.stroke();
    },
    tiara(ctx, x, y, r, t) {   // 💎 티아라
      const b = y - r * .7; ctx.beginPath(); ctx.moveTo(x - r * .6, b + r * .08); ctx.quadraticCurveTo(x, b - r * .18, x + r * .6, b + r * .08); ctx.lineTo(x + r * .45, b - r * .12); ctx.lineTo(x + r * .2, b - r * .1); ctx.lineTo(x, b - r * .42); ctx.lineTo(x - r * .2, b - r * .1); ctx.lineTo(x - r * .45, b - r * .12); ctx.closePath();
      ctx.fillStyle = "#e5e7eb"; ctx.fill(); ol(ctx, r, .045); star(ctx, x, b - r * .2, r * .12, r * .05, 4); ctx.fillStyle = `hsl(${(t / 10) % 360},90%,70%)`; ctx.fill();
    },
    cap(ctx, x, y, r) {   // 🧢 야구 모자
      const b = y - r * .45; ctx.beginPath(); ctx.arc(x, b, r * .58, Math.PI, 0); ctx.closePath(); ctx.fillStyle = "#2563eb"; ctx.fill(); ol(ctx, r);
      ell(ctx, x + r * .45, b + r * .02, r * .45, r * .1, -.08); ctx.fillStyle = "#1d4ed8"; ctx.fill(); ol(ctx, r, .05);
      circ(ctx, x, b - r * .3, r * .1); ctx.fillStyle = "#fff"; ctx.fill();
    },
    pirate(ctx, x, y, r) {   // 🏴‍☠️ 해적 안대
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * .06); ctx.beginPath(); ctx.moveTo(x - r * .95, y - r * .45); ctx.lineTo(x + r * .95, y + r * .1); ctx.stroke();
      ell(ctx, x + r * .3, y - r * .08, r * .22, r * .18, .3); ctx.fillStyle = "#111827"; ctx.fill();
      ctx.font = `${Math.round(r * .26)}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff"; ctx.fillText("☠", x + r * .3, y - r * .07);
    },
    sparkle(ctx, x, y, r, t) {   // ✨ 반짝반짝
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + t / 2000, k = (Math.sin(t / 250 + i * 1.6) + 1) / 2; star(ctx, x + Math.cos(a) * r * 1.0, y + Math.sin(a) * r * 1.0, r * (.1 + .12 * k), r * .03, 4, 0); ctx.fillStyle = `rgba(255,250,200,${.4 + .6 * k})`; ctx.fill(); }
    },
    aura(ctx, x, y, r, t) {   // 🌈 무지개 고리
      ctx.save(); ctx.lineWidth = Math.max(2, r * .12); for (let i = 0; i < 24; i++) { const a0 = i / 24 * TAU + t / 800; ctx.strokeStyle = `hsl(${i * 15 + t / 8},90%,60%)`; ctx.beginPath(); ctx.arc(x, y, r * 1.1, a0, a0 + TAU / 24 + .02); ctx.stroke(); } ctx.restore();
    }
  };

  // ===== [추가 12-16] 🛍️ 새 장식 32가지 (등급마다 8가지) =====
  const fillOl = (ctx, r, c, w) => { ctx.fillStyle = c; ctx.fill(); ol(ctx, r, w); };
  const N = {
    // ── 일반
    s_heartpink(ctx, x, y, r) { heart(ctx, x + r * .55, y - r * .55, r * .3); fillOl(ctx, r, "#f9a8d4", .05); },
    s_starblue(ctx, x, y, r) { star(ctx, x + r * .55, y - r * .55, r * .3, r * .13); fillOl(ctx, r, "#60a5fa", .05); },
    s_blush(ctx, x, y, r) { ctx.fillStyle = "rgba(251,113,133,.75)"; for (const s of [-1, 1]) { ell(ctx, x + s * r * .45, y + r * .2, r * .17, r * .1); ctx.fill(); } },
    s_dotbow(ctx, x, y, r) { const yy = y - r * .8; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x, yy); ctx.quadraticCurveTo(x + s * r * .5, yy - r * .4, x + s * r * .55, yy + r * .05); ctx.quadraticCurveTo(x + s * r * .35, yy + r * .2, x, yy); fillOl(ctx, r, "#3b82f6"); ctx.fillStyle = "#fff"; for (const [dx, dy] of [[.25, -.08], [.4, .02], [.32, .1]]) { circ(ctx, x + s * r * dx, yy + r * dy, r * .035); ctx.fill(); } } circ(ctx, x, yy, r * .11); fillOl(ctx, r, "#93c5fd", .05); },
    s_leaf(ctx, x, y, r) { ctx.save(); ctx.translate(x + r * .1, y - r * .95); ctx.rotate(.5); ell(ctx, 0, 0, r * .3, r * .14); fillOl(ctx, r, "#4ade80", .05); ctx.beginPath(); ctx.moveTo(-r * .28, 0); ctx.lineTo(r * .28, 0); ol(ctx, r, .03); ctx.restore(); },
    s_smile(ctx, x, y, r) { ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * .07); ctx.lineCap = "round"; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * r * .3, y, r * .12, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); } ctx.beginPath(); ctx.arc(x, y + r * .15, r * .18, .2, Math.PI - .2); ctx.stroke(); },
    s_clip(ctx, x, y, r) { ctx.save(); ctx.translate(x + r * .45, y - r * .7); ctx.rotate(-.6); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * .28, -r * .08, r * .56, r * .16, r * .08) : ctx.rect(-r * .28, -r * .08, r * .56, r * .16); fillOl(ctx, r, "#facc15", .05); star(ctx, r * .15, 0, r * .1, r * .045); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore(); },
    s_band(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y + r * .15, r * .98, Math.PI * 1.18, Math.PI * 1.82); ctx.strokeStyle = INK; ctx.lineWidth = r * .2; ctx.stroke(); ctx.strokeStyle = "#ef4444"; ctx.lineWidth = r * .13; ctx.stroke(); },
    // ── 희귀
    s_beanie(ctx, x, y, r) { const b = y - r * .45; ctx.beginPath(); ctx.moveTo(x - r * .8, b); ctx.quadraticCurveTo(x - r * .75, b - r * .75, x, b - r * .8); ctx.quadraticCurveTo(x + r * .75, b - r * .75, x + r * .8, b); ctx.closePath(); fillOl(ctx, r, "#22c55e"); ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = r * .05; for (const dx of [-.4, -.13, .13, .4]) { ctx.beginPath(); ctx.moveTo(x + dx * r, b); ctx.lineTo(x + dx * r * .8, b - r * .6); ctx.stroke(); } ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - r * .85, b - r * .08, r * 1.7, r * .2, r * .1) : ctx.rect(x - r * .85, b - r * .08, r * 1.7, r * .2); fillOl(ctx, r, "#15803d", .05); circ(ctx, x, b - r * .85, r * .16); fillOl(ctx, r, "#f8fafc", .05); },
    s_party(ctx, x, y, r) { const b = y - r * .55; ctx.beginPath(); ctx.moveTo(x - r * .4, b); ctx.lineTo(x + r * .05, b - r * .95); ctx.lineTo(x + r * .45, b); ctx.closePath(); fillOl(ctx, r, "#a855f7"); ctx.fillStyle = "#fde047"; for (const [dx, dy] of [[-.12, -.2], [.12, -.35], [0, -.6]]) { circ(ctx, x + dx * r, b + dy * r, r * .06); ctx.fill(); } star(ctx, x + r * .05, b - r * .98, r * .15, r * .07); fillOl(ctx, r, "#fde047", .04); },
    s_frog(ctx, x, y, r) { for (const s of [-1, 1]) { circ(ctx, x + s * r * .38, y - r * .78, r * .26); fillOl(ctx, r, "#4ade80"); circ(ctx, x + s * r * .38, y - r * .78, r * .14); ctx.fillStyle = "#fff"; ctx.fill(); circ(ctx, x + s * r * .4, y - r * .76, r * .07); ctx.fillStyle = INK; ctx.fill(); } },
    s_fox(ctx, x, y, r) { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .2, y - r * .85); ctx.lineTo(x + s * r * .55, y - r * 1.35); ctx.lineTo(x + s * r * .8, y - r * .6); ctx.closePath(); fillOl(ctx, r, "#f97316"); ctx.beginPath(); ctx.moveTo(x + s * r * .35, y - r * .85); ctx.lineTo(x + s * r * .55, y - r * 1.18); ctx.lineTo(x + s * r * .68, y - r * .72); ctx.closePath(); ctx.fillStyle = "#fff7ed"; ctx.fill(); } },
    s_hgl(ctx, x, y, r) { for (const s of [-1, 1]) { heart(ctx, x + s * r * .33, y + r * .02, r * .27); ctx.fillStyle = "rgba(244,63,94,.55)"; ctx.fill(); ol(ctx, r, .06); } ctx.beginPath(); ctx.moveTo(x - r * .1, y - r * .1); ctx.lineTo(x + r * .1, y - r * .1); ol(ctx, r, .05); },
    s_mask(ctx, x, y, r) { ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * .04); for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .2, y + r * .2 + k * r * .06); ctx.lineTo(x + s * r * .75, y + r * .15 + k * r * .14); ctx.stroke(); } heart(ctx, x, y + r * .17, r * .1); ctx.fillStyle = "#f472b6"; ctx.fill(); },
    s_cherry(ctx, x, y, r) { const tx = x + r * .15, ty = y - r * 1.15; ctx.strokeStyle = "#15803d"; ctx.lineWidth = r * .06; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + s * r * .1, ty + r * .2, tx + s * r * .22, ty + r * .38); ctx.stroke(); } for (const s of [-1, 1]) { circ(ctx, tx + s * r * .22, ty + r * .48, r * .17); fillOl(ctx, r, "#dc2626", .05); circ(ctx, tx + s * r * .22 - r * .05, ty + r * .43, r * .045); ctx.fillStyle = "#fff"; ctx.fill(); } },
    s_cone(ctx, x, y, r) { const b = y - r * .7; ctx.beginPath(); ctx.moveTo(x - r * .22, b - r * .2); ctx.lineTo(x, b + r * .3); ctx.lineTo(x + r * .22, b - r * .2); ctx.closePath(); fillOl(ctx, r, "#f59e0b", .05); circ(ctx, x, b - r * .32, r * .26); fillOl(ctx, r, "#f9a8d4", .05); circ(ctx, x + r * .02, b - r * .6, r * .07); ctx.fillStyle = "#dc2626"; ctx.fill(); },
    // ── 영웅
    s_tophat(ctx, x, y, r) { const b = y - r * .6; ell(ctx, x, b, r * .75, r * .16); fillOl(ctx, r, "#111827"); ctx.beginPath(); ctx.rect(x - r * .45, b - r * .7, r * .9, r * .7); fillOl(ctx, r, "#1f2937"); ctx.fillStyle = "#dc2626"; ctx.fillRect(x - r * .45, b - r * .2, r * .9, r * .13); },
    s_chef(ctx, x, y, r) { const b = y - r * .55; ctx.beginPath(); ctx.rect(x - r * .42, b - r * .3, r * .84, r * .3); fillOl(ctx, r, "#f8fafc"); for (const [dx, dy, rr] of [[-.3, -.5, .28], [0, -.68, .32], [.3, -.5, .28]]) { circ(ctx, x + dx * r, b + dy * r, rr * r); fillOl(ctx, r, "#ffffff", .05); } },
    s_viking(ctx, x, y, r) { const b = y - r * .5; ctx.beginPath(); ctx.arc(x, b, r * .6, Math.PI, 0); ctx.closePath(); fillOl(ctx, r, "#94a3b8"); for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .5, b - r * .2); ctx.quadraticCurveTo(x + s * r * 1.05, b - r * .3, x + s * r * .95, b - r * .95); ctx.quadraticCurveTo(x + s * r * .8, b - r * .45, x + s * r * .45, b - r * .4); ctx.closePath(); fillOl(ctx, r, "#fef3c7"); } ctx.fillStyle = "#d4a017"; ctx.fillRect(x - r * .6, b - r * .08, r * 1.2, r * .12); },
    s_unicorn(ctx, x, y, r, t) { ctx.beginPath(); ctx.moveTo(x - r * .15, y - r * .8); ctx.lineTo(x, y - r * 1.55); ctx.lineTo(x + r * .15, y - r * .8); ctx.closePath(); const g = ctx.createLinearGradient(0, y - r * 1.55, 0, y - r * .8); g.addColorStop(0, "#fde68a"); g.addColorStop(.5, "#f9a8d4"); g.addColorStop(1, "#a5b4fc"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r, .05); const tw = (Math.sin(t / 250) + 1) / 2; star(ctx, x + r * .3, y - r * 1.4, r * (.08 + .07 * tw), r * .03, 4, 0); ctx.fillStyle = "#fff"; ctx.fill(); },
    s_orbitstar(ctx, x, y, r, t) { for (let i = 0; i < 3; i++) { const a = t / 600 + i * 2.094; star(ctx, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * .45 - r * .2, r * .17, r * .07); fillOl(ctx, r, "#fde047", .04); } },
    s_bubbleo(ctx, x, y, r, t) { for (let i = 0; i < 4; i++) { const a = -t / 700 + i * 1.571; heart(ctx, x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r * 1.15, r * .16); fillOl(ctx, r, "#fb7185", .035); } },
    s_butterfly(ctx, x, y, r, t) { const f = .55 + .45 * Math.abs(Math.sin(t / 160)), bx = x + r * .65, by = y - r * .85; for (const s of [-1, 1]) { ell(ctx, bx + s * r * .2 * f, by - r * .06, r * .22 * f, r * .18, s * .5); fillOl(ctx, r, "#a78bfa", .04); ell(ctx, bx + s * r * .15 * f, by + r * .14, r * .14 * f, r * .12, -s * .4); fillOl(ctx, r, "#f0abfc", .04); } ell(ctx, bx, by, r * .04, r * .17); ctx.fillStyle = INK; ctx.fill(); },
    s_music(ctx, x, y, r, t) { ctx.fillStyle = "#6d28d9"; ctx.textAlign = "center"; for (let i = 0; i < 3; i++) { const k = ((t / 1600) + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.font = `900 ${Math.round(r * .5)}px sans-serif`; ctx.fillText(i % 2 ? "♫" : "♪", x + r * (.6 + .25 * Math.sin(k * 6 + i)), y - r * (.6 + k * .9)); } ctx.globalAlpha = 1; },
    // ── 전설
    s_dragon(ctx, x, y, r) { for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * r * .25, y - r * .8); ctx.quadraticCurveTo(x + s * r * .45, y - r * 1.3, x + s * r * .9, y - r * 1.45); ctx.quadraticCurveTo(x + s * r * .6, y - r * 1.1, x + s * r * .55, y - r * .7); ctx.closePath(); const g = ctx.createLinearGradient(0, y - r * 1.45, 0, y - r * .7); g.addColorStop(0, "#fef3c7"); g.addColorStop(1, "#b45309"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r); } },
    s_galaxy(ctx, x, y, r, t) { ctx.save(); ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < 18; i++) { const a = t / 1500 + i * .349, rr = r * (1.08 + .1 * Math.sin(i * 1.7 + t / 400)); circ(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * (.03 + .03 * ((i * 7) % 3))); ctx.fillStyle = `hsla(${(i * 25 + t / 10) % 360},90%,70%,.9)`; ctx.fill(); } ctx.restore(); ctx.strokeStyle = "rgba(167,139,250,.6)"; ctx.lineWidth = r * .06; circ(ctx, x, y, r * 1.08); ctx.stroke(); },
    s_phoenix(ctx, x, y, r, t) { const fl = Math.sin(t / 220) * .12; for (const s of [-1, 1]) { ctx.save(); ctx.translate(x + s * r * .8, y - r * .1); ctx.rotate(s * (-.3 + fl)); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(s * r * (.25 + k * .13), -r * k * .12, r * (.45 - k * .06), r * .12, s * (-.5 - k * .25), 0, Math.PI * 2); ctx.fillStyle = ["#fde047", "#fb923c", "#f43f5e", "#e11d48"][k]; ctx.fill(); } ctx.restore(); } },
    s_diamond(ctx, x, y, r, t) { const b = y - r * .62, w = r * .65; ctx.beginPath(); ctx.moveTo(x - w, b); ctx.lineTo(x - w * .8, b - r * .38); ctx.lineTo(x - w * .4, b - r * .15); ctx.lineTo(x, b - r * .5); ctx.lineTo(x + w * .4, b - r * .15); ctx.lineTo(x + w * .8, b - r * .38); ctx.lineTo(x + w, b); ctx.closePath(); const g = ctx.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, "#e0f2fe"); g.addColorStop(.5, "#ffffff"); g.addColorStop(1, "#bae6fd"); ctx.fillStyle = g; ctx.fill(); ol(ctx, r); ctx.beginPath(); ctx.moveTo(x, b - r * .58); ctx.lineTo(x + r * .14, b - r * .38); ctx.lineTo(x, b - r * .18); ctx.lineTo(x - r * .14, b - r * .38); ctx.closePath(); fillOl(ctx, r, "#38bdf8", .04); const tw = (Math.sin(t / 200) + 1) / 2; star(ctx, x + r * .5, b - r * .5, r * (.06 + .08 * tw), r * .025, 4, 0); ctx.fillStyle = "#fff"; ctx.fill(); },
    s_ice(ctx, x, y, r, t) { ctx.save(); ctx.globalAlpha = .85; for (let i = 0; i < 8; i++) { const a = t / 2000 + i * .785; ctx.save(); ctx.translate(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -r * .16); ctx.lineTo(r * .06, 0); ctx.lineTo(0, r * .16); ctx.lineTo(-r * .06, 0); ctx.closePath(); ctx.fillStyle = "#bae6fd"; ctx.fill(); ctx.strokeStyle = "#0ea5e9"; ctx.lineWidth = r * .02; ctx.stroke(); ctx.restore(); } ctx.restore(); ctx.strokeStyle = "rgba(125,211,252,.55)"; ctx.lineWidth = r * .08; circ(ctx, x, y, r * 1.05); ctx.stroke(); },
    s_thunder(ctx, x, y, r, t) { const on = (t / 120 | 0) % 6 < 3; ctx.strokeStyle = on ? "#fde047" : "rgba(253,224,71,.4)"; ctx.lineWidth = r * .07; ctx.lineJoin = "round"; for (let i = 0; i < 4; i++) { const a = i * 1.571 + .4 + t / 3000; ctx.beginPath(); for (let k = 0; k < 5; k++) { const rr = r * (1.02 + k * .09), aa = a + (k % 2 ? .12 : -.12); ctx.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } ctx.stroke(); } },
    s_sakurao(ctx, x, y, r, t) { for (let i = 0; i < 7; i++) { const a = t / 1200 + i * .898, rr = r * (1.1 + .08 * Math.sin(t / 500 + i)); ctx.save(); ctx.translate(x + Math.cos(a) * rr, y + Math.sin(a) * rr); ctx.rotate(a + t / 400); for (let j = 0; j < 5; j++) { ell(ctx, Math.cos(j * 1.257) * r * .07, Math.sin(j * 1.257) * r * .07, r * .07, r * .045, j * 1.257); ctx.fillStyle = "#fbcfe8"; ctx.fill(); } circ(ctx, 0, 0, r * .03); ctx.fillStyle = "#f472b6"; ctx.fill(); ctx.restore(); } },
    s_starcrown(ctx, x, y, r, t) { for (let i = 0; i < 5; i++) { const a = Math.PI * (1.15 + i * .175), tw = (Math.sin(t / 250 + i) + 1) / 2; star(ctx, x + Math.cos(a) * r * 1.0, y + Math.sin(a) * r * 1.0, r * (.16 + .05 * tw) * (i === 2 ? 1.4 : 1), r * .07 * (i === 2 ? 1.4 : 1)); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); ctx.fillStyle = `hsl(${45 + i * 5},100%,${60 + tw * 15}%)`; ctx.fill(); ol(ctx, r, .04); } }
  };
  Object.assign(D, N);
  // 이름 · 값 (포인트) · 등급
  const LIST = [
    ["bow", "빨간 리본", 30], ["star", "별 스티커", 30], ["heart", "두근 하트", 40], ["flower", "벚꽃", 40], ["cute", "귀여운 얼굴", 40], ["mustache", "콧수염", 50],
    ["glasses", "동그란 안경", 50], ["bowtie", "나비넥타이", 50], ["sprout", "새싹", 60], ["cat", "고양이 귀", 70], ["bunny", "토끼 귀", 70], ["bear", "곰 귀", 70],
    ["cap", "야구 모자", 80], ["shades", "선글라스", 90], ["phones", "헤드폰", 100], ["bolt", "번개", 100], ["cloud", "뭉게구름", 110], ["flake", "빙글 눈송이", 120],
    ["pirate", "해적 안대", 130], ["santa", "산타 모자", 150], ["wizard", "마법사 모자", 160], ["devil", "악마 뿔", 180], ["rainbow", "무지개", 200], ["halo", "천사 고리", 220],
    ["tiara", "보석 티아라", 260], ["crown", "황금 왕관", 300], ["wings", "천사 날개", 350], ["sparkle", "반짝반짝", 380], ["flame", "불꽃 오라", 450], ["aura", "무지개 오라", 500]
  ].map(([id, name, p0]) => { const price = Math.max(10, Math.round(p0 / 4 / 5) * 5); return { id, name, price, tier: price >= 75 ? "전설" : price >= 40 ? "영웅" : price >= 20 ? "희귀" : "일반" }; })   // [변경 12-14] 하루 최대 30포인트에 맞춰 값 낮춤
    .concat([   // [추가 12-16] 새 장식 32가지 (기본값 · 등급)
      ["s_heartpink", "분홍 하트 스티커", 10], ["s_starblue", "파란 별 스티커", 10], ["s_blush", "발그레 볼", 10], ["s_dotbow", "땡땡이 리본", 15], ["s_leaf", "나뭇잎", 10], ["s_smile", "웃는 눈", 15], ["s_clip", "노란 머리핀", 15], ["s_band", "빨간 머리띠", 15],
      ["s_beanie", "털모자", 25], ["s_party", "고깔모자", 25], ["s_frog", "개구리 눈", 30], ["s_fox", "여우 귀", 30], ["s_hgl", "하트 안경", 30], ["s_mask", "고양이 수염", 20], ["s_cherry", "체리", 25], ["s_cone", "아이스크림", 35],
      ["s_tophat", "신사 모자", 45], ["s_chef", "요리사 모자", 45], ["s_viking", "바이킹 투구", 55], ["s_unicorn", "유니콘 뿔", 60], ["s_orbitstar", "빙글 별", 55], ["s_bubbleo", "빙글 하트", 55], ["s_butterfly", "팔랑 나비", 65], ["s_music", "둥실 음표", 50],
      ["s_dragon", "용 뿔", 80], ["s_galaxy", "은하 오라", 110], ["s_phoenix", "불새 날개", 120], ["s_diamond", "다이아 왕관", 100], ["s_ice", "얼음 오라", 95], ["s_thunder", "번개 오라", 95], ["s_sakurao", "벚꽃 오라", 90], ["s_starcrown", "별빛 왕관", 125]
    ].map(([id, name, price]) => ({ id, name, price, tier: price >= 75 ? "전설" : price >= 40 ? "영웅" : price >= 20 ? "희귀" : "일반" })))
    .map(d => Object.assign(d, { price: d.price * 3 }));   // [변경 12-16] 💰 값 3배 (등급은 그대로)
  function draw(ctx, cx, cy, r, id, t) {
    const f = D[id]; if (!f) return;
    ctx.save(); try { f(ctx, cx, cy, r, t == null ? performance.now() : t); } catch (e) { } ctx.restore();
  }
  window.StoneDeco = { LIST, draw, has: id => !!D[id] };
})();
