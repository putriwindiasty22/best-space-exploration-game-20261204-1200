// Sound, synthesized live with WebAudio — no audio files, nothing to fetch. A soft thrust hum
// while the engine burns, a blip on a scan, and a little arpeggio when a world is charted.
export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let humGain = null;
  let muted = false;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
      hum = context.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.value = 52;
      humGain = context.createGain();
      humGain.gain.value = 0;
      hum.connect(humGain);
      humGain.connect(master);
      hum.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, seconds, type, volume, when = 0) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    setThrust(on) {
      if (!context || muted) return;
      humGain.gain.setTargetAtTime(on ? 0.05 : 0, context.currentTime, 0.08);
    },
    blip() { tone(880, 0.09, 'sine', 0.25); },
    warn() { tone(220, 0.16, 'square', 0.18); tone(220, 0.16, 'square', 0.18, 0.22); },
    dock() { tone(392, 0.12, 'sine', 0.2); tone(523, 0.16, 'sine', 0.2, 0.1); },
    hit() { tone(110, 0.25, 'square', 0.3); tone(70, 0.3, 'sawtooth', 0.2, 0.02); },
    discovery() {
      tone(523, 0.14, 'sine', 0.28);
      tone(659, 0.14, 'sine', 0.28, 0.09);
      tone(784, 0.22, 'sine', 0.28, 0.18);
      tone(1046, 0.3, 'sine', 0.22, 0.27);
    },
    win() {
      [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.35, 'sine', 0.25, i * 0.12));
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
  };
}
