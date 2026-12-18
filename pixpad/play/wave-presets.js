/* ============================================================================
   wave-presets.js — page12〜27 それぞれの音（wave-audio.js より先に読む）

   wave-audio.js の仕組みは共通のまま、音そのものをページごとに別物にする（2026-10-01 Jin 指示:
   「12以降オリジナルに」）。キーはページ番号。書いた項目だけが wave-audio.js の DEFAULT を丸ごと差し替える。
   page11 loom はセットなし＝元の音。

   項目の意味は wave-audio.js の DEFAULT を参照。要点:
   - scale: 9段の音程（上の段ほど高い）。sc(根音Hz, 半音の並び) で作る
   - voice: 列ごとの音色。parts = [倍率, 波形, 音量, デチューン, 長さ, 持続]
   - kit: 打楽器。T（道具箱）の tone / noise で鳴らす。perc は追加の打楽器
   - bass.lines: groove 1〜3 の16分ごとの並び。値は bass.semis の添字（-1 は休符）
   ============================================================================ */
window.WavePresets = (() => {
  const sc = (root, semis) => semis.map(n => root * Math.pow(2, n / 12));
  const _ = -1;

  return {
    /* ---- 12 shatter: 割れた硝子。冷たい鈴の音、付点8分の長い反射、打楽器は硝子の粒 ---- */
    12: {
      master: 0.72,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 100,
      scale: sc(369.99, [19, 16, 14, 12, 6, 4, 2, 0, -5]),          // F# リディアン寄り（C は #4）
      delay: { steps: 3, fb: 0.45, send: 0.3 },
      pattern: {
        kick: ['x','','','', '','','','', '','','x','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','','x', '','','x','', '','x','','', 'x','','',''],
        hat8: ['x','','x','x', 'x','','x','x', 'x','x','x','', 'x','x','x','x'],
      },
      bass: { root: 46.25, semis: [0, 7, 4, 11, 2, 12], type: 'triangle', cut: 500, q: 2, len: 2, gain: 0.45, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 1,_,_,_, _,_,_,_],
          [0,_,_,_, _,_,1,_, _,_,0,_, _,_,2,_],
          [0,_,_,1, _,_,0,_, _,1,_,_, 2,_,4,_],
        ] },
      chord: { freqs: [185.00, 233.08, 277.18, 349.23], type: 'sine', peak: 0.14 },
      kit: {
        kick(T, w) { T.tone(w, { freq: 90, glideTo: 45, dur: 0.3, gain: 0.7, dest: T.drumBus }); },
        snr(T, w) {                                                    // 硝子のふれ合う音
          T.tone(w, { freq: 2400, dur: 0.08, gain: 0.12, dest: T.drumBus });
          T.tone(w, { freq: 3312, dur: 0.06, gain: 0.08, dest: T.drumBus });
          T.noise(w, { type: 'bandpass', freq: 6000, q: 8, dur: 0.05, gain: 0.15 });
        },
        hat(T, w, open) { T.noise(w, { freq: 12000, dur: open ? 0.12 : 0.02, gain: 0.08 }); },
      },
      voice: [
        { parts: [[1, 'sine', 0.3, 0, 2.4, 0.5], [2.01, 'sine', 0.08, 0, 1.0, null], [3.9, 'sine', 0.04, 0, 0.5, null]] },   // 硝子の器
        { parts: [[1, 'sine', 0.26, 0, 1.6, null], [2.76, 'sine', 0.1, 0, 0.6, null], [5.4, 'sine', 0.05, 0, 0.3, null], [8.93, 'sine', 0.025, 0, 0.15, null]] },   // 硝子の鈴（非整数倍音）
        { parts: [[1, 'triangle', 0.18, 0, 0.5, null], [2.76, 'sine', 0.08, 0, 0.2, null], [5.4, 'sine', 0.05, 0, 0.12, null], [8.93, 'sine', 0.03, 0, 0.08, null]] },   // 砕けた破片
      ],
      vib: 0.002,
      hold: ['sine', 'sine', 'sine'],
    },

    /* ---- 13 tide: 端末の緑と潮。ダブ — 3拍目だけのキック、裏の刻み、深い低音、長く返る反射 ---- */
    13: {
      master: 0.67,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 80,
      scale: sc(220.00, [15, 12, 10, 7, 5, 3, 2, 0, -2]),           // A ドリアン
      delay: { steps: 3, fb: 0.55, send: 0.35 },
      pattern: {
        kick: ['','','','', '','','','', 'x','','','', '','','',''],
        snr:  ['','','','', '','','','', 'x','','','', '','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 55.00, semis: [0, 3, 7, 10, 5, 12], type: 'sine', cut: 400, q: 1, len: 3, gain: 0.7, sub: false,
        lines: [
          [0,_,_,_, _,_,_,_, _,_,_,_, 4,_,_,_],
          [0,_,_,_, _,_,0,_, 1,_,_,_, 4,_,2,_],
          [0,_,0,_, _,_,0,_, 1,_,1,_, 4,_,2,3],
        ] },
      chord: { freqs: [110.00, 130.81, 164.81, 246.94], type: 'sawtooth', cut: 600, peak: 0.1 },
      kit: {
        kick(T, w) { T.tone(w, { freq: 110, glideTo: 38, dur: 0.45, gain: 1, dest: T.drumBus }); },
        snr(T, w) {                                                    // リムショット
          T.tone(w, { freq: 1700, type: 'triangle', dur: 0.03, gain: 0.2, dest: T.drumBus });
          T.noise(w, { type: 'bandpass', freq: 2500, q: 4, dur: 0.03, gain: 0.2 });
        },
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: 7000, q: 1, dur: open ? 0.1 : 0.04, gain: 0.07 }); },
        perc(T, w, s16, groove) {                                      // 裏の刻み（スキャンク）: Am の短い和音
          if (groove < 2 || s16 % 8 !== 4) return;
          for (const f of [440.00, 523.25, 659.25]) T.tone(w, { freq: f, type: 'triangle', dur: 0.09, gain: 0.05, dest: T.musicBus });
        },
      },
      // 2026-11-18 Jin「音量3倍でもほぼ聞こえない」で作り直し。前は低い音をこもらせすぎて、スマホのスピーカーが出せない
      // 低音域にほとんどの音が集まっていた（350Hz以下を切った計算で、page14 より左列 -8dB・中列 -18dB）。
      // フィルターを開いて倍音を足し、パルス波は同じ音量値でも約8dB小さく出るので音量値を大きくした。計算で他ページと同程度（-24〜-20dB）
      // 続けて「右列が相対的に小さい・プツッと聞こえる」: 右列を約3.5dB上げ（-16.7dB）、立ち上がりを 4ms→8ms にやわらげ、
      // 右列の短い「ピュッ」（blip）は小さく長くして、粒のように切れて聞こえないようにした
      voice: [
        { attack: 0.008, parts: [[1, 'square', 0.36, 0, 0.9, null], [2, 'square', 0.12, 0, 0.4, null], [1, 'sine', 0.2, 0, 1.1, null]], filter: { from: 12, to: 4, time: 0.4, q: 3 } },   // 打鍵
        { attack: 0.008, parts: [[1, 'pulse25', 0.7, 0, 0.55, 0.4], [2, 'pulse25', 0.2, 5, 0.25, null]], filter: { from: 12, to: 5, time: 0.2, q: 2 } },   // 端末の電子音
        { attack: 0.008, parts: [[1, 'sine', 0.5, 0, 1.8, null], [2, 'sine', 0.14, 0, 0.6, null], [3, 'sine', 0.05, 0, 0.3, null]], blip: { from: 1.5, to: 1, dur: 0.18, gain: 0.08 } },   // 水中の探信音
      ],
      vib: 0.003,
      hold: ['sine', 'triangle', 'sine'],
    },

    /* ---- 14 strings: 弦。低音はチェロのピチカート、中はハープ、高は琴。長押しで弓を引いたように伸びる ---- */
    14: {
      master: 0.9,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 108,
      scale: sc(293.66, [16, 14, 12, 9, 7, 4, 2, 0, -3]),           // D メジャーペンタ
      delay: { steps: 2, fb: 0.25, send: 0.15 },
      pattern: {
        kick: ['x','','','', '','','','', '','','x','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','','x','x', 'x','','x','x', 'x','','x','x', 'x','','x','x'],
      },
      bass: { root: 36.71, semis: [0, 4, 7, 9, 2, 12], type: 'triangle', cut: 600, q: 1, len: 1, gain: 0.6, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 2,_,_,_, _,_,_,_],
          [0,_,_,_, 2,_,_,_, 3,_,_,_, 2,_,_,_],
          [0,_,1,_, 2,_,1,_, 3,_,2,_, 4,_,2,_],
        ] },
      chord: { freqs: [73.42, 110.00, 146.83, 185.00, 220.00], type: 'sawtooth', cut: 900, peak: 0.1 },
      kit: {
        kick(T, w) { T.tone(w, { freq: 100, glideTo: 50, dur: 0.3, gain: 0.6, dest: T.drumBus }); },
        snr(T, w) { T.noise(w, { type: 'bandpass', freq: 3000, q: 0.7, dur: 0.22, gain: 0.16 }); },   // ブラシ
        hat(T, w, open) { T.noise(w, { freq: 9000, dur: open ? 0.1 : 0.025, gain: 0.06 }); },
      },
      voice: [
        { parts: [[1, 'sawtooth', 0.28, 0, 1.2, null], [1, 'triangle', 0.14, 4, 1.4, null]], filter: { from: 6, to: 1.5, time: 0.25, q: 2 } },   // チェロのピチカート
        { parts: [[1, 'triangle', 0.3, 0, 1.8, null], [2, 'sine', 0.08, 0, 0.6, null], [3, 'sine', 0.04, 0, 0.3, null]], filter: { from: 8, to: 3, time: 0.2, q: 1 } },   // ハープ
        { parts: [[1, 'sawtooth', 0.16, 0, 0.9, null], [1, 'sine', 0.18, 0, 1.2, null]], filter: { from: 10, to: 2, time: 0.15, q: 3 } },   // 琴
      ],
      vib: 0.004,
      hold: ['sawtooth', 'sawtooth', 'triangle'],
    },

    /* ---- 15 choir: 歌い手たち。声の母音（フォルマント）で歌い、手拍子とオルガンのゴスペル ---- */
    15: {
      master: 0.67,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 88,
      swing: 0.25,
      scale: sc(174.61, [16, 14, 12, 9, 7, 4, 2, 0, -3]),           // F メジャーペンタ
      delay: { steps: 4, fb: 0.2, send: 0.12 },
      pattern: {
        kick: ['x','','','', '','','','x', 'x','','','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 43.65, semis: [0, 4, 7, 9, 2, 12], type: 'triangle', cut: 450, q: 1, len: 1.6, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 3,_,_,_, _,_,_,_],
          [0,_,_,_, _,_,0,_, 3,_,_,_, 2,_,1,_],
          [0,_,0,_, 1,_,2,_, 3,_,3,_, 2,_,1,_],
        ] },
      chord: { freqs: [87.31, 130.81, 174.61, 220.00, 261.63], type: 'square', cut: 1100, peak: 0.08 },   // オルガン
      kit: {
        kick(T, w) { T.tone(w, { freq: 120, glideTo: 45, dur: 0.3, gain: 0.8, dest: T.drumBus }); },
        snr(T, w) {                                                    // 手拍子（3つの破裂が少しずれて重なる）
          for (const d of [0, 0.012, 0.024]) T.noise(w + d, { type: 'bandpass', freq: 1200, q: 1.5, dur: 0.02, gain: 0.25 });
          T.noise(w + 0.03, { type: 'bandpass', freq: 1200, q: 1.5, dur: 0.12, gain: 0.12 });
        },
        hat(T, w, open) { T.noise(w, { freq: 8000, dur: open ? 0.12 : 0.03, gain: 0.08 }); },
        perc(T, w, s16, groove) {                                      // タンバリン
          if (groove >= 2 && s16 % 8 === 4) T.noise(w, { type: 'bandpass', freq: 9000, q: 2, dur: 0.1, gain: 0.1 });
        },
      },
      // 3本のずらした鋸波を声の帯域フィルタに通す。低=「おー」、中=「あー」、高=明るい「あー」
      voice: [
        { parts: [[1, 'sawtooth', 0.3, 0, 1.6, 0.6], [1, 'sawtooth', 0.2, 9, 1.6, 0.6], [1, 'sawtooth', 0.2, -9, 1.6, 0.6]], attack: 0.06, formants: [[400, 5, 2.5], [800, 6, 1.2]] },
        { parts: [[1, 'sawtooth', 0.3, 0, 1.6, 0.6], [1, 'sawtooth', 0.2, 9, 1.6, 0.6], [1, 'sawtooth', 0.2, -9, 1.6, 0.6]], attack: 0.06, formants: [[800, 6, 2.5], [1150, 7, 1.5], [2900, 9, 0.5]] },
        { parts: [[1, 'sawtooth', 0.3, 0, 1.6, 0.6], [1, 'sawtooth', 0.2, 9, 1.6, 0.6], [1, 'sawtooth', 0.2, -9, 1.6, 0.6]], attack: 0.06, formants: [[1000, 4, 2], [1400, 5, 1.2], [2800, 8, 0.5]] },
      ],
      vib: 0.01,
      hold: ['sawtooth', 'sawtooth', 'sawtooth'],
    },

    /* ---- 16 parade: 夜の楽隊の行進。チューバのオンパ、トランペット、鉄琴、行進の小太鼓とシンバル ---- */
    16: {
      master: 0.95,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 116,
      scale: sc(233.08, [16, 14, 12, 9, 7, 4, 2, 0, -3]),           // B♭ メジャーペンタ
      delay: { steps: 2, fb: 0.18, send: 0.1 },
      pattern: {
        kick: ['x','','','', '','','','', 'x','','','', '','','',''],
        snr:  ['x','','','x', 'x','','x','', 'x','','','x', 'x','x','x','x'],
        hat4: ['x','','','', '','','','', 'x','','','', '','','',''],
        hat8: ['x','','','', 'x','','','', 'x','','','', 'x','','',''],
      },
      bass: { root: 58.27, semis: [0, 7, 4, 9, 5, 12], type: 'sawtooth', cut: 380, q: 3, len: 1, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 1,_,_,_, _,_,_,_],
          [0,_,_,_, 1,_,_,_, 0,_,_,_, 1,_,_,_],
          [0,_,_,_, 1,_,_,_, 4,_,_,_, 1,_,2,_],
        ] },
      chord: { freqs: [116.54, 146.83, 174.61, 233.08], type: 'sawtooth', cut: 700, peak: 0.07 },
      kit: {
        kick(T, w) {                                                   // 大太鼓
          T.tone(w, { freq: 80, glideTo: 48, dur: 0.4, gain: 1, dest: T.drumBus });
          T.noise(w, { type: 'lowpass', freq: 200, dur: 0.1, gain: 0.2 });
        },
        snr(T, w) {                                                    // 行進の小太鼓（響き線の効いた短い音）
          T.noise(w, { type: 'bandpass', freq: 2600, q: 0.8, dur: 0.09, gain: 0.22 });
          T.tone(w, { freq: 330, type: 'triangle', dur: 0.05, gain: 0.1, dest: T.drumBus });
        },
        hat(T, w, open) { T.noise(w, { freq: 5000, dur: open ? 0.5 : 0.08, gain: open ? 0.06 : 0.05 }); },   // シンバル
      },
      voice: [
        { parts: [[1, 'sawtooth', 0.3, 0, 1.0, 0.6]], attack: 0.02, filter: { from: 1, to: 5, time: 0.06, q: 1 } },   // チューバ
        { parts: [[1, 'sawtooth', 0.26, 0, 0.9, 0.6], [1, 'sawtooth', 0.12, 6, 0.9, 0.6]], attack: 0.02, filter: { from: 1.5, to: 7, time: 0.05, q: 1 } },   // トランペット
        { parts: [[1, 'sine', 0.26, 0, 1.2, null], [3, 'sine', 0.08, 0, 0.4, null], [5.2, 'sine', 0.03, 0, 0.2, null]] },   // 鉄琴
      ],
      vib: 0.004,
      hold: ['sawtooth', 'sawtooth', 'sine'],
    },

    /* ---- 17 summon: ルーンと精霊。フリギア・ドミナントの妖しい音階、銅鑼と鈴、太鼓の半分の速さ ---- */
    17: {
      master: 0.81,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 76,
      scale: sc(164.81, [16, 13, 12, 10, 8, 7, 5, 4, 1]),           // E フリギア・ドミナント（E F G# A B C D）
      // 左の列（銅鑼）も真ん中の列（鈴）と同じ高さにし、列の違いは音色で出す（2026-11-19 Jin）。
      // 共通の決まり [0.5, 1, 2] だと左は1オクターブ下（約87〜208Hz）で、伴奏のベース・大太鼓と同じ帯域に重なり、
      // スマホのスピーカーと耳の両方で弱まる帯域だった（verification/iphone-speaker-loudness-research.md）
      oct: [1, 1, 2],
      delay: { steps: 6, fb: 0.5, send: 0.28 },
      pattern: {
        kick: ['x','','','', '','','','', '','','x','', '','','',''],
        snr:  ['','','','', '','','','', 'x','','','', '','','',''],
        hat4: ['x','','','x', '','','x','', 'x','','','x', '','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 41.20, semis: [0, 1, 7, 4, 5, 12], type: 'sawtooth', cut: 220, q: 4, len: 3, gain: 0.5, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, _,_,_,_, _,_,_,_],
          [0,_,_,_, _,_,_,_, _,_,1,_, _,_,_,_],
          [0,_,_,_, _,_,0,_, _,_,1,_, _,_,2,_],
        ] },
      chord: { freqs: [82.41, 123.47, 164.81, 207.65], type: 'sawtooth', cut: 500, peak: 0.1 },
      kit: {
        kick(T, w) {                                                   // 大太鼓（和太鼓寄り）
          T.tone(w, { freq: 70, glideTo: 40, dur: 0.6, gain: 1, dest: T.drumBus });
          T.noise(w, { type: 'lowpass', freq: 300, dur: 0.15, gain: 0.3 });
        },
        snr(T, w) {                                                    // 枠太鼓を手で打つ音
          T.noise(w, { type: 'bandpass', freq: 900, q: 2, dur: 0.12, gain: 0.22 });
          T.tone(w, { freq: 180, dur: 0.1, gain: 0.15, dest: T.drumBus });
        },
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: 6000, q: 1.5, dur: open ? 0.14 : 0.06, gain: 0.05 }); },   // 振り物
        perc(T, w, s16, groove) {                                      // 小さな鈴（ティンシャ）が2小節目の終わりに鳴る
          if (groove < 3 || s16 !== 14) return;
          T.tone(w, { freq: 2637, dur: 1.5, gain: 0.05, dest: T.drumBus });
          T.tone(w, { freq: 2650, dur: 1.5, gain: 0.04, dest: T.drumBus });
        },
      },
      voice: [
        // 銅鑼。基音は約87〜208Hzと低く、スマホのスピーカーと耳の両方で弱まる帯域にある。整数倍の倍音（2〜4倍）を足して、
        // ピアノの低音と同じく倍音から高さが聞き取れるようにし、打った瞬間の中高域（6倍の三角波）で「打った」のを聞かせる。
        // 銅鑼らしい揺らぎは 2.4 倍・3.9 倍で残す（2026-11-19 Jin「左の列、特に一番下が聞こえにくい」。
        // 実測と調査は verification/iphone-speaker-loudness-research.md）
        // 列の音量: 出力を録り、iPhone 17 Pro のスピーカーの実測特性で重みを付けて列ごとに平均すると、左 -36.2・中 -33.0・右 -29.6dB で、
        // 右が大きく左が小さく聞こえた（2026-11-19 Jin）。中の列に合わせ、右を ×0.68 にした。
        // 左は、低い高さのときは上げたが、真ん中と同じ高さにした（上の oct）ので逆に大きくなり、同じ測り方で中の列にそろえ直した
        { parts: [[1, 'sine', 0.16, 0, 2.8, null], [2, 'sine', 0.109, 0, 2.0, null], [3, 'sine', 0.075, 0, 1.4, null], [4, 'sine', 0.049, 0, 0.9, null],
          [2.4, 'sine', 0.049, 0, 1.2, null], [3.9, 'sine', 0.027, 0, 0.8, null], [6, 'triangle', 0.034, 0, 0.12, null]] },
        { parts: [[1, 'sine', 0.24, 0, 2.4, null], [3.5, 'sine', 0.08, 0, 1.5, null], [7.1, 'sine', 0.03, 0, 0.6, null]] },   // 水晶の鈴
        { parts: [[1, 'triangle', 0.122, 0, 2.6, 0.5], [1, 'sine', 0.082, 11, 2.6, 0.5], [2, 'sine', 0.034, -7, 1.5, null]], attack: 0.15 },   // 精霊の息（ふくらむ）
      ],
      vib: 0.008,
      hold: ['sine', 'sine', 'triangle'],
    },

    /* ---- 18 aquarium: 水槽。マリンバとカリンバ、しずくの音、泡の打楽器、丸い低音 ---- */
    18: {
      master: 1.05,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 96,
      swing: 0.12,
      scale: sc(261.63, [16, 14, 11, 9, 7, 4, 2, 0, -3]),           // C メジャー（長7度入りのペンタ）
      delay: { steps: 3, fb: 0.35, send: 0.25 },
      pattern: {
        kick: ['x','','','', '','','x','', '','','x','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','x','x', '','','x','', 'x','','x','x', '','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 65.41, semis: [0, 7, 4, 9, 2, 12], type: 'sine', cut: 800, q: 0, len: 1.2, gain: 0.6, sub: false,
        lines: [
          [0,_,_,_, _,_,_,_, _,_,1,_, _,_,_,_],
          [0,_,_,1, _,_,0,_, _,_,3,_, 1,_,_,_],
          [0,_,5,1, _,0,_,2, _,3,_,1, _,4,1,_],
        ] },
      chord: { freqs: [130.81, 164.81, 196.00, 246.94, 293.66], type: 'sine', peak: 0.12 },
      kit: {
        kick(T, w) { T.tone(w, { freq: 100, glideTo: 55, dur: 0.22, gain: 0.6, dest: T.drumBus }); },
        snr(T, w) { T.tone(w, { freq: 400, glideTo: 1400, dur: 0.07, gain: 0.18, dest: T.drumBus }); },   // 泡がはじける音
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: 8000, q: 1, dur: open ? 0.1 : 0.05, gain: 0.05 }); },
        perc(T, w, s16, groove) {                                      // ときどき小さな泡が上っていく
          if (groove < 3 || s16 % 2 === 0 || Math.random() > 0.25) return;
          const f = 600 + Math.random() * 600;
          T.tone(w, { freq: f, glideTo: f * 2.2, dur: 0.06, gain: 0.07, dest: T.drumBus });
        },
      },
      voice: [
        { parts: [[1, 'sine', 0.34, 0, 0.9, null], [4, 'sine', 0.06, 0, 0.12, null], [10, 'sine', 0.02, 0, 0.04, null]] },   // マリンバ
        { parts: [[1, 'sine', 0.3, 0, 1.1, null], [3, 'sine', 0.05, 0, 0.2, null], [6.2, 'sine', 0.03, 0, 0.08, null]], blip: { from: 1, to: 2, dur: 0.06, gain: 0.06 } },   // カリンバ
        { parts: [[1, 'sine', 0.24, 0, 0.8, null], [2, 'sine', 0.08, 0, 0.3, null]], blip: { from: 0.7, to: 2.2, dur: 0.09, gain: 0.12 } },   // しずく
      ],
      vib: 0.003,
      hold: ['sine', 'sine', 'sine'],
    },

    /* ---- 19 quest: 冒険。ファミコン風 — パルス波の旋律、三角波のベース、ノイズの太鼓 ---- */
    19: {
      master: 1.1,                       // 音量揃え（wave-audio.js の DEFAULT.master 参照）
      bpm: 140,
      scale: sc(220.00, [15, 12, 10, 8, 7, 5, 3, 2, 0]),            // A ナチュラルマイナー
      delay: { steps: 3, fb: 0.2, send: 0.1 },
      pattern: {
        kick: ['x','','','', 'x','','','x', 'x','','','', 'x','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','x',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 55.00, semis: [0, 12, 7, 3, 5, 10], type: 'triangle', cut: 3000, q: 0, len: 0.9, gain: 0.7, sub: false,
        lines: [
          [0,_,_,_, 0,_,_,_, 4,_,_,_, 5,_,_,_],
          [0,_,1,_, 0,_,1,_, 4,_,1,_, 5,_,1,_],
          [0,1,0,1, 0,1,0,1, 4,1,4,1, 5,1,5,1],
        ] },
      chord: null,                                                     // 和音の下敷きなし（ファミコンの音数に合わせる）
      kit: {
        kick(T, w) {
          T.tone(w, { freq: 200, glideTo: 50, type: 'triangle', dur: 0.1, gain: 0.8, dest: T.drumBus });
          T.noise(w, { freq: 500, dur: 0.03, gain: 0.2 });
        },
        snr(T, w) { T.noise(w, { freq: 1500, dur: 0.1, gain: 0.28 }); },
        hat(T, w, open) { T.noise(w, { freq: 9000, dur: open ? 0.08 : 0.02, gain: 0.08 }); },
      },
      voice: [
        { parts: [[1, 'triangle', 0.4, 0, 0.6, 0.5]], attack: 0.002 },
        { parts: [[1, 'pulse25', 0.16, 0, 0.5, 0.6]], attack: 0.002, vib: 0.01 },
        { parts: [[1, 'pulse12', 0.13, 0, 0.4, 0.5], [2, 'pulse12', 0.04, 5, 0.2, null]], attack: 0.002 },
      ],
      vib: 0.006,
      hold: ['triangle', 'pulse25', 'pulse12'],
    },
    /* ---- 20 reef: 明るい水槽。ゆっくりした半拍子、くぐもったキックと水音、Dm9 の下敷き ----
       音階は D ドリアンから B を抜いた6音（D E F G A C）。Dm9 の和音とどれを重ねても濁らない。
       列0（大きい生き物）は鯨の声のように立ち上がりを遅らせた太い音、列1はビブラフォン、列2は泡の跳ねる硝子。 */
    20: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page18（1.05）とほぼ同じ（0.42前後）。打楽器はそれより控えめ
      bpm: 84,
      swing: 0.08,
      scale: sc(293.66, [19, 17, 15, 12, 10, 7, 5, 3, 0]),          // A5 G5 F5 D5 C5 A4 G4 F4 D4
      delay: { steps: 3, fb: 0.38, send: 0.26 },
      pattern: {
        kick: ['x','','','', '','','','', '','','x','', '','','',''],
        snr:  ['','','','', '','','','', 'x','','','', '','','',''],
        hat4: ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat8: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x','x'],
      },
      bass: { root: 73.42, semis: [0, 7, 10, 12, 5, 3], type: 'sine', cut: 600, q: 0, len: 2.4, gain: 0.55, sub: false,
        lines: [
          [0,_,_,_, _,_,_,_, _,_,_,_, _,_,_,_],
          [0,_,_,_, _,_,1,_, _,_,_,_, 4,_,_,_],
          [0,_,_,1, _,_,2,_, _,_,0,_, 4,_,5,_],
        ] },
      chord: { freqs: [146.83, 174.61, 220.00, 261.63, 329.63], type: 'sine', peak: 0.11 },   // Dm9
      kit: {
        kick(T, w) { T.tone(w, { freq: 82, glideTo: 40, dur: 0.36, gain: 0.62, dest: T.drumBus }); },   // 水を通したような鈍いキック
        snr(T, w) {                                                    // 水面に何かが落ちる音
          T.tone(w, { freq: 320, glideTo: 950, dur: 0.05, gain: 0.13, dest: T.drumBus });
          T.noise(w, { type: 'bandpass', freq: 1800, q: 2, dur: 0.09, gain: 0.07 });
        },
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: 7000, q: 1.2, dur: open ? 0.12 : 0.04, gain: 0.04 }); },
        perc(T, w, s16, groove) {                                      // 2小節に1度、遠くのソナー
          if (groove < 2 || s16 !== 14 || Math.random() > 0.5) return;
          T.tone(w, { freq: 1760, dur: 1.4, gain: 0.025, dest: T.drumBus });
        },
      },
      voice: [
        { attack: 0.025, parts: [[1, 'sine', 0.3, 0, 2.2, 0.45], [1, 'triangle', 0.1, -5, 1.8, 0.35], [2, 'sine', 0.05, 0, 0.6, null]] },   // 鯨の声
        { parts: [[1, 'sine', 0.3, 0, 1.6, null], [4, 'sine', 0.05, 0, 0.25, null], [1, 'sine', 0.07, 6, 1.2, null]], vib: 0.004 },   // ビブラフォン
        { parts: [[1, 'sine', 0.24, 0, 1.2, null], [2, 'sine', 0.07, 0, 0.4, null], [5.04, 'sine', 0.02, 0, 0.12, null]], blip: { from: 0.8, to: 1.9, dur: 0.07, gain: 0.06 } },   // 泡の硝子
      ],
      vib: 0.004,
      hold: ['sine', 'triangle', 'sine'],
    },

    /* ---- 21 gears: 時計仕掛けのオルゴール。スイングなしの機械の拍、ハットは秒針の「チッ」、スネアは木の「コッ」 ----
       音階は E♭ メジャーペンタ（E♭ F G B♭ C）。下敷きは E♭6/9 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       倍音 6.27 は片持ちの金属の歯（オルゴールの櫛）の2番目の振動。列0=低い櫛（チェレスタ寄り）、列1=オルゴール、列2=小さな時計の鈴。
       ディレイは16分1つ分の短い返り（歯車がかみ合う「カチカチ」の手触り）。 */
    21: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page20（1.0）とほぼ同じ（0.3〜0.43）。実機での RMS 実測は未
      bpm: 104,
      scale: sc(311.13, [16, 14, 12, 9, 7, 4, 2, 0, -3]),          // G5 F5 E♭5 C5 B♭4 G4 F4 E♭4 C4
      delay: { steps: 1, fb: 0.28, send: 0.16 },
      pattern: {
        kick: ['x','','','', '','','','', 'x','','','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','x','x','x','x','x','x','x','x','x','x','x','x','x'],
      },
      bass: { root: 77.78, semis: [0, 7, 9, 4, 2, 12], type: 'triangle', cut: 700, q: 1, len: 1, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 1,_,_,_, _,_,_,_],
          [0,_,_,_, 1,_,_,_, 2,_,_,_, 1,_,_,_],
          [0,_,1,_, 5,_,1,_, 2,_,1,_, 3,_,4,_],
        ] },
      chord: { freqs: [77.78, 233.08, 261.63, 349.23, 392.00], type: 'triangle', cut: 900, peak: 0.1 },   // E♭6/9 = E♭2 B♭3 C4 F4 G4（リードオルガン）
      kit: {
        kick(T, w) {                                                   // 木の箱を叩いたような鈍いキック
          T.tone(w, { freq: 95, glideTo: 50, dur: 0.22, gain: 0.7, dest: T.drumBus });
          T.noise(w, { type: 'lowpass', freq: 400, dur: 0.03, gain: 0.12 });
        },
        snr(T, w) {                                                    // ウッドブロックの「コッ」
          T.tone(w, { freq: 780, type: 'triangle', dur: 0.06, gain: 0.16, dest: T.drumBus });
          T.tone(w, { freq: 1210, dur: 0.035, gain: 0.07, dest: T.drumBus });
          T.noise(w, { type: 'bandpass', freq: 1600, q: 5, dur: 0.025, gain: 0.1 });
        },
        hat(T, w, open) {                                              // 秒針の「チッ」。裏拍は少し低く長い「チャッ」
          T.noise(w, { type: 'bandpass', freq: open ? 3800 : 5200, q: 6, dur: open ? 0.05 : 0.018, gain: open ? 0.09 : 0.1 });
        },
        perc(T, w, s16, groove) {                                      // 小節の終わりにゼンマイを巻くラチェット
          if (groove < 3 || s16 !== 14) return;
          for (let k = 0; k < 4; k++) T.noise(w + k * 0.028, { type: 'bandpass', freq: 2600, q: 8, dur: 0.012, gain: 0.08 });
        },
      },
      voice: [
        { parts: [[1, 'sine', 0.34, 0, 1.7, null], [2, 'sine', 0.06, 0, 0.5, null], [6.27, 'sine', 0.025, 0, 0.12, null]], attack: 0.003 },   // 低い櫛（チェレスタ）
        { parts: [[1, 'sine', 0.3, 0, 1.3, null], [6.27, 'sine', 0.07, 0, 0.25, null], [1, 'sine', 0.06, 4, 1.0, null]], attack: 0.002 },     // オルゴール（わずかにうなる2枚の歯）
        { parts: [[1, 'sine', 0.22, 0, 0.9, null], [2, 'sine', 0.05, 0, 0.3, null], [6.27, 'sine', 0.04, 0, 0.1, null]], attack: 0.002,
          blip: { from: 4, to: 4, dur: 0.012, gain: 0.04 } },                                                                                 // 時計の鈴（頭に爪が弾く小さなクリック）
      ],
      vib: 0.0015,
      hold: ['triangle', 'sine', 'sine'],
    },

    /* ---- 22 hanabi: 夏祭り。太鼓のキック、チャンチキ（鉦）のハット、きらきらした鈴 ----
       音階は A メジャーペンタ（A B C# E F#）。下敷きは A6/9 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       列0=打ち上げの低い「ドン」に近い太い音、列1=鈴、列2=火の粉のような細い高音（頭に小さく跳ね上がる音が付く）。 */
    22: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page21（1.0）とほぼ同じ（0.3〜0.44）。実機での RMS 実測は未
      bpm: 124,
      swing: 0.06,
      scale: sc(440.00, [16, 14, 12, 9, 7, 4, 2, 0, -3]),          // C#6 B5 A5 F#5 E5 C#5 B4 A4 F#4
      delay: { steps: 3, fb: 0.4, send: 0.26 },
      pattern: {
        kick: ['x','','','', '','','x','', 'x','','','', '','','x',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','','x'],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','','x','x', 'x','','x','x', 'x','','x','x', 'x','x','x','x'],
      },
      bass: { root: 55.00, semis: [0, 7, 9, 4, 2, 12], type: 'triangle', cut: 600, q: 2, len: 1.1, gain: 0.5, sub: true,
        lines: [
          [0,_,_,_, _,_,0,_, 1,_,_,_, _,_,_,_],
          [0,_,_,_, 1,_,0,_, 2,_,_,_, 1,_,4,_],
          [0,_,5,_, 1,_,0,_, 2,_,1,_, 3,_,4,_],
        ] },
      chord: { freqs: [110.00, 164.81, 185.00, 246.94, 277.18], type: 'triangle', cut: 900, peak: 0.1 },   // A6/9 = A2 E3 F#3 B3 C#4
      kit: {
        kick(T, w) {                                                   // 大太鼓
          T.tone(w, { freq: 105, glideTo: 52, dur: 0.34, gain: 0.85, dest: T.drumBus });
          T.noise(w, { type: 'lowpass', freq: 500, dur: 0.03, gain: 0.16 });
        },
        snr(T, w) {                                                    // 締太鼓
          T.tone(w, { freq: 330, glideTo: 240, type: 'triangle', dur: 0.09, gain: 0.2, dest: T.drumBus });
          T.noise(w, { type: 'bandpass', freq: 2600, q: 1.2, dur: 0.07, gain: 0.14 });
        },
        hat(T, w, open) { T.tone(w, { freq: open ? 3140 : 3520, type: 'triangle', dur: open ? 0.16 : 0.035, gain: open ? 0.045 : 0.05, dest: T.drumBus }); },   // 鉦（チャンチキ）
      },
      voice: [
        { attack: 0.003, parts: [[1, 'triangle', 0.3, 0, 1.3, 0.4], [0.5, 'sine', 0.14, 0, 0.9, 0.3], [2, 'sine', 0.06, 0, 0.4, null]] },
        { attack: 0.002, parts: [[1, 'sine', 0.3, 0, 1.4, null], [3, 'sine', 0.07, 0, 0.3, null], [1, 'sine', 0.07, 6, 1.1, null]] },
        { attack: 0.002, parts: [[1, 'sine', 0.2, 0, 1.0, null], [2, 'sine', 0.07, 0, 0.5, null], [4, 'sine', 0.03, 0, 0.2, null]], blip: { from: 0.5, to: 1, dur: 0.04, gain: 0.05 } },
      ],
      vib: 0.004,
      hold: ['triangle', 'sine', 'sine'],
    },

    /* ---- 23 volt: 電気。4つ打ちの硬いキック、放電のスネア、のこぎり波のシンセ ----
       音階は B マイナーペンタ（B D E F# A）。下敷きは Bm11 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       列0=フィルターが閉じていく太いのこぎり波、列1=細いパルス波、列2=高いところから落ちてくる「ピュン」の付いた音。 */
    23: {
      master: 0.9,                        // 音量揃え: のこぎり波・パルス波は同じ音量値でも大きく聞こえるので、出口を1割下げる。実機での RMS 実測は未
      bpm: 128,
      scale: sc(493.88, [15, 12, 10, 7, 5, 3, 0, -2, -5]),         // D6 B5 A5 F#5 E5 D5 B4 A4 F#4
      delay: { steps: 3, fb: 0.42, send: 0.24 },
      pattern: {
        kick: ['x','','','', 'x','','','', 'x','','','', 'x','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['','','x','', '','','x','', '','','x','', '','','x',''],
        hat8: ['','x','x','x', '','x','x','x', '','x','x','x', '','x','x','x'],
      },
      bass: { root: 61.74, semis: [0, 3, 7, 10, 5, 12], type: 'sawtooth', cut: 380, q: 7, len: 0.8, gain: 0.42, sub: true,
        lines: [
          [0,_,_,_, _,_,0,_, _,_,0,_, _,_,_,_],
          [0,_,0,_, _,_,0,_, 3,_,0,_, _,_,2,_],
          [0,_,0,5, _,_,0,_, 3,_,0,_, 2,_,4,_],
        ] },
      chord: { freqs: [61.74, 185.00, 220.00, 293.66, 329.63], type: 'sawtooth', cut: 520, peak: 0.07 },   // Bm11 = B1 F#3 A3 D4 E4
      kit: {
        kick(T, w) { T.tone(w, { freq: 150, glideTo: 44, dur: 0.22, gain: 0.95, dest: T.drumBus }); T.noise(w, { freq: 2500, dur: 0.01, gain: 0.2 }); },
        snr(T, w) { T.noise(w, { type: 'bandpass', freq: 6000, sweepTo: 900, q: 2, dur: 0.14, gain: 0.26 }); },   // 放電
        hat(T, w, open) { T.noise(w, { freq: 11000, type: 'highpass', dur: open ? 0.12 : 0.02, gain: open ? 0.07 : 0.1 }); },
        perc(T, w, s16, groove) {                                      // 時々はじける火花
          if (groove < 2 || Math.random() > 0.12) return;
          T.noise(w, { type: 'bandpass', freq: 3000 + Math.random() * 5000, q: 9, dur: 0.015, gain: 0.1 });
        },
      },
      voice: [
        { attack: 0.003, parts: [[1, 'sawtooth', 0.2, 0, 0.9, 0.45], [1, 'sawtooth', 0.12, 9, 0.9, 0.45], [0.5, 'sine', 0.12, 0, 0.7, 0.3]], filter: { type: 'lowpass', from: 9, to: 1.6, time: 0.3, q: 5 } },
        { attack: 0.002, parts: [[1, 'pulse25', 0.13, 0, 0.6, 0.4], [1, 'pulse25', 0.07, -8, 0.6, 0.4]], filter: { type: 'lowpass', from: 8, to: 2.5, time: 0.2, q: 2 } },
        { attack: 0.002, parts: [[1, 'pulse12', 0.1, 0, 0.5, 0.3], [2, 'sine', 0.05, 0, 0.3, null]], blip: { from: 4, to: 1, dur: 0.06, gain: 0.05, type: 'sawtooth' } },
      ],
      vib: 0.004,
      hold: ['sawtooth', 'pulse25', 'pulse12'],
    },

    /* ---- 24 paint: はずむペンキ。はねたスイング、手拍子、木琴と水っぽい音 ----
       音階は G メジャーペンタ（G A B D E）。下敷きは G6/9 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       列0=太いマリンバ、列1=カリンバ、列2=しずくが落ちる音（下から上へ跳ねる短い音が付く）。 */
    24: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page21（1.0）とほぼ同じ（0.28〜0.46）。実機での RMS 実測は未
      bpm: 108,
      swing: 0.16,
      scale: sc(392.00, [16, 14, 12, 9, 7, 4, 2, 0, -3]),          // B5 A5 G5 E5 D5 B4 A4 G4 E4
      delay: { steps: 3, fb: 0.3, send: 0.2 },
      pattern: {
        kick: ['x','','','', '','','','x', '','','x','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','', 'x','x','x','', 'x','x','x','', 'x','x','x','x'],
      },
      bass: { root: 49.00, semis: [0, 7, 9, 4, 2, 12], type: 'triangle', cut: 650, q: 3, len: 0.9, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,_,0, _,_,1,_, _,_,_,_],
          [0,_,_,0, _,_,5,_, _,_,1,_, 2,_,_,_],
          [0,_,5,0, _,_,5,_, 2,_,1,_, 2,_,4,3],
        ] },
      chord: { freqs: [98.00, 146.83, 164.81, 220.00, 246.94], type: 'triangle', cut: 800, peak: 0.1 },   // G6/9 = G2 D3 E3 A3 B3
      kit: {
        kick(T, w) { T.tone(w, { freq: 115, glideTo: 48, dur: 0.24, gain: 0.85, dest: T.drumBus }); },
        snr(T, w) { for (let k = 0; k < 3; k++) T.noise(w + k * 0.011, { type: 'bandpass', freq: 1500, q: 1.4, dur: k === 2 ? 0.11 : 0.02, gain: 0.14 }); },   // 手拍子
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: open ? 5200 : 7200, q: 1.5, dur: open ? 0.09 : 0.03, gain: 0.07 }); },                           // シェイカー
        perc(T, w, s16, groove) {                                      // 時々落ちるしずく
          if (groove < 2 || !(s16 % 2) || Math.random() > 0.2) return;
          const f = 500 + Math.random() * 500;
          T.tone(w, { freq: f, glideTo: f * 2.2, dur: 0.04, gain: 0.05, dest: T.drumBus });
        },
      },
      voice: [
        { attack: 0.002, parts: [[1, 'sine', 0.34, 0, 1.0, null], [4, 'sine', 0.06, 0, 0.12, null], [0.5, 'sine', 0.12, 0, 0.6, null]] },
        { attack: 0.002, parts: [[1, 'sine', 0.3, 0, 1.1, null], [3, 'sine', 0.06, 0, 0.2, null], [5.4, 'sine', 0.025, 0, 0.08, null]] },
        { attack: 0.002, parts: [[1, 'sine', 0.22, 0, 0.7, null], [2, 'sine', 0.06, 0, 0.3, null]], blip: { from: 0.6, to: 2, dur: 0.05, gain: 0.06 } },
      ],
      vib: 0.003,
      hold: ['triangle', 'sine', 'sine'],
    },

    /* ---- 25 onibi（鬼火）: 焚き火を囲む太鼓。重いタム、ぱちぱちはぜる音、ざらついた弦 ----
       音階は A マイナーペンタ（A C D E G）。下敷きは Am11 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       列0=高いところから落ちてくる太鼓のような低音、列1=フィルターが閉じていくのこぎり波（ざらついた弦）、列2=鋭い細い音。
       perc は火がはぜる音（細い帯のノイズを、でたらめな間隔でごく短く）。 */
    25: {
      master: 0.92,                       // 音量揃え: のこぎり波は同じ音量値でも大きく聞こえるので、出口を少し下げる。実機での RMS 実測は未
      bpm: 126,
      swing: 0.08,
      scale: sc(440.00, [15, 12, 10, 7, 5, 3, 0, -2, -5]),         // C6 A5 G5 E5 D5 C5 A4 G4 E4
      delay: { steps: 3, fb: 0.34, send: 0.2 },
      pattern: {
        kick: ['x','','','', '','','x','', '','','x','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','x', 'x','','',''],
        hat4: ['x','','x','', 'x','','x','', 'x','','x','', 'x','','x',''],
        hat8: ['x','x','x','', 'x','x','x','', 'x','x','x','', 'x','x','x','x'],
      },
      bass: { root: 55.00, semis: [0, 3, 7, 10, 5, 12], type: 'triangle', cut: 480, q: 3, len: 1.0, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,0,_, _,_,0,_, _,_,_,_],
          [0,_,_,0, _,_,0,_, 3,_,0,_, _,_,2,_],
          [0,_,0,5, _,_,0,_, 3,_,0,_, 2,_,4,1],
        ] },
      chord: { freqs: [55.00, 164.81, 196.00, 261.63, 293.66], type: 'triangle', cut: 600, peak: 0.09 },   // Am11 = A1 E3 G3 C4 D4
      kit: {
        kick(T, w) {                                                   // 大きな太鼓
          T.tone(w, { freq: 110, glideTo: 46, dur: 0.36, gain: 0.9, dest: T.drumBus });
          T.noise(w, { type: 'lowpass', freq: 600, dur: 0.03, gain: 0.18 });
        },
        snr(T, w) { T.tone(w, { freq: 210, glideTo: 130, type: 'triangle', dur: 0.2, gain: 0.3, dest: T.drumBus }); T.noise(w, { type: 'bandpass', freq: 1400, q: 1, dur: 0.05, gain: 0.1 }); },   // タム
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: open ? 4800 : 6800, q: 1.5, dur: open ? 0.1 : 0.03, gain: 0.07 }); },                                                           // シェイカー
        perc(T, w, s16, groove) {                                      // 火がはぜる
          if (groove < 2 || Math.random() > 0.3) return;
          T.noise(w + Math.random() * 0.05, { type: 'bandpass', freq: 2500 + Math.random() * 4500, q: 10, dur: 0.012, gain: 0.09 });
        },
      },
      voice: [
        { attack: 0.003, parts: [[1, 'sine', 0.34, 0, 1.1, 0.4], [0.5, 'sine', 0.16, 0, 0.9, 0.3], [1, 'triangle', 0.08, 0, 0.5, null]], blip: { from: 2.5, to: 1, dur: 0.06, gain: 0.1 } },
        { attack: 0.003, parts: [[1, 'sawtooth', 0.16, -6, 0.8, 0.4], [1, 'sawtooth', 0.16, 6, 0.8, 0.4]], filter: { type: 'lowpass', from: 8, to: 1.8, time: 0.3, q: 4 } },
        { attack: 0.002, parts: [[1, 'pulse25', 0.11, 0, 0.5, 0.3], [2, 'sine', 0.06, 0, 0.3, null]] },
      ],
      vib: 0.004,
      hold: ['sine', 'sawtooth', 'pulse25'],
    },

    /* ---- 26 bloom: 花畑。ゆっくりした拍、ハープとオルゴール、ブラシのスネア ----
       音階は F メジャーペンタ（F G A C D）。下敷きは F6/9 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       列0=ハープの低い弦、列1=オルゴール、列2=立ち上がりの遅い笛のような音。ハットは小さなトライアングル。
       ディレイは付点8分の長い返り（花びらが遅れて開くように音が重なる）。 */
    26: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page21（1.0）とほぼ同じ（0.26〜0.42）。実機での RMS 実測は未
      bpm: 88,
      swing: 0.1,
      scale: sc(349.23, [16, 14, 12, 9, 7, 4, 2, 0, -3]),          // A5 G5 F5 D5 C5 A4 G4 F4 D4
      delay: { steps: 3, fb: 0.44, send: 0.3 },
      pattern: {
        kick: ['x','','','', '','','','', '','','x','', '','','',''],
        snr:  ['','','','', '','','','', 'x','','','', '','','',''],
        hat4: ['','','','', 'x','','','', '','','','', 'x','','x',''],
        hat8: ['x','','','x', '','','x','', 'x','','','x', '','','x',''],
      },
      bass: { root: 43.65, semis: [0, 7, 9, 4, 2, 12], type: 'sine', cut: 500, q: 0, len: 2.2, gain: 0.55, sub: false,
        lines: [
          [0,_,_,_, _,_,_,_, _,_,_,_, _,_,_,_],
          [0,_,_,_, _,_,_,_, 1,_,_,_, _,_,2,_],
          [0,_,_,_, 5,_,_,_, 1,_,_,_, 3,_,2,_],
        ] },
      chord: { freqs: [87.31, 196.00, 220.00, 261.63, 293.66], type: 'sine', peak: 0.11 },   // F6/9 = F2 G3 A3 C4 D4
      kit: {
        kick(T, w) { T.tone(w, { freq: 88, glideTo: 46, dur: 0.3, gain: 0.6, dest: T.drumBus }); },
        snr(T, w) { T.noise(w, { type: 'bandpass', freq: 2800, q: 0.7, dur: 0.16, gain: 0.07 }); },                        // ブラシ
        hat(T, w, open) { T.tone(w, { freq: open ? 4186 : 5274, dur: open ? 0.5 : 0.2, gain: 0.02, dest: T.drumBus }); },   // 小さなトライアングル
      },
      voice: [
        { attack: 0.003, parts: [[1, 'triangle', 0.3, 0, 1.8, null], [2, 'sine', 0.08, 0, 0.9, null], [3, 'sine', 0.03, 0, 0.4, null]] },
        { attack: 0.002, parts: [[1, 'sine', 0.3, 0, 1.5, null], [4, 'sine', 0.05, 0, 0.3, null], [1, 'sine', 0.06, 5, 1.2, null]] },
        { attack: 0.04, parts: [[1, 'sine', 0.22, 0, 1.6, 0.5], [2, 'sine', 0.04, 0, 0.8, 0.3]], vib: 0.008 },
      ],
      vib: 0.003,
      hold: ['triangle', 'sine', 'sine'],
    },

    /* ---- 27 jelly: ぷるぷるのお菓子。はねた明るい拍、木魚、びよんと伸び縮みする音 ----
       音階は C メジャーペンタ（C D E G A）。下敷きは C6/9 で、パッドの5音はすべてこの和音の構成音なので濁らない。
       どの列も、頭に「下から跳ね上がる」か「上から落ちる」短い音が付く（ゼリーがつぶれて戻る手ざわり）。 */
    27: {
      master: 1.0,                        // 音量揃え: パッドの主音量の合計は page21（1.0）とほぼ同じ（0.26〜0.44）。実機での RMS 実測は未
      bpm: 116,
      swing: 0.14,
      scale: sc(523.25, [16, 14, 12, 9, 7, 4, 2, 0, -3]),          // E6 D6 C6 A5 G5 E5 D5 C5 A4
      delay: { steps: 2, fb: 0.26, send: 0.18 },
      pattern: {
        kick: ['x','','','', '','','x','', 'x','','','', '','','',''],
        snr:  ['','','','', 'x','','','', '','','','', 'x','','',''],
        hat4: ['','','x','', '','','x','', '','','x','', '','','x',''],
        hat8: ['x','','x','x', 'x','','x','x', 'x','','x','x', 'x','','x','x'],
      },
      bass: { root: 65.41, semis: [0, 7, 9, 4, 2, 12], type: 'triangle', cut: 700, q: 2, len: 0.7, gain: 0.55, sub: true,
        lines: [
          [0,_,_,_, _,_,_,_, 1,_,_,_, _,_,_,_],
          [0,_,_,_, 5,_,_,_, 1,_,_,_, 5,_,_,_],
          [0,_,5,_, 1,_,5,_, 2,_,5,_, 1,_,3,4],
        ] },
      chord: { freqs: [130.81, 196.00, 220.00, 293.66, 329.63], type: 'sine', peak: 0.11 },   // C6/9 = C3 G3 A3 D4 E4
      kit: {
        kick(T, w) { T.tone(w, { freq: 135, glideTo: 60, dur: 0.18, gain: 0.75, dest: T.drumBus }); },
        snr(T, w) {                                                    // 木魚
          T.tone(w, { freq: 620, type: 'triangle', dur: 0.07, gain: 0.2, dest: T.drumBus });
          T.tone(w, { freq: 930, dur: 0.04, gain: 0.08, dest: T.drumBus });
        },
        hat(T, w, open) { T.noise(w, { type: 'bandpass', freq: open ? 5600 : 7600, q: 2, dur: open ? 0.08 : 0.025, gain: 0.06 }); },
      },
      voice: [
        { attack: 0.003, parts: [[1, 'sine', 0.34, 0, 0.9, null], [2, 'sine', 0.06, 0, 0.3, null]], blip: { from: 0.5, to: 1.2, dur: 0.09, gain: 0.1 } },
        { attack: 0.002, parts: [[1, 'sine', 0.3, 0, 0.8, null], [4, 'sine', 0.05, 0, 0.1, null]], blip: { from: 1.6, to: 1, dur: 0.06, gain: 0.07 } },
        { attack: 0.002, parts: [[1, 'triangle', 0.2, 0, 0.5, null], [2, 'sine', 0.06, 0, 0.25, null]], blip: { from: 0.6, to: 2, dur: 0.05, gain: 0.06 } },
      ],
      vib: 0.006,
      hold: ['sine', 'sine', 'triangle'],
    },
  };
})();
