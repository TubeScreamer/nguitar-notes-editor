const FRETS = 22;
const MARKED = [3, 5, 7, 9, 12, 15, 17, 19, 21];

/** A guitar neck with the frets of the current note lit. */
export function fretboardHtml(names: string[], noteOn: (string: number) => string): string {
  const frets = Array.from({ length: FRETS + 1 }, (_, fret) => fret);
  const strings = names.map((name, string) => {
    const lit = noteOn(string).match(/\d+/g)?.at(-1); // where the finger ends up
    const buttons = frets.map((fret) => `<button tabindex="-1" class="${fret ? '' : 'open'}${Number(lit ?? -1) === fret ? ' lit' : ''}" data-string="${string}" data-fret="${fret}" aria-label="${name.trim()} string fret ${fret}"><span>${fret}</span></button>`);
    return `<div class="neck-name">${name}</div>${buttons.join('')}`;
  });
  const numbers = frets.map((fret) => `<div class="fret-number">${MARKED.includes(fret) ? fret : ''}</div>`);
  return `<div class="fretboard"><div class="neck">${strings.join('')}<div></div>${numbers.join('')}</div></div>`;
}
