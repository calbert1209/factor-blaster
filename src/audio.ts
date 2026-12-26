export interface GameAudio {
  unlock(): void;
  playTap(): void;
  playHit(): void;
  playMiss(): void;
  playShieldBreak(): void;
  playWaveUp(): void;
  vibrateHit(): void;
  vibrateMiss(): void;
  vibrateShieldBreak(): void;
}

function getAudioContextConstructor(): (new () => AudioContext) | null {
  try {
    if (typeof window === 'undefined') return null;
    const w = window as unknown as {
      AudioContext?: new () => AudioContext;
      webkitAudioContext?: new () => AudioContext;
    };
    return w.AudioContext ?? w.webkitAudioContext ?? null;
  } catch {
    return null;
  }
}

export function createAudio(isMuted: () => boolean): GameAudio {
  let ctx: AudioContext | null = null;

  function ensureContext(): AudioContext | null {
    if (isMuted()) return null;
    try {
      if (!ctx) {
        const Ctor = getAudioContextConstructor();
        if (!Ctor) return null;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock(): void {
    try {
      if (!ctx) {
        const Ctor = getAudioContextConstructor();
        if (!Ctor) return;
        ctx = new Ctor();
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Audio unavailable — degrade silently.
    }
  }

  function playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    peakGain: number,
    delaySec = 0,
  ): void {
    const context = ensureContext();
    if (!context) return;
    try {
      const now = context.currentTime + delaySec;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + durationSec);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(Math.min(peakGain, 0.18), now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(context.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Swallow audio errors so gameplay never breaks.
    }
  }

  function vibrate(pattern: number | number[]): void {
    try {
      if (!isMuted() && typeof navigator !== 'undefined') {
        navigator.vibrate?.(pattern);
      }
    } catch {
      // Unsupported or blocked vibration API.
    }
  }

  return {
    unlock,
    playTap() {
      playTone('triangle', 520, 620, 0.045, 0.07);
    },
    playHit() {
      // Retro pew + crisp pop
      playTone('square', 920, 260, 0.12, 0.08);
      playTone('triangle', 220, 75, 0.16, 0.13, 0.03);
    },
    playMiss() {
      playTone('sawtooth', 190, 120, 0.15, 0.06);
    },
    playShieldBreak() {
      playTone('sawtooth', 180, 48, 0.28, 0.15);
      playTone('square', 110, 40, 0.22, 0.09, 0.04);
    },
    playWaveUp() {
      playTone('triangle', 440, 554, 0.09, 0.09, 0);
      playTone('triangle', 554, 659, 0.09, 0.09, 0.08);
      playTone('triangle', 659, 880, 0.14, 0.1, 0.16);
    },
    vibrateHit() {
      vibrate(15);
    },
    vibrateMiss() {
      vibrate([25, 40, 25]);
    },
    vibrateShieldBreak() {
      vibrate(60);
    },
  };
}
