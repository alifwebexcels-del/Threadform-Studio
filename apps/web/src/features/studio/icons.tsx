import type { SVGProps } from 'react';

const paths = {
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
  save: <><path d="M5 3h12l4 4v14H3V3h2Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V3H5a2 2 0 0 0-2 2v11h2"/></>,
  undo: <><path d="m9 5-6 6 6 6"/><path d="M3 11h11a6 6 0 0 1 6 6v2"/></>,
  redo: <><path d="m15 5 6 6-6 6"/><path d="M21 11H10a6 6 0 0 0-6 6v2"/></>,
  grid: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></>,
  ruler: <><path d="m3 16 13-13 5 5L8 21l-5-5Z"/><path d="m12 7 3 3m-6 0 2 2m-5 1 3 3"/></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 7"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  unlock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/></>,
  snap: <><path d="M4 4v9a8 8 0 0 0 16 0V4h-5v9a3 3 0 0 1-6 0V4Z"/><path d="M4 8h5m6 0h5"/></>,
  dimensions: <><path d="M3 7V3h4m10 0h4v4M3 17v4h4m10 0h4v-4M7 12h10m-8-2-2 2 2 2m6-4 2 2-2 2"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  chevron: <path d="m7 10 5 5 5-5"/>,
  shirt: <path d="m8 3-6 4 3 6 3-2v10h8V11l3 2 3-6-6-4a4 4 0 0 1-8 0Z"/>,
  move: <><path d="M12 2v20M2 12h20m-13-7 3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/></>,
  text: <><path d="M4 7V4h16v3M12 4v16m-4 0h8"/></>,
  shape: <><rect x="3" y="3" width="12" height="12" rx="2"/><circle cx="16" cy="16" r="5"/></>,
  trash: <><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></>,
  palette: <><path d="M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-4 2 2 0 0 1 1-4h2c4 0 3-10-6-10Z"/><path d="M7 10h.1M11 7h.1M16 8h.1"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  message: <path d="M21 11.5a9 9 0 0 1-9 9 9.7 9.7 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5Z"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  folder: <path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3V6Z"/>,
  sliders: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></>,
} as const;

export type IconName = keyof typeof paths;

export function BrandMark() {
  return <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
    <rect width="36" height="36" rx="11" fill="#173e38" />
    <path d="M7 11.5 18 6l11 5.5-11 5.6Z" fill="#c7f1da" />
    <path d="m7 17 11 5.6L29 17v4.2L18 27 7 21.2Z" fill="#83c8a5" />
  </svg>;
}

export function ZoneGlyph({ zone }: { zone: 'front' | 'back' | 'left' | 'right' | 'neck' }) {
  const positions = {
    front: [13, 12, 8, 6], back: [12, 11, 10, 11],
    left: [24, 8, 5, 6], right: [5, 8, 5, 6], neck: [14, 7, 6, 4],
  } as const;
  const [x, y, width, height] = positions[zone];
  return <svg viewBox="0 0 34 32" width="34" height="32" aria-hidden="true">
    <path d="m12 4-8 4-3 7 7 3 2-4v14h14V14l2 4 7-3-3-7-8-4c-1 4-9 4-10 0Z"
      fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <rect x={x} y={y} width={width} height={height} rx="1.2" fill="currentColor" opacity=".8" />
  </svg>;
}

export function Icon({ name, size = 18, ...props }: SVGProps<SVGSVGElement> & { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
