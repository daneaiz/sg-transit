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
