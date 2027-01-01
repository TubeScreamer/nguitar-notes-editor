import { escapeHtml as esc } from '../core/output';
import { $, forThisKeyboard } from './dom';

/** Names of buttons that show only a sign. */
const DELAY = 350;
const MARGIN = 6;
const tip = $('#tip');
let timer = 0;

export function hideTip(): void {
  clearTimeout(timer);
  tip.hidden = true;
}

function showTip(target: HTMLElement | null, delay: number): void {
  hideTip();
  if (!target) return;
  timer = window.setTimeout(() => {
    const namesItself = !!target.querySelector<HTMLElement>('.when-wide')?.offsetWidth;
    if (!target.isConnected || namesItself) return;
    const { tip: name = '', tipKey } = target.dataset;
    tip.innerHTML = esc(name) + (tipKey ? `<b>${esc(forThisKeyboard(tipKey))}</b>` : '');
    tip.hidden = false;
    const at = target.getBoundingClientRect();
    const centred = at.left + at.width / 2 - tip.offsetWidth / 2;
    tip.style.left = `${Math.max(MARGIN, Math.min(innerWidth - tip.offsetWidth - MARGIN, centred))}px`;
    tip.style.top = `${at.bottom + MARGIN}px`;
  }, delay);
}

export function setUpTips(area: HTMLElement): void {
  const named = (event: Event) => (event.target as Element).closest<HTMLElement>('[data-tip]');
  area.addEventListener('pointerover', (event) => showTip(named(event), DELAY));
  area.addEventListener('pointerleave', hideTip);
  area.addEventListener('pointerdown', hideTip, true);
  area.addEventListener('focusin', (event) => (event.target as Element).matches(':focus-visible') && showTip(named(event), 0));
  area.addEventListener('focusout', hideTip);
}
