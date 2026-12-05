// RGB Matrix of the SilverBullet Phantasia firmware (qmk_firmware, branch silverbullet/phantasia,
// keyboards/silverbullet_phantasia), ported to run in the page: the effect maths, lib8tion (sin8, atan2_8, sqrt16,
// scale8), hsv_to_rgb and the palm rest zone of silverbullet_phantasia.c. Effects that use random numbers
// (Raindrops, Pixel Rain, Digital Rain) do not draw the same pattern as the keyboard.
window.RGBM = (function () {
  // keyboard.json rgb_matrix.layout (x, y, flags, matrix) with each LED's place on the board (mx, my: KiCad mm;
  // the right half is offset by +210.77 mm in x). Index 0-30: left half, 31-61: right half.
  const LEDS = [[144.12,55.12,68,4,4,0,5],[125.07,50.04,54,2,4,0,4],[106.02,45.59,41,0,4,0,3],[86.97,50.04,27,2,4,0,2],[67.92,58.93,14,5,4,0,1],[48.87,68.45,0,9,4,0,0],[48.87,87.5,0,17,5,1,0],[67.92,77.98,14,13,4,1,1],[86.97,69.09,27,10,4,1,2],[106.02,64.64,41,8,4,1,3],[125.07,69.09,54,10,4,1,4],[144.12,74.17,68,12,4,1,5],[144.12,93.22,68,20,4,2,5],[125.07,88.14,54,17,4,2,4],[106.02,83.69,41,16,4,2,3],[86.97,88.14,27,17,4,2,2],[67.92,97.03,14,21,4,2,1],[48.87,106.55,0,25,5,2,0],[114.28,104.65,46,24,5,3,2],[138.41,102.11,64,23,5,3,3],[167.57,112.27,84,27,5,3,4],[184.08,121.79,96,31,4,3,5],[159.42,154.39,79,45,2],[142.52,146.21,67,41,2],[122.63,136.66,52,37,2],[115.55,175.57,47,53,2],[140.54,187.43,65,58,2],[82.46,201.87,24,64,2],[53.05,182.32,3,56,2],[79.96,154.84,22,45,2],[57.49,135.45,6,37,2],[300.92,55.12,156,4,4,4,5],[319.97,50.04,170,2,4,4,4],[339.02,45.59,183,0,4,4,3],[358.07,50.04,197,2,4,4,2],[377.12,58.93,210,5,4,4,1],[396.17,68.45,224,9,4,4,0],[396.17,87.5,224,17,4,5,0],[377.12,77.98,210,13,4,5,1],[358.07,69.09,197,10,4,5,2],[339.02,64.64,183,8,4,5,3],[319.97,69.09,170,10,4,5,4],[300.92,74.17,156,12,4,5,5],[300.92,93.22,156,20,4,6,5],[319.97,88.14,170,17,4,6,4],[339.02,83.69,183,16,4,6,3],[358.07,88.14,197,17,4,6,2],[377.12,97.03,210,21,4,6,1],[396.17,106.55,224,25,4,6,0],[330.76,104.65,178,24,5,7,2],[306.63,102.11,160,23,4,7,3],[277.47,112.27,140,27,5,7,4],[260.96,121.79,128,31,4,7,5],[285.62,154.39,145,45,2],[302.52,146.21,157,41,2],[322.41,136.66,172,37,2],[329.49,175.57,177,53,2],[304.5,187.43,159,58,2],[362.58,201.87,200,64,2],[391.99,182.32,221,56,2],[365.08,154.84,202,45,2],[387.55,135.45,218,37,2]]
    .map(([mx, my, x, y, flag, r, c]) => ({ mx, my, x, y, flag, m: r === undefined ? null : [r, c] }));
  const N = LEDS.length, MAXB = 48;                       // RGB_MATRIX_MAXIMUM_BRIGHTNESS

  // ---------- lib8tion / QMK maths
  const u8 = v => v & 255, u16 = v => v & 65535;
  const scale8 = (i, s) => (i * (1 + s)) >> 8;
  const scale16by8 = (i, s) => (u16(i) * (1 + s)) >> 8;
  const qadd8 = (a, b) => Math.min(255, a + b);
  const qsub8 = (a, b) => Math.max(0, a - b);
  const BM = [0, 49, 49, 41, 90, 27, 117, 10];
  function sin8(t) {
    t = u8(t); let off = t; if (t & 0x40) off = 255 - off; off &= 0x3f;
    let sec = off & 0x0f; if (t & 0x40) sec++;
    const s2 = (off >> 4) * 2, b = BM[s2], m16 = BM[s2 + 1];
    let y = ((m16 * sec) >> 4) + b; y = (y << 24) >> 24; if (t & 0x80) y = -y;
    return u8(y + 128);
  }
  const cos8 = t => sin8(t + 64);
  const i8 = v => (v << 24) >> 24;
  function abs8(v) { v = i8(v); return v < 0 ? i8(-v) : v; }
  function sqrt16(x) { x = u16(x); return Math.min(255, Math.floor(Math.sqrt(x))); }
  function atan2_8(dy, dx) {
    if (dy === 0) return dx >= 0 ? 0 : 128;
    const ay = Math.abs(dy); let a;
    if (dx >= 0) a = 32 - Math.trunc(32 * (dx - ay) / (dx + ay)); else a = 96 - Math.trunc(32 * (dx + ay) / (ay - dx));
    a = i8(a); return u8(dy < 0 ? -a : a);
  }
  function hsv2rgb(h, s, v) {
    h = u8(h); s = u8(s); v = u8(v);
    if (s === 0) return [v, v, v];
    const region = Math.floor(h * 6 / 255), rem = u8((h * 2 - region * 85) * 3);
    const p = (v * (255 - s)) >> 8, q = (v * (255 - ((s * rem) >> 8))) >> 8, t = (v * (255 - ((s * (255 - rem)) >> 8))) >> 8;
    switch (region) { case 6: case 0: return [v, t, p]; case 1: return [q, v, p]; case 2: return [p, v, t]; case 3: return [p, q, v]; case 4: return [t, p, v]; default: return [v, p, q]; }
  }
  let seed = 1234567;
  const random8 = () => { seed = (seed * 2053 + 13849) & 65535; return ((seed & 255) + (seed >> 8)) & 255; };
  const random8_max = lim => (random8() * lim) >> 8;
  const random8_min_max = (lo, hi) => lo + random8_max(hi - lo);

  // ---------- state (the viewer opens on RAINBOW_MOVING_CHEVRON, hue 136, rest following the keys; the firmware default is mode 6, hue 0, rest breathing)
  const st = { mode: 7, h: 136, s: 255, v: MAXB, speed: 127, on: true, keysOff: false, restOff: false, restMode: 0, rh: 180, rv: 255 };
  const touch = [false, false], glow = [0, 0];
  const buf = Array.from({ length: N }, () => [0, 0, 0]);
  const fb = Array.from({ length: 8 }, () => [0, 0, 0, 0, 0, 0]);
  const ledOf = {}; LEDS.forEach((l, i) => { if (l.m) ledOf[l.m[0] + ',' + l.m[1]] = i; });
  let hits = [];                                           // last key presses: {x, y, index, tick}
  let timer = 0, init = true, glowAcc = 0;
  const C = { x: 112, y: 32 };                             // k_rgb_matrix_center
  const set = (i, c) => { buf[i][0] = c[0]; buf[i][1] = c[1]; buf[i][2] = c[2]; };
  const hsvc = () => ({ h: st.h, s: st.s, v: st.v });
  const put = (i, o) => set(i, hsv2rgb(o.h, o.s, o.v));
  const T_I = () => scale16by8(timer, qadd8(st.speed >> 2, 1));
  const T_D = () => scale16by8(timer, st.speed >> 1);
  function runI(f) { const t = T_I(); for (let i = 0; i < N; i++) put(i, f(hsvc(), i, t)); }
  function runD(f) { const t = T_D(); for (let i = 0; i < N; i++) { const dx = LEDS[i].x - C.x, dy = LEDS[i].y - C.y; put(i, f(hsvc(), dx, dy, sqrt16(dx * dx + dy * dy), t)); } }
  function runSC(k) {
    const t = scale16by8(timer, st.speed >> 2), c = i8(cos8(t) - 128), s = i8(sin8(t) - 128);
    // QMK passes (cos, sin) into a function declared (sin, cos)
    for (let i = 0; i < N; i++) { const o = hsvc(), L = LEDS[i]; o.h = u8(o.h + Math.trunc(((L.y - C.y) * k * s + (L.x - C.x) * k * c) / 128)); put(i, o); }
  }
  function runSplash(multi, f) {
    const count = hits.length, start = multi ? 0 : qsub8(count, 1);
    for (let i = 0; i < N; i++) {
      let o = hsvc(); o.v = 0; const L = LEDS[i];
      for (let j = start; j < count; j++) { const dx = L.x - hits[j].x, dy = L.y - hits[j].y; o = f(o, dx, dy, sqrt16(dx * dx + dy * dy), scale16by8(hits[j].tick, qadd8(st.speed, 1))); }
      o.v = scale8(o.v, st.v); put(i, o);
    }
  }
  const reactHue = () => scale16by8(timer, qadd8(st.speed, 8) >> 4);
  let rainIndex = N + 1, pixIndex = 0, pixTimer = 0, drop = 0, decay = 0, heatTimer = 0;
  const MODES = [
    ['SOLID_COLOR', '単色', () => { for (let i = 0; i < N; i++) put(i, hsvc()); }],
    ['ALPHAS_MODS', '修飾キーだけ別色', () => { for (let i = 0; i < N; i++) { const o = hsvc(); if (LEDS[i].flag & 1) o.h = u8(o.h + st.speed); put(i, o); } }],
    ['GRADIENT_LEFT_RIGHT', '左右グラデーション', () => { const sc = scale8(64, st.speed); for (let i = 0; i < N; i++) { const o = hsvc(); o.h = u8(st.h + ((sc * LEDS[i].x) >> 5)); put(i, o); } }],
    ['BREATHING', '呼吸', () => runI((o, i, t) => (o.v = scale8(u8(abs8(sin8(t >> 1) - 128) * 2), o.v), o))],
    ['BAND_SPIRAL_VAL', '渦巻きの明暗', () => runD((o, dx, dy, d, t) => (o.v = scale8(u8(o.v + d - t - atan2_8(dy, dx)), o.v), o))],
    ['CYCLE_ALL', '全体で色が巡る', () => runI((o, i, t) => (o.h = t, o))],
    ['CYCLE_LEFT_RIGHT', '虹が左右に流れる', () => runI((o, i, t) => (o.h = u8(LEDS[i].x - t), o))],
    ['RAINBOW_MOVING_CHEVRON', '山形の虹', () => runI((o, i, t) => (o.h = u8(o.h + abs8(LEDS[i].y - C.y) + (LEDS[i].x - t)), o))],
    ['CYCLE_OUT_IN', '中心から外へ', () => runD((o, dx, dy, d, t) => (o.h = u8(((3 * d) >> 1) + t), o))],
    ['DUAL_BEACON', '回転する 2 色', () => runSC(1)],
    ['RAINBOW_BEACON', '回転する虹', () => runSC(2)],
    ['RAINDROPS', '雨粒で色が変わる', () => {
      const drp = i => { const o = hsvc(); const dH = Math.trunc(i8(u8(o.h + 128) - o.h) / 4); o.h = u8(o.h + dH * random8_max(3)); put(i, o); };
      if (scale16by8(timer, qadd8(st.speed, 16)) % 10 === 0) rainIndex = random8_max(N);
      if (init) for (let i = 0; i < N; i++) drp(i); else if (rainIndex < N) { drp(rainIndex); rainIndex = N + 1; }
    }],
    ['PIXEL_RAIN', 'ランダムに点滅', () => {
      if (init) pixIndex = random8_max(N);
      if (pixTimer < timer) { set(pixIndex, (random8() & 2) ? [0, 0, 0] : hsv2rgb(random8(), random8_min_max(127, 255), st.v)); pixIndex = random8_max(N); pixTimer = timer + (2048 - scale16by8(1792, st.speed)); }
    }],
    ['TYPING_HEATMAP', '打鍵ヒートマップ', () => {
      if (init) { buf.forEach(c => c.fill(0)); fb.forEach(r => r.fill(0)); }
      const dec = timer - heatTimer >= 25; if (dec) heatTimer = timer;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 6; c++) {
        const li = ledOf[r + ',' + c]; if (li === undefined) continue; const v = fb[r][c];
        put(li, { h: u8(170 - qsub8(v, 85)), s: st.s, v: scale8(u8((qadd8(170, v) - 170) * 3), st.v) }); if (dec) fb[r][c] = qsub8(v, 1);
      }
    }],
    ['DIGITAL_RAIN', '緑の雨', () => {
      const mx = Math.max(1, st.v), pg = (mx * 3) >> 2, boostMax = (mx * 3) >> 2, dt = Math.floor(255 / mx);
      if (init) { buf.forEach(c => c.fill(0)); fb.forEach(r => r.fill(0)); drop = 0; }
      decay++;
      for (let c = 0; c < 6; c++) for (let r = 0; r < 8; r++) {
        if (r === 0 && drop === 0 && Math.random() < 1 / 24) fb[r][c] = mx; else if (fb[r][c] > 0 && fb[r][c] < mx && decay === dt) fb[r][c]--;
        const li = ledOf[r + ',' + c]; if (li === undefined) continue;
        if (fb[r][c] > pg) { const b = Math.floor(boostMax * (fb[r][c] - pg) / Math.max(1, mx - pg)); set(li, [b, mx, b]); } else set(li, [0, Math.floor(mx * fb[r][c] / Math.max(1, pg)), 0]);
      }
      if (decay === dt) decay = 0;
      if (++drop > 28) { drop = 0; for (let r = 7; r > 0; r--) for (let c = 0; c < 6; c++) { if (r === 7 && fb[r][c] === mx) fb[r][c]--; if (fb[r - 1][c] >= mx) { fb[r - 1][c] = mx - 1; fb[r][c] = mx; } } }
    }],
    ['SOLID_REACTIVE_SIMPLE', '押したキーが光る', () => {
      const maxT = Math.floor(65535 / qadd8(st.speed, 1));
      for (let i = 0; i < N; i++) {
        let tick = maxT; for (let j = hits.length - 1; j >= 0; j--) if (hits[j].index === i && hits[j].tick < tick) { tick = hits[j].tick; break; }
        const off = Math.min(255, scale16by8(tick, qadd8(st.speed, 1))), o = hsvc(); o.h = reactHue(); o.v = scale8(255 - off, o.v); put(i, o);
      }
    }],
    ['SOLID_REACTIVE_MULTIWIDE', '押した周りが広がる', () => runSplash(true, (o, dx, dy, d, tk) => { const e = Math.min(255, tk + d * 5); o.h = reactHue(); o.v = qadd8(o.v, 255 - e); return o; })],
    ['SOLID_REACTIVE_NEXUS', '十字に走る', () => runSplash(false, (o, dx, dy, d, tk) => { let e = Math.min(255, u16(tk - d)); if (d > 72) e = 255; if ((dx > 8 || dx < -8) && (dy > 8 || dy < -8)) e = 255; o.h = u8(st.h + Math.trunc(dy / 4)); o.v = qadd8(o.v, 255 - e); return o; })],
    ['SPLASH', '虹の波紋', () => runSplash(false, (o, dx, dy, d, tk) => { const e = Math.min(255, u16(tk - d)); o.h = u8(o.h + e); o.v = qadd8(o.v, 255 - e); return o; })],
    ['SOLID_SPLASH', '波紋', () => runSplash(false, (o, dx, dy, d, tk) => { const e = Math.min(255, u16(tk - d)); o.v = qadd8(o.v, 255 - e); return o; })],
  ];
  // palm rest zone (rest_mode_t): rgb_matrix_indicators_advanced_kb overrides the LEDs with LED_FLAG_UNDERGLOW
  const REST = [['キーと同じ', 'REST_FOLLOW'], ['単色', 'REST_SOLID'], ['呼吸', 'REST_BREATH'], ['虹', 'REST_RAINBOW'], ['タッチで点灯', 'REST_TOUCH']];
  function restColor(i) {
    const val = scale8(st.rv, MAXB), t = scale16by8(timer, qadd8(st.speed >> 2, 1)); let h = st.rh, v = val;
    if (st.restMode === 2) v = scale8(u8(abs8(sin8(t >> 1) - 128) * 2), val);
    else if (st.restMode === 3) h = u8(LEDS[i].x + LEDS[i].y - t);
    else if (st.restMode === 4) v = scale8(glow[i < 31 ? 0 : 1], val);
    return hsv2rgb(h, 255, v);
  }
  // a key press at matrix (r, c): the effects' g_last_hit_tracker and the heatmap
  function press(r, c) {
    const li = ledOf[r + ',' + c];
    if (li !== undefined) { if (hits.length >= 8) hits.shift(); hits.push({ x: LEDS[li].x, y: LEDS[li].y, index: li, tick: 0 }); }
    if (MODES[st.mode][0] === 'TYPING_HEATMAP' && li !== undefined) {
      for (let rr = 0; rr < 8; rr++) for (let cc = 0; cc < 6; cc++) {
        const lj = ledOf[rr + ',' + cc]; if (lj === undefined) continue;
        if (rr === r && cc === c) fb[r][c] = qadd8(fb[r][c], 32);
        else { const dx = LEDS[li].x - LEDS[lj].x, dy = LEDS[li].y - LEDS[lj].y, d = sqrt16(dx * dx + dy * dy); if (d <= 40) fb[rr][cc] = qadd8(fb[rr][cc], Math.min(16, 40 - d)); }
      }
    }
  }
  // advance dt ms (the keyboard renders about every 16 ms)
  function step(dt) {
    timer = (timer + dt) >>> 0;
    hits.forEach(h => h.tick += dt); hits = hits.filter(h => h.tick < 65535);
    for (glowAcc += dt; glowAcc >= 10; glowAcc -= 10) [0, 1].forEach(s => { glow[s] = touch[s] ? qadd8(glow[s], 48) : qsub8(glow[s], 6); });  // touch_glow_task
    if (!st.on) { buf.forEach(c => c.fill(0)); return; }
    MODES[st.mode][2](); init = false;
    for (let i = 0; i < N; i++) {
      if (LEDS[i].flag & 2) { if (st.restOff) set(i, [0, 0, 0]); else if (st.restMode !== 0) set(i, restColor(i)); }
      else if (st.keysOff) set(i, [0, 0, 0]);
    }
  }
  function setMode(i) { st.mode = (i + MODES.length) % MODES.length; init = true; hits = []; }
  return { LEDS, N, MAXB, MODES, REST, st, touch, buf, press, step, setMode };
})();
