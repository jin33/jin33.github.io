/* ============================================================================
   wave-audio.js — page11〜19 共通の演奏エンジン

   ねらい: 「ビートと音楽が鳴っている上で、楽器を演奏している」感触を出す。
   page1〜10 は各ページに音が完結しているので読み込まない。11〜19 が使う。
   仕組み（スケジューラ・クオンタイズ・押して伸ばす）は共通だが、音そのものはページごとに別物:
   テンポ・音階・楽器の音色・ドラム・ベース・和音は wave-presets.js のページ別セットで上書きする。
   セットがないページ（page11 loom）は、このファイルの DEFAULT（元の音）で鳴る。

   touch:waves の実測メモ（参考.md）を設計根拠にする:
   ・BPM 120 前後。8分音符へクオンタイズ。最寄りではなく「次のグリッド」。
     ただしグリッド終端 15% 以内なら即時（参考.md §6）。
   ・明確な音高は pitch class {E,G,A,B,D}（G major / E minor ペンタと集合一致, §3）。
   ・中央9パッドは上ほど高く下ほど低い（§4）。列でオクターブと音色。
   ・低音グループは単音制御。背景ループは一定周期（§5,§6）。
   ・元サイトの音源・波形・BGMは流用しない。特徴だけを合成へ写す（§序）。

   使い方:
     WaveAudio.init()                       最初のタッチで1回
     WaveAudio.pluck(idx, vel)              パッドを弾く（自動で8分へ吸着）。voice を返す
     WaveAudio.release(voice)               長押しを離す
     WaveAudio.cycleGroove() / setGroove(n) 伴奏の濃さ 0(静か)→3(厚い)
     WaveAudio.toggleReverb()
     WaveAudio.read()                       wave/spec を更新（毎フレーム）
     WaveAudio.wave / .spec                 可視化用の生データ
     WaveAudio.level / .pulse / .step       音量 / キックの拍 / 現在の16分
     WaveAudio.onStep(fn)                   16分ごとのコールバック（拍同期の演出に）
   ============================================================================ */
