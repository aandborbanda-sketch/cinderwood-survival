// audio.js — every sound in Cinderwood is synthesised with WebAudio: no
// audio files, no network, nothing to download. Callers ask for a named
// sound; this module builds it from oscillators and filtered noise.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  return {
    setMuted(m) { muted = m; },
    unlock() { ensure(); },
    chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
    eat() { tone(320, 0.1, 'sine', 0.15, 240); tone(420, 0.12, 'sine', 0.12, 300); },
    craft() { tone(523, 0.1, 'triangle', 0.16); setTimeout(() => tone(784, 0.14, 'triangle', 0.16), 90); },
    hurt() { tone(220, 0.22, 'sawtooth', 0.2, 90); noise(0.15, 0.2, 500); },
    wolf() { tone(85, 0.7, 'sawtooth', 0.12, 60); tone(120, 0.5, 'square', 0.05, 80); },
    fire() { noise(0.4, 0.05, 2400); },
    dawn() { tone(392, 0.3, 'sine', 0.12, 523); tone(523, 0.4, 'sine', 0.1, 659); },
    click() { tone(880, 0.05, 'square', 0.08); },
  };
}
