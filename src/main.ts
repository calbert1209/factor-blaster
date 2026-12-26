import './styles.css';
import { createAudio } from './audio';
import { buildRunSummary, createRunState, stepRun, submitFactorPair } from './engine';
import { CanvasRenderer } from './renderer';
import {
  deleteProfile,
  getActiveProfile,
  loadState,
  saveState,
  updateHighScore,
  upsertProfile,
} from './storage';
import { createUI } from './ui';
import type { AvatarId, KidProfile, PersistedStateV1, RunState, ScreenState, TierId } from './types';

function replaceActiveProfile(state: PersistedStateV1, updated: KidProfile): PersistedStateV1 {
  return {
    ...state,
    profiles: state.profiles.map((p) => (p.id === updated.id ? updated : p)),
  };
}

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;

  let persisted = loadState();
  let screen: ScreenState = 'menu';
  let run: RunState | null = null;
  let rafId: number | null = null;
  let lastFrameMs: number | null = null;

  const audio = createAudio(() => persisted.muted);

  let renderer: CanvasRenderer | null = null;

  function persist(): void {
    saveState(persisted);
  }

  function stopLoop(): void {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameMs = null;
  }

  function pauseRun(): void {
    if (screen !== 'playing' || !run) return;
    screen = 'paused';
    stopLoop();
    run = { ...run, screenShakeMs: 0 };
    renderer?.render(run);
    ui.openPauseDialog();
  }

  function resumeRun(): void {
    if (screen !== 'paused' || !run) return;
    screen = 'playing';
    ui.closePauseDialog();
    lastFrameMs = null;
    startLoop();
  }

  function finishRun(): void {
    if (!run) return;
    stopLoop();
    ui.closePauseDialog();
    const active = getActiveProfile(persisted);
    const previousHighScore = active.highScores[run.tier];
    const updatedProfile = updateHighScore(active, run.tier, run.score);
    persisted = replaceActiveProfile(persisted, updatedProfile);
    persist();

    const summary = buildRunSummary(run, previousHighScore);
    screen = 'summary';
    ui.setScreen('summary');
    ui.renderSummary(summary);
  }

  function startRun(): void {
    audio.unlock();
    stopLoop();
    ui.closePauseDialog();
    run = createRunState(persisted.selectedTier);
    screen = 'playing';
    ui.setScreen('playing');
    ui.setPadTier(run.tier);
    ui.renderSelectedFactors(run.selectedFactors);
    ui.renderHud(persisted, run);
    // Measure canvas once play screen is visible
    renderer?.resize();
    renderer?.render(run);
    startLoop();
  }

  function quitToMenu(): void {
    stopLoop();
    ui.closePauseDialog();
    if (run) {
      persist();
    }
    run = null;
    screen = 'menu';
    ui.setScreen('menu');
    ui.renderMenu(persisted);
  }

  function tick(nowMs: number): void {
    if (screen !== 'playing' || !run) {
      rafId = null;
      return;
    }

    const rawDt = lastFrameMs === null ? 16.6 : nowMs - lastFrameMs;
    lastFrameMs = nowMs;

    const active = getActiveProfile(persisted);
    const result = stepRun(run, active, rawDt);
    run = result.state;
    if (result.profile !== active) {
      persisted = replaceActiveProfile(persisted, result.profile);
    }

    if (result.shieldImpacts > 0) {
      audio.playShieldBreak();
      audio.vibrateShieldBreak();
      persist();
    }

    renderer?.render(run);
    ui.renderHud(persisted, run);

    if (result.gameOver) {
      finishRun();
      return;
    }

    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop(): void {
    if (rafId !== null) return;
    lastFrameMs = null;
    rafId = window.requestAnimationFrame(tick);
  }

  const ui = createUI(root, {
    onUserGesture() {
      audio.unlock();
    },
    onSelectProfile(profileId: string) {
      if (persisted.profiles.some((p) => p.id === profileId)) {
        persisted = { ...persisted, activeProfileId: profileId };
        persist();
        ui.renderMenu(persisted);
      }
    },
    onCreateProfile(name: string, avatar: AvatarId) {
      const next = upsertProfile(persisted, { name, avatar });
      if (!next) return;
      persisted = next;
      persist();
      ui.renderMenu(persisted);
    },
    onDeleteProfile(profileId: string) {
      const next = deleteProfile(persisted, profileId);
      if (next === persisted) return;
      persisted = next;
      persist();
      ui.renderMenu(persisted);
    },
    onSelectTier(tier: TierId) {
      persisted = { ...persisted, selectedTier: tier };
      persist();
      ui.renderMenu(persisted);
    },
    onToggleMute() {
      persisted = { ...persisted, muted: !persisted.muted };
      persist();
      ui.renderMenu(persisted);
      if (run) {
        ui.renderHud(persisted, run);
      }
      if (!persisted.muted) {
        audio.unlock();
        audio.playTap();
      }
    },
    onStartRun: startRun,
    onFactorTap(factor: number) {
      if (screen !== 'playing' || !run) return;
      audio.unlock();

      if (run.selectedFactors.length === 0) {
        run = { ...run, selectedFactors: [factor] };
        ui.renderSelectedFactors(run.selectedFactors);
        audio.playTap();
        return;
      }

      const first = run.selectedFactors[0];
      const active = getActiveProfile(persisted);
      const layout = renderer?.getLayout() ?? { width: 360, height: 420 };
      const res = submitFactorPair(run, active, first, factor, layout);
      run = res.state;
      if (res.profile !== active) {
        persisted = replaceActiveProfile(persisted, res.profile);
      }
      ui.renderSelectedFactors(run.selectedFactors);
      ui.renderHud(persisted, run);

      if (res.outcome === 'hit') {
        audio.playHit();
        audio.vibrateHit();
        if (res.waveIncreased) {
          audio.playWaveUp();
        }
        persist();
      } else if (res.outcome === 'miss') {
        audio.playMiss();
        audio.vibrateMiss();
        ui.triggerSlotShake();
      }

      renderer?.render(run);
    },
    onClearTap() {
      if (screen !== 'playing' || !run) return;
      audio.unlock();
      if (run.selectedFactors.length > 0) {
        run = { ...run, selectedFactors: [] };
        ui.renderSelectedFactors(run.selectedFactors);
        audio.playTap();
      }
    },
    onPauseToggle() {
      if (screen === 'playing') {
        pauseRun();
      } else if (screen === 'paused') {
        resumeRun();
      }
    },
    onResume: resumeRun,
    onQuitToMenu: quitToMenu,
  });

  renderer = new CanvasRenderer(ui.canvas);

  // Initial menu state
  ui.setScreen('menu');
  ui.renderMenu(persisted);

  // Auto-pause on tab hidden or window blur (never auto-resume)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'playing') {
      pauseRun();
    }
  });
  window.addEventListener('blur', () => {
    if (screen === 'playing') {
      pauseRun();
    }
  });

  // Optional desktop keyboard shortcut: Escape pauses during active play
  // (When paused, the native <dialog> handles Escape to close & resume.)
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && screen === 'playing' && !ui.isPauseDialogOpen()) {
      pauseRun();
    }
  });

  // Register Service Worker in production builds (silent on failure)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Offline precaching unavailable — continue without error.
      });
    });
  }
}

bootstrap();
