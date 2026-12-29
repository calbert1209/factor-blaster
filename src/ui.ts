import { createAvatarIcon, createControlIcon } from './icons';
import { getSampleFactors } from './math';
import { MAX_NAME_LENGTH, MAX_PROFILES, getActiveProfile, isFullCustomRows } from './storage';
import {
  ALL_TABLE_ROWS,
  AVATAR_IDS,
  THEME_IDS,
  TIER_CONFIGS,
  type AvatarId,
  type PersistedStateV2,
  type RunState,
  type RunSummary,
  type ScreenState,
  type TableRow,
  type ThemeId,
  type TierId,
} from './types';

const PAD_LAYOUT: ReadonlyArray<number | 'clear'> = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'clear'];
const TIER_IDS: readonly TierId[] = ['starter', 'core', 'custom'];

const THEME_META: Record<ThemeId, { label: string; swatch: string; statusBar: string }> = {
  'atomic-purple': { label: 'Atomic Purple', swatch: '#8b63db', statusBar: '#2f214a' },
  bondi: { label: 'Bondi', swatch: '#27b0ba', statusBar: '#162429' },
  hotline: { label: 'Hotline', swatch: '#3b6ef0', statusBar: '#142342' },
  clear: { label: 'Clear', swatch: '#9db4bd', statusBar: '#133627' },
  strawberry: { label: 'Strawberry', swatch: '#f0569a', statusBar: '#2b1622' },
  'sixteen-bit': { label: 'Sixteen Bit', swatch: '#b5a9e6', statusBar: '#26252e' },
};

export interface UICallbacks {
  onSelectProfile(profileId: string): void;
  onCreateProfile(name: string, avatar: AvatarId): void;
  onUpdateProfile(profileId: string, name: string, avatar: AvatarId): void;
  onDeleteProfile(profileId: string): void;
  onSelectTheme(theme: ThemeId): void;
  onSelectTier(tier: TierId): void;
  onToggleCustomRow(row: TableRow): void;
  onSelectAllCustomRows(): void;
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
  renderMenu(state: PersistedStateV2): void;
  renderHud(state: PersistedStateV2, run: RunState): void;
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
  const editProfileBtn = el('button', 'btn-secondary', 'Edit');
  editProfileBtn.type = 'button';
  profileActions.append(newPlayerToggleBtn, editProfileBtn);

  const profileForm = el('form', 'profile-form hidden');
  const nameInput = el('input', 'name-input');
  nameInput.type = 'text';
  nameInput.maxLength = MAX_NAME_LENGTH;
  nameInput.placeholder = 'Enter name (max 12)';
  nameInput.setAttribute('aria-label', 'Player name');
  nameInput.autocomplete = 'off';

  let pendingAvatar: AvatarId = 'star';
  let formMode: 'create' | 'edit' | null = null;
  let editingProfileId: string | null = null;
  let latestActiveProfile: { id: string; name: string; avatar: AvatarId } = {
    id: '',
    name: '',
    avatar: 'rocket',
  };
  let latestProfileCount = 1;

