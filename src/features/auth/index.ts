export { default as SplashScreen } from './screens/SplashScreen';
export { default as LoginScreen } from './screens/LoginScreen';
export { default as RegisterScreen } from './screens/RegisterScreen';
export { default as ProfileScreen } from './screens/ProfileScreen';
export { AuthShell } from './components/AuthShell';
export { GoogleSignInButton } from './components/GoogleSignInButton';
export { PasswordInput } from './components/PasswordInput';
export {
  authKeys,
  clearLocalAuthSession,
  completeSessionFromTokens,
  useAuthBootstrap,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useRegisterMutation,
  useUpdateProfileMutation,
} from './hooks/useAuth';
export { useGoogleAuth, type UseGoogleAuthOptions } from './hooks/useGoogleAuth';
export {
  decodeBase64Url,
  decodeMobileRelayState,
  encodeBase64Url,
  encodeMobileRelayState,
  extractOAuthCallbackParams,
  getGoogleWebCallbackUrl,
  isInactiveAccountError,
  mapAuthErrorMessage,
  type MobileRelayState,
  type OAuthCallbackParams,
} from './utils/googleAuthHelper';
export {
  loginSchema,
  profileSchema,
  registerSchema,
  type LoginFormValues,
  type ProfileFormValues,
  type RegisterFormValues,
} from './schemas/auth.schema';

