import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import SignUp from '../src/app/screens/SignUp';
import { AuthContext } from '../src/app/context/AuthContext';
import { ThemeProvider } from '../src/app/context/ThemeContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  multiRemove: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/app/components/FadeInView', () => ({
  FadeInView: ({ children, style }: any) => {
    const ReactLib = require('react');
    const { View } = require('react-native');
    return ReactLib.createElement(View, { style }, children);
  },
}));

describe('SignUp multi-step flow', () => {
  const navigation = { navigate: jest.fn() };

  const renderSignUp = () =>
    ReactTestRenderer.create(
      <ThemeProvider>
        <AuthContext.Provider
          value={{
            isLoggedIn: false,
            isLoading: false,
            userId: null,
            login: jest.fn(),
            logout: jest.fn(),
          }}>
          <SignUp navigation={navigation} />
        </AuthContext.Provider>
      </ThemeProvider>,
    );

  it('starts on step 1 with First name and Last name only', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderSignUp();
    });

    const inputs = tree!.root.findAllByType('TextInput' as any);
    expect(inputs).toHaveLength(2);
    expect(inputs[0].props.placeholder).toBe('John');
    expect(inputs[1].props.placeholder).toBe('Doe');
  });

  it('validates first name before advancing to step 2 and step 3', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = renderSignUp();
    });

    const pressButton = async (label: string) => {
      const btn = tree!.root.findAll(
        node => node.props.title === label && typeof node.props.onPress === 'function',
      )[0];
      await act(async () => {
        btn.props.onPress();
      });
    };

    // Empty first name stays on step 1
    await pressButton('Continue');
    expect(tree!.root.findAllByType('TextInput' as any)).toHaveLength(2);

    // Fill first name and advance to step 2 (Username, Email, Phone)
    await act(async () => {
      tree!.root.findAllByType('TextInput' as any)[0].props.onChangeText('Nitish');
    });
    await pressButton('Continue');

    const step2Inputs = tree!.root.findAllByType('TextInput' as any);
    expect(step2Inputs).toHaveLength(3);
    expect(step2Inputs[0].props.placeholder).toBe('johndoe');

    // Fill username and advance to step 3 (Password, Confirm password)
    await act(async () => {
      step2Inputs[0].props.onChangeText('nitishk');
    });
    await pressButton('Continue');

    const step3Inputs = tree!.root.findAllByType('TextInput' as any);
    expect(step3Inputs).toHaveLength(2);
    expect(step3Inputs[0].props.secureTextEntry).toBe(true);
  });
});
