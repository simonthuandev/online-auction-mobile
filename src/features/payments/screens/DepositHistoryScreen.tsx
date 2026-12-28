import React, { useCallback, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ChevronRight, Wallet } from 'lucide-react-native';
import type { AuctionDeposit, DepositStatus } from '../../../api/payment.api';
import {
  CardSkeleton,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  StatusBadge,
} from '../../../components';
import { formatVnd } from '../../../lib/money';
import { formatLocalTime } from '../../../lib/time';
import type { AppNavigationProp } from '../../../navigation/types';
import { useAppSelector } from '../../../store';
import { colors, fontFamily, layout, radius, spacing } from '../../../theme';
import { formatCardBrand, useMyDepositsQuery } from '../hooks/usePaymentMethods';

type FilterValue = DepositStatus | 'ALL';

const FILTERS: { value: FilterValue; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'HELD', label: 'Đang giữ' },
  { value: 'APPLIED', label: 'Đã khấu trừ' },
  { value: 'REFUNDED', label: 'Đã hoàn' },
  { value: 'FORFEITED', label: 'Bị tịch thu' },
];

function DepositRow({ item, onPress }: { item: AuctionDeposit; onPress: () => void }) {
  const settledLabel =
    item.status === 'APPLIED'
      ? 'Khấu trừ lúc'
      : item.status === 'REFUNDED'
        ? 'Hoàn lúc'
        : item.status === 'FORFEITED'
          ? 'Tịch thu lúc'
          : null;

  return (
    <TouchableOpacity
      style={styles.row}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      <View style={styles.rowHeader}>
        <Text style={styles.amount}>{formatVnd(item.amount ?? '0')}</Text>
        <StatusBadge domain="deposit" value={item.status} />
      </View>
      <Text style={styles.metaText}>
        Phiên <Text style={styles.mono}>#{(item.auctionId ?? '').slice(0, 8) || '--------'}</Text>
        {' • '}
        {formatCardBrand(item.cardBrand)} <Text style={styles.mono}>**** {item.cardLast4 ?? '----'}</Text>
      </Text>
      <Text style={styles.metaText}>
        Giữ cọc: {item.heldAt ? formatLocalTime(item.heldAt) : 'Chưa cập nhật'}
      </Text>
      {settledLabel ? (
        <Text style={styles.metaText}>
          {settledLabel}: {item.settledAt ? formatLocalTime(item.settledAt) : 'Chưa cập nhật'}
        </Text>
      ) : null}
      <View style={styles.linkRow}>
        <Text style={styles.linkText}>Xem phiên đấu giá</Text>
        <ChevronRight size={16} color={colors.primary} strokeWidth={1.5} />
      </View>
    </TouchableOpacity>
  );
}

function DepositHistoryContent() {
  const navigation = useNavigation<AppNavigationProp>();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [filter, setFilter] = useState<FilterValue>('ALL');

  const depositsQuery = useMyDepositsQuery(filter, isAuthenticated);
  const { refetch } = depositsQuery;

  const handleRefresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const items = depositsQuery.data?.items ?? [];

  return (
    <View style={styles.container}>
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
        >
          {FILTERS.map((option) => {
            const isActive = option.value === filter;
            return (
              <TouchableOpacity
                key={option.value}
                style={[styles.chip, isActive && styles.chipActive]}
                onPress={() => setFilter(option.value)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
              >
                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {depositsQuery.isLoading ? (
        <View style={styles.listContent}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : depositsQuery.isError && !depositsQuery.data ? (
        <View style={styles.listContent}>
          <ErrorState
            title="Không thể tải lịch sử đặt cọc"
            message={depositsQuery.error?.message}
            onRetry={handleRefresh}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={depositsQuery.isRefetching}
              onRefresh={handleRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={<Wallet size={24} color={colors.muted} strokeWidth={1.5} />}
              title="Chưa có lịch sử đặt cọc"
              description="Các khoản cọc khi tham gia phiên đấu giá sẽ hiển thị tại đây."
            />
          }
          renderItem={({ item }) => (
            <DepositRow
              item={item}
              onPress={() => {
                if (item.auctionId) {
                  navigation.navigate('AuctionRoom', { auctionId: item.auctionId });
                }
              }}
            />
          )}
        />
      )}
    </View>
  );
}

export default function DepositHistoryScreen() {
  return (
    <ErrorBoundary>
      <DepositHistoryContent />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  filterBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: layout.borderWidth,
    borderBottomColor: colors.hairline,
  },
  filterContent: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    minHeight: 34,
    justifyContent: 'center',
    borderRadius: radius.full,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.muted,
  },
  chipTextActive: {
    color: colors.white,
  },
  listContent: {
    padding: spacing.lg,
    gap: spacing.md,
    flexGrow: 1,
  },
  row: {
    backgroundColor: colors.surface,
    borderWidth: layout.borderWidth,
    borderColor: colors.hairline,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  amount: {
    fontFamily: fontFamily.monoBold,
    fontVariant: ['tabular-nums'],
    fontSize: 17,
    color: colors.ink,
  },
  metaText: {
    fontFamily: fontFamily.sansRegular,
    fontSize: 13,
    color: colors.muted,
  },
  mono: {
    fontFamily: fontFamily.monoMedium,
    fontVariant: ['tabular-nums'],
  },
  linkRow: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  linkText: {
    fontFamily: fontFamily.sansSemiBold,
    fontSize: 13,
    color: colors.primary,
  },
});

