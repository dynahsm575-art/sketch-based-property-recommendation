import { useEffect, useRef } from 'react';

/**
 * Soft ambient pad generated procedurally with Web Audio API.
 * No external assets, no autoplay (only starts when enabled=true via user click).
 * Cleans up on unmount → stops automatically when 3D view is exited.
 */
export function useAmbientSound(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const nodesRef = useRef<{ master: GainNode; oscs: OscillatorNode[] } | null>(null);

  useEffect(() => {
    if (!enabled) {
      stop();
      return;
    }
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx: AudioContext = ctxRef.current ?? new Ctx();
      ctxRef.current = ctx;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 800;
      filter.Q.value = 0.7;
      filter.connect(master);

      // Soft warm pad (root + fifth + octave)
      const freqs = [110, 164.81, 220];
      const oscs: OscillatorNode[] = freqs.map((f) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0.33;
        o.connect(g);
        g.connect(filter);
        // gentle detune drift
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.07 + Math.random() * 0.05;
        lfoGain.gain.value = 1.5;
        lfo.connect(lfoGain);
        lfoGain.connect(o.detune);
        lfo.start();
        o.start();
        return o;
      });

      // Fade in to 0.2
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(0, now);
      master.gain.linearRampToValueAtTime(0.2, now + 1.5);

      nodesRef.current = { master, oscs };
    } catch (err) {
      console.warn('[ambient] failed to start', err);
    }

    function stop() {
      const ctx = ctxRef.current;
      const n = nodesRef.current;
      if (!ctx || !n) return;
      try {
        const now = ctx.currentTime;
        n.master.gain.cancelScheduledValues(now);
        n.master.gain.setValueAtTime(n.master.gain.value, now);
        n.master.gain.linearRampToValueAtTime(0, now + 0.4);
        setTimeout(() => {
          try {
            n.oscs.forEach((o) => o.stop());
            n.master.disconnect();
          } catch { /* */ }
        }, 500);
      } catch { /* */ }
      nodesRef.current = null;
    }

    return () => stop();
  }, [enabled]);

  // Final cleanup on unmount: close audio context
  useEffect(() => {
    return () => {
      const ctx = ctxRef.current;
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
      ctxRef.current = null;
    };
  }, []);
}
