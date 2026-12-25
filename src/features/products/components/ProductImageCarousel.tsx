import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { ProductImage } from '../../../api/product.api';
import { AppImage } from '../../../components';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';

export interface ProductImageCarouselProps {
  images: ProductImage[];
}

export function ProductImageCarousel({ images }: ProductImageCarouselProps) {
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<ProductImage>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const safeImages = Array.isArray(images) ? images : [];
  const total = safeImages.length;
  const clampedIndex = total > 0 ? Math.min(activeIndex, total - 1) : 0;

  const scrollToIndex = useCallback(
    (nextIndex: number) => {
      if (total <= 1) return;
      const wrapped = (nextIndex + total) % total;
      setActiveIndex(wrapped);
      listRef.current?.scrollToOffset({
        offset: wrapped * width,
        animated: true,
      });
    },
    [total, width]
  );

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0 || total === 0) return;
      const offsetX = event.nativeEvent.contentOffset.x;
      const next = Math.round(offsetX / width);
      setActiveIndex(Math.max(0, Math.min(next, total - 1)));
    },
    [total, width]
  );

  if (total === 0) {
    return (
      <View style={[styles.container, { width, height: (width * 3) / 4 }]}>
        <AppImage uri={null} style={styles.fullImage} placeholderIconSize={36} />
      </View>
    );
  }

  const slideHeight = (width * 3) / 4;

  return (
    <View style={[styles.container, { width, height: slideHeight }]}>
      <FlatList
        ref={listRef}
        data={safeImages}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item, index) => `${item.url}-${index}`}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        getItemLayout={(_data, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={{ width, height: slideHeight }}>
            <AppImage
              key={item.url}
              uri={item.url}
              style={styles.fullImage}
              contentFit="cover"
              placeholderIconSize={36}
            />
          </View>
        )}
      />

      {total > 1 ? (
        <>
          <TouchableOpacity
            style={[styles.navButton, styles.navButtonLeft]}
            onPress={() => scrollToIndex(clampedIndex - 1)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Hình trước"
          >
            <ChevronLeft size={20} color={colors.ink} strokeWidth={1.5} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navButton, styles.navButtonRight]}
            onPress={() => scrollToIndex(clampedIndex + 1)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Hình kế tiếp"
          >
            <ChevronRight size={20} color={colors.ink} strokeWidth={1.5} />
          </TouchableOpacity>
        </>
      ) : null}

      <View style={styles.indicatorPill}>
        <Text style={styles.indicatorText}>
          {clampedIndex + 1} / {total}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: colors.surfaceLow,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
    overflow: 'hidden',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  navButton: {
    position: 'absolute',
    top: '50%',
    marginTop: -(layout.minTouchTarget / 2),
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonLeft: {
    left: spacing.sm,
  },
  navButtonRight: {
    right: spacing.sm,
  },
  indicatorPill: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.ink,
  },
  indicatorText: {
    fontFamily: fontFamily.monoMedium,
    fontSize: 12,
    color: colors.white,
    fontVariant: ['tabular-nums'],
  },
});

export default ProductImageCarousel;

