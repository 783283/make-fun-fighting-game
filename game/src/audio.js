// Sound effects, synthesized with WebAudio: no audio files. A hit is a filtered noise
// burst under a low sine thump; a block is a short metallic click; a special is a rising
// zap; the round bell is two sine dings; the KO is a low boom. Created lazily on the first
// user gesture, so the page never needs audio permission up front.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, t);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + duration);
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function noise(duration, filterFrequency, gainValue, slideTo) {
    if (!ensure() || muted) return;
    const t = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFrequency, t);
    if (slideTo !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t);
  }

  return {
    unlock() {
      resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    hit(light) {
      noise(light ? 0.09 : 0.16, light ? 1400 : 700, light ? 0.5 : 0.8);
      tone(light ? 180 : 110, 0.12, 'sine', 0.7, 60);
    },
    block() {
      tone(2400, 0.06, 'square', 0.18, 1800);
      noise(0.05, 3200, 0.25);
    },
    whiff() {
      noise(0.12, 900, 0.16, 300);
    },
    special() {
      tone(220, 0.28, 'sawtooth', 0.3, 880);
      noise(0.25, 1800, 0.25, 400);
    },
    jump() {
      noise(0.08, 600, 0.12, 1400);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.4);
      tone(1320, 0.4, 'sine', 0.25);
    },
    ko() {
      tone(70, 0.7, 'sine', 0.9, 35);
      noise(0.5, 300, 0.7, 80);
    },
  };
}
