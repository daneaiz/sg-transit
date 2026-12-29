import { homeMove } from './motion';

describe('homeMove', () => {
  it('brings planning a trip up, and back down when closed', () => {
    expect(homeMove('home', 'planner')).toBe('rise');
    expect(homeMove('planner', 'home')).toBe('sink');
  });
  it('brings the ride up, and takes its result back down', () => {
    expect(homeMove('planner', 'ride')).toBe('rise');
    expect(homeMove('home', 'ride')).toBe('rise');
    expect(homeMove('ride', 'result')).toBe('fade');
    expect(homeMove('result', 'home')).toBe('sink');
    expect(homeMove('ride', 'home')).toBe('sink');
  });
  it('leads from a result to the next plan', () => expect(homeMove('result', 'planner')).toBe('rise'));
  it('fades to the sticker pack, and from it to the stickers', () => {
    expect(homeMove('result', 'pack')).toBe('fade');
    expect(homeMove('pack', 'home')).toBe('fade');
  });
  it('fades to the welcome and on from it', () => {
    expect(homeMove('loading', 'welcome')).toBe('fade');
    expect(homeMove('home', 'welcome')).toBe('fade');
    expect(homeMove('welcome', 'home')).toBe('fade');
  });
  it('only fades in once loaded', () => {
    expect(homeMove('loading', 'home')).toBe('fade');
    expect(homeMove('loading', 'ride')).toBe('fade');
  });
});
