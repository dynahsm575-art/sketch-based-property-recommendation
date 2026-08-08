import { useRef, useCallback } from 'react';

/**
 * Generates door interaction sounds using Web Audio API.
 * No external files needed — purely procedural synthesis.
 */
export function useDoorSound() {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastPlayedRef = useRef<number>(0);

  const getAudioContext = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    return audioCtxRef.current;
  }, []);

  /** Short metallic click when door starts opening */
  const playDoorClick = useCallback(() => {
    // Debounce: don't play more than once per 2 seconds
    const now = Date.now();
    if (now - lastPlayedRef.current < 2000) return;
    lastPlayedRef.current = now;

    try {
      const ctx = getAudioContext();
      const t = ctx.currentTime;

      // Click sound: short noise burst with bandpass filter
      const bufferSize = ctx.sampleRate * 0.08; // 80ms
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        // Decaying noise
        const envelope = Math.exp(-i / (ctx.sampleRate * 0.015));
        data[i] = (Math.random() * 2 - 1) * envelope;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      // Bandpass filter for metallic click
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 3200;
      filter.Q.value = 2.5;

      // Low volume
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      source.start(t);
      source.stop(t + 0.1);
    } catch {
      // Audio not supported or blocked — fail silently
    }
  }, [getAudioContext]);

  /** Subtle creak when door is fully opening */
  const playDoorCreak = useCallback(() => {
    try {
      const ctx = getAudioContext();
      const t = ctx.currentTime;

      // Low frequency oscillator for creak
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, t);
      osc.frequency.linearRampToValueAtTime(120, t + 0.3);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.04, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.35);
    } catch {
      // Fail silently
    }
  }, [getAudioContext]);

  return { playDoorClick, playDoorCreak };
}
