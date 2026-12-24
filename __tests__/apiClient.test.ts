import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  apiClient,
  API_BASE_URL,
  DS_API_BASE_URL,
  EXPENSE_API_BASE_URL,
} from '../src/app/api/apiClient';

jest.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => Promise.resolve(store[key] ?? null)),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
      return Promise.resolve();
    }),
    multiRemove: jest.fn((keys: string[]) => {
      keys.forEach(k => delete store[k]);
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      store = {};
      return Promise.resolve();
    }),
  };
});

describe('apiClient', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('exports distinct service base URLs', () => {
    expect(API_BASE_URL).toContain('/auth');
    expect(EXPENSE_API_BASE_URL).toContain('/expense');
    expect(DS_API_BASE_URL).toContain('/ds');
  });

  it('attaches Bearer token when requireAuth is true', async () => {
    await AsyncStorage.setItem('accessToken', 'token-123');
    global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true });

    await apiClient('/expense/v1/?userId=nitish', {
      method: 'GET',
      baseUrl: EXPENSE_API_BASE_URL,
    });

    expect(global.fetch).toHaveBeenCalledWith(
      `${EXPENSE_API_BASE_URL}/expense/v1/?userId=nitish`,
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer token-123',
        }),
      }),
    );
  });

  it('omits Authorization header when requireAuth is false', async () => {
    await AsyncStorage.setItem('accessToken', 'token-123');
    global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true });

    await apiClient('/auth/v1/login', {
      method: 'POST',
      requireAuth: false,
      body: JSON.stringify({ username: 'nitish', password: 'pw' }),
    });

    const callHeaders = (global.fetch as jest.Mock).mock.calls[0][1].headers;
    expect(callHeaders.Authorization).toBeUndefined();
  });

  it('refreshes token on 401 and retries original request once', async () => {
    await AsyncStorage.setItem('accessToken', 'expired-jwt');
    await AsyncStorage.setItem('refreshToken', 'old-refresh');

    global.fetch = jest
      .fn()
      // 1. Initial call returns 401
      .mockResolvedValueOnce({ status: 401, ok: false })
      // 2. Refresh call succeeds with rotated tokens
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        json: async () => ({ accessToken: 'new-jwt', token: 'new-refresh' }),
      })
      // 3. Retried original call succeeds
      .mockResolvedValueOnce({ status: 200, ok: true });

    const res = await apiClient('/expense/v1/', {
      method: 'GET',
      baseUrl: EXPENSE_API_BASE_URL,
    });

    expect(res.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(await AsyncStorage.getItem('accessToken')).toBe('new-jwt');
    expect(await AsyncStorage.getItem('refreshToken')).toBe('new-refresh');

    const retryHeaders = (global.fetch as jest.Mock).mock.calls[2][1].headers;
    expect(retryHeaders.Authorization).toBe('Bearer new-jwt');
  });

  it('clears tokens when refresh fails', async () => {
    await AsyncStorage.setItem('accessToken', 'expired-jwt');
    await AsyncStorage.setItem('refreshToken', 'invalid-refresh');

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({ status: 401, ok: false })
      .mockResolvedValueOnce({ status: 500, ok: false });

    const res = await apiClient('/expense/v1/', {
      method: 'GET',
      baseUrl: EXPENSE_API_BASE_URL,
    });

    expect(res.status).toBe(401);
    expect(AsyncStorage.multiRemove).toHaveBeenCalledWith([
      'accessToken',
      'refreshToken',
    ]);
  });
});
