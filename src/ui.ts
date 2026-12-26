import { MAX_NAME_LENGTH, MAX_PROFILES, getActiveProfile } from './storage';
import {
  AVATAR_IDS,
  TIER_CONFIGS,
  type AvatarId,
  type PersistedStateV1,
  type RunState,
  type RunSummary,
  type ScreenState,
  type TierId,
} from './types';

export const AVATAR_GLYPHS: Record<AvatarId, string> = {
  rocket: '🚀',
  comet: '☄️',
  star: '⭐',
  planet: '🪐',
  bot: '🤖',
  ufo: '🛸',
};

const PAD_LAYOUT: ReadonlyArray<number | 'clear'> = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'clear'];
const TIER_IDS: readonly TierId[] = ['starter', 'core', 'full'];

export interface UICallbacks {
  onSelectProfile(profileId: string): void;
  onCreateProfile(name: string, avatar: AvatarId): void;
  onDeleteProfile(profileId: string): void;
  onSelectTier(tier: TierId): void;
  onToggleMute(): void;
  onStartRun(): void;
  onFactorTap(factor: number): void;
  onClearTap(): void;
  onPauseToggle(): void;
  onResume(): void;
  onQuitToMenu(): void;
  onUserGesture(): void;
}

export interface GameUI {
  canvas: HTMLCanvasElement;
  setScreen(screen: ScreenState): void;
  renderMenu(state: PersistedStateV1): void;
  renderHud(state: PersistedStateV1, run: RunState): void;
  setPadTier(tier: TierId): void;
  renderSelectedFactors(selected: readonly number[]): void;
  triggerSlotShake(): void;
  renderSummary(summary: RunSummary): void;
  openPauseDialog(): void;
  closePauseDialog(): void;
  isPauseDialogOpen(): boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createUI(root: HTMLElement, callbacks: UICallbacks): GameUI {
  root.replaceChildren();

  // First-gesture hook for iOS audio unlock
  root.addEventListener(
    'pointerdown',
    () => {
      callbacks.onUserGesture();
    },
    { passive: true },
  );

  // ---------- MENU SCREEN ----------
  const menuScreen = el('section', 'screen menu-screen');
  const brandHeader = el('header', 'brand-header');
  const brandText = el('div');
  const title = el('h1', 'brand-title', 'Factor Blaster');
  const subtitle = el('p', 'brand-subtitle', 'Multiplication tables 2–12');
  brandText.append(title, subtitle);
  const menuMuteBtn = el('button', 'icon-btn');
  menuMuteBtn.type = 'button';
  menuMuteBtn.setAttribute('aria-label', 'Toggle sound');
  menuMuteBtn.addEventListener('click', () => callbacks.onToggleMute());
  brandHeader.append(brandText, menuMuteBtn);

  // Player profiles panel
  const profilePanel = el('div', 'panel');
  const profileHeading = el('h2', 'panel-heading', 'Player');
  const profileGrid = el('div', 'profile-grid');
  const profileActions = el('div', 'profile-actions');
  const newPlayerToggleBtn = el('button', 'btn-secondary', '+ New Player');
  newPlayerToggleBtn.type = 'button';
  const deleteProfileBtn = el('button', 'btn-secondary btn-danger', 'Delete');
  deleteProfileBtn.type = 'button';
  profileActions.append(newPlayerToggleBtn, deleteProfileBtn);

  const profileForm = el('form', 'profile-form hidden');
  const nameInput = el('input', 'name-input');
  nameInput.type = 'text';
  nameInput.maxLength = MAX_NAME_LENGTH;
  nameInput.placeholder = 'Enter name (max 12)';
  nameInput.setAttribute('aria-label', 'Player name');
  nameInput.autocomplete = 'off';

  let pendingAvatar: AvatarId = 'star';
  const avatarPicker = el('div', 'avatar-picker');
  const avatarButtons = new Map<AvatarId, HTMLButtonElement>();
  for (const avatarId of AVATAR_IDS) {
    const btn = el('button', 'avatar-btn', AVATAR_GLYPHS[avatarId]);
    btn.type = 'button';
    btn.setAttribute('aria-label', `Avatar ${avatarId}`);
    btn.setAttribute('aria-pressed', String(avatarId === pendingAvatar));
    btn.addEventListener('click', () => {
      pendingAvatar = avatarId;
      for (const [id, b] of avatarButtons) {
        b.setAttribute('aria-pressed', String(id === pendingAvatar));
      }
    });
    avatarButtons.set(avatarId, btn);
    avatarPicker.append(btn);
  }

  const formRow = el('div', 'profile-actions');
  const saveProfileBtn = el('button', 'btn-secondary', 'Save Player');
  saveProfileBtn.type = 'submit';
  saveProfileBtn.disabled = true;
  const cancelProfileBtn = el('button', 'btn-secondary', 'Cancel');
  cancelProfileBtn.type = 'button';
  formRow.append(saveProfileBtn, cancelProfileBtn);
  profileForm.append(nameInput, avatarPicker, formRow);

  nameInput.addEventListener('input', () => {
    saveProfileBtn.disabled = nameInput.value.trim().length === 0;
  });

  newPlayerToggleBtn.addEventListener('click', () => {
    profileForm.classList.toggle('hidden');
    if (!profileForm.classList.contains('hidden')) {
      nameInput.value = '';
      saveProfileBtn.disabled = true;
      nameInput.focus();
    }
  });

  cancelProfileBtn.addEventListener('click', () => {
    profileForm.classList.add('hidden');
  });

  profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const trimmed = nameInput.value.trim();
    if (!trimmed) return;
    callbacks.onCreateProfile(trimmed, pendingAvatar);
    nameInput.value = '';
    saveProfileBtn.disabled = true;
    profileForm.classList.add('hidden');
  });

  let activeProfileIdForDelete = '';
  deleteProfileBtn.addEventListener('click', () => {
    if (activeProfileIdForDelete) {
      callbacks.onDeleteProfile(activeProfileIdForDelete);
    }
  });

  profilePanel.append(profileHeading, profileGrid, profileActions, profileForm);

  // Tier panel
  const tierPanel = el('div', 'panel');
  const tierHeading = el('h2', 'panel-heading', 'Tier');
  const tierList = el('div', 'tier-list');
  const tierButtons = new Map<TierId, { btn: HTMLButtonElement; bestSpan: HTMLSpanElement }>();
  for (const tierId of TIER_IDS) {
    const cfg = TIER_CONFIGS[tierId];
    const btn = el('button', 'tier-btn');
    btn.type = 'button';
    const labelEl = el('strong', undefined, cfg.label.split(' ')[0]);
    const rangeEl = el('span', undefined, `2–${cfg.maxFactor}`);
    const bestEl = el('span', undefined, 'Best: 0');
    btn.append(labelEl, rangeEl, bestEl);
    btn.addEventListener('click', () => callbacks.onSelectTier(tierId));
    tierButtons.set(tierId, { btn, bestSpan: bestEl });
    tierList.append(btn);
  }
  tierPanel.append(tierHeading, tierList);

  const playBtn = el('button', 'btn-primary', 'Play');
  playBtn.type = 'button';
  playBtn.addEventListener('click', () => callbacks.onStartRun());

  menuScreen.append(brandHeader, profilePanel, tierPanel, playBtn);

  // ---------- PLAY SCREEN ----------
  const playScreen = el('section', 'screen play-screen hidden');
  const hudBar = el('header', 'hud-bar');

  const hudProfile = el('div', 'hud-profile');
  const hudAvatar = el('span');
  const hudName = el('span', 'hud-name');
  hudProfile.append(hudAvatar, hudName);

  const hudStats = el('div', 'hud-stats');
  const hudScore = el('span', 'hud-score', '0');
  const hudMult = el('span', 'multiplier-badge', '×1');
  const hudShields = el('span', 'shields-row');
  hudShields.setAttribute('aria-label', 'Shields remaining');
  hudStats.append(hudScore, hudMult, hudShields);

  const hudControls = el('div', 'hud-controls');
  const playMuteBtn = el('button', 'icon-btn');
  playMuteBtn.type = 'button';
  playMuteBtn.setAttribute('aria-label', 'Toggle sound');
  playMuteBtn.addEventListener('click', () => callbacks.onToggleMute());
  const pauseBtn = el('button', 'icon-btn', '⏸');
  pauseBtn.type = 'button';
  pauseBtn.setAttribute('aria-label', 'Pause game');
  pauseBtn.addEventListener('click', () => callbacks.onPauseToggle());
  hudControls.append(playMuteBtn, pauseBtn);

  hudBar.append(hudProfile, hudStats, hudControls);

  const playfieldWrap = el('div', 'playfield-wrap');
  const canvas = el('canvas', 'playfield-canvas');
  playfieldWrap.append(canvas);

  const inputArea = el('div', 'input-area');
  const factorSlots = el('div', 'factor-slots');
  factorSlots.setAttribute('aria-live', 'polite');
  const slotA = el('span', 'factor-slot', '—');
  const timesSym = el('span', 'factor-times', '×');
  const slotB = el('span', 'factor-slot', '—');
  factorSlots.append(slotA, timesSym, slotB);

  const factorPad = el('div', 'factor-pad');
  const numberKeys = new Map<number, HTMLButtonElement>();
  for (const item of PAD_LAYOUT) {
    if (item === 'clear') {
      const clearBtn = el('button', 'pad-key pad-key-clear', 'Clear');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => callbacks.onClearTap());
      factorPad.append(clearBtn);
    } else {
      const keyBtn = el('button', 'pad-key', String(item));
      keyBtn.type = 'button';
      keyBtn.addEventListener('click', () => {
        if (!keyBtn.disabled) {
          callbacks.onFactorTap(item);
        }
      });
      numberKeys.set(item, keyBtn);
      factorPad.append(keyBtn);
    }
  }

  inputArea.append(factorSlots, factorPad);
  playScreen.append(hudBar, playfieldWrap, inputArea);

  // ---------- SUMMARY SCREEN ----------
  const summaryScreen = el('section', 'screen summary-screen hidden');
  const summaryHero = el('div', 'panel summary-hero');
  const summaryTitle = el('h2', 'panel-heading', 'Run Complete');
  const summaryScore = el('div', 'summary-score', '0');
  const highScoreBadge = el('span', 'high-score-badge hidden', 'New High Score!');
  summaryHero.append(summaryTitle, summaryScore, highScoreBadge);

  const summaryStats = el('div', 'summary-stats');
  const statBlastedVal = el('div', 'stat-value', '0');
  const statStreakVal = el('div', 'stat-value', '0');
  const statWaveVal = el('div', 'stat-value', '1');
  const mkStat = (valEl: HTMLDivElement, label: string) => {
    const card = el('div', 'stat-card');
    card.append(valEl, el('div', 'stat-label', label));
    return card;
  };
  summaryStats.append(
    mkStat(statBlastedVal, 'Blasted'),
    mkStat(statStreakVal, 'Best Streak'),
    mkStat(statWaveVal, 'Wave'),
  );

  const trickyPanel = el('div', 'panel');
  const trickyHeading = el('h2', 'panel-heading', 'Tricky Facts');
  const trickyList = el('ul', 'tricky-list');
  const trickyEmpty = el('p', 'tricky-empty hidden', 'Flawless run — zero shields lost!');
  trickyPanel.append(trickyHeading, trickyList, trickyEmpty);

  const playAgainBtn = el('button', 'btn-primary', 'Play Again');
  playAgainBtn.type = 'button';
  playAgainBtn.addEventListener('click', () => callbacks.onStartRun());
  const summaryMenuBtn = el('button', 'btn-secondary', 'Back to Menu');
  summaryMenuBtn.type = 'button';
  summaryMenuBtn.addEventListener('click', () => callbacks.onQuitToMenu());

  summaryScreen.append(summaryHero, summaryStats, trickyPanel, playAgainBtn, summaryMenuBtn);

  // ---------- NATIVE PAUSE <dialog> ----------
  const pauseDialog = el('dialog', 'pause-dialog');
  pauseDialog.setAttribute('aria-labelledby', 'pause-dialog-title');
  const pauseTitle = el('h1', undefined, 'Paused');
  pauseTitle.id = 'pause-dialog-title';
  const pauseForm = el('form', 'pause-actions');
  pauseForm.method = 'dialog';
  const resumeBtn = el('button', 'btn-primary', 'Resume');
  resumeBtn.value = 'resume';
  resumeBtn.autofocus = true;
  const quitBtn = el('button', 'btn-secondary btn-danger', 'Quit to Menu');
  quitBtn.value = 'quit';
  pauseForm.append(resumeBtn, quitBtn);
  pauseDialog.append(pauseTitle, pauseForm);

  pauseDialog.addEventListener('close', () => {
    const action = pauseDialog.returnValue;
    pauseDialog.returnValue = '';
    if (action === 'quit') {
      callbacks.onQuitToMenu();
    } else {
      // Both 'resume' and '' (Esc / back gesture) resume play.
      callbacks.onResume();
    }
  });

  // Rotate-to-portrait notice
  const rotateNotice = el('div', 'rotate-notice', 'Rotate your device to portrait to play Factor Blaster');

  root.append(menuScreen, playScreen, summaryScreen, pauseDialog, rotateNotice);

  let shakeTimer: number | null = null;

  return {
    canvas,
    setScreen(screen: ScreenState) {
      menuScreen.classList.toggle('hidden', screen !== 'menu');
      playScreen.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused');
      summaryScreen.classList.toggle('hidden', screen !== 'summary');
    },
    renderMenu(state: PersistedStateV1) {
      const muteIcon = state.muted ? '🔇' : '🔊';
      menuMuteBtn.textContent = muteIcon;
      menuMuteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');
      playMuteBtn.textContent = muteIcon;
      playMuteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');

      const active = getActiveProfile(state);
      activeProfileIdForDelete = active.id;

      profileGrid.replaceChildren();
      for (const profile of state.profiles) {
        const chip = el('button', 'profile-chip');
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(profile.id === active.id));
        chip.append(
          el('span', undefined, AVATAR_GLYPHS[profile.avatar]),
          el('span', 'profile-chip-name', profile.name),
        );
        chip.addEventListener('click', () => callbacks.onSelectProfile(profile.id));
        profileGrid.append(chip);
      }

      newPlayerToggleBtn.disabled = state.profiles.length >= MAX_PROFILES;
      deleteProfileBtn.disabled = state.profiles.length <= 1;
      if (state.profiles.length >= MAX_PROFILES) {
        profileForm.classList.add('hidden');
      }

      for (const tierId of TIER_IDS) {
        const entry = tierButtons.get(tierId);
        if (!entry) continue;
        entry.btn.setAttribute('aria-pressed', String(state.selectedTier === tierId));
        entry.bestSpan.textContent = `Best: ${active.highScores[tierId]}`;
      }
    },
    renderHud(state: PersistedStateV1, run: RunState) {
      const active = getActiveProfile(state);
      hudAvatar.textContent = AVATAR_GLYPHS[active.avatar];
      hudName.textContent = active.name;
      hudScore.textContent = String(run.score);

      hudMult.textContent = `×${run.multiplier}`;
      hudMult.className = 'multiplier-badge';
      if (run.multiplier >= 2) {
        hudMult.classList.add(`mult-${run.multiplier}`);
      }

      const filled = '🛡️'.repeat(run.shields);
      const empty = '▫️'.repeat(3 - run.shields);
      hudShields.textContent = filled + empty;
      hudShields.setAttribute('aria-label', `${run.shields} of 3 shields remaining`);

      const muteIcon = state.muted ? '🔇' : '🔊';
      playMuteBtn.textContent = muteIcon;
      playMuteBtn.setAttribute('aria-label', state.muted ? 'Unmute sound' : 'Mute sound');
    },
    setPadTier(tier: TierId) {
      const maxFactor = TIER_CONFIGS[tier].maxFactor;
      for (const [n, btn] of numberKeys) {
        const disabled = n > maxFactor;
        btn.disabled = disabled;
        btn.setAttribute('aria-disabled', String(disabled));
      }
    },
    renderSelectedFactors(selected: readonly number[]) {
      const first = selected[0];
      slotA.textContent = first !== undefined ? String(first) : '—';
      slotA.classList.toggle('is-filled', first !== undefined);
      slotB.textContent = '—';
      slotB.classList.remove('is-filled');
    },
    triggerSlotShake() {
      factorSlots.classList.remove('is-shaking');
      // Force reflow so rapid consecutive misses restart the CSS shake cleanly
      void factorSlots.offsetWidth;
      factorSlots.classList.add('is-shaking');
      if (shakeTimer !== null) {
        window.clearTimeout(shakeTimer);
      }
      shakeTimer = window.setTimeout(() => {
        factorSlots.classList.remove('is-shaking');
        shakeTimer = null;
      }, 240);
    },
    renderSummary(summary: RunSummary) {
      summaryScore.textContent = String(summary.score);
      highScoreBadge.classList.toggle('hidden', !summary.isNewHighScore);
      statBlastedVal.textContent = String(summary.blastedCount);
      statStreakVal.textContent = String(summary.bestStreak);
      statWaveVal.textContent = String(summary.waveReached);

      trickyList.replaceChildren();
      if (summary.trickyFacts.length === 0) {
        trickyEmpty.classList.remove('hidden');
        trickyList.classList.add('hidden');
      } else {
        trickyEmpty.classList.add('hidden');
        trickyList.classList.remove('hidden');
        for (const fact of summary.trickyFacts) {
          const item = el('li', 'tricky-item');
          item.append(
            el('span', undefined, `${fact.product} = ${fact.examplePair[0]} × ${fact.examplePair[1]}`),
            el('span', undefined, `${fact.misses}×`),
          );
          trickyList.append(item);
        }
      }
    },
    openPauseDialog() {
      if (!pauseDialog.open) {
        pauseDialog.showModal();
      }
    },
    closePauseDialog() {
      if (pauseDialog.open) {
        pauseDialog.close();
      }
    },
    isPauseDialogOpen() {
      return pauseDialog.open;
    },
  };
}
