/* ============================================================================
   pad-band.js — 前半のページに足す「常に鳴っている伴奏」の層

   ねらい（2026-11-07 Jin 指示）: 12番以降が気持ち良いのは、ドラム・動くベース・下敷き和音が
   常に鳴っていて、押した1音が「曲の中の1音」に聞こえるから。前半のページは伴奏が薄く、
   押した音が裸で鳴りがちなので、各ページの音はそのままに、足りない層だけをここで足す。
   ページによっては薄さが味になるので、全ページへは入れない。新旧スイッチで聞き比べて、
   Jin が選んだページ（2・5・7・9・10）だけが使う。1・4・6・8 は旧のまま（3 は元から同じ層を持つ）。
   ・ベース: 単音。16分ごとの並びを2小節ぶん読む（wave-audio.js の playBass と同じ鳴らし方）
   ・和音: 2小節ごとにゆっくり息をする下敷き（wave-audio.js の padChord と同じ鳴らし方）
   前半のページはどれも自前のドラムを持つので、ドラムは足さない。

   使い方（各ページ）:
     const band = PadBand.create({ bpm, chord, bass });
       bpm   数値、またはテンポが変わるページは関数（page2）
       chord { freqs: [Hz...], type, cut, peak }
       bass  { notes: [Hz...], line: [32個。notes の添字、-1 は休符], type, cut, q, gain, len, rest: () => 休ませるか }
     16分のスケジューラを持つページ: fireStep の中で band.step(audio, 出口ノード, step, when)
     持たないページ（page10）: band.run(() => audio, () => 出口ノード, () => 拍の起点の時刻)
   ============================================================================ */
window.PadBand = (() => {
  function create(cfg) {
    const bpm = () => (typeof cfg.bpm === 'function' ? cfg.bpm() : cfg.bpm);
    const six = () => 60 / bpm() / 4;
    let ctx = null, bus = null, bassNode = null;
    // ページの step は 16 で折り返すもの・48 で折り返すものがあるので、2小節の位置はここで数える
    let bar = -1;

    // 出口の手前に音量1つだけ挟む。ページの音量揃え（RMS 約 -16dB）を崩しすぎないよう、層は控えめにする
    const wire = (ac, dest) => {
      if (ctx === ac && bus) return;
      ctx = ac; bassNode = null;
      bus = ac.createGain(); bus.gain.value = cfg.gain ?? 1;
      bus.connect(dest);
    };

    function playBass(when, hz) {
      const B = cfg.bass;
      if (bassNode) { try {   // 単音: 前の音を素早く閉じる
        bassNode.g.gain.cancelScheduledValues(when);
        bassNode.g.gain.setValueAtTime(Math.max(bassNode.g.gain.value, 0.0001), when);
        bassNode.g.gain.exponentialRampToValueAtTime(0.0001, when + 0.06);
        bassNode.oscs.forEach(o => o.stop(when + 0.1));
      } catch (e) {} }
      const s = ctx.createOscillator(); s.type = B.type || 'sawtooth'; s.frequency.value = hz;
      const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = hz;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = B.cut ?? 320; lp.Q.value = B.q ?? 5;
      const g = ctx.createGain();
      const a = 0.006, len = six() * 2 * (B.len ?? 1.4);
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(B.gain ?? 0.34, when + a);
      g.gain.exponentialRampToValueAtTime(0.0001, when + a + len);
      s.connect(lp); sub.connect(lp); lp.connect(g); g.connect(bus);
      [s, sub].forEach(o => { o.start(when); o.stop(when + len + 0.2); });
      bassNode = { g, oscs: [s, sub] };
    }

    function playChord(when) {
      const C = cfg.chord, BAR = six() * 16;
      for (const f of C.freqs) {
        const s = ctx.createOscillator(); s.type = C.type || 'triangle'; s.frequency.value = f;
        s.detune.value = (Math.random() - 0.5) * 8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(C.peak, when + BAR * 0.6);
        g.gain.linearRampToValueAtTime(C.peak * 0.4, when + BAR * 1.4);
        g.gain.exponentialRampToValueAtTime(0.0001, when + BAR * 2);
        let tail = g;
        if (C.cut) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = C.cut; g.connect(lp); tail = lp; }
        s.connect(g); tail.connect(bus);
        s.start(when); s.stop(when + BAR * 2 + 0.1);
      }
    }

    function step(ac, dest, step16, when) {
      const s16 = ((step16 % 16) + 16) % 16;
      if (s16 === 0) bar++;
      if (!ac || bar < 0) return;
      wire(ac, dest);
      const s = (bar % 2) * 16 + s16;
      if (s === 0 && cfg.chord) playChord(when);
      const B = cfg.bass;
      if (B && !(B.rest && B.rest())) {
        const v = B.line[s];
        if (v >= 0) playBass(when, B.notes[v]);
      }
    }

    // 16分のスケジューラを持たないページ用の時計。拍の起点（start）から数えて、先読みで並べる
    let timer = null, runCtx = null, next = 0, n = 0;
    function run(getCtx, getDest, getStart) {
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        const ac = getCtx(), t0 = getStart();
        if (!ac || t0 == null) return;
        if (ac !== runCtx) {   // 背面から戻って Context が作り直されたら、今の位置から数え直す
          runCtx = ac; bar = -1;
          n = Math.max(0, Math.ceil((ac.currentTime - t0) / six()));
          n = Math.ceil(n / 32) * 32;   // 2小節の頭から入る
          next = t0 + n * six();
        }
        while (next < ac.currentTime + 0.12) {
          step(ac, getDest(), n, next);
          n++; next += six();
        }
      }, 25);
    }
    return { step, run };
  }
  return { create };
})();
