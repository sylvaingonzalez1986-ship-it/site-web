"use client";

import { useCallback, useEffect, useRef, useState } from 'react';

const preference = 'kq-quiz-show-audio';

const cues = {
  arrival: { notes: [261.63, 329.63, 392, 523.25], spacing: .085, hold: .26, gain: .035, wave: 'triangle' },
  lock: { notes: [329.63, 440], spacing: .075, hold: .16, gain: .035, wave: 'sine' },
  submit: { notes: [261.63, 196], spacing: .06, hold: .15, gain: .025, wave: 'triangle' },
  gain: { notes: [392, 493.88, 587.33], spacing: .07, hold: .27, gain: .035, wave: 'sine' },
  qualify: { notes: [261.63, 329.63, 392, 523.25, 659.25], spacing: .085, hold: .34, gain: .039, wave: 'triangle' },
  finale: { notes: [392, 329.63, 261.63], spacing: .12, hold: .34, gain: .032, wave: 'triangle' },
} as const;

type Cue = keyof typeof cues;

function readPreference() {
  try { return localStorage.getItem(preference) === 'on'; } catch { return false; }
}

/** Overlapping handclaps recorded into a short mono buffer for the studio audience. */
function playAudience(context: AudioContext, mixer: GainNode) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * .76), rate);
  const samples = buffer.getChannelData(0);
  for (const onset of [.02, .06, .13, .21, .24, .33, .42, .51, .58]) {
    const start = Math.floor(onset * rate);
    for (let offset = 0; offset < rate * .12; offset++) {
      const t = offset / rate;
      samples[start + offset] += (Math.random() * 2 - 1) * Math.exp(-t * 52) * .08;
    }
  }
  const applause = context.createBufferSource();
  const filter = context.createBiquadFilter();
  applause.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = 1150;
  filter.Q.value = .65;
  applause.connect(filter).connect(mixer);
  applause.onended = () => { applause.disconnect(); filter.disconnect(); };
  applause.start();
}

/** Short original stings. Opt in once and unlock playback from a player gesture. */
export function useKqQuizShowAudio() {
  const [sound, setSound] = useState(readPreference);
  const audio = useRef<AudioContext | null>(null);
  const bus = useRef<GainNode | null>(null);

  const arm = useCallback(() => {
    try {
      if (!audio.current) {
        audio.current = new AudioContext();
        bus.current = audio.current.createGain();
        bus.current.connect(audio.current.destination);
      }
      bus.current?.gain.setValueAtTime(1, audio.current.currentTime);
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => {});
    } catch { /* Playback is optional and every cue has a visual counterpart. */ }
  }, []);

  const play = useCallback((cue: Cue) => {
    const context = audio.current;
    const mixer = bus.current;
    if (!context || !mixer || context.state === 'closed' || document.hidden) return;
    if (cue === 'arrival' || cue === 'qualify') playAudience(context, mixer);
    const { notes, spacing, hold, gain, wave } = cues[cue];
    notes.forEach((frequency, index) => {
      const note = context.createOscillator();
      const envelope = context.createGain();
      const at = context.currentTime + .012 + index * spacing;
      note.type = wave;
      note.frequency.value = frequency;
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(gain, at + .014);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + hold);
      note.connect(envelope).connect(mixer);
      note.onended = () => { note.disconnect(); envelope.disconnect(); };
      note.start(at);
      note.stop(at + hold);
    });
  }, []);

  useEffect(() => () => {
    const context = audio.current;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
    audio.current = null;
    bus.current = null;
  }, []);

  const toggle = () => {
    const next = !sound;
    setSound(next);
    try { localStorage.setItem(preference, next ? 'on' : 'off'); } catch { /* In-memory preference is enough. */ }
    if (next) { arm(); play('lock'); }
    else if (audio.current) bus.current?.gain.setValueAtTime(0, audio.current.currentTime);
  };

  return { sound, play, toggle, arm };
}
