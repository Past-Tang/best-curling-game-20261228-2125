// Offline procedural WebAudio synthesis for Ailsa granite clacks, ice pebble roar, Skip broom taps, and swishes.

export function createGraniteSoundscape() {
  return {
    ctx: null,
    muted: false,
    unlocked: false,
    roarGain: null,
    roarFilter: null,
    lastSwishAt: 0,
  };
}

function ensureAudioContext(audio) {
  if (audio.muted) return null;
  if (!audio.ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    audio.ctx = ctx;

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const channel = noiseBuffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.045 * white) / 1.045;
      channel[i] = brown * 2.6 + white * 0.06;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 140;
    filter.Q.value = 1.4;

    const roarGain = ctx.createGain();
    roarGain.gain.value = 0.0;

    noiseSource.connect(filter);
    filter.connect(roarGain);
    roarGain.connect(ctx.destination);
    noiseSource.start();

    audio.roarFilter = filter;
    audio.roarGain = roarGain;
  }

  if (audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
  audio.unlocked = audio.ctx.state === 'running';
  return audio.ctx;
}

export function unlockGraniteAudio(audio) {
  ensureAudioContext(audio);
}

export function toggleGraniteMute(audio) {
  audio.muted = !audio.muted;
  if (audio.muted && audio.roarGain && audio.ctx) {
    audio.roarGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.03);
  }
  return audio.muted;
}

export function modulateStoneIceRoar(audio, stoneSpeed, sweepThermalFilm = 0) {
  if (!audio.ctx || !audio.roarGain || !audio.roarFilter) return;
  const now = audio.ctx.currentTime;
  if (audio.muted || stoneSpeed < 0.03) {
    audio.roarGain.gain.setTargetAtTime(0, now, 0.06);
    return;
  }
  const norm = Math.min(1, stoneSpeed / 3.2);
  const targetGain = Math.min(0.18, 0.025 + norm * 0.12 + sweepThermalFilm * 0.03);
  const targetFreq = 95 + norm * 165 + sweepThermalFilm * 55;
  audio.roarGain.gain.setTargetAtTime(targetGain, now, 0.05);
  audio.roarFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
}

export function triggerSkipBroomTap(audio) {
  const ctx = ensureAudioContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  [0, 0.09].forEach((offset, idx) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(idx === 0 ? 310 : 365, t);
    osc.frequency.exponentialRampToValueAtTime(125, t + 0.045);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.075, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  });
}

export function triggerBroomScrubSwish(audio, intensity = 0.8) {
  const ctx = ensureAudioContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  if (now - audio.lastSwishAt < 0.13) return;
  audio.lastSwishAt = now;

  const duration = 0.085;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    const env = Math.sin((i / data.length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(1750 + Math.random() * 450, now);
  bp.Q.value = 2.1;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.min(0.09, 0.035 + intensity * 0.05), now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(bp);
  bp.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}

export function triggerGraniteCollisionClack(audio, impactSpeed = 1.5) {
  const ctx = ensureAudioContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const strength = Math.max(0.15, Math.min(1, impactSpeed / 2.8));

  const modalFreqs = [610, 1380, 2290, 3140];
  const modalDecays = [0.11, 0.075, 0.048, 0.028];

  modalFreqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * (0.98 + Math.random() * 0.04), now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + modalDecays[idx]);

    const g = ctx.createGain();
    const peak = (0.16 / (idx + 1)) * strength;
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + modalDecays[idx]);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + modalDecays[idx] + 0.01);
  });
}

export function playEndScoringChime(audio, pointsScored = 1) {
  const ctx = ensureAudioContext(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const notes = pointsScored > 0 ? [523.25, 659.25, 783.99] : [440, 392];

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.09;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(0.08, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, start + 0.42);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.45);
  });
}