window.WaveAudio = (() => {
  const COLS = 3, ROWS = 9;
  // 元の音（page11 と、セットのないページ）。wave-presets.js のページ別セットは、この項目を丸ごと差し替える
  const DEFAULT = {
    bpm: 120,
    master: 0.72,                        // 出口の音量。全ページの音量を揃える値（2026-10-01 実測で RMS 約 -16dB）。ページ別セットで上書き
    swing: 0,                            // 裏の16分を遅らせる割合（0〜0.33）
    // E マイナーペンタトニック。row 0 が上（高い）。col でオクターブ。
    scale: [659.25, 587.33, 493.88, 440.00, 392.00, 329.63, 293.66, 246.94, 220.00],
    oct: [0.5, 1, 2],
    delay: { steps: 2, fb: 0.32, send: 0.22 },   // 8分ディレイ（touch:waves と同じ考え方）
    pattern: {
      kick: ['x','','','', 'x','','','', '','','x','', 'x','','',''],
      snr:  ['','','','', 'x','','','', '','','','', 'x','','','x'],
      hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x','x'],
      hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
    },
    // ベース: lines の値は semis の添字（休符は -1）。単音（mono）。E1 基準で E, G, B, D, A, E(oct)
    bass: { root: 41.20, semis: [0, 3, 7, 10, 5, 12], type: 'sawtooth', cut: 320, q: 6, len: 1.4, gain: 0.5, sub: true,
      lines: [
        [0,-1,-1,-1, 2,-1,-1,4, -1,-1,0,-1, 3,-1,4,-1],   // groove 1
        [0,-1,-1,7, 0,-1,4,-1, 2,-1,-1,0, 3,-1,-1,4],     // groove 2（7 は semis の範囲外 = 根音。元の音のまま残す）
        [0,0,-1,7, 2,-1,4,4, 0,-1,7,0, 3,4,2,-1],         // groove 3
      ] },
    // Em7 相当の下敷き和音。2小節ごとにゆっくり息をする
    chord: { freqs: [82.41, 98.00, 123.47, 146.83], type: 'triangle', peak: 0.16 },
    kit: {
      kick(T, w) {
        T.tone(w, { freq: 130, glideTo: 42, type: 'sine', dur: 0.26, a: 0.002, gain: 0.95, dest: T.drumBus });
        T.noise(w, { freq: 1400, type: 'highpass', dur: 0.012, gain: 0.3 });
      },
      snr(T, w) {
        T.noise(w, { freq: 1700, type: 'highpass', dur: 0.16, gain: 0.34 });
        T.tone(w, { freq: 200, type: 'triangle', dur: 0.09, gain: 0.16, dest: T.drumBus });
      },
      hat(T, w, open) {
        T.noise(w, { freq: open ? 8000 : 10500, type: 'highpass', dur: open ? 0.18 : 0.03, gain: open ? 0.1 : 0.13 });
      },
      perc: null,                        // (T, w, s16, groove) 追加の打楽器。ページ別セットで使う
    },
    // パッドの音色。列ごとに倍音の並び [倍率, 波形, 音量, デチューン, 長さ, 持続] と、任意で filter / formants / blip
    voice: [
      // 温かい低音 — ローズ／マリンバ寄り。長め、少しこもる
      { parts: [[1, 'sine', 0.32, 0, 1.9, 0.45], [1, 'triangle', 0.16, -6, 1.6, 0.4], [2, 'sine', 0.08, 0, 0.5, null], [0.5, 'sine', 0.12, 0, 1.2, 0.3]] },
      // 中音 — ベル／エレピ。芯がある
      { parts: [[1, 'sine', 0.3, 0, 1.5, 0.35], [2.0, 'sine', 0.12, 0, 0.7, null], [3.01, 'sine', 0.06, 0, 0.35, null], [1, 'triangle', 0.1, 7, 0.9, 0.25]] },
      // 高音 — 硝子。長い煌めきの尾
      { parts: [[1, 'sine', 0.26, 0, 2.2, 0.4], [2, 'sine', 0.1, 0, 1.0, null], [4, 'sine', 0.05, 0, 0.5, null], [6.01, 'sine', 0.03, 0, 0.3, null]] },
    ],
    vib: 0.006,                          // ゆれ（軽いビブラート）の深さ。周波数に対する割合
    hold: ['triangle', 'triangle', 'sine'],   // 長押し中に伸びる層の波形（列ごと）
  };
  const PAGE_NO = Number((location.pathname.match(/page(\d+)\.html$/) || [])[1]) || 0;
  const P = Object.assign({}, DEFAULT, (window.WavePresets || {})[PAGE_NO] || {});

  const BPM = P.bpm;
  const SIXTEENTH = 60 / BPM / 4;
  const EIGHTH = SIXTEENTH * 2;
  const BAR = SIXTEENTH * 16;
  const LOOP_STEPS = 32;                 // 2小節ループ

  const SCALE = P.scale;
  const OCT = P.oct;
  const noteOf = idx => SCALE[(idx / COLS) | 0] * OCT[idx % COLS];
  const colOf = idx => idx % COLS;
  const rowOf = idx => (idx / COLS) | 0;

  let ac = null;
  let master, comp, musicBus, drumBus, padBus, sendDelay, delayFb, delayIn, revConv, revIn;
  // 押した音とBGM（ドラム・ベース・下敷き和音・ページ別の打楽器）の音量の倍率（1 = 元のまま）。
  // ページごとの値（pad-chrome.js の PAGE_FX → pad-frame.js の window.padVol / padBgm）（2026-11-17 Jin）
  let bgmBus, bgmMusic;
  const playerVol = () => window.padVol ?? 1, bgmVol = () => window.padBgm ?? 1;
  window.addEventListener('padfx', () => {
    if (bgmBus && ac) bgmBus.gain.setTargetAtTime(bgmVol(), ac.currentTime, 0.03);
  });
  let analyser;
  let _noise = null;
  let schedulerTimer = null;
  let reverbOn = false;
  let groove = 2;                         // 0..3
  let started = 0, stepCursor = 0, nextStepTime = 0;
  const stepCbs = [];

  const api = {
    wave: new Float32Array(1024),
    spec: new Uint8Array(512),
    level: 0, pulse: 0, step: 0,
    ctx: null, BPM, EIGHTH, SIXTEENTH,
    noteOf, colOf, rowOf, ROWS, COLS,
    get reverbOn() { return reverbOn; },
    get groove() { return groove; },
  };

  /* ---- 生成プリミティブ ---- */
  // 'pulse12' / 'pulse25' はファミコン風の細いパルス波（デューティ比 12.5% / 25%）。それ以外は標準の波形
  const pulseCache = {};
  function osc(type) {
    const s = ac.createOscillator();
    if (type === 'pulse12' || type === 'pulse25') {
      if (!pulseCache[type]) {
        const d = type === 'pulse12' ? 0.125 : 0.25, n = 48, re = new Float32Array(n), im = new Float32Array(n);
        for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * d) * 2;
        pulseCache[type] = ac.createPeriodicWave(re, im);
      }
      s.setPeriodicWave(pulseCache[type]);
    } else s.type = type || 'sine';
    return s;
  }
  function noiseBuf() {
    if (_noise) return _noise;
    _noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = _noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return _noise;
  }
  function env(g, when, a, d, peak, sustain) {
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + a);
    if (sustain != null) {
      g.gain.linearRampToValueAtTime(peak * sustain, when + a + d * 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, when + a + d);
    }
  }
  function tone(when, o) {
    const s = osc(o.type);
    s.frequency.setValueAtTime(o.freq, when);
    if (o.glideTo) s.frequency.exponentialRampToValueAtTime(o.glideTo, when + (o.dur || 0.3));
    if (o.detune) s.detune.value = o.detune;
    const g = ac.createGain();
    // 立ち上がりは最短6ms（ノイズは4ms）。速すぎる立ち上がりは「プツッ」と聞こえる（2026-11-19 Jin、page7 で発覚し全ページ点検）
    const a = Math.max(0.006, o.a ?? 0.006);
    env(g, when, a, o.dur ?? 0.3, o.gain ?? 0.3, o.sustain);
    s.connect(g); g.connect(o.dest || musicBus);
    s.start(when); s.stop(when + a + (o.dur ?? 0.3) + 0.08);
    return { s, g };
  }
  function noise(when, o) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf(); s.loop = true;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'highpass'; f.frequency.value = o.freq ?? 4000; f.Q.value = o.q ?? 1;
    if (o.sweepTo) f.frequency.exponentialRampToValueAtTime(o.sweepTo, when + (o.dur || 0.15));
    const g = ac.createGain();
    env(g, when, Math.max(0.004, o.a ?? 0.004), o.dur ?? 0.15, o.gain ?? 0.2);
    s.connect(f); f.connect(g); g.connect(o.dest || drumBus);
    s.start(when); s.stop(when + (o.dur ?? 0.15) + 0.08);
  }

  /* ---- 初期化 ---- */
  function init() {
    // 背面から戻ったあとの次の操作で、止まった配線だけ捨てて作り直す。
    if (ac && !window.__audioStale) return;
    if (schedulerTimer) { clearInterval(schedulerTimer); schedulerTimer = null; }
    if (ac) { try { ac.close(); } catch (e) {} ac = null; api.ctx = null; }
    window.__audioStale = false;
    _noise = null;
    for (const k in pulseCache) delete pulseCache[k];
    ac = new (window.AudioContext || window.webkitAudioContext)();
    api.ctx = ac;

    comp = ac.createDynamicsCompressor();
    comp.threshold.value = -10; comp.knee.value = 14; comp.ratio.value = 5;
    comp.attack.value = 0.004; comp.release.value = 0.25;
    master = ac.createGain(); master.gain.value = P.master;
    comp.connect(master); master.connect(ac.destination);

    musicBus = ac.createGain(); musicBus.gain.value = 0.5;
    drumBus = ac.createGain(); drumBus.gain.value = 0.62;
    padBus = ac.createGain(); padBus.gain.value = 0.16;   // 和声の下敷き（控えめ）
    // BGM はまとめて bgmBus を通す（音量の倍率をここで掛ける）。ベースなど音程のある伴奏は bgmMusic（musicBus と同じ 0.5）
    bgmBus = ac.createGain(); bgmBus.gain.value = bgmVol();
    bgmMusic = ac.createGain(); bgmMusic.gain.value = 0.5;
    bgmMusic.connect(bgmBus); drumBus.connect(bgmBus); padBus.connect(bgmBus);
    musicBus.connect(comp); bgmBus.connect(comp);
    T.drumBus = drumBus; T.musicBus = bgmMusic; T.ac = ac;

    delayIn = ac.createGain(); delayIn.gain.value = P.delay.send;
    const dl = ac.createDelay(2.0); dl.delayTime.value = SIXTEENTH * P.delay.steps;
    delayFb = ac.createGain(); delayFb.gain.value = P.delay.fb;
    delayIn.connect(dl); dl.connect(delayFb); delayFb.connect(dl); dl.connect(comp);
    sendDelay = dl;

    // 手続き生成リバーブ（外部IRなし）
    revConv = ac.createConvolver();
    const L = ac.sampleRate * 2.6, ir = ac.createBuffer(2, L, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3);
    }
    revConv.buffer = ir;
    // Rebuilding the audio graph after backgrounding must keep the user's reverb choice.
    revIn = ac.createGain(); revIn.gain.value = reverbOn ? 0.32 : 0;
    revIn.connect(revConv); revConv.connect(comp);

    analyser = ac.createAnalyser();
    analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.72;
    musicBus.connect(analyser); bgmBus.connect(analyser);
    api.wave = new Float32Array(analyser.fftSize);
    api.spec = new Uint8Array(analyser.frequencyBinCount);

    started = ac.currentTime + 0.14;
    nextStepTime = started; stepCursor = 0;
    schedulerTimer = setInterval(scheduler, 25);
    padChord(started);
    resume();
  }

  // ユーザー操作のたびに呼ぶ。iOS Safari は gesture 内の resume を要求する
  function resume() {
    if (!ac) return;
    if (ac.state === 'suspended' || ac.state === 'interrupted') ac.resume();
    // iOS のロック解除: gesture 内で無音バッファを1回鳴らす
    try {
      const b = ac.createBuffer(1, 1, 22050);
      const s = ac.createBufferSource(); s.buffer = b;
      s.connect(ac.destination); s.start(0);
    } catch (e) {}
  }

  // 最初のユーザー操作で必ず解錠する（どのイベントで来ても拾う保険）
  let armed = false;
  function armUnlock() {
    if (armed) return; armed = true;
    const kick = () => { init(); resume(); };
    for (const ev of ['pointerdown', 'touchend', 'mousedown', 'keydown']) {
      window.addEventListener(ev, kick, { once: true, capture: true });
    }
  }

  /* ---- クオンタイズ ---- */
  // 次の8分グリッド。ただし境界まで残り 15% 以内なら即時（参考.md §6）
  function quantizeTime() {
    const t = ac.currentTime;
    const rel = (t - started) / EIGHTH;
    const frac = rel - Math.floor(rel);
    if (frac > 0.85) return t;                 // グリッド終端15%以内 → 即時
    return started + Math.ceil(rel) * EIGHTH + 0.001;
  }

  /* ---- 伴奏 ---- */
  // groove で密度が変わる。16ステップ（1小節）ぶんのテーブルはページ別セットの pattern
  const KICK = P.pattern.kick, SNR = P.pattern.snr, HAT4 = P.pattern.hat4, HAT8 = P.pattern.hat8;
  function bassHz(step16) {
    const lines = P.bass.lines;
    const line = lines[Math.max(0, groove - 1)] || lines[1];
    const v = line[step16 % 16];
    if (v < 0) return 0;
    return P.bass.root * Math.pow(2, (P.bass.semis[v] ?? 0) / 12);
  }

  let bassNode = null;
  function playBass(when, hz) {
    if (!hz) return;
    const B = P.bass;
    // 前の音を次の音の頭で切る。切るのは包絡（g）ではなく、その後ろの何も予定していない cut に掛ける。
    // 以前は g の予定を cancelScheduledValues で消していたが、途中の減衰の予定が消えて値が跳び、
    // 低い正弦波のベースが「プツッ」と鳴っていた（2026-11-18 Jin「プツッはBGMっぽい」、page13 で目立った）
    if (bassNode) { try {
      bassNode.cut.gain.setValueAtTime(1, when);
      bassNode.cut.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
      bassNode.stop(when + 0.1); } catch (e) {} }
    const s = osc(B.type); s.frequency.value = hz;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = B.cut; lp.Q.value = B.q;
    const g = ac.createGain(), cut = ac.createGain();
    env(g, when, 0.006, EIGHTH * B.len, B.gain, 0.5);
    s.connect(lp); lp.connect(g); g.connect(cut); cut.connect(bgmMusic);   // ベースは BGM
    const oscs = [s];
    if (B.sub) { const sub = ac.createOscillator(); sub.type = 'sine'; sub.frequency.value = hz; sub.connect(lp); oscs.push(sub); }
    oscs.forEach(o => { o.start(when); o.stop(when + EIGHTH * (B.len + 0.2)); });
    bassNode = { g, cut, stop: t => oscs.forEach(o => o.stop(t)) };
  }

  // 下敷き和音。2小節ごとにゆっくり息をする
  function padChord(when) {
    const C = P.chord;
    if (!C) return;
    for (const f of C.freqs) {
      const s = osc(C.type); s.frequency.value = f;
      s.detune.value = (Math.random() - 0.5) * 8;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(C.peak, when + BAR * 0.6);
      g.gain.linearRampToValueAtTime(C.peak * 0.4, when + BAR * 1.4);
      g.gain.exponentialRampToValueAtTime(0.0001, when + BAR * 2);
      let tail = g;
      if (C.cut) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = C.cut; g.connect(lp); tail = lp; }
      s.connect(g); tail.connect(padBus);
      s.start(when); s.stop(when + BAR * 2 + 0.1);
    }
  }

  // 打楽器はページ別セットの kit が T（道具箱）で鳴らす
  // 道具箱で鳴らす音は BGM。行き先を指定しない音程のある音も bgmMusic へ（musicBus は押した音だけ）
  const T = { tone: (w, o) => tone(w, Object.assign({ dest: bgmMusic }, o)), noise: (w, o) => noise(w, o), osc: t => osc(t), env: (...a) => env(...a), drumBus: null, musicBus: null, ac: null,
    get SIXTEENTH() { return SIXTEENTH; } };
  const kick = w => P.kit.kick(T, w);
  const snr = w => P.kit.snr(T, w);
  const hat = (w, open) => P.kit.hat(T, w, open);

  function scheduler() {
    if (!ac) return;
    while (nextStepTime < ac.currentTime + 0.12) {
      fireStep(stepCursor, nextStepTime);
      nextStepTime += SIXTEENTH; stepCursor++;
    }
  }
  function fireStep(step, when0) {
    const s16 = ((step % 16) + 16) % 16;
    const when = when0 + (s16 % 2 ? P.swing * SIXTEENTH : 0);   // スイング: 裏の16分だけ遅らせる
    api.step = s16;
    if (step % LOOP_STEPS === 0) padChord(when);

    if (groove > 0) {
      const hats = groove >= 3 ? HAT8 : HAT4;
      if (KICK[s16] === 'x') { kick(when); flagPulse(when); }
      if (groove >= 2 && SNR[s16] === 'x') snr(when);
      if (hats[s16] === 'x') hat(when, groove >= 2 && s16 % 8 === 4);
      if (s16 % 2 === 0 || groove >= 3) playBass(when, bassHz(s16));
      if (P.kit.perc) P.kit.perc(T, when, s16, groove);
    }
    for (const fn of stepCbs) { try { fn(s16, when, step); } catch (e) {} }
  }
  function flagPulse(when) {
    const ms = Math.max(0, (when - ac.currentTime) * 1000);
    setTimeout(() => { api.pulse = 1; }, ms);
  }

  /* ---- パッドの発音（歌う） ---- */
  const monoCol0 = { node: null };        // col0 は単音グループ（参考.md §5 group.bass 相当）

  function pluck(idx, vel = 1, opts = {}) {
    if (!ac) return null;
    if (ac.state === 'suspended' || ac.state === 'interrupted') ac.resume();
    const when = opts.when || quantizeTime();
    const f = noteOf(idx), col = colOf(idx);
    const out = ac.createGain(); out.gain.value = playerVol();   // 押した音の音量の倍率（PAGE_FX）
    out.connect(musicBus);
    out.connect(delayIn);
    if (reverbOn) out.connect(revIn);

    const V = P.voice[col];
    // 倍音 → pre →（filter / formants）→ out
    const pre = ac.createGain();
    if (V.formants) {
      // 声の母音: 帯域フィルタを並列に通して「あー」の響きを作る
      for (const [fq, q, gg] of V.formants) {
        const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q;
        const fg = ac.createGain(); fg.gain.value = gg;
        pre.connect(bp); bp.connect(fg); fg.connect(out);
      }
    } else if (V.filter) {
      const F = V.filter, bq = ac.createBiquadFilter();
      bq.type = F.type || 'lowpass'; bq.Q.value = F.q ?? 1;
      bq.frequency.setValueAtTime(F.from * f, when);
      if (F.to) bq.frequency.exponentialRampToValueAtTime(F.to * f, when + (F.time || 0.3));
      pre.connect(bq); bq.connect(out);
    } else pre.connect(out);

    const parts = [];
    const attack = V.attack ?? 0.004;
    const push = (mul, type, gain, detune, dur, sustain) => {
      const s = osc(type);
      s.frequency.value = f * mul; if (detune) s.detune.value = detune;
      const g = ac.createGain();
      env(g, when, attack, dur, gain * vel, sustain);
      s.connect(g); g.connect(pre);
      s.start(when); s.stop(when + attack + dur + 0.1);
      parts.push({ s, g });
    };
    const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 4.6 + Math.random();
    const lfoG = ac.createGain(); lfoG.gain.value = f * (V.vib ?? P.vib);
    lfo.connect(lfoG);

    for (const pt of V.parts) push(...pt);
    for (const p of parts) lfoG.connect(p.s.frequency);
    lfo.start(when); lfo.stop(when + 3);
    // 泡・跳ねなどの効果音を音程に添える（blip: 倍率 from→to へ滑る短い音）
    if (V.blip) tone(when, { freq: f * V.blip.from, glideTo: f * V.blip.to, type: V.blip.type || 'sine', dur: V.blip.dur, gain: V.blip.gain * vel, dest: out });

    const voice = { parts, out, when, col, hold: null };

    if (col === 0) {
      if (monoCol0.node) fadeOut(monoCol0.node, when, 0.08);
      monoCol0.node = out;
    }

    if (opts.hold) {
      // 長押し中に伸びる層（弓で擦るように）
      const hs = osc(P.hold[col]);
      hs.frequency.value = f;
      const hg = ac.createGain();
      hg.gain.setValueAtTime(0.0001, when);
      hg.gain.linearRampToValueAtTime(0.09 * vel, when + 0.08);
      hs.connect(hg); hg.connect(pre);
      lfoG.connect(hs.frequency);
      hs.start(when); hs.stop(when + 40);
      voice.hold = { s: hs, g: hg };
    }
    return voice;
  }
  function fadeOut(node, when, t) {
    try {
      node.gain.cancelScheduledValues(when);
      node.gain.setValueAtTime(Math.max(node.gain.value, 0.0001), when);
      node.gain.exponentialRampToValueAtTime(0.0001, when + t);
    } catch (e) {}
  }
  function release(voice) {
    if (!voice || !ac) return;
    const w = ac.currentTime;
    if (voice.hold) {
      try {
        voice.hold.g.gain.cancelScheduledValues(w);
        voice.hold.g.gain.setValueAtTime(Math.max(voice.hold.g.gain.value, 0.0001), w);
        voice.hold.g.gain.exponentialRampToValueAtTime(0.0001, w + 0.4);
        voice.hold.s.stop(w + 0.5);
      } catch (e) {}
    }
  }

  /* ---- コントロール ---- */
  function setGroove(n) { groove = Math.max(1, Math.min(3, n | 0)); return groove; }   // 0（静か）は無し
  function cycleGroove() { groove = groove % 3 + 1; return groove; }   // 1→2→3→1
  function toggleReverb() {
    reverbOn = !reverbOn;
    if (revIn) revIn.gain.setTargetAtTime(reverbOn ? 0.32 : 0, ac.currentTime, 0.05);
    return reverbOn;
  }
  function onStep(fn) { stepCbs.push(fn); }
  function read() {
    if (!analyser) return;
    analyser.getFloatTimeDomainData(api.wave);
    analyser.getByteFrequencyData(api.spec);
    let peak = 0;
    for (let i = 0; i < api.wave.length; i += 4) {
      const a = Math.abs(api.wave[i]); if (a > peak) peak = a;
    }
    api.level += (peak - api.level) * (peak > api.level ? 0.5 : 0.06);
    api.pulse *= 0.82;
  }
  // 拍位置（16分, 小数）。演出の同期に
  function stepFloat() { return ac ? (ac.currentTime - started) / SIXTEENTH : 0; }

  Object.assign(api, { init, resume, armUnlock, pluck, release, setGroove, cycleGroove, toggleReverb, onStep, read, stepFloat });
  armUnlock();   // 読み込んだ時点で最初の操作を待ち受ける
  return api;
})();
