/** Whether a version such as 1.10.0 comes after another one. Anything that is no version is never newer. */
export function isNewer(version: string, than: string): boolean {
  const [a, b] = [version, than].map((text) => text.split('.').map(Number));
  const at = a.findIndex((part, i) => part !== b[i]);
  return isVersion(version) && at >= 0 && a[at] > b[at];
}

export const isVersion = (text: string) => /^\d+\.\d+\.\d+$/.test(text);
