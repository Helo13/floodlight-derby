// Floodlight Derby — all sounds are synthesised with WebAudio: no audio
// files, no network. Whistle (two-tone pea whistle), kick thump (low sine
// burst), crowd cheer (filtered noise swell), post clang, UI click.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (ctx && !noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain, filterFreq, when = 0, sweepTo = null) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + when;
    const src = c.createBufferSource();
    src.buffer = noiseBuf; src.loop = true;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.setValueAtTime(filterFreq, t0);
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt); filt.connect(g); g.connect(c.destination);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    whistle(long = false) {
      if (muted) return;
      // Pea whistle: two close tones beating against each other.
      tone(2350, long ? 0.9 : 0.28, 'square', 0.05);
      tone(2480, long ? 0.9 : 0.28, 'square', 0.04);
      if (long) { tone(2350, 0.7, 'square', 0.05, 1.0); tone(2480, 0.7, 'square', 0.04, 1.0); }
    },
    kick(power = 1) {
      if (muted) return;
      tone(150, 0.12, 'sine', 0.5 * power, 0, 55);
      noise(0.06, 0.12 * power, 900);
    },
    bounce() { if (!muted) tone(220, 0.07, 'sine', 0.12, 0, 110); },
    post() { if (!muted) { tone(1180, 0.35, 'triangle', 0.16); tone(1760, 0.22, 'sine', 0.08); } },
    cheer() {
      if (muted) return;
      noise(2.4, 0.22, 700, 0, 1400);
      noise(1.8, 0.12, 1800, 0.15);
      tone(523, 0.5, 'sine', 0.03, 0.1);
      tone(659, 0.5, 'sine', 0.03, 0.25);
      tone(784, 0.7, 'sine', 0.035, 0.4);
    },
    save() { if (!muted) { noise(0.5, 0.14, 500, 0, 1100); tone(392, 0.18, 'sine', 0.06); } },
    click() { if (!muted) tone(880, 0.06, 'sine', 0.08); },
  };
}
