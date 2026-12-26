// Small helpers every part of the toy machine uses.
import settings from '../../state/settings.js';

export const ART = 'assets/art/final/next/till/';
export const el = (cls, tag = 'div') => Object.assign(document.createElement(tag), { className: cls });
export function pic(src, cls = '') { const i = el(cls, 'img'); if (src) i.src = src; i.alt = ''; i.draggable = false; i.decoding = 'async'; return i; }
export function button(cls, label) { const b = el(cls, 'button'); b.type = 'button'; b.setAttribute('aria-label', label); return b; }
export const put = (n, r) => Object.assign(n.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
export const mid = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const calm = () => settings.get().reducedMotion || document.documentElement.classList.contains('reduced-motion') || !!matchMedia?.('(prefers-reduced-motion: reduce)').matches;
