import { getStopsView, onStopsView, swapStopsView } from './stopsView';

describe('stopsView', () => {
  it('starts on Nearby', () => expect(getStopsView()).toBe('nearby'));
  it('swaps to the map and back, telling whoever listens', () => {
    const heard = jest.fn();
    const stop = onStopsView(heard);
    swapStopsView();
    expect(getStopsView()).toBe('map');
    swapStopsView();
    expect(getStopsView()).toBe('nearby');
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    swapStopsView();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
