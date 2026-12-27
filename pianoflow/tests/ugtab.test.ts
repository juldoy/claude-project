import { describe, expect, it } from 'vitest';
import { parseUgSearch } from '../src/lib/ugtab';

const page = (results: object[]) => `<div class="js-store" data-content="${JSON.stringify({ store: { page: { data: { results } } } }).replace(/"/g, '&quot;').replace(/&(?!quot;)/g, '&amp;')}"></div>`;

describe('parseUgSearch', () => {
  it('picks the most voted chord sheet, skipping pro/marketing entries', () => {
    const html = page([
      { tab_url: 'https://www.ultimate-guitar.com/pro/?tab_id=1', marketing_type: 'TabPro' },
      { type: 'Tabs', votes: 99999, rating: 4.9, tab_url: 'https://tabs.ultimate-guitar.com/tab/a/b-tabs-1' },
      { type: 'Chords', votes: 6165, rating: 4.85, tab_url: 'https://tabs.ultimate-guitar.com/tab/jeff-buckley/hallelujah-chords-27336' },
      { type: 'Chords', votes: 58561, rating: 4.88, tab_url: 'https://tabs.ultimate-guitar.com/tab/jeff-buckley/hallelujah-chords-198052' },
    ]);
    expect(parseUgSearch(html)).toBe('https://tabs.ultimate-guitar.com/tab/jeff-buckley/hallelujah-chords-198052');
  });
  it('returns null when nothing usable', () => {
    expect(parseUgSearch('<html></html>')).toBeNull();
    expect(parseUgSearch(page([]))).toBeNull();
  });
});
