import { homeMove } from './motion';

describe('homeMove', () => {
  it('goes sideways into planning a trip and back out', () => {
    expect(homeMove('home', 'planner')).toBe('push');
    expect(homeMove('planner', 'home')).toBe('pop');
  });
  it('brings the ride up, and takes its result back down', () => {
    expect(homeMove('planner', 'ride')).toBe('rise');
    expect(homeMove('home', 'ride')).toBe('rise');
    expect(homeMove('ride', 'result')).toBe('fade');
    expect(homeMove('result', 'home')).toBe('sink');
    expect(homeMove('ride', 'home')).toBe('sink');
  });
  it('leads from a result to the next plan', () => expect(homeMove('result', 'planner')).toBe('push'));
  it('only fades in once loaded', () => {
    expect(homeMove('loading', 'home')).toBe('fade');
    expect(homeMove('loading', 'ride')).toBe('fade');
  });
});
