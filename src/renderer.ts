import type {
  Asteroid,
  FeedbackBanner,
  HitCallout,
  LaserShot,
  PlayfieldLayout,
  RunState,
  ThemeId,
} from './types';

const THEME_CANVAS_BG: Record<ThemeId, [string, string, string]> = {
  'atomic-purple': ['#09071c', '#120d2e', '#1e1646'],
  bondi: ['#051116', '#0a1c24', '#122c36'],
  hotline: ['#060d20', '#0c1836', '#162852'],
  clear: ['#05130d', '#0b2117', '#133324'],
  strawberry: ['#160711', '#240d1d', '#36162b'],
  'sixteen-bit': ['#0b0a14', '#141222', '#201d34'],
};

interface Star {
  xNorm: number;
  yNorm: number;
  radius: number;
  alpha: number;
}

const STAR_COUNT = 52;
const BLASTER_MARGIN_BOTTOM = 26;
const TOP_SPAWN_OFFSET = 14;
const ASTEROID_SIDES = 9;

function createStars(): Star[] {
  const stars: Star[] = [];
  // Deterministic pseudo-random stars so visual layout stays crisp across frames.
  let seed = 4219;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      xNorm: next(),
      yNorm: next(),
      radius: 0.8 + next() * 1.6,
      alpha: 0.35 + next() * 0.55,
    });
  }
  return stars;
}

function multiplierColors(multiplier: 1 | 2 | 3 | 4): {
  outer: [number, number, number, number];
  core: [number, number, number];
  text: string;
} {
  switch (multiplier) {
    case 2:
      return { outer: [52, 211, 153, 0.5], core: [209, 250, 229], text: '#6ee7b7' };
    case 3:
      return { outer: [251, 191, 36, 0.55], core: [254, 243, 199], text: '#fcd34d' };
    case 4:
      return { outer: [244, 114, 182, 0.6], core: [252, 231, 243], text: '#f9a8d4' };
    case 1:
    default:
      return { outer: [34, 211, 238, 0.45], core: [224, 242, 254], text: '#67e8f9' };
  }
}

function bannerColor(kind: FeedbackBanner['kind']): { bg: string; border: string; text: string } {
  switch (kind) {
    case 'miss':
      return { bg: 'rgba(244, 63, 94, 0.22)', border: '#fb7185', text: '#ffe4e6' };
    case 'wave':
      return { bg: 'rgba(56, 189, 248, 0.2)', border: '#38bdf8', text: '#e0f2fe' };
    case 'shield':
      return { bg: 'rgba(251, 146, 60, 0.24)', border: '#fb923c', text: '#ffedd5' };
    case 'hit':
    default:
      return { bg: 'rgba(52, 211, 153, 0.2)', border: '#34d399', text: '#d1fae5' };
  }
}

