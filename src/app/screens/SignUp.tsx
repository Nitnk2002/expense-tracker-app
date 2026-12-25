import React, { useState, useContext } from 'react';
import { View, StyleSheet, ScrollView, ToastAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthContext } from '../context/AuthContext';
import { Card } from '../components/Card';
import { FadeInView } from '../components/FadeInView';
import { Typography } from '../components/Typography';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { apiClient } from '../api/apiClient';
import { spacing, rounded } from '../theme/tokens';
import { useTheme } from '../context/ThemeContext';

const TOTAL_STEPS = 3;

const STEP_META = [
  {
    title: 'What is your name?',
    subtitle: 'Step 1 of 3 · Enter your first and last name.',
  },
  {
    title: 'Account details',
    subtitle: 'Step 2 of 3 · Choose a username and contact info.',
  },
  {
    title: 'Set a password',
    subtitle: 'Step 3 of 3 · Secure your account to finish.',
  },
];

const SignUp = ({ navigation }: any) => {
  const { login: contextLogin } = useContext(AuthContext);
  const { colors } = useTheme();

  const [step, setStep] = useState(1);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [userName, setUserName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNo, setPhoneNo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const gotoLogin = () => {
    navigation.navigate('Login');
  };

  const handleNext = () => {
    setStepError(null);
    if (step === 1) {
      if (!firstName.trim()) {
        setStepError('Please enter your first name.');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (!userName.trim()) {
        setStepError('Please choose a username.');
        return;
      }
      if (email.trim() && !email.includes('@')) {
        setStepError('Please enter a valid email address.');
        return;
      }
      setStep(3);
    }
  };

  const handleBack = () => {
    setStepError(null);
    if (step > 1) {
      setStep(step - 1);
    } else {
      gotoLogin();
    }
  };

  const handleSignUpSubmit = async () => {
    setStepError(null);
    if (!password || password.length < 6) {
      setStepError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setStepError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const trimmedUser = userName.trim();
      const response = await apiClient('/auth/v1/signup', {
        method: 'POST',
        requireAuth: false,
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          username: trimmedUser,
          user_name: trimmedUser,
          email: email.trim(),
          password: password,
          phone_number: parseInt(phoneNo, 10) || 0,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const token = data.accessToken || data.access_token;
        const refToken = data.token || data.refresh_token;

        if (token && refToken) {
          const actualUserId = data.user_id || data.id || trimmedUser;
          try {
            const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
            await AsyncStorage.setItem(
              `@profile_${actualUserId}`,
              JSON.stringify({
                name: fullName || trimmedUser,
                email: email.trim(),
                phone: phoneNo.trim(),
              }),
            );
          } catch (e) {
            console.warn('Failed to save local profile data', e);
          }

          await contextLogin(token, refToken, actualUserId);
        }
      } else {
        const errText = await response.text();
        console.warn('Signup failed with status:', response.status, errText);
        const msg = errText || 'Could not create account. Please try again.';
        setStepError(msg);
        ToastAndroid.show(msg, ToastAndroid.LONG);
      }
    } catch (error: any) {
      console.error('Error during SignUp: ', error);
      const msg = error.message || 'Failed to connect to the server.';
      setStepError(msg);
      ToastAndroid.show(msg, ToastAndroid.LONG);
    } finally {
      setLoading(false);
    }
  };

  const currentMeta = STEP_META[step - 1];
  const progressPercent = `${(step / TOTAL_STEPS) * 100}%` as const;

  const dynamicStyles = {
    screen: {
      flex: 1,
      backgroundColor: colors.canvasSoft2,
    },
    progressTrack: {
      backgroundColor: colors.canvasSoft2,
    },
    progressFill: {
      backgroundColor: colors.primary,
      width: progressPercent,
    },
  };

  return (
    <SafeAreaView style={dynamicStyles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <FadeInView delay={0}>
            <Logo size={48} />
          </FadeInView>

          <Card variant="auth" style={styles.authCard}>
            {/* Step Progress Bar */}
            <View style={[styles.progressTrack, dynamicStyles.progressTrack]}>
              <View style={[styles.progressFill, dynamicStyles.progressFill]} />
            </View>

            <View style={styles.header}>
              <Typography variant="displaySm" style={styles.title}>
                {currentMeta.title}
              </Typography>
              <Typography variant="bodySm" style={[styles.subtitle, { color: colors.mute }]}>
                {currentMeta.subtitle}
              </Typography>
            </View>

            {step === 1 && (
              <FadeInView key="step-1" delay={0}>
                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    First name
                  </Typography>
                  <Input
                    placeholder="John"
                    value={firstName}
                    onChangeText={text => {
                      setFirstName(text);
                      if (stepError) setStepError(null);
                    }}
                    autoFocus
                  />
                </View>

                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Last name
                  </Typography>
                  <Input
                    placeholder="Doe"
                    value={lastName}
                    onChangeText={setLastName}
                  />
                </View>
              </FadeInView>
            )}

            {step === 2 && (
              <FadeInView key="step-2" delay={0}>
                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Username
                  </Typography>
                  <Input
                    placeholder="johndoe"
                    value={userName}
                    onChangeText={text => {
                      setUserName(text);
                      if (stepError) setStepError(null);
                    }}
                    autoCapitalize="none"
                    autoFocus
                  />
                </View>

                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Email
                  </Typography>
                  <Input
                    placeholder="john@example.com"
                    value={email}
                    onChangeText={text => {
                      setEmail(text);
                      if (stepError) setStepError(null);
                    }}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>

                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Phone number
                  </Typography>
                  <Input
                    placeholder="+91 98765 43210"
                    value={phoneNo}
                    onChangeText={setPhoneNo}
                    keyboardType="phone-pad"
                  />
                </View>
              </FadeInView>
            )}

            {step === 3 && (
              <FadeInView key="step-3" delay={0}>
                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Password
                  </Typography>
                  <Input
                    placeholder="At least 6 characters"
                    value={password}
                    onChangeText={text => {
                      setPassword(text);
                      if (stepError) setStepError(null);
                    }}
                    secureTextEntry
                    autoFocus
                  />
                </View>

                <View style={styles.formGroup}>
                  <Typography variant="bodySmStrong" style={styles.label}>
                    Confirm password
                  </Typography>
                  <Input
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChangeText={text => {
                      setConfirmPassword(text);
                      if (stepError) setStepError(null);
                    }}
                    secureTextEntry
                  />
                </View>
              </FadeInView>
            )}

            {stepError ? (
              <Typography variant="caption" style={[styles.errorText, { color: colors.error }]}>
                {stepError}
              </Typography>
            ) : null}

            <View style={styles.actions}>
              {step < TOTAL_STEPS ? (
                <Button title="Continue" onPress={handleNext} disabled={loading} />
              ) : (
                <Button
                  title={loading ? 'Creating account...' : 'Create account'}
                  onPress={handleSignUpSubmit}
                  disabled={loading}
                />
              )}

              <Button
                title={step === 1 ? 'Back to sign in' : 'Back'}
                variant="secondary"
                onPress={handleBack}
                disabled={loading}
                style={styles.secondaryButton}
              />
            </View>
          </Card>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    flex: 1,
  },
  authCard: {
    width: '100%',
    maxWidth: 400,
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  progressTrack: {
    height: 4,
    width: '100%',
    borderRadius: rounded.full,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  progressFill: {
    height: '100%',
    borderRadius: rounded.full,
  },
  header: {
    marginBottom: spacing.lg,
  },
  title: {
    marginBottom: spacing.xxs,
  },
  subtitle: {
    // Dynamic color
  },
  formGroup: {
    marginBottom: spacing.md,
  },
  label: {
    marginBottom: spacing.xxs,
    marginLeft: spacing.xxs,
  },
  errorText: {
    marginBottom: spacing.sm,
  },
  actions: {
    marginTop: spacing.sm,
  },
  secondaryButton: {
    marginTop: spacing.md,
  },
});

export default SignUp;
