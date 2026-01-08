import React, { useEffect } from 'react';
import { View, StyleSheet, Image } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import LoadingSpinner from './LoadingSpinner';
import { theme } from '../../constants/theme';

// Prevent native splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

interface SplashScreenProps {
  onFinish?: () => void;
}

const CustomSplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  useEffect(() => {
    // Hide native splash after a short delay to ensure smooth transition
    const timer = setTimeout(async () => {
      try {
        await SplashScreen.hideAsync();
      } catch {
        // Silently handle error - splash screen may already be hidden
      } finally {
        if (onFinish) {
          onFinish();
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <View style={styles.container}>
      {/* Splash Icon */}
      <View style={styles.iconContainer}>
        <Image
          source={require('../../../assets/images/splash-icon.png')}
          style={styles.icon}
          resizeMode="contain"
        />
      </View>

      {/* Loading Spinner */}
      <View style={styles.spinnerContainer}>
        <LoadingSpinner size={60} color="#fff" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.commonColors.primary, // Match splash background color
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
  },
  iconContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  icon: {
    width: 200,
    height: 200,
    maxWidth: '60%',
    maxHeight: '60%',
  },
  spinnerContainer: {
    position: 'absolute',
    bottom: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default CustomSplashScreen;

