/** String names from the thinnest string to the thickest. The ids are stored in session files. */
export const TUNINGS = {
  std: { name: 'Standard', strings: ['e', 'B', 'G', 'D', 'A', 'E'] },
  dropd: { name: 'Drop D', strings: ['e', 'B', 'G', 'D', 'A', 'D'] },
  half: { name: 'Half step down', strings: ['eb', 'Bb', 'Gb', 'Db', 'Ab', 'Eb'] },
  openg: { name: 'Open G', strings: ['d', 'B', 'G', 'D', 'G', 'D'] },
  dadgad: { name: 'DADGAD', strings: ['d', 'A', 'G', 'D', 'A', 'D'] },
};

export type Tuning = keyof typeof TUNINGS;

/** String names padded to one width, so that the strings start in the same column. */
export function stringNames(tuning: Tuning): string[] {
  const { strings } = TUNINGS[tuning];
  const width = Math.max(...strings.map((name) => name.length));
  return strings.map((name) => name.padEnd(width));
}
