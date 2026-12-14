import { expect, it } from 'vitest';
import { fmtTime, ratioToMs } from './seekMath';

it('convertit un clic en position, bornée', () => {
  const rect = { left: 100, width: 200 };
  expect(ratioToMs(200, rect, 180_000)).toBe(90_000);
  expect(ratioToMs(50, rect, 180_000)).toBe(0);
  expect(ratioToMs(999, rect, 180_000)).toBe(180_000);
  expect(ratioToMs(150, { left: 0, width: 0 }, 1000)).toBe(0);
  expect(fmtTime(125_000)).toBe('2:05');
});
