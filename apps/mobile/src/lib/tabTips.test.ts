import { NEW_TABS, tabTip, tipPlace } from './tabTips';

const fresh = { onMap: false, held: false };

it('has something to say about every tab but Home', () => {
  expect(tabTip('quest', fresh)).toBeNull();
  for (const tab of NEW_TABS) expect(tabTip(tab, fresh)?.text.length).toBeGreaterThan(20);
});

it('says what the compass does next, and offers a first sticker only to those without one', () => {
  expect(tabTip('explore', fresh)?.text).toContain('explore by map');
  expect(tabTip('explore', { ...fresh, onMap: true })?.text).toContain('in a list');
  expect(tabTip('badges', fresh)?.text).toContain('first trip');
  expect(tabTip('badges', { ...fresh, held: true })?.text).not.toContain('first trip');
});

it('keeps the bubble on the screen, with Nyala above his tab', () => {
  expect(tipPlace(2, 5, 390, 300)).toEqual({ middle: 195, left: 45 });
  expect(tipPlace(1, 5, 390, 300)).toEqual({ middle: 117, left: 16 });
  expect(tipPlace(4, 5, 390, 300)).toEqual({ middle: 351, left: 74 });
});
