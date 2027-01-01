export const PARTS = ['Intro', 'Verse', 'Pre-Chorus', 'Chorus', 'Bridge', 'Solo', 'Interlude', 'Outro'];

const HEADING = /^(intro|verse|pre-?\s?chorus|chorus|bridge|solo|interlude|breakdown|outro|hook|refrain|coda)(\s*\d+)?\s*:?\s*([x×*]\s*\d+)?$/i;

export const isPart = (text: string) => HEADING.test(text.trim());

/** "verse 2" becomes "Verse 2", "CHORUS x2" becomes "Chorus *2". Other text is left alone. */
export function correctPart(text: string): string {
  const match = text.trim().match(HEADING);
  if (!match) return text;
  const [, typed, number, count] = match;
  const name = typed.toLowerCase().replace(/^pre-?\s?chorus/, 'pre-Chorus');
  return name[0].toUpperCase() + name.slice(1) + (number ? ` ${number.trim()}` : '') + (count ? ` *${count.replace(/\D/g, '')}` : '');
}
