import { favouritesReducer } from './favourites';

describe('favouritesReducer', () => {
  it('appends a new code at the end', () => {
    expect(favouritesReducer(['01012', '83139'], '43091')).toEqual(['01012', '83139', '43091']);
  });
  it('removes a saved code and keeps the order of the rest', () => {
    expect(favouritesReducer(['01012', '83139', '43091'], '83139')).toEqual(['01012', '43091']);
  });
  it('keeps codes as strings (leading zeros)', () => {
    expect(favouritesReducer([], '00481')).toEqual(['00481']);
  });
  it('does not mutate its input', () => {
    const a = ['01012'];
    favouritesReducer(a, '83139');
    expect(a).toEqual(['01012']);
  });
});
