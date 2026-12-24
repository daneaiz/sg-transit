import { getStopsView, setStopsView } from './stopsView';

describe('stopsView', () => {
  it('starts on Nearby', () => expect(getStopsView()).toBe('nearby'));
  it('remembers the view that was set', () => {
    setStopsView('map');
    expect(getStopsView()).toBe('map');
  });
});
