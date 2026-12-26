export function createCrtAudio({ bootDuration, typingDelay, charDelay, keyCount, revealAt, drawDuration }) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const active = new Set();
  let context;
  let master;
  let noiseBuffer;
  let enabled = false;
  let enableRequest = 0;

  function stop() {
    for (const source of active) source.stop();
    active.clear();
  }

  async function setEnabled(value, { automatic = false } = {}) {
    const request = ++enableRequest;
    if (value) {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = 0;
        master.connect(context.destination);
      }
      if (context.state !== 'running') {
        const resume = context.resume();
        if (automatic) {
          // Some browsers leave resume pending until the next user gesture.
          await Promise.race([resume, new Promise(resolve => setTimeout(resolve, 250))]);
        } else {
          await resume;
        }
      }
    } else {
      stop();
    }
    if (request !== enableRequest) return enabled;
    enabled = value && context?.state === 'running';
    if (master) master.gain.setTargetAtTime(enabled ? .46 : 0, context.currentTime, .012);
    return enabled;
  }

  function playVoice(source, output, at, duration, level, attack, body = 0) {
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.exponentialRampToValueAtTime(level, at + attack);
    if (body) envelope.gain.exponentialRampToValueAtTime(level * body, at + duration * .36);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
    output.connect(envelope).connect(master);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
      if (source !== output) output.disconnect();
      envelope.disconnect();
    };
    source.start(at);
    source.stop(at + duration + .01);
  }

  function tone(at, frequency, duration, level, { type = 'triangle', end = frequency, attack = .006, body = 0 } = {}) {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (end !== frequency) oscillator.frequency.exponentialRampToValueAtTime(end, at + duration);
    playVoice(oscillator, oscillator, at, duration, level, attack, body);
  }

  function noise(at, duration, level, frequency, q) {
    if (!noiseBuffer) {
      noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * .25), context.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter);
    playVoice(source, filter, at, duration, level, .004);
  }

  function start() {
    if (!enabled || context.state !== 'running' || document.hidden) return;
    stop();
    const startAt = context.currentTime + .025;
    const sec = milliseconds => startAt + milliseconds / 1000;

    // Relay click, rising CRT hum and a synthesized startup chord.
    noise(sec(110), .055, .52, 760, 1.15);
    tone(sec(170), 88, .52, .1, { end: 113, attack: .035, body: .52 });
    const chord = [[130.81, .25], [196, .11], [261.63, .18], [329.63, .14], [392, .105], [523.25, .065]];
    for (const [index, [frequency, level]] of chord.entries()) {
      tone(sec(320 + index * 4), frequency, 1.78 - index * .09, level, {
        type: index % 2 ? 'sine' : 'triangle',
        attack: .025,
        body: .40,
      });
      tone(sec(455 + index * 9), frequency * 1.002, 1.68, level * .21, {
        type: 'sine',
        attack: .065,
        body: .50,
      });
    }

    // The boot disk drops into the drive.
    noise(sec(1215), .07, .6, 420, 1.1);
    tone(sec(1225), 150, .09, .16, { end: 62 });

    // The disk motor bed and staggered head seeks sit under the progress bar.
    for (const [index, at] of [1390, 1460, 1565, 1810, 1920, 1980, 2280, 2360, 2660, 2735].entries()) {
      noise(sec(at), .085, .23, 480 + (index % 3) * 140, 2.6);
      tone(sec(at), 195 + (index % 4) * 24, .075, .045, { end: 85 });
    }
    tone(sec(1400), 112, 1.42, .055, { end: 104, attack: .075, body: .64 });

    // Each typed character has an attack, a lower key body and a release tick.
    const keyAt = index => sec(bootDuration + typingDelay + (index + 1) * charDelay);
    for (let index = 0; index < keyCount; index++) {
      const at = keyAt(index);
      noise(at, .034, .83, 1770 + (index % 3) * 220, .78);
      tone(at, 267 - (index % 3) * 17, .048, .17, { end: 112, attack: .004 });
      noise(at + .039, .026, .34, 2340 - (index % 3) * 180, 1);
    }
    const enter = sec(bootDuration + revealAt - 145);
    noise(enter, .08, .77, 880, .8);
    tone(enter, 184, .08, .19, { end: 79 });
    // Loading the portrait sounds like a disk head reading several short tracks.
    const portraitAt = fraction => sec(bootDuration + revealAt + drawDuration * fraction);
    tone(portraitAt(0), 102, drawDuration / 1000 * .93, .104, {
      end: 110, attack: .05, body: .65,
    });
    const reads = [.04, .085, .14, .245, .29, .38, .49, .535, .64, .735, .79, .88];
    for (const [index, fraction] of reads.entries()) {
      const at = portraitAt(fraction);
      const emphasis = index % 3 === 0 ? 1 : .68;
      noise(at, .054, .37 * emphasis, 610 + (index % 4) * 135, 1.25);
      tone(at, 176 + (index % 3) * 28, .057, .095 * emphasis, { end: 76 });
    }
    noise(portraitAt(.94), .053, .29, 560, 1.45);
  }

  // One key typed by the visitor.
  function key(enter) {
    if (!enabled || context.state !== 'running') return;
    const at = context.currentTime + .005;
    // Attack, lower body and release tick, like the typing in the intro but closer.
    noise(at, enter ? .085 : .04, 1.7, enter ? 880 : 1700 + Math.random() * 500, .8);
    tone(at, enter ? 184 : 235 + Math.random() * 30, enter ? .09 : .06, .5, { end: enter ? 79 : 105, attack: .004 });
    noise(at + (enter ? .09 : .055), .028, .7, 2300, 1);
  }

  // Monitor switch: relay click, then the tube whine rising or dying away.
  function power(on) {
    if (!enabled || context.state !== 'running') return;
    const at = context.currentTime + .005;
    noise(at, .05, 1.6, on ? 820 : 620, 1.1);
    tone(at + .02, on ? 90 : 1900, on ? .5 : .38, on ? .2 : .08, { end: on ? 118 : 60, type: on ? 'triangle' : 'sine', attack: .02, body: .5 });
  }

  // Single mouse button.
  // One notch of the contrast and brightness wheels.
  function notch() {
    if (!enabled || context.state !== 'running') return;
    noise(context.currentTime + .002, .018, .22, 2600, 2.2);
  }

  function click() {
    if (!enabled || context.state !== 'running') return;
    const at = context.currentTime + .005;
    noise(at, .024, 1.5, 2500, 1.2);
    noise(at + .07, .02, .9, 3100, 1.2);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });

  return { supported: Boolean(AudioContext), get running() { return enabled && context.state === 'running'; }, setEnabled, start, stop, key, power, click, notch };
}
