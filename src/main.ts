import './styles.css';
import { createAudio } from './audio';
import {
  buildRunSummary,
  createRunState,
  startResumeCountdown,
  stepRun,
  submitFactorPair,
} from './engine';
import { CanvasRenderer } from './renderer';
import {
  deleteProfile,
  getActiveProfile,
  loadState,
  saveState,
  updateCustomRows,
  updateHighScore,
  updateProfileTheme,
  upsertProfile,
} from './storage';
import { createUI } from './ui';
import {
  ALL_TABLE_ROWS,
  type AvatarId,
  type KidProfile,
  type PersistedStateV2,
  type RunState,
  type ScreenState,
  type TableRow,
  type ThemeId,
  type TierId,
} from './types';

function replaceActiveProfile(state: PersistedStateV2, updated: KidProfile): PersistedStateV2 {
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
    run = startResumeCountdown(run);
    ui.renderSelectedFactors(run.selectedFactors);
    screen = 'playing';
    ui.closePauseDialog();
    lastFrameMs = null;
    renderer?.render(run);
    startLoop();
  }

  function finishRun(): void {
    if (!run) return;
    stopLoop();
    ui.closePauseDialog();
    const active = getActiveProfile(persisted);
    const previousHighScore = active.highScores[run.tier];
    if (run.tracksHighScore) {
      const updatedProfile = updateHighScore(active, run.tier, run.score);
      persisted = replaceActiveProfile(persisted, updatedProfile);
    }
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
    const active = getActiveProfile(persisted);
    renderer?.setTheme(active.theme);
    run = createRunState(persisted.selectedTier, active.customRows);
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
        renderer?.setTheme(getActiveProfile(persisted).theme);
        ui.renderMenu(persisted);
      }
    },
    onCreateProfile(name: string, avatar: AvatarId) {
      const next = upsertProfile(persisted, { name, avatar });
      if (!next) return;
      persisted = next;
      persist();
      renderer?.setTheme(getActiveProfile(persisted).theme);
      ui.renderMenu(persisted);
    },
    onUpdateProfile(profileId: string, name: string, avatar: AvatarId) {
      const next = upsertProfile(persisted, { id: profileId, name, avatar });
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
      renderer?.setTheme(getActiveProfile(persisted).theme);
      ui.renderMenu(persisted);
    },
    onSelectTheme(theme: ThemeId) {
      const active = getActiveProfile(persisted);
      const next = updateProfileTheme(persisted, active.id, theme);
      if (next === persisted) return;
      persisted = next;
      persist();
      renderer?.setTheme(theme);
      ui.renderMenu(persisted);
    },
    onSelectTier(tier: TierId) {
      persisted = { ...persisted, selectedTier: tier };
      persist();
      ui.renderMenu(persisted);
    },
    onToggleCustomRow(row: TableRow) {
      const active = getActiveProfile(persisted);
      const hasRow = active.customRows.includes(row);
      if (hasRow && active.customRows.length <= 1) return;
      const nextRows = hasRow
        ? active.customRows.filter((r) => r !== row)
        : [...active.customRows, row];
      persisted = updateCustomRows(persisted, active.id, nextRows);
      persist();
      ui.renderMenu(persisted);
    },
    onSelectAllCustomRows() {
      const active = getActiveProfile(persisted);
      persisted = updateCustomRows(persisted, active.id, ALL_TABLE_ROWS);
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
      if (screen !== 'playing' || !run || run.resumeCountdownMs > 0) return;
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
  renderer.setTheme(getActiveProfile(persisted).theme);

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
