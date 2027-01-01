import { expect, test } from '@playwright/test';
import { isNewer } from '../../src/core/version';

test('versions are compared by their numbers', () => {
  for (const [version, than] of [['1.1.0', '1.0.9'], ['1.10.0', '1.9.3'], ['2.0.0', '1.99.99'], ['1.1.1', '1.1.0']]) {
    expect(isNewer(version, than), `${version} after ${than}`).toBe(true);
    expect(isNewer(than, version), `${than} after ${version}`).toBe(false);
  }
  expect(isNewer('1.1.0', '1.1.0')).toBe(false);
  for (const text of ['', 'latest', '9', '9.0', '9.0.0-beta', '9.x.0']) expect(isNewer(text, '1.1.0'), text).toBe(false);
});
