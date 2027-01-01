import { $, forThisKeyboard } from './dom';
import { hideTip } from './tips';

const openMenu = () => document.querySelector<HTMLElement>('.menu:popover-open');
const MODIFIERS = ['Shift', 'Control', 'Alt', 'Meta'];

/** Menus open under their button. The browser closes them on Escape or a click elsewhere. */
export function setUpMenus(): void {
  for (const menu of document.querySelectorAll<HTMLElement>('.menu')) {
    const button = $(`[popovertarget="${menu.id}"]`);
    menu.innerHTML = forThisKeyboard(menu.innerHTML);
    menu.addEventListener('beforetoggle', (event) => {
      if ((event as ToggleEvent).newState !== 'open') return;
      const at = button.getBoundingClientRect();
      Object.assign(menu.style, { left: `${at.left}px`, top: `${at.bottom + 5}px` });
      hideTip();
    });
    button.addEventListener('click', (event) => {
      const byKeyboard = event.detail === 0;
      if (byKeyboard) setTimeout(() => menu.matches(':popover-open') && menu.querySelector('button')!.focus());
    });
  }
  document.addEventListener('keydown', onKey, true);
}

/** With a menu open, arrow keys move through it even while the cursor is still in the song. */
function onKey(event: KeyboardEvent): void {
  const menu = openMenu();
  if (!menu || [...MODIFIERS, 'Enter', ' ', 'Escape'].includes(event.key)) return;
  const choices = [...menu.querySelectorAll('button')];
  const at = choices.indexOf(document.activeElement as HTMLButtonElement);
  const last = choices.length - 1;
  const next = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at < 1 ? last : at - 1, Home: 0, End: last }[event.key];
  if (next === undefined) return menu.hidePopover(); // the key goes on to the song
  event.preventDefault();
  event.stopPropagation();
  choices[next].focus();
}

export function onMenuChoice(selector: string, choose: (data: DOMStringMap) => void): void {
  const menu = $(selector);
  menu.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    menu.hidePopover();
    choose(button.dataset);
  });
}
