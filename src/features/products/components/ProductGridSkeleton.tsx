import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CardSkeleton } from '../../../components';
import { spacing } from '../../../theme';

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  const rows: number[][] = [];
  for (let i = 0; i < count; i += 2) {
    rows.push(i + 1 < count ? [i, i + 1] : [i]);
  }

  return (
    <View style={styles.container}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((idx) => (
            <View key={idx} style={styles.cell}>
              <CardSkeleton />
            </View>
          ))}
          {row.length === 1 ? <View style={styles.cell} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  cell: {
    flex: 1,
  },
});

export default ProductGridSkeleton;

