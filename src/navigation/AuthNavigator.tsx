import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ArrowLeft } from 'lucide-react-native';
import type { AuthStackParamList } from './types';
import LoginScreen from '../features/auth/screens/LoginScreen';
import RegisterScreen from '../features/auth/screens/RegisterScreen';
import { colors, fontFamily, layout } from '../theme';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={({ navigation }) => ({
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTitleStyle: {
          fontFamily: fontFamily.sansBold,
          fontSize: 17,
          color: colors.ink,
        },
        headerTintColor: colors.ink,
        headerBackVisible: false,
        headerLeft: () =>
          navigation.canGoBack() ? (
            <TouchableOpacity
              accessibilityLabel="Quay lại"
              onPress={() => navigation.goBack()}
              style={styles.backButton}
              activeOpacity={0.75}
            >
              <ArrowLeft size={20} color={colors.ink} strokeWidth={1.5} />
            </TouchableOpacity>
          ) : null,
      })}
    >
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ title: 'Đăng nhập' }}
      />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ title: 'Đăng ký tài khoản' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  backButton: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -8,
    marginRight: 4,
  },
});
