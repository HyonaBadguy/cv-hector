export function createCrtAudio(events) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let context;
  let master;
  let enabled = false;

  async function setEnabled(value) {
    if (value) {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      await context.resume();
    }
    enabled = value && context?.state === 'running';
    master?.gain.setTargetAtTime(enabled ? .2 : 0, context.currentTime, .015);
    return enabled;
  }

  function playBetween(previous, elapsed) {
    if (!enabled || context.state !== 'running' || document.hidden || elapsed - previous > 200) return;
    for (const [at, from, to, duration, volume, type] of events) {
      if (at <= previous || at > elapsed) continue;
      const start = context.currentTime;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.type = type;
      tone.frequency.setValueAtTime(from, start);
      tone.frequency.exponentialRampToValueAtTime(to, start + duration);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(volume, start + .006);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
      tone.connect(envelope).connect(master);
      tone.start(start);
      tone.stop(start + duration + .01);
      tone.onended = () => { tone.disconnect(); envelope.disconnect(); };
    }
  }

  return { supported: Boolean(AudioContext), setEnabled, playBetween };
}
