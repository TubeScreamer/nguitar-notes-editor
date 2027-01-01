export const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
export const sheet = $('#sheet');

const IS_MAC = /Mac/.test(navigator.platform);
export const COMMAND = IS_MAC ? 'Cmd' : 'Ctrl';
/** Key names as they are printed on this keyboard. */
export const forThisKeyboard = (text: string) => text.replaceAll('Ctrl/Cmd', COMMAND).replaceAll('Alt', IS_MAC ? 'Option' : 'Alt');
/** The key that was pressed, as a Latin letter also while another alphabet is switched on. */
export function latinKey({ key, code, shiftKey }: KeyboardEvent): string {
  if (code === 'Slash' && key === '.') return '/'; // as on Hebrew and Russian keyboards
  const isOtherAlphabet = /^\p{L}$/u.test(key) && !/^\p{Script=Latin}$/u.test(key);
  if (!isOtherAlphabet || !code.startsWith('Key')) return key;
  return shiftKey ? code.slice(3) : code.slice(3).toLowerCase();
}
export const hasCommand = (event: KeyboardEvent | MouseEvent) => event.ctrlKey || event.metaKey;

export const icon = (name: string, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#icon-${name}"/></svg>`;

let toastTimer = 0;
export function toast(message: string): void {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('on');
  clearTimeout(toastTimer);
  const readingTime = Math.max(2600, message.length * 70);
  toastTimer = window.setTimeout(() => element.classList.remove('on'), readingTime);
}

/** Width of one character of the sheet's fixed-width font. */
export const charWidth = (() => {
  const probe = document.createElement('span');
  probe.className = 'probe';
  probe.textContent = 'x'.repeat(100);
  document.body.append(probe);
  const width = probe.getBoundingClientRect().width / 100;
  probe.remove();
  return width;
})();
