// Procedural offline WebAudio acoustics: Ailsa granite clacks, pebbled-ice rumble, and broom bristle strokes.

export function createGraniteAudio() {
  return { ctx: null, muted: false, rumbleGain: null, rumbleFilter: null, lastBrushAt: 0 };
}

export function unlockGraniteAudio(audio) {
  ensureContext(audio);
}

export function toggleGraniteMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted && audio.rumbleGain && audio.ctx) audio.rumbleGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
  return audio.muted;
}

export function playGraniteCollisionClack(audio, impactSpeed = 1.6) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime, amp = Math.max(0.16, Math.min(1, impactSpeed / 2.8));
  const decays = [0.11, 0.075, 0.046, 0.026];
  [620, 1410, 2320, 3180].forEach((freq, idx) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * (0.985 + Math.random() * 0.03), now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + decays[idx]);
    gain.gain.setValueAtTime((0.16 / (idx + 1)) * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + decays[idx]);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + decays[idx] + 0.01);
  });
}

export function playBroomBrushStroke(audio, intensity = 0.85) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted || ctx.currentTime - audio.lastBrushAt < 0.13) return;
  const now = ctx.currentTime, dur = 0.085;
  audio.lastBrushAt = now;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);

  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.frequency.setValueAtTime(1780 + Math.random() * 420, now); bp.Q.value = 2.0;
  gain.gain.setValueAtTime(Math.min(0.09, 0.035 + intensity * 0.05), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(bp); bp.connect(gain); gain.connect(ctx.destination);
  src.start(now);
}

export function modulatePebbleGlideRumble(audio, stoneSpeed, sweepFilm = 0) {
  if (!audio.ctx || !audio.rumbleGain || !audio.rumbleFilter) return;
  const now = audio.ctx.currentTime;
  if (audio.muted || stoneSpeed < 0.03) { audio.rumbleGain.gain.setTargetAtTime(0, now, 0.05); return; }
  const norm = Math.min(1, stoneSpeed / 3.2);
  audio.rumbleGain.gain.setTargetAtTime(Math.min(0.17, 0.024 + norm * 0.12 + sweepFilm * 0.03), now, 0.05);
  audio.rumbleFilter.frequency.setTargetAtTime(96 + norm * 164 + sweepFilm * 52, now, 0.06);
}

export function playSkipBroomTap(audio) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  [0, 0.085].forEach((dt, i) => {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(i === 0 ? 305 : 360, now + dt);
    osc.frequency.exponentialRampToValueAtTime(120, now + dt + 0.045);
    g.gain.setValueAtTime(0.07, now + dt);
    g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.05);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(now + dt); osc.stop(now + dt + 0.055);
  });
}

export function playEndBellChime(audio, points = 1) {
  const ctx = ensureContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  (points > 0 ? [523.25, 659.25, 783.99] : [440, 392]).forEach((freq, idx) => {
    const t = now + idx * 0.09, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.45);
  });
}

function ensureContext(audio) {
  if (audio.muted) return null;
  if (!audio.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx(), len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    audio.ctx = ctx;
    let brown = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      brown = (brown + 0.045 * w) / 1.045;
      ch[i] = brown * 2.6 + w * 0.05;
    }
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true; filter.type = 'bandpass'; filter.frequency.value = 140; filter.Q.value = 1.4; gain.gain.value = 0;
    src.connect(filter); filter.connect(gain); gain.connect(ctx.destination); src.start();
    audio.rumbleFilter = filter; audio.rumbleGain = gain;
  }
  if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
  return audio.ctx;
}
