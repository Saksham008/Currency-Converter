import { describe, expect, it } from 'vitest';
import { decodeHistory, encodeHistory, mergeHistory } from '../src/modules/historyFiles.js';

const row = { id: 'original', timestamp: '2026-11-28T10:12:00.000Z', amount: 1234.5, from: 'USD', to: 'EUR', rate: 0.91, result: 1123.395 };

describe.each(['csv', 'xlsx', 'docx'])('%s conversion file', format => {
  it('preserves values and skips an existing conversion on reimport', () => {
    const decoded = decodeHistory(encodeHistory([row], format), format);
    expect(decoded).toEqual([{ ...row, id: expect.any(String) }]);
    expect(mergeHistory([row], decoded)).toEqual([row]);
  });
  it('can import its empty template', () => {
    expect(decodeHistory(encodeHistory([], format), format)).toEqual([]);
  });
});

it('rejects the entire import if a row is invalid', () => {
  const data = encodeHistory([row, { ...row, rate: -1 }], 'csv');
  expect(() => decodeHistory(data, 'csv')).toThrow('row 3');
});
