import type { AvatarId } from './types';

export type ControlIconId = 'soundOn' | 'soundOff' | 'pause' | 'shieldFull' | 'shieldEmpty';

const SVG_OPEN =
  '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';

const AVATAR_SVGS: Record<AvatarId, string> = {
  rocket: `${SVG_OPEN}
    <path d="M12 2.5C15.2 5 16.5 8.8 16.5 13L14.5 16H9.5L7.5 13C7.5 8.8 8.8 5 12 2.5Z" fill="#22d3ee" fill-opacity="0.22" stroke="#22d3ee"/>
    <path d="M7.5 12.5L4.5 15.5V17.5L8.5 16" fill="#f472b6" fill-opacity="0.28" stroke="#f472b6"/>
    <path d="M16.5 12.5L19.5 15.5V17.5L15.5 16" fill="#f472b6" fill-opacity="0.28" stroke="#f472b6"/>
    <circle cx="12" cy="9.5" r="2" fill="#e0f2fe" fill-opacity="0.35" stroke="#e0f2fe"/>
    <path d="M10.2 18.5L12 21.5L13.8 18.5" stroke="#fbbf24"/>
  </svg>`,
  comet: `${SVG_OPEN}
    <path d="M4 5L11.5 10.5M3 10.5L9.5 14M9 3.5L14 8" stroke="#22d3ee" stroke-opacity="0.85"/>
    <circle cx="15.5" cy="15.5" r="5" fill="#fbbf24" fill-opacity="0.26" stroke="#fbbf24"/>
    <circle cx="15.5" cy="15.5" r="2" fill="#fef3c7" stroke="none"/>
  </svg>`,
  star: `${SVG_OPEN}
    <path d="M12 2.8L14.8 8.6L21.2 9.5L16.6 14L17.7 20.4L12 17.3L6.3 20.4L7.4 14L2.8 9.5L9.2 8.6Z" fill="#fbbf24" fill-opacity="0.26" stroke="#fbbf24"/>
    <circle cx="12" cy="12" r="1.5" fill="#fef3c7" stroke="none"/>
  </svg>`,
  planet: `${SVG_OPEN}
    <circle cx="12" cy="12" r="5.5" fill="#f472b6" fill-opacity="0.24" stroke="#f472b6"/>
    <ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-24 12 12)" stroke="#22d3ee"/>
    <path d="M9.2 9.4A3.5 3.5 0 0 1 13.5 8.3" stroke="#fce7f3" stroke-opacity="0.7"/>
  </svg>`,
  bot: `${SVG_OPEN}
    <path d="M12 3V6" stroke="#22d3ee"/>
    <circle cx="12" cy="2.5" r="1.2" fill="#fbbf24" stroke="none"/>
    <rect x="4.5" y="6" width="15" height="12.5" rx="3.5" fill="#34d399" fill-opacity="0.22" stroke="#34d399"/>
    <rect x="7.5" y="9.5" width="9" height="4" rx="1.8" fill="#22d3ee" fill-opacity="0.28" stroke="#22d3ee"/>
    <circle cx="10" cy="11.5" r="0.9" fill="#e0f2fe" stroke="none"/>
    <circle cx="14" cy="11.5" r="0.9" fill="#e0f2fe" stroke="none"/>
    <path d="M9.5 16H14.5M8.5 21H15.5" stroke="#34d399"/>
  </svg>`,
  ufo: `${SVG_OPEN}
    <path d="M7.5 12C7.5 8.8 9.5 6.8 12 6.8C14.5 6.8 16.5 8.8 16.5 12" fill="#22d3ee" fill-opacity="0.26" stroke="#22d3ee"/>
    <ellipse cx="12" cy="13.5" rx="9" ry="3.6" fill="#f472b6" fill-opacity="0.24" stroke="#f472b6"/>
    <circle cx="8" cy="13.8" r="1" fill="#fbbf24" stroke="none"/>
    <circle cx="12" cy="14.5" r="1" fill="#fbbf24" stroke="none"/>
    <circle cx="16" cy="13.8" r="1" fill="#fbbf24" stroke="none"/>
    <path d="M9.5 17.5L8 20.5M14.5 17.5L16 20.5" stroke="#22d3ee" stroke-opacity="0.7"/>
  </svg>`,
};

const CONTROL_SVGS: Record<ControlIconId, string> = {
  soundOn: `${SVG_OPEN}
    <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5Z" fill="var(--cg-primary)" fill-opacity="0.28" stroke="currentColor"/>
    <path d="M16.5 9C17.8 10.3 17.8 13.7 16.5 15" stroke="var(--cg-primary)"/>
    <path d="M19 6.5C21.3 9.2 21.3 14.8 19 17.5" stroke="var(--cg-primary)" stroke-opacity="0.75"/>
  </svg>`,
  soundOff: `${SVG_OPEN}
    <path d="M4.5 9.5H8.5L13.5 5.5V18.5L8.5 14.5H4.5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-opacity="0.6"/>
    <path d="M16.5 9.5L21 14.5M21 9.5L16.5 14.5" stroke="var(--cg-danger)"/>
  </svg>`,
  pause: `${SVG_OPEN}
    <rect x="6" y="4.5" width="4.5" height="15" rx="1.4" fill="var(--cg-primary)" fill-opacity="0.28" stroke="currentColor"/>
    <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.4" fill="var(--cg-primary)" fill-opacity="0.28" stroke="currentColor"/>
  </svg>`,
  shieldFull: `${SVG_OPEN}
    <path d="M12 2.8L19.5 5.8V11.6C19.5 16.4 16.2 19.8 12 21.4C7.8 19.8 4.5 16.4 4.5 11.6V5.8Z" fill="var(--cg-primary)" fill-opacity="0.3" stroke="var(--cg-primary)"/>
    <path d="M12 6.2V17.4" stroke="var(--cg-text)" stroke-opacity="0.55"/>
  </svg>`,
  shieldEmpty: `${SVG_OPEN}
    <path d="M12 2.8L19.5 5.8V11.6C19.5 16.4 16.2 19.8 12 21.4C7.8 19.8 4.5 16.4 4.5 11.6V5.8Z" fill="none" stroke="var(--cg-muted)" stroke-opacity="0.55" stroke-dasharray="2.5 2.5"/>
  </svg>`,
};

function parseSvg(markup: string, className: string): SVGSVGElement {
  const tpl = document.createElement('template');
  tpl.innerHTML = markup.trim();
  const svg = tpl.content.firstElementChild as SVGSVGElement;
  svg.setAttribute('class', className);
  return svg;
}

export function createAvatarIcon(avatar: AvatarId, className = 'ui-icon avatar-icon'): SVGSVGElement {
  return parseSvg(AVATAR_SVGS[avatar], className);
}

export function createControlIcon(
  icon: ControlIconId,
  className = 'ui-icon control-icon',
): SVGSVGElement {
  return parseSvg(CONTROL_SVGS[icon], className);
}
