import { api } from './api';

describe('api without EXPO_PUBLIC_API_URL', () => {
  const saved = process.env.EXPO_PUBLIC_API_URL;
  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });
  afterEach(() => {
    if (saved !== undefined) process.env.EXPO_PUBLIC_API_URL = saved;
  });
  it('rejects with a clear error instead of calling localhost', async () => {
    await expect(api.arrivals('83139')).rejects.toThrow('EXPO_PUBLIC_API_URL is not set');
    await expect(api.alerts()).rejects.toThrow('EXPO_PUBLIC_API_URL is not set');
  });
});

describe('api.tripPlans', () => {
  const saved = process.env.EXPO_PUBLIC_API_URL;
  const fetchMock = jest.fn(async (_url: string) => ({ ok: true, json: async () => ({ plans: [] }) }));
  beforeEach(() => {
    process.env.EXPO_PUBLIC_API_URL = 'https://api.example';
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = saved;
  });
  it('asks with places rounded to 4 decimals, so nearby requests share the cache', async () => {
    await api.tripPlans({ lat: 1.3052149, lng: 103.90241 }, { lat: 1.40971234, lng: 103.9 });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.example/api/onemap/trip?from=1.3052,103.9024&to=1.4097,103.9');
  });
});