  const avatarPicker = el('div', 'avatar-picker');
  const avatarButtons = new Map<AvatarId, HTMLButtonElement>();
  const syncAvatarButtons = () => {
    for (const [id, b] of avatarButtons) {
      b.setAttribute('aria-pressed', String(id === pendingAvatar));
    }
  };
  for (const avatarId of AVATAR_IDS) {
    const btn = el('button', 'avatar-btn');
    btn.type = 'button';
    btn.append(createAvatarIcon(avatarId));
    btn.setAttribute('aria-label', `Avatar ${avatarId}`);
    btn.setAttribute('aria-pressed', String(avatarId === pendingAvatar));
    btn.addEventListener('click', () => {
      pendingAvatar = avatarId;
      syncAvatarButtons();
      if (formMode === 'edit' && editingProfileId) {
        callbacks.onUpdateProfile(editingProfileId, latestActiveProfile.name, avatarId);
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
  const deleteInFormBtn = el('button', 'btn-secondary btn-danger profile-form-danger hidden', 'Delete Player');
  deleteInFormBtn.type = 'button';
  formRow.append(saveProfileBtn, cancelProfileBtn);
  profileForm.append(nameInput, avatarPicker, formRow, deleteInFormBtn);

  const closeProfileForm = () => {
    formMode = null;
    editingProfileId = null;
    profileForm.classList.add('hidden');
  };

  nameInput.addEventListener('input', () => {
    saveProfileBtn.disabled = nameInput.value.trim().length === 0;
  });

  newPlayerToggleBtn.addEventListener('click', () => {
    if (formMode === 'create') {
      closeProfileForm();
      return;
    }
    formMode = 'create';
    editingProfileId = null;
    pendingAvatar = 'star';
    syncAvatarButtons();
    nameInput.value = '';
    saveProfileBtn.disabled = true;
    saveProfileBtn.textContent = 'Save Player';
    deleteInFormBtn.classList.add('hidden');
    profileForm.classList.remove('hidden');
    nameInput.focus();
  });

  editProfileBtn.addEventListener('click', () => {
    if (formMode === 'edit' && editingProfileId === latestActiveProfile.id) {
      closeProfileForm();
      return;
    }
    formMode = 'edit';
    editingProfileId = latestActiveProfile.id;
    pendingAvatar = latestActiveProfile.avatar;
    syncAvatarButtons();
    nameInput.value = latestActiveProfile.name;
    saveProfileBtn.disabled = nameInput.value.trim().length === 0;
    saveProfileBtn.textContent = 'Save Changes';
    deleteInFormBtn.classList.toggle('hidden', latestProfileCount <= 1);
    profileForm.classList.remove('hidden');
    nameInput.focus();
  });

  cancelProfileBtn.addEventListener('click', closeProfileForm);

  profileForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const trimmed = nameInput.value.trim();
    if (!trimmed) return;
    if (formMode === 'edit' && editingProfileId) {
      callbacks.onUpdateProfile(editingProfileId, trimmed, pendingAvatar);
    } else {
      callbacks.onCreateProfile(trimmed, pendingAvatar);
    }
    closeProfileForm();
  });

  // Shell theme swatch picker (per player, instant 1-tap preview)
  const themeSwatchRow = el('div', 'theme-swatch-row');
  const themeSwatchLabel = el('span', 'theme-swatch-label', 'Shell');
  const themeSwatches = el('div', 'theme-swatches');
  themeSwatches.setAttribute('role', 'group');
  themeSwatches.setAttribute('aria-label', 'Shell theme');
  const themeButtons = new Map<ThemeId, HTMLButtonElement>();
  for (const themeId of THEME_IDS) {
    const meta = THEME_META[themeId];
    const btn = el('button', 'theme-swatch');
    btn.type = 'button';
    btn.title = meta.label;
    btn.setAttribute('aria-label', `${meta.label} shell`);
    btn.setAttribute('aria-pressed', 'false');
    const dot = el('span', 'theme-swatch-dot');
    dot.style.setProperty('--swatch-color', meta.swatch);
    btn.append(dot);
    btn.addEventListener('click', () => callbacks.onSelectTheme(themeId));
    themeButtons.set(themeId, btn);
    themeSwatches.append(btn);
  }
  themeSwatchRow.append(themeSwatchLabel, themeSwatches);

  profilePanel.append(profileHeading, profileGrid, themeSwatchRow, profileActions, profileForm);

  // Compact Tricky Facts strip on menu (hidden when empty)
  const trickyStrip = el('div', 'panel tricky-strip hidden');
  const trickyStripHeading = el('h2', 'panel-heading', 'Tricky Facts');
  const trickyStripList = el('div', 'tricky-strip-list');
  trickyStrip.append(trickyStripHeading, trickyStripList);

  // Tier panel
  const tierPanel = el('div', 'panel');
  const tierHeading = el('h2', 'panel-heading', 'Tier');
  const tierList = el('div', 'tier-list');
  const tierButtons = new Map<
    TierId,
    { btn: HTMLButtonElement; rangeSpan: HTMLSpanElement; bestSpan: HTMLSpanElement }
  >();
  for (const tierId of TIER_IDS) {
    const cfg = TIER_CONFIGS[tierId];
    const btn = el('button', 'tier-btn');
    btn.type = 'button';
    const labelEl = el('strong', undefined, cfg.label.split(' ')[0]);
    const rangeEl = el('span', undefined, `2–${cfg.maxTableRow}`);
    const bestEl = el('span', undefined, 'Best: 0');
    btn.append(labelEl, rangeEl, bestEl);
    btn.addEventListener('click', () => callbacks.onSelectTier(tierId));
    tierButtons.set(tierId, { btn, rangeSpan: rangeEl, bestSpan: bestEl });
    tierList.append(btn);
  }

  // Custom tier row toggles (revealed only when Custom tier is selected)
  const customRowsPanel = el('div', 'custom-rows-panel hidden');
  const customRowsHeader = el('div', 'custom-rows-header');
  const customRowsTitle = el('span', undefined, 'Active Tables');
  const selectAllRowsBtn = el('button', 'btn-secondary custom-rows-select-all', 'Select All');
  selectAllRowsBtn.type = 'button';
  selectAllRowsBtn.addEventListener('click', () => callbacks.onSelectAllCustomRows());
  customRowsHeader.append(customRowsTitle, selectAllRowsBtn);

  const customRowsGrid = el('div', 'custom-rows-grid');
  const rowToggleButtons = new Map<TableRow, HTMLButtonElement>();
  for (const row of ALL_TABLE_ROWS) {
    const btn = el('button', 'row-toggle-btn', `${row}×`);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', 'true');
    btn.addEventListener('click', () => {
      if (!btn.disabled) {
        callbacks.onToggleCustomRow(row);
      }
    });
    rowToggleButtons.set(row, btn);
    customRowsGrid.append(btn);
  }
  const customRowsNote = el(
    'p',
    'custom-rows-note hidden',
    'Practice subset — select all 2–12 for High Score',
  );
  customRowsPanel.append(customRowsHeader, customRowsGrid, customRowsNote);
  tierPanel.append(tierHeading, tierList, customRowsPanel);

  const playBtn = el('button', 'btn-primary', 'Play');
  playBtn.type = 'button';
  playBtn.addEventListener('click', () => callbacks.onStartRun());

  menuScreen.append(brandHeader, profilePanel, trickyStrip, tierPanel, playBtn);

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
  const pauseBtn = el('button', 'icon-btn');
  pauseBtn.type = 'button';
  pauseBtn.append(createControlIcon('pause'));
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
  const practiceBadge = el(
    'span',
    'practice-badge hidden',
    'Practice Run — select all 2–12 for High Score',
  );
  summaryHero.append(summaryTitle, summaryScore, highScoreBadge, practiceBadge);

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

  // ---------- NATIVE DELETE CONFIRMATION <dialog> ----------
  const confirmDeleteDialog = el('dialog', 'pause-dialog');
  confirmDeleteDialog.setAttribute('aria-labelledby', 'confirm-delete-title');
  const confirmDeleteTitle = el('h1', undefined, 'Delete Player?');
  confirmDeleteTitle.id = 'confirm-delete-title';
  const confirmDeleteMsg = el('p', 'confirm-dialog-msg');
  const confirmDeleteForm = el('form', 'pause-actions');
  confirmDeleteForm.method = 'dialog';
  const confirmDeleteBtn = el('button', 'btn-secondary btn-danger', 'Delete Player');
  confirmDeleteBtn.value = 'delete';
  const cancelDeleteBtn = el('button', 'btn-primary', 'Keep Player');
  cancelDeleteBtn.value = 'cancel';
  cancelDeleteBtn.autofocus = true;
  confirmDeleteForm.append(cancelDeleteBtn, confirmDeleteBtn);
  confirmDeleteDialog.append(confirmDeleteTitle, confirmDeleteMsg, confirmDeleteForm);

  deleteInFormBtn.addEventListener('click', () => {
    if (!editingProfileId || latestProfileCount <= 1) return;
    confirmDeleteMsg.textContent = `Delete ${latestActiveProfile.name}? High scores and tricky facts will be lost.`;
    confirmDeleteDialog.showModal();
  });

  confirmDeleteDialog.addEventListener('close', () => {
    const action = confirmDeleteDialog.returnValue;
    confirmDeleteDialog.returnValue = '';
    if (action === 'delete' && editingProfileId) {
      const targetId = editingProfileId;
      closeProfileForm();
      callbacks.onDeleteProfile(targetId);
    }
  });

  // Rotate-to-portrait notice
  const rotateNotice = el('div', 'rotate-notice', 'Rotate your device to portrait to play Factor Blaster');

  root.append(menuScreen, playScreen, summaryScreen, pauseDialog, confirmDeleteDialog, rotateNotice);

  let shakeTimer: number | null = null;
  let lastHudAvatar: AvatarId | null = null;
  let lastHudShields: number | null = null;
  let lastHudMuted: boolean | null = null;

  const setMuteButton = (btn: HTMLButtonElement, muted: boolean) => {
    btn.replaceChildren(createControlIcon(muted ? 'soundOff' : 'soundOn'));
    btn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  };

  return {
    canvas,
    setScreen(screen: ScreenState) {
      menuScreen.classList.toggle('hidden', screen !== 'menu');
      playScreen.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused');
      summaryScreen.classList.toggle('hidden', screen !== 'summary');
    },
    renderMenu(state: PersistedStateV2) {
      setMuteButton(menuMuteBtn, state.muted);
      setMuteButton(playMuteBtn, state.muted);
      lastHudMuted = state.muted;

      const active = getActiveProfile(state);
      root.dataset.theme = active.theme;
      const themeMeta = THEME_META[active.theme];
      const themeColorEl = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (themeColorEl) {
        themeColorEl.content = themeMeta.statusBar;
      }
      for (const [themeId, btn] of themeButtons) {
        btn.setAttribute('aria-pressed', String(themeId === active.theme));
      }

      latestActiveProfile = { id: active.id, name: active.name, avatar: active.avatar };
      latestProfileCount = state.profiles.length;

      profileGrid.replaceChildren();
      for (const profile of state.profiles) {
        const chip = el('button', 'profile-chip');
        chip.type = 'button';
        chip.setAttribute('aria-pressed', String(profile.id === active.id));
        chip.append(
          createAvatarIcon(profile.avatar),
          el('span', 'profile-chip-name', profile.name),
        );
        chip.addEventListener('click', () => {
          closeProfileForm();
          callbacks.onSelectProfile(profile.id);
        });
        profileGrid.append(chip);
      }

      newPlayerToggleBtn.disabled = state.profiles.length >= MAX_PROFILES;
      deleteInFormBtn.classList.toggle('hidden', formMode !== 'edit' || state.profiles.length <= 1);
      if (state.profiles.length >= MAX_PROFILES && formMode === 'create') {
        closeProfileForm();
      }

      // Menu Tricky Facts strip (top 5 saved facts, hidden when empty)
      if (active.trickyFacts.length === 0) {
        trickyStrip.classList.add('hidden');
      } else {
        trickyStrip.classList.remove('hidden');
        const topFacts = [...active.trickyFacts]
          .sort((a, b) =>
            b.count !== a.count ? b.count - a.count : b.lastMissedAt.localeCompare(a.lastMissedAt),
          )
          .slice(0, 5);
        trickyStripList.replaceChildren();
        for (const fact of topFacts) {
          const pair = getSampleFactors(fact.product) ?? [2, 2];
          trickyStripList.append(
            el('span', 'tricky-pill', `${fact.product} = ${pair[0]} × ${pair[1]}`),
          );
        }
      }

      const fullCustom = isFullCustomRows(active.customRows);
      for (const tierId of TIER_IDS) {
        const entry = tierButtons.get(tierId);
        if (!entry) continue;
        entry.btn.setAttribute('aria-pressed', String(state.selectedTier === tierId));
        if (tierId === 'custom') {
          entry.rangeSpan.textContent = fullCustom ? '2–12' : `${active.customRows.length} rows`;
          entry.bestSpan.textContent = fullCustom ? `Best: ${active.highScores.custom}` : 'Practice';
        } else {
          entry.bestSpan.textContent = `Best: ${active.highScores[tierId]}`;
        }
      }

      customRowsPanel.classList.toggle('hidden', state.selectedTier !== 'custom');
      selectAllRowsBtn.disabled = fullCustom;
      customRowsNote.classList.toggle('hidden', fullCustom);
      const activeSet = new Set<number>(active.customRows);
      for (const [row, btn] of rowToggleButtons) {
        const isActive = activeSet.has(row);
        btn.setAttribute('aria-pressed', String(isActive));
        btn.disabled = isActive && active.customRows.length === 1;
      }
    },
    renderHud(state: PersistedStateV2, run: RunState) {
      const active = getActiveProfile(state);
      if (lastHudAvatar !== active.avatar) {
        hudAvatar.replaceChildren(createAvatarIcon(active.avatar, 'ui-icon hud-avatar-icon'));
        lastHudAvatar = active.avatar;
      }
      hudName.textContent = active.name;
      hudScore.textContent = String(run.score);

      hudMult.textContent = `×${run.multiplier}`;
      hudMult.className = 'multiplier-badge';
      if (run.multiplier >= 2) {
        hudMult.classList.add(`mult-${run.multiplier}`);
      }

      if (lastHudShields !== run.shields) {
        const shieldIcons: SVGSVGElement[] = [];
        for (let i = 0; i < 3; i++) {
          const isFull = i < run.shields;
          shieldIcons.push(
            createControlIcon(
              isFull ? 'shieldFull' : 'shieldEmpty',
              isFull ? 'ui-icon shield-icon shield-icon-full' : 'ui-icon shield-icon',
            ),
          );
        }
        hudShields.replaceChildren(...shieldIcons);
        hudShields.setAttribute('aria-label', `${run.shields} of 3 shields remaining`);
        lastHudShields = run.shields;
      }

      if (lastHudMuted !== state.muted) {
        setMuteButton(playMuteBtn, state.muted);
        lastHudMuted = state.muted;
      }
    },
    setPadTier(tier: TierId) {
      const maxFactor = TIER_CONFIGS[tier].maxFactor;
      factorPad.dataset.tier = tier;
      for (const [n, btn] of numberKeys) {
        const disabled = n > maxFactor;
        btn.disabled = disabled;
        btn.setAttribute('aria-disabled', String(disabled));
        btn.classList.toggle('hidden', disabled);
      }
    },
    renderSelectedFactors(selected: readonly number[]) {
      const first = selected[0];
      slotA.textContent = first !== undefined ? String(first) : '—';
      slotA.classList.toggle('is-filled', first !== undefined);
      slotB.textContent = '—';
      slotB.classList.remove('is-filled');
      for (const [n, btn] of numberKeys) {
        const isSelected = first === n;
        btn.classList.toggle('is-selected', isSelected);
        btn.setAttribute('aria-pressed', String(isSelected));
      }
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
      highScoreBadge.classList.toggle('hidden', !(summary.tracksHighScore && summary.isNewHighScore));
      practiceBadge.classList.toggle('hidden', summary.tracksHighScore);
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
