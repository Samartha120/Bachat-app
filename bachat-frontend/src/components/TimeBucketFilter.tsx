import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { TimeBucket } from '@/context/LedgerContext';
import { usePreferences } from '@/context/PreferencesContext';

interface TimeBucketFilterProps {
  selected: TimeBucket;
  onSelect: (bucket: TimeBucket) => void;
}

export const TimeBucketFilter: React.FC<TimeBucketFilterProps> = ({ selected, onSelect }) => {
  const { colors, t } = usePreferences();

  const buckets: { id: TimeBucket; label: string }[] = [
    { id: 'TODAY', label: t('today') },
    { id: 'THIS_WEEK', label: t('week') },
    { id: 'THIS_MONTH', label: t('month') },
    { id: 'THIS_YEAR', label: t('year') },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {buckets.map(b => {
        const isActive = selected === b.id;
        return (
          <Pressable
            key={b.id}
            style={[
              styles.pill,
              isActive && {
                backgroundColor: colors.elevated,
                borderWidth: 1,
                borderColor: colors.borderStrong,
              },
            ]}
            onPress={() => onSelect(b.id)}
          >
            <Text style={[styles.text, { color: isActive ? colors.text : colors.textMuted }]}>
              {b.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    marginHorizontal: 20,
    marginVertical: 10,
  },
  pill: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
  },
});
