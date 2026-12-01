import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences } from '@/context/PreferencesContext';

interface StatusBadgeProps {
  status: 'PAID' | 'PENDING' | 'OVERDUE';
  daysOverdue?: number;
  size?: 'small' | 'medium';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, daysOverdue, size = 'medium' }) => {
  const { colors, t } = usePreferences();

  let bg: string = colors.primaryWash;
  let fg: string = colors.success;
  let iconName: keyof typeof Ionicons.glyphMap = 'checkmark-circle';
  let label = t('paid');

  if (status === 'PENDING') {
    bg = colors.warningWash;
    fg = colors.warning;
    iconName = 'time-outline';
    label = t('pending');
  } else if (status === 'OVERDUE') {
    bg = colors.dangerWash;
    fg = colors.error;
    iconName = 'alert-circle';
    label = daysOverdue ? `${t('overdue')} (${daysOverdue}d)` : t('overdue');
  }

  const isSmall = size === 'small';

  return (
    <View style={[styles.badge, { backgroundColor: bg }, isSmall && styles.badgeSmall]}>
      <Ionicons name={iconName} size={isSmall ? 11 : 13} color={fg} style={{ marginRight: 4 }} />
      <Text style={[styles.text, { color: fg }, isSmall && styles.textSmall]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeSmall: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 5,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
  textSmall: {
    fontSize: 11,
    fontWeight: '600',
  },
});
