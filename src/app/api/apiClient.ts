import AsyncStorage from '@react-native-async-storage/async-storage';

// Base URL for physical device testing over local network (Host IP)
// AuthService runs on 9898
export const API_BASE_URL = 'https://nitnkumar-expense-ai.hf.space/auth';

// ExpenseService runs on 9820
export const EXPENSE_API_BASE_URL = 'https://nitnkumar-expense-ai.hf.space/expense';

// Data Science / AI Service runs on 8010
export const DS_API_BASE_URL = 'https://nitnkumar-expense-ai.hf.space/ds';

interface FetchOptions extends RequestInit {
  requireAuth?: boolean;
  baseUrl?: string;
}

export const apiClient = async (endpoint: string, options: FetchOptions = {}) => {
  const { requireAuth = true, headers, ...customConfig } = options;

  const config: RequestInit = {
    ...customConfig,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...headers,
    },
  };

  if (requireAuth) {
    const token = await AsyncStorage.getItem('accessToken');
    if (token) {
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      };
    }
  }

  const url = `${options.baseUrl || API_BASE_URL}${endpoint}`;
  let response = await fetch(url, config);

  if (response.status === 401 && requireAuth) {
    const refreshToken = await AsyncStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${API_BASE_URL}/auth/v1/refreshToken`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ token: refreshToken }),
        });

        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          const newAccessToken = refreshData.accessToken || refreshData.access_token;
          const newRefreshToken = refreshData.token || refreshData.refresh_token;

          if (newAccessToken) {
            await AsyncStorage.setItem('accessToken', newAccessToken);
            if (newRefreshToken) {
              await AsyncStorage.setItem('refreshToken', newRefreshToken);
            }
            config.headers = {
              ...config.headers,
              Authorization: `Bearer ${newAccessToken}`,
            };
            response = await fetch(url, config);
          }
        } else {
          await AsyncStorage.multiRemove(['accessToken', 'refreshToken']);
        }
      } catch (err) {
        console.warn('Token refresh failed:', err);
      }
    }
  }

  return response;
};
