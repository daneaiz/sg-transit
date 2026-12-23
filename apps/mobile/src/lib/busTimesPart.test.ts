import { getPart, setPart } from './busTimesPart';

describe('busTimesPart', () => {
  it('starts on Nearby', () => expect(getPart()).toBe('nearby'));
  it('remembers the part that was set', () => {
    setPart('saved');
    expect(getPart()).toBe('saved');
  });
});
