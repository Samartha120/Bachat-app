import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';

interface HeaderBrandingProps {
  subtitle?: string;
  showRoleBadge?: boolean;
}

export const HeaderBranding: React.FC<HeaderBrandingProps> = ({
  subtitle,
  showRoleBadge = true,
}) => {
  const { user, isAdmin, lockApp } = useAuth();
  const { colors, t } = usePreferences();

  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <View style={styles.brandGroup}>
          <View
            style={[
              styles.logoBadge,
              { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
            ]}
          >
            <Ionicons name="wallet-outline" size={18} color={colors.text} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.brandTitle, { color: colors.text }]}>Bachat</Text>
              <Text style={[styles.brandSeparator, { color: colors.textMuted }]}>•</Text>
              <Text style={[styles.companyName, { color: colors.textSecondary }]} numberOfLines={1}>
                {t('companyName')}
              </Text>
            </View>
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {subtitle || (user?.fullName ? user.fullName : t('appTagline'))}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRight}>
          {showRoleBadge && (
            <View
              style={[
                styles.roleBadge,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.roleDot,
                  { backgroundColor: isAdmin ? colors.success : colors.warning },
                ]}
              />
              <Text style={[styles.roleText, { color: colors.textSecondary }]}>
                {isAdmin ? t('roleAdmin') : t('roleStaff')}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.lockButton,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
            onPress={lockApp}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="lock-closed-outline" size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: 'transparent',
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  brandSeparator: {
    marginHorizontal: 6,
    fontSize: 12,
  },
  companyName: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
    fontWeight: '500',
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  lockButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
