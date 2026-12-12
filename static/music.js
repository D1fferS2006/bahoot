// "Jingle Bells" (public domain, 1857) synthesized with the Web Audio API.
// No audio files needed. Plays on the host screen only.

const Music = (() => {
  const BEAT = 0.36; // seconds per beat

  const NOTE = { C3: 130.81, D3: 146.83, F3: 174.61, G3: 196.0,
                 C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0 };

  // [note, beats] - the chorus, 64 beats long
  const verse = [["E4",1],["E4",1],["E4",2], ["E4",1],["E4",1],["E4",2],
                 ["E4",1],["G4",1],["C4",1.5],["D4",0.5], ["E4",4]];
  const MELODY = [
    ...verse,
    ["F4",1],["F4",1],["F4",1.5],["F4",0.5], ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
    ["E4",1],["D4",1],["D4",1],["E4",1], ["D4",2],["G4",2],
    ...verse,
    ["F4",1],["F4",1],["F4",1.5],["F4",0.5], ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
    ["G4",1],["G4",1],["F4",1],["D4",1], ["C4",4],
  ];
  // one bass root per 4-beat bar
  const BASS = ["C3","C3","C3","C3", "F3","C3","D3","G3", "C3","C3","C3","C3", "F3","C3","G3","C3"];
  const LOOP = 64 * BEAT;

  let ctx = null, master = null, timer = null, playing = false;

  function tone(freq, start, dur, type, vol) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur * 0.95);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + dur);
  }

  function bells(start) {
    // a short burst of high-passed noise sounds like a sleigh bell shake
    const len = 0.08;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const gain = ctx.createGain();
    gain.gain.value = 0.25;
    src.connect(hp).connect(gain).connect(master);
    src.start(start);
  }

  function scheduleLoop(t0) {
    let t = t0;
    for (const [n, beats] of MELODY) {
      tone(NOTE[n], t, beats * BEAT, "triangle", 0.35);
      t += beats * BEAT;
    }
    BASS.forEach((n, bar) => {
      const barStart = t0 + bar * 4 * BEAT;
      tone(NOTE[n], barStart, 2 * BEAT, "sine", 0.3);
      tone(NOTE[n] * 1.5, barStart + 2 * BEAT, 2 * BEAT, "sine", 0.2);
    });
    for (let b = 0; b < 64; b++) bells(t0 + b * BEAT);
    timer = setTimeout(() => playing && scheduleLoop(t0 + LOOP), (LOOP - 1) * 1000);
  }

  return {
    get playing() { return playing; },
    start() {
      if (playing) return;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.15;
      master.connect(ctx.destination);
      playing = true;
      scheduleLoop(ctx.currentTime + 0.1);
    },
    stop() {
      playing = false;
      clearTimeout(timer);
      if (ctx) ctx.close();
      ctx = null;
    },
  };
})();
