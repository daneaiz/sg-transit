import { couldntUpdateLabel, isStale, timesGrey, lineCodeFromDataMall, loadGlyph, stopTitle, updatedLabel } from './stopView';

const stop = { code: '83139', name: 'Blk 1', road: 'Some Rd', lat: 1, lng: 1 };

describe('stopTitle', () => {
  it('uses the stop name', () => expect(stopTitle(stop, '83139')).toBe('Blk 1'));
  it('handles unlisted stops', () =>
    expect(stopTitle(undefined, '99999')).toBe('Stop 99999 (no longer listed)'));
});

describe('isStale', () => {
  it('is not stale at exactly 120000', () => expect(isStale(120000, 0)).toBe(false));
  it('is stale at 120001', () => expect(isStale(120001, 0)).toBe(true));
  it('is not stale before first success', () => expect(isStale(5, undefined)).toBe(false));
});

describe('updatedLabel', () => {
  it('shows seconds', () => expect(updatedLabel(10_000, 0, undefined)).toBe('Updated 10 s ago'));
  it('never shows negative seconds', () => expect(updatedLabel(0, 5000, undefined)).toBe('Updated 0 s ago'));
  it('shows minutes on error', () =>
    expect(updatedLabel(180_000, 0, new Error('x'))).toBe("Couldn't update. Last updated 3 min ago"));
  it('shows 0 min just after a success', () =>
    expect(updatedLabel(20_000, 0, new Error('x'))).toBe("Couldn't update. Last updated 0 min ago"));
  it('handles error before any success', () =>
    expect(updatedLabel(1000, undefined, new Error('x'))).toBe("Couldn't update."));
  it('is empty while loading', () => expect(updatedLabel(1000, undefined, undefined)).toBe(''));
});

describe('loadGlyph', () => {
  it('maps loads', () => {
    expect(loadGlyph('SEA')).toBe('●');
    expect(loadGlyph('SDA')).toBe('◐');
    expect(loadGlyph('LSD')).toBe('○');
  });
});

describe('lineCodeFromDataMall', () => {
  it('takes the first two letters', () => {
    expect(lineCodeFromDataMall('NEL')).toBe('NE');
    expect(lineCodeFromDataMall('NSL')).toBe('NS');
    expect(lineCodeFromDataMall('CCL')).toBe('CC');
  });
});

describe('couldntUpdateLabel', () => {
  it('shows minutes since last success', () =>
    expect(couldntUpdateLabel(185_000, 0)).toBe("Couldn't update · 3 min ago"));
  it('says under a minute as 0 min', () =>
    expect(couldntUpdateLabel(20_000, 0)).toBe("Couldn't update · 0 min ago"));
  it('has no time when never succeeded', () =>
    expect(couldntUpdateLabel(20_000, undefined)).toBe("Couldn't update"));
});

describe('timesGrey', () => {
  it('is false when fresh and no error', () => expect(timesGrey(1000, 0, undefined)).toBe(false));
  it('is true on error', () => expect(timesGrey(1000, 0, new Error('x'))).toBe(true));
  it('is true when stale', () => expect(timesGrey(130_000, 0, undefined)).toBe(true));
});
