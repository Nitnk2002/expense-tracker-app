import React, { useContext } from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../src/app/context/AuthContext';
import { ExpenseContext, ExpenseProvider } from '../src/app/context/ExpenseContext';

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

describe('ExpenseProvider', () => {
  const originalFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('fetches, parses string amounts, and auto-categorizes expenses', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [
        {
          external_id: 'ext-1',
          amount: 'INR 450.00',
          merchant: 'Swiggy',
          currency: 'INR',
          created_at: '2026-12-23T10:00:00Z',
        },
        {
          external_id: 'ext-2',
          amount: '199',
          merchant: 'Uber Trip',
          currency: 'INR',
          category: 'General',
          created_at: '2026-12-23T11:00:00Z',
        },
      ],
    });

    let capturedExpenses: any[] = [];

    const Consumer = () => {
      const { expenses } = useContext(ExpenseContext);
      capturedExpenses = expenses;
      return (
        <View>
          <Text>{expenses.length}</Text>
        </View>
      );
    };

    await act(async () => {
      ReactTestRenderer.create(
        <AuthContext.Provider
          value={{
            isLoggedIn: true,
            isLoading: false,
            userId: 'nitish',
            login: async () => {},
            logout: async () => {},
          }}>
          <ExpenseProvider>
            <Consumer />
          </ExpenseProvider>
        </AuthContext.Provider>,
      );
    });

    expect(capturedExpenses).toHaveLength(2);
    expect(capturedExpenses[0].amount).toBe(450);
    expect(capturedExpenses[0].category).toBe('Food');
    expect(capturedExpenses[1].amount).toBe(199);
    expect(capturedExpenses[1].category).toBe('Transport');
  });
});
