import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions, TouchableOpacity, ScrollView } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { ChartDataPoint, TimeBucket } from '@/context/LedgerContext';
import { CONFIG } from '@/constants/Config';
import { usePreferences } from '@/context/PreferencesContext';
import { getCurrentDaySlotIndex } from '@/utils/dateTime';

interface FinancialChartProps {
  incomeData: ChartDataPoint[];
  expenseData: ChartDataPoint[];
  surplusData: ChartDataPoint[];
  timeBucket?: TimeBucket;
  onSelectTimeBucket?: (bucket: TimeBucket) => void;
  title?: string;
}

const formatCompact = (num: number): string => {
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${Math.round(num / 1_000)}K`;
  return `${Math.round(num)}`;
};

const formatFullNpr = (num: number): string =>
  `${CONFIG.CURRENCY_SYMBOL} ${Math.abs(Math.round(num)).toLocaleString('en-US')}`;

const computeLiveSlotIndex = (bucket?: TimeBucket): number => {
  const now = new Date();
  if (bucket === 'THIS_WEEK') {
    const jsDay = now.getDay();
    return jsDay === 0 ? 6 : jsDay - 1;
  }
  if (bucket === 'THIS_MONTH') {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const weekSize = Math.max(1, Math.floor(daysInMonth / 4));
    return Math.min(3, Math.floor((now.getDate() - 1) / weekSize));
  }
  if (bucket === 'THIS_YEAR') {
    return now.getMonth();
  }
  return getCurrentDaySlotIndex(now);
};

export const FinancialChart: React.FC<FinancialChartProps> = ({
  incomeData,
  expenseData,
  surplusData,
  timeBucket = 'TODAY',
  onSelectTimeBucket,
  title,
}) => {
  const { colors, t } = usePreferences();
  const [chartMode, setChartMode] = useState<'SURPLUS' | 'FLOW' | 'BARS'>('SURPLUS');
  const [liveSlotIdx, setLiveSlotIdx] = useState<number>(() => computeLiveSlotIndex(timeBucket));
  const count = Math.min(incomeData.length, expenseData.length);

  useEffect(() => {
    setLiveSlotIdx(computeLiveSlotIndex(timeBucket));
    const timer = setInterval(() => {
      setLiveSlotIdx(computeLiveSlotIndex(timeBucket));
    }, 60_000);
    return () => clearInterval(timer);
  }, [timeBucket]);

  const currentSlotIdx = Math.min(Math.max(0, liveSlotIdx), Math.max(0, count - 1));

  const translateLabel = (raw: string): string => {
    if (raw === 'Morning') return t('slotMorning');
    if (raw === 'Midday') return t('slotMidday');
    if (raw === 'Afternoon') return t('slotAfternoon');
    if (raw === 'Evening') return t('slotEvening');
    return raw;
  };

  // Default to latest slot with real activity, or current active clock slot
  const defaultIdx = useMemo(() => {
    for (let i = count - 1; i >= 0; i--) {
      if ((incomeData[i]?.value || 0) > 0 || (expenseData[i]?.value || 0) > 0) {
        return i;
      }
    }
    return currentSlotIdx;
  }, [incomeData, expenseData, count, currentSlotIdx]);

  const [selectedIndex, setSelectedIndex] = useState<number>(defaultIdx);

  useEffect(() => {
    setSelectedIndex(defaultIdx);
  }, [defaultIdx, count, timeBucket]);

  const screenWidth = Dimensions.get('window').width;
  const yAxisW = 46;
  // Exact inner chart plot width = screenWidth - horizontalMargins(40) - cardPadding(36) - yAxisW(46)
  const plotWidth = Math.max(200, screenWidth - 76 - yAxisW);

  const safeIdx = Math.min(Math.max(0, selectedIndex), Math.max(0, count - 1));
  const selectedIncome = incomeData[safeIdx]?.value || 0;
  const selectedExpense = expenseData[safeIdx]?.value || 0;
  const selectedPeriodNet = selectedIncome - selectedExpense;
  const selectedRunningSurplus = surplusData[safeIdx]?.value ?? selectedPeriodNet;
  const selectedLabel = translateLabel(incomeData[safeIdx]?.label || '—');
  const isCurrentSlotSelected = safeIdx === currentSlotIdx;

  // Geometry so Morning / Midday / Afternoon / Evening NEVER clip on left or right edges
  const isDense = count > 7;
  const edgePad = count <= 4 ? Math.max(42, Math.round(plotWidth * 0.16)) : count <= 7 ? 24 : 20;
  const lineSpacing =
    count > 1
      ? count <= 7
        ? Math.max(28, Math.floor((plotWidth - edgePad * 2) / (count - 1)))
        : 42
      : 60;

  const flowMax = useMemo(() => {
    const rawMax = Math.max(
      ...incomeData.map(d => d.value || 0),
      ...expenseData.map(d => d.value || 0),
      0
    );
    return rawMax > 0 ? Math.ceil(rawMax * 1.18) : 10000;
  }, [incomeData, expenseData]);

  const { surplusOffset, surplusMax } = useMemo(() => {
    const vals = surplusData.slice(0, count).map(d => d.value || 0);
    if (vals.length === 0) return { surplusOffset: 0, surplusMax: 10000 };

    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const spread = maxVal - minVal;

    // Zoom Y-axis above zero when positive opening balance dwarfs intraday steps
    if (minVal > 0 && spread < minVal * 0.45) {
      const base = Math.max(0, Math.floor((minVal * 0.78) / 1000) * 1000);
      const topSpan = Math.max(5000, Math.ceil((maxVal - base) * 1.25));
      return { surplusOffset: base, surplusMax: topSpan };
    }

    const posMax = Math.max(0, maxVal);
    return {
      surplusOffset: 0,
      surplusMax: posMax > 0 ? Math.ceil(posMax * 1.15) : 10000,
    };
  }, [surplusData, count]);

  const renderPointLabel = (lbl: string, idx: number, isLive: boolean) => {
    const active = idx === safeIdx;
    const textW = count <= 4 ? 64 : isDense ? 36 : 38;
    return (
      <View style={{ width: '100%', alignItems: 'center' }}>
        <Text
          numberOfLines={1}
          style={{
            width: textW,
            textAlign: 'center',
            color: active ? colors.text : isLive ? colors.primaryBright : colors.textMuted,
            fontSize: isDense ? 10 : count <= 4 ? 10.5 : 10,
            fontWeight: active || isLive ? '700' : '500',
          }}
        >
          {lbl}
        </Text>
      </View>
    );
  };

  const surplusPoints = useMemo(
    () =>
      surplusData.slice(0, count).map((d, idx) => {
        const lbl = translateLabel(d.label);
        const isLive = idx === currentSlotIdx;
        return {
          value: Math.max(0, d.value || 0),
          label: lbl,
          labelComponent: () => renderPointLabel(lbl, idx, isLive),
          dataPointColor: idx === safeIdx ? colors.info : isLive ? colors.primaryBright : colors.success,
          dataPointsRadius: idx === safeIdx ? 5 : isLive ? 4.5 : 3.5,
        };
      }),
    [surplusData, count, safeIdx, currentSlotIdx, isDense, colors, t]
  );

  const lineIncomePoints = useMemo(
    () =>
      incomeData.slice(0, count).map((d, idx) => {
        const lbl = translateLabel(d.label);
        const isLive = idx === currentSlotIdx;
        return {
          value: d.value || 0,
          label: lbl,
          labelComponent: () => renderPointLabel(lbl, idx, isLive),
          dataPointColor: idx === safeIdx ? colors.success : isLive ? colors.primaryBright : colors.surface,
        };
      }),
    [incomeData, count, safeIdx, currentSlotIdx, isDense, colors, t]
  );

  const lineExpensePoints = useMemo(
    () =>
      expenseData.slice(0, count).map(d => ({
        value: d.value || 0,
      })),
    [expenseData, count]
  );

  const barConfig = useMemo(() => {
    const items: any[] = [];
    const innerBarGap = 4;
    const barSidePad = count <= 4 ? 18 : count <= 7 ? 8 : 12;
    const barW =
      count > 7
        ? 10
        : count > 4
          ? Math.min(10, Math.max(6, Math.floor((plotWidth - barSidePad * 2 - (count - 1) * 10) / (count * 2)) - 2))
          : Math.min(14, Math.max(10, Math.floor((plotWidth - barSidePad * 2 - (count - 1) * 26) / (count * 2)) - 2));
    const pairW = barW * 2 + innerBarGap;
    const groupGap =
      count > 7
        ? 16
        : count > 1
          ? Math.max(8, Math.floor((plotWidth - barSidePad * 2 - count * pairW) / (count - 1)))
          : 24;

    for (let i = 0; i < count; i++) {
      const inc = incomeData[i];
      const exp = expenseData[i];
      const isSelected = i === safeIdx;
      const isLive = i === currentSlotIdx;
      const lbl = translateLabel(inc?.label || '');
      items.push({
        value: inc?.value || 0,
        label: lbl,
        spacing: innerBarGap,
        labelWidth: pairW,
        labelComponent: () => (
          <View style={{ width: '100%', alignItems: 'center' }}>
            <Text
              numberOfLines={1}
              style={{
                width: count <= 4 ? 58 : isDense ? 32 : 34,
                textAlign: 'center',
                color: isSelected ? colors.text : isLive ? colors.primaryBright : colors.textMuted,
                fontSize: isDense ? 10 : count <= 4 ? 10.5 : 10,
                fontWeight: isSelected || isLive ? '700' : '500',
              }}
            >
              {lbl}
            </Text>
          </View>
        ),
        frontColor: isSelected ? colors.primaryBright : colors.success,
        onPress: () => setSelectedIndex(i),
      });
      items.push({
        value: exp?.value || 0,
        frontColor: isSelected ? '#F87171' : colors.error,
        onPress: () => setSelectedIndex(i),
        spacing: i === count - 1 ? 0 : groupGap,
      });
    }
    return { items, barW, barSidePad };
  }, [incomeData, expenseData, count, safeIdx, currentSlotIdx, isDense, plotWidth, colors, t]);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Card Header + Live Time Badge */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.text }]}>{title || t('cashFlow')}</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>{t('chartSub')}</Text>
        </View>
        {count > 0 && (
          <View style={[styles.liveTimeBadge, { backgroundColor: colors.primaryWash, borderColor: colors.borderStrong }]}>
            <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.liveBadgeText, { color: colors.success }]}>
              {translateLabel(incomeData[currentSlotIdx]?.label || '')}
            </Text>
          </View>
        )}
      </View>

      {/* Synchronized Period Scope Pills inside Cash Flow (Today / W1–W4 / Week / Year) */}
      {onSelectTimeBucket && (
        <View style={styles.bucketRow}>
          {(
            [
              { id: 'TODAY', label: t('scopeDay') },
              { id: 'THIS_MONTH', label: t('scopeWeeks') },
              { id: 'THIS_WEEK', label: t('scopeWeek') },
              { id: 'THIS_YEAR', label: t('scopeYear') },
            ] as const
          ).map(b => {
            const active = timeBucket === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                style={[
                  styles.bucketChip,
                  { backgroundColor: colors.canvas, borderColor: colors.border },
                  active && { backgroundColor: colors.primaryWash, borderColor: colors.primaryBright },
                ]}
                onPress={() => onSelectTimeBucket(b.id)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.bucketChipText,
                    { color: active ? colors.success : colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {b.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Mode Segmented Toggle */}
      <View style={[styles.modeSwitch, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
        {(
          [
            { id: 'SURPLUS', label: t('modeSurplus') },
            { id: 'FLOW', label: t('modeFlow') },
            { id: 'BARS', label: t('modeBars') },
          ] as const
        ).map(m => {
          const active = chartMode === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              style={[
                styles.modeBtn,
                active && { backgroundColor: colors.elevated, borderColor: colors.borderStrong, borderWidth: 1 },
              ]}
              onPress={() => setChartMode(m.id)}
              activeOpacity={0.75}
            >
              <Text style={[styles.modeBtnText, { color: active ? colors.text : colors.textMuted }]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Live Selected Period Inspector */}
      <View style={[styles.inspectorCard, { backgroundColor: colors.canvas, borderColor: colors.border }]}>
        <View style={styles.inspectorLeft}>
          <Text style={[styles.inspectorPeriod, { color: colors.textMuted }]} numberOfLines={1}>
            {selectedLabel}
            {isCurrentSlotSelected ? ` (${t('slotNow')})` : ''} •{' '}
            {chartMode === 'SURPLUS' ? t('runningSurplus') : t('netLabel')}
          </Text>
          <Text
            style={[
              styles.inspectorNet,
              {
                color:
                  chartMode === 'SURPLUS'
                    ? selectedRunningSurplus >= 0
                      ? colors.success
                      : colors.error
                    : selectedPeriodNet >= 0
                      ? colors.success
                      : colors.error,
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {chartMode === 'SURPLUS'
              ? `${selectedRunningSurplus >= 0 ? '' : '- '}${formatFullNpr(selectedRunningSurplus)}`
              : `${selectedPeriodNet >= 0 ? '+ ' : '- '}${formatFullNpr(selectedPeriodNet)}`}
          </Text>
        </View>

        <View style={styles.inspectorRight}>
          <View style={styles.inspectorMetricRow}>
            <View style={[styles.dot, { backgroundColor: colors.success }]} />
            <Text style={[styles.inspectorMetricLabel, { color: colors.textMuted }]}>{t('inLabel')}</Text>
            <Text style={[styles.inspectorMetricVal, { color: colors.text }]}>
              {formatFullNpr(selectedIncome)}
            </Text>
          </View>
          <View style={styles.inspectorMetricRow}>
            <View style={[styles.dot, { backgroundColor: colors.error }]} />
            <Text style={[styles.inspectorMetricLabel, { color: colors.textMuted }]}>{t('outLabel')}</Text>
            <Text style={[styles.inspectorMetricVal, { color: colors.text }]}>
              {formatFullNpr(selectedExpense)}
            </Text>
          </View>
        </View>
      </View>

      {/* Chart Canvas */}
      <View style={styles.chartWrapper}>
        {count > 0 && chartMode === 'SURPLUS' ? (
          <LineChart
            data={surplusPoints}
            areaChart
            curved
            curvature={0.22}
            height={165}
            width={plotWidth}
            disableScroll={count <= 7}
            spacing={lineSpacing}
            initialSpacing={edgePad}
            endSpacing={edgePad}
            labelsExtraHeight={6}
            yAxisOffset={surplusOffset}
            maxValue={surplusMax}
            noOfSections={4}
            color1={colors.success}
            thickness1={2.8}
            startFillColor1="rgba(34, 197, 94, 0.22)"
            endFillColor1="rgba(34, 197, 94, 0.01)"
            startOpacity1={0.85}
            endOpacity1={0.05}
            hideDataPoints={false}
            dataPointsRadius={4}
            dataPointsColor1={colors.success}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            xAxisTextNumberOfLines={1}
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11, fontWeight: '500' }}
            yAxisLabelWidth={yAxisW}
            rulesType="dashed"
            dashWidth={4}
            dashGap={4}
            rulesColor={colors.chartGrid}
            formatYLabel={(val: string) => formatCompact(parseFloat(val) || 0)}
            isAnimated
            animationDuration={400}
            focusEnabled
            onFocus={(_item: any, idx: number) => {
              if (typeof idx === 'number' && idx >= 0 && idx < count) {
                setSelectedIndex(idx);
              }
            }}
            pointerConfig={{
              pointerStripHeight: 155,
              pointerStripColor: colors.pointerStrip,
              pointerStripWidth: 1.5,
              pointerColor: colors.text,
              radius: 5,
              pointerLabelWidth: 110,
              pointerLabelHeight: 36,
              activatePointersOnLongPress: false,
              autoAdjustPointerLabelPosition: true,
              pointerLabelComponent: (items: any[]) => {
                const val = (items?.[0]?.value ?? 0) + surplusOffset;
                return (
                  <View style={[styles.tooltipBox, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
                    <Text style={[styles.tooltipIncome, { color: colors.success }]}>
                      {formatCompact(val)}
                    </Text>
                  </View>
                );
              },
            }}
          />
        ) : count > 0 && chartMode === 'FLOW' ? (
          <LineChart
            data={lineIncomePoints}
            data2={lineExpensePoints}
            areaChart
            curved
            curvature={0.22}
            height={165}
            width={plotWidth}
            disableScroll={count <= 7}
            spacing={lineSpacing}
            initialSpacing={edgePad}
            endSpacing={edgePad}
            labelsExtraHeight={6}
            maxValue={flowMax}
            noOfSections={4}
            color1={colors.success}
            color2={colors.error}
            thickness1={2.5}
            thickness2={2}
            startFillColor1="rgba(34, 197, 94, 0.20)"
            endFillColor1="rgba(34, 197, 94, 0.01)"
            startOpacity1={0.85}
            endOpacity1={0.05}
            startFillColor2="rgba(239, 68, 68, 0.14)"
            endFillColor2="rgba(239, 68, 68, 0.01)"
            startOpacity2={0.8}
            endOpacity2={0.05}
            hideDataPoints={false}
            dataPointsRadius={3.5}
            dataPointsColor1={colors.success}
            dataPointsColor2={colors.error}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            xAxisTextNumberOfLines={1}
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11, fontWeight: '500' }}
            yAxisLabelWidth={yAxisW}
            rulesType="dashed"
            dashWidth={4}
            dashGap={4}
            rulesColor={colors.chartGrid}
            formatYLabel={(val: string) => formatCompact(parseFloat(val) || 0)}
            isAnimated
            animationDuration={400}
            focusEnabled
            onFocus={(_item: any, idx: number) => {
              if (typeof idx === 'number' && idx >= 0 && idx < count) {
                setSelectedIndex(idx);
              }
            }}
            pointerConfig={{
              pointerStripHeight: 155,
              pointerStripColor: colors.pointerStrip,
              pointerStripWidth: 1.5,
              pointerColor: colors.text,
              pointer2Color: colors.error,
              radius: 5,
              pointerLabelWidth: 115,
              pointerLabelHeight: 52,
              activatePointersOnLongPress: false,
              autoAdjustPointerLabelPosition: true,
              pointerLabelComponent: (items: any[]) => {
                const incVal = items?.[0]?.value ?? 0;
                const expVal = items?.[1]?.value ?? 0;
                return (
                  <View style={[styles.tooltipBox, { backgroundColor: colors.elevated, borderColor: colors.borderStrong }]}>
                    <Text style={[styles.tooltipIncome, { color: colors.success }]}>+ {formatCompact(incVal)}</Text>
                    <Text style={[styles.tooltipExpense, { color: colors.error }]}>- {formatCompact(expVal)}</Text>
                  </View>
                );
              },
            }}
          />
        ) : count > 0 ? (
          <BarChart
            data={barConfig.items}
            barWidth={barConfig.barW}
            initialSpacing={barConfig.barSidePad}
            endSpacing={barConfig.barSidePad}
            disableScroll={count <= 7}
            barBorderRadius={4}
            noOfSections={4}
            maxValue={flowMax}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            xAxisTextNumberOfLines={1}
            labelsExtraHeight={6}
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11, fontWeight: '500' }}
            yAxisLabelWidth={yAxisW}
            isAnimated
            animationDuration={350}
            height={165}
            width={plotWidth}
            rulesType="dashed"
            dashWidth={4}
            dashGap={4}
            rulesColor={colors.chartGrid}
            formatYLabel={(val: string) => formatCompact(parseFloat(val) || 0)}
          />
        ) : null}
      </View>

      {/* Interactive Period Selector Strip */}
      {count > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.periodStrip, { borderTopColor: colors.border }]}
        >
          {incomeData.slice(0, count).map((p, idx) => {
            const active = idx === safeIdx;
            const isLive = idx === currentSlotIdx;
            return (
              <TouchableOpacity
                key={`${p.label}-${idx}`}
                style={[
                  styles.periodChip,
                  { backgroundColor: colors.canvas, borderColor: colors.border },
                  active && { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
                ]}
                onPress={() => setSelectedIndex(idx)}
                activeOpacity={0.75}
              >
                <View style={styles.periodChipInner}>
                  {isLive && <View style={[styles.chipLiveDot, { backgroundColor: colors.success }]} />}
                  <Text style={[styles.periodChipText, { color: active ? colors.text : colors.textMuted }]}>
                    {translateLabel(p.label)}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 18,
    marginHorizontal: 20,
    marginVertical: 10,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  liveTimeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bucketRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  bucketChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  bucketChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  modeSwitch: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    marginBottom: 12,
  },
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 8,
  },
  modeBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  inspectorCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
    gap: 10,
  },
  inspectorLeft: {
    flex: 1,
  },
  inspectorPeriod: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 3,
  },
  inspectorNet: {
    fontSize: 16,
    fontWeight: '700',
  },
  inspectorRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  inspectorMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  inspectorMetricLabel: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 24,
  },
  inspectorMetricVal: {
    fontSize: 13,
    fontWeight: '600',
  },
  chartWrapper: {
    paddingVertical: 8,
  },
  tooltipBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
  },
  tooltipIncome: {
    fontSize: 12,
    fontWeight: '700',
  },
  tooltipExpense: {
    fontSize: 12,
    fontWeight: '700',
  },
  periodStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    marginTop: 6,
  },
  periodChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  periodChipInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  chipLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  periodChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