export class CanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly stars: Star[];
  private readonly reducedMotionQuery: MediaQueryList | null;
  private layout: PlayfieldLayout = { width: 360, height: 420 };
  private turretAngleRad = -Math.PI / 2;
  private theme: ThemeId = 'atomic-purple';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = createStars();
    this.reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    this.resize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(canvas);
    } else {
      this.resizeObserver = null;
    }
  }

  setTheme(theme: ThemeId): void {
    this.theme = theme;
  }

  getLayout(): PlayfieldLayout {
    return this.layout;
  }

  getImpactY(): number {
    return Math.max(80, this.layout.height - BLASTER_MARGIN_BOTTOM);
  }

  getAsteroidScreenPos(asteroid: Asteroid): { x: number; y: number } {
    const impactY = this.getImpactY();
    const x = asteroid.xNorm * this.layout.width;
    const y = TOP_SPAWN_OFFSET + asteroid.yNorm * (impactY - TOP_SPAWN_OFFSET);
    return { x, y };
  }

  getTurretOrigin(): { x: number; y: number } {
    return { x: this.layout.width / 2, y: this.getImpactY() + 6 };
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(240, Math.round(rect.width || this.canvas.clientWidth || 360));
    const height = Math.max(200, Math.round(rect.height || this.canvas.clientHeight || 420));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.layout = { width, height };
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  render(state: RunState | null): void {
    const ctx = this.ctx;
    if (!ctx) return;

    const { width, height } = this.layout;
    const reduceMotion = this.reducedMotionQuery?.matches ?? false;

    ctx.save();

    // Screen shake (disabled under prefers-reduced-motion)
    if (state && state.screenShakeMs > 0 && !reduceMotion) {
      const mag = (state.screenShakeMs / 260) * 6;
      ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
    }

    // Theme-tinted deep arcade screen gradient
    const [bgTop, bgMid, bgBot] = THEME_CANVAS_BG[this.theme];
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, bgTop);
    bg.addColorStop(0.65, bgMid);
    bg.addColorStop(1, bgBot);
    ctx.fillStyle = bg;
    ctx.fillRect(-10, -10, width + 20, height + 20);

    // Subtle starfield with gentle wave-scaled drift
    const driftPx =
      !reduceMotion && state
        ? state.elapsedMs * (0.008 + Math.min(state.wave, 10) * 0.003)
        : 0;
    for (const star of this.stars) {
      const sy = (star.yNorm * height + driftPx) % height;
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = '#dbeafe';
      ctx.beginPath();
      ctx.arc(star.xNorm * width, sy, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Horizon / shield line
    const impactY = this.getImpactY();
    ctx.strokeStyle =
      state && state.shields === 1 ? 'rgba(251, 113, 133, 0.7)' : 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(0, impactY);
    ctx.lineTo(width, impactY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (state) {
      // Aim turret toward most recent laser shot
      if (state.lasers.length > 0) {
        const latest = state.lasers[state.lasers.length - 1];
        this.turretAngleRad = Math.atan2(latest.toY - latest.fromY, latest.toX - latest.fromX);
      }

      // Draw lasers behind asteroids & turret
      for (const laser of state.lasers) {
        this.drawLaser(ctx, laser);
      }

      // Draw asteroids
      for (const asteroid of state.asteroids) {
        this.drawAsteroid(ctx, asteroid, reduceMotion);
      }

      // Draw explosion particles
      for (const p of state.particles) {
        const alpha = Math.max(0, p.ttlMs / p.maxTtlMs);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw floating hit callouts
      for (const callout of state.hitCallouts) {
        this.drawHitCallout(ctx, callout, width);
      }

      // Floating feedback banner (e.g. "4 × 7 = 28" or "Wave 2")
      if (state.banner) {
        this.drawBanner(ctx, state.banner, width, height);
      }

      // Resume countdown overlay (3–2–1)
      if (state.resumeCountdownMs > 0) {
        this.drawCountdown(ctx, state.resumeCountdownMs, width, height);
      }
    }

    this.drawTurret(ctx);
    ctx.restore();
  }

  private drawLaser(ctx: CanvasRenderingContext2D, laser: LaserShot): void {
    const t = Math.max(0, laser.ttlMs / laser.maxTtlMs);
    const colors = multiplierColors(laser.multiplier);
    const [or, og, ob, oa] = colors.outer;
    const [cr, cg, cb] = colors.core;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${or}, ${og}, ${ob}, ${t * oa})`;
    ctx.lineWidth = 10 * t + 2;
    ctx.beginPath();
    ctx.moveTo(laser.fromX, laser.fromY);
    ctx.lineTo(laser.toX, laser.toY);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${t})`;
    ctx.lineWidth = 3 * t + 1;
    ctx.beginPath();
    ctx.moveTo(laser.fromX, laser.fromY);
    ctx.lineTo(laser.toX, laser.toY);
    ctx.stroke();
    ctx.restore();
  }

  private drawHitCallout(
    ctx: CanvasRenderingContext2D,
    callout: HitCallout,
    width: number,
  ): void {
    const alpha = Math.min(1, (callout.ttlMs / Math.max(1, callout.maxTtlMs)) * 1.8);
    const x = Math.min(Math.max(callout.x, 48), Math.max(48, width - 48));
    const colors = multiplierColors(callout.multiplier);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 15px system-ui, -apple-system, sans-serif';
    ctx.strokeStyle = 'rgba(7, 11, 30, 0.9)';
    ctx.lineWidth = 4;
    ctx.strokeText(callout.text, x, callout.y);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(callout.text, x, callout.y);

    ctx.font = '900 14px system-ui, -apple-system, sans-serif';
    ctx.strokeText(callout.pointsText, x, callout.y + 17);
    ctx.fillStyle = colors.text;
    ctx.fillText(callout.pointsText, x, callout.y + 17);
    ctx.restore();
  }

  private drawCountdown(
    ctx: CanvasRenderingContext2D,
    countdownMs: number,
    width: number,
    height: number,
  ): void {
    const digit = Math.max(1, Math.min(3, Math.ceil(countdownMs / 500)));
    const cx = width / 2;
    const cy = height / 2 - 12;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 11, 30, 0.78)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 48px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(digit), cx, cy + 2);
    ctx.restore();
  }

  private drawAsteroid(
    ctx: CanvasRenderingContext2D,
    asteroid: Asteroid,
    reduceMotion: boolean,
  ): void {
    const { x, y } = this.getAsteroidScreenPos(asteroid);
    const r = asteroid.radiusPx;
    const danger = asteroid.yNorm > 0.72;

    ctx.save();
    ctx.translate(x, y);

    // Outer subtle danger glow
    if (danger) {
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Chunky rotating rock polygon
    ctx.save();
    if (!reduceMotion) {
      ctx.rotate(asteroid.rotationRad);
    }
    ctx.fillStyle = danger ? '#3b1d36' : '#1e2952';
    ctx.strokeStyle = danger ? '#fb7185' : '#67e8f9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < ASTEROID_SIDES; i++) {
      const angle = (i / ASTEROID_SIDES) * Math.PI * 2;
      const wobble = i % 2 === 0 ? 1.0 : 0.87 + ((asteroid.id + i) % 3) * 0.04;
      const px = Math.cos(angle) * r * wobble;
      const py = Math.sin(angle) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // High-contrast product label (upright for readability)
    ctx.fillStyle = '#f8fafc';
    ctx.font = `800 ${asteroid.product >= 100 ? 20 : 22}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(asteroid.product), 0, 1);

    ctx.restore();
  }

  private drawTurret(ctx: CanvasRenderingContext2D): void {
    const { x, y } = this.getTurretOrigin();
    ctx.save();
    ctx.translate(x, y);

    // Barrel
    ctx.save();
    ctx.rotate(this.turretAngleRad + Math.PI / 2);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(-5, -24, 10, 20);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-2, -26, 4, 14);
    ctx.restore();

    // Base dome
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 2, 16, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawBanner(
    ctx: CanvasRenderingContext2D,
    banner: FeedbackBanner,
    width: number,
    height: number,
  ): void {
    const style = bannerColor(banner.kind);
    const alpha = Math.min(1, (banner.ttlMs / Math.max(1, banner.maxTtlMs)) * 2.2);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    const textWidth = ctx.measureText(banner.text).width;
    const padX = 18;
    const boxW = Math.min(width - 24, textWidth + padX * 2);
    const boxH = 40;
    const boxX = (width - boxW) / 2;
    const boxY = banner.kind === 'miss' ? height - 92 : Math.max(24, height * 0.14);

    ctx.fillStyle = style.bg;
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = style.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(banner.text, width / 2, boxY + boxH / 2 + 1);
    ctx.restore();
  }

  destroy(): void {
    this.resizeObserver?.disconnect();
  }
}
