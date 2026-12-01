import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, Compass, Gavel, Receipt, User } from 'lucide-react-native';
import type { MainTabsParamList } from './types';
import ExploreScreen from '../features/products/screens/ExploreScreen';
import AuctionsScreen from '../features/auctions/screens/AuctionsScreen';
import OrdersScreen from '../features/orders/screens/OrdersScreen';
import NotificationsScreen from '../features/notifications/screens/NotificationsScreen';
import ProfileScreen from '../features/auth/screens/ProfileScreen';
import { useAppSelector } from '../store';
import { colors, fontFamily, layout, spacing } from '../theme';

const Tab = createBottomTabNavigator<MainTabsParamList>();

function BrandTabHeaderTitle({ title }: { title: string }) {
  return (
    <View style={styles.headerTitleRow}>
      <View style={styles.brandDot} />
      <Text style={styles.headerTitleText}>{title}</Text>
    </View>
  );
}

export default function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const unreadCount = useAppSelector((state) => state.ui.unreadNotificationCount);

  return (
    <Tab.Navigator
      initialRouteName="Explore"
      screenOptions={({ route }) => ({
        headerTitleAlign: 'left',
        headerShadowVisible: false,
        headerStyle: {
          backgroundColor: colors.surface,
          borderBottomWidth: layout.borderWidth,
          borderBottomColor: colors.hairline,
          height: layout.headerHeight + insets.top,
        },
        headerTitle: ({ children }) => <BrandTabHeaderTitle title={children} />,
        tabBarActiveTintColor: colors.vermilion,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: layout.borderWidth,
          borderTopColor: colors.hairline,
          elevation: 0,
          shadowOpacity: 0,
          paddingTop: spacing.xs,
          paddingBottom: Math.max(insets.bottom, spacing.xs),
          height: layout.tabBarHeight + Math.max(insets.bottom, 0),
        },
        tabBarItemStyle: {
          minHeight: layout.minTouchTarget,
        },
        tabBarLabelStyle: {
          fontFamily: fontFamily.sansSemiBold,
          fontSize: 11,
        },
        tabBarIcon: ({ color, size }) => {
          const iconSize = Math.min(size, 22);
          switch (route.name) {
            case 'Explore':
              return <Compass size={iconSize} color={color} strokeWidth={1.5} />;
            case 'Auctions':
              return <Gavel size={iconSize} color={color} strokeWidth={1.5} />;
            case 'Orders':
              return <Receipt size={iconSize} color={color} strokeWidth={1.5} />;
            case 'Notifications':
              return <Bell size={iconSize} color={color} strokeWidth={1.5} />;
            case 'Profile':
              return <User size={iconSize} color={color} strokeWidth={1.5} />;
          }
        },
      })}
    >
      <Tab.Screen
        name="Explore"
        component={ExploreScreen}
        options={{
          title: 'Khám phá',
          tabBarLabel: 'Khám phá',
        }}
      />
      <Tab.Screen
        name="Auctions"
        component={AuctionsScreen}
        options={{
          title: 'Đấu giá',
          tabBarLabel: 'Đấu giá',
        }}
      />
      <Tab.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          title: 'Đơn hàng',
          tabBarLabel: 'Đơn hàng',
        }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          title: 'Thông báo',
          tabBarLabel: 'Thông báo',
          tabBarBadge: unreadCount > 0 ? (unreadCount > 99 ? '99+' : unreadCount) : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.vermilion,
            color: colors.white,
            fontFamily: fontFamily.sansBold,
            fontSize: 10,
          },
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Hồ sơ',
          tabBarLabel: 'Hồ sơ',
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.vermilion,
  },
  headerTitleText: {
    fontFamily: fontFamily.sansBold,
    fontSize: 17,
    letterSpacing: -0.2,
    color: colors.ink,
  },
});
