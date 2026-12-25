import React, { useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image, ImageContentFit, ImageStyle } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { colors } from '../theme';

export interface AppImageProps {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  contentFit?: ImageContentFit;
  placeholderIconSize?: number;
}

/**
 * Defensive image component using expo-image with Auction Trust Surface Low (#EFF4FF) fallback
 * whenever uri is null/undefined or fails to load.
 */
export function AppImage({
  uri,
  style,
  containerStyle,
  contentFit = 'cover',
  placeholderIconSize = 24,
}: AppImageProps) {
  const [hasError, setHasError] = useState(false);

  const normalizedUri = typeof uri === 'string' ? uri.trim() : '';
  const showFallback = !normalizedUri || hasError;

  if (showFallback) {
    return (
      <View style={[styles.fallback, style as StyleProp<ViewStyle>, containerStyle]}>
        <ImageOff size={placeholderIconSize} color={colors.muted} strokeWidth={1.5} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: normalizedUri }}
      style={[styles.image, style]}
      contentFit={contentFit}
      transition={150}
      onError={() => setHasError(true)}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.surfaceLow,
  },
  fallback: {
    backgroundColor: colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AppImage;
