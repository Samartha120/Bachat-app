package com.shrestha.bachat.service;

import com.shrestha.bachat.dto.LedgerSummaryResponse;
import com.shrestha.bachat.dto.TimeBucketChartPoint;
import com.shrestha.bachat.model.Transaction;
import com.shrestha.bachat.model.TransactionStatus;
import com.shrestha.bachat.model.TransactionType;
import com.shrestha.bachat.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class LedgerEngineService {

    private final TransactionRepository transactionRepository;

    @Transactional(readOnly = true)
    public LedgerSummaryResponse getSummary(String timeBucket) {
        return getSummary(timeBucket, null);
    }

    @Transactional(readOnly = true)
    public LedgerSummaryResponse getSummary(String timeBucket, LocalDate clientDate) {
        String bucket = (timeBucket != null) ? timeBucket.trim().toUpperCase() : "THIS_MONTH";
        LocalDate today = (clientDate != null) ? clientDate : LocalDate.now();
        LocalDate startDate;
        LocalDate endDate;

        switch (bucket) {
            case "TODAY":
                startDate = today;
                endDate = today;
                break;
            case "THIS_WEEK":
                startDate = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                endDate = today.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
                break;
            case "THIS_YEAR":
                startDate = today.with(TemporalAdjusters.firstDayOfYear());
                endDate = today.with(TemporalAdjusters.lastDayOfYear());
                break;
            case "THIS_MONTH":
            default:
                bucket = "THIS_MONTH";
                startDate = today.with(TemporalAdjusters.firstDayOfMonth());
                endDate = today.with(TemporalAdjusters.lastDayOfMonth());
                break;
        }

        // Exact aggregations using BigDecimal
        BigDecimal totalIncome = transactionRepository.sumAmountByTypeAndDateRange(TransactionType.INCOME, startDate, endDate);
        if (totalIncome == null) totalIncome = BigDecimal.ZERO;
        totalIncome = totalIncome.setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalExpenses = transactionRepository.sumAmountByTypeAndDateRange(TransactionType.EXPENSE, startDate, endDate);
        if (totalExpenses == null) totalExpenses = BigDecimal.ZERO;
        totalExpenses = totalExpenses.setScale(2, RoundingMode.HALF_UP);

        BigDecimal netMargin = totalIncome.subtract(totalExpenses);

        BigDecimal priorIncome = transactionRepository.sumAmountByTypeBeforeDate(TransactionType.INCOME, startDate);
        BigDecimal priorExpenses = transactionRepository.sumAmountByTypeBeforeDate(TransactionType.EXPENSE, startDate);
        if (priorIncome == null) priorIncome = BigDecimal.ZERO;
        if (priorExpenses == null) priorExpenses = BigDecimal.ZERO;
        BigDecimal openingSurplus = priorIncome.subtract(priorExpenses).setScale(2, RoundingMode.HALF_UP);

        // Aging receivables: all pending/overdue income transactions
        BigDecimal agingReceivables = transactionRepository.sumAmountByTypeAndStatuses(
                TransactionType.INCOME, List.of(TransactionStatus.PENDING, TransactionStatus.OVERDUE)
        );
        if (agingReceivables == null) agingReceivables = BigDecimal.ZERO;
        agingReceivables = agingReceivables.setScale(2, RoundingMode.HALF_UP);

        // Total overdue receivables
        BigDecimal totalOverdue = transactionRepository.sumAmountByTypeAndStatuses(
                TransactionType.INCOME, List.of(TransactionStatus.OVERDUE)
        );
        if (totalOverdue == null) totalOverdue = BigDecimal.ZERO;
        totalOverdue = totalOverdue.setScale(2, RoundingMode.HALF_UP);

        List<Transaction> transactionsInBucket = transactionRepository
                .findByTransactionDateBetweenOrderByTransactionDateDescCreatedAtDesc(startDate, endDate);

        long totalCount = transactionsInBucket.size();
        long overdueCount = transactionsInBucket.stream().filter(t -> t.getStatus() == TransactionStatus.OVERDUE).count();
        long pendingCount = transactionsInBucket.stream().filter(t -> t.getStatus() == TransactionStatus.PENDING).count();

        // High-fidelity chart data points tailored for react-native-gifted-charts
        List<TimeBucketChartPoint> chartPoints = generateChartPoints(
                bucket, startDate, endDate, openingSurplus, transactionsInBucket
        );

        return LedgerSummaryResponse.builder()
                .timeBucket(bucket)
                .startDate(startDate)
                .endDate(endDate)
                .totalIncome(totalIncome)
                .totalExpenses(totalExpenses)
                .netMargin(netMargin)
                .openingSurplus(openingSurplus)
                .agingReceivables(agingReceivables)
                .totalReceivablesOverdue(totalOverdue)
                .formattedTotalIncome("NPR " + String.format("%,.2f", totalIncome))
                .formattedTotalExpenses("NPR " + String.format("%,.2f", totalExpenses))
                .formattedNetMargin("NPR " + String.format("%,.2f", netMargin))
                .formattedAgingReceivables("NPR " + String.format("%,.2f", agingReceivables))
                .formattedReceivablesOverdue("NPR " + String.format("%,.2f", totalOverdue))
                .totalTransactionsCount(totalCount)
                .overdueTransactionsCount(overdueCount)
                .pendingTransactionsCount(pendingCount)
                .chartPoints(chartPoints)
                .build();
    }

    @SuppressWarnings("null")
    private List<TimeBucketChartPoint> generateChartPoints(
            String bucket, LocalDate startDate, LocalDate endDate, BigDecimal openingSurplus, List<Transaction> transactions) {

        List<TimeBucketChartPoint> points = new ArrayList<>();
        BigDecimal runningSurplus = openingSurplus != null ? openingSurplus : BigDecimal.ZERO;

        switch (bucket) {
            case "TODAY": {
                BigDecimal morningInc = BigDecimal.ZERO, morningExp = BigDecimal.ZERO;
                BigDecimal middayInc = BigDecimal.ZERO, middayExp = BigDecimal.ZERO;
                BigDecimal afternoonInc = BigDecimal.ZERO, afternoonExp = BigDecimal.ZERO;
                BigDecimal eveningInc = BigDecimal.ZERO, eveningExp = BigDecimal.ZERO;

                for (Transaction t : transactions) {
                    int hour = (t.getCreatedAt() != null) ? t.getCreatedAt().getHour() : 12;
                    boolean isIncome = t.getType() == TransactionType.INCOME;
                    BigDecimal amt = t.getAmount();
                    if (hour < 12) {
                        if (isIncome) morningInc = morningInc.add(amt); else morningExp = morningExp.add(amt);
                    } else if (hour < 15) {
                        if (isIncome) middayInc = middayInc.add(amt); else middayExp = middayExp.add(amt);
                    } else if (hour < 18) {
                        if (isIncome) afternoonInc = afternoonInc.add(amt); else afternoonExp = afternoonExp.add(amt);
                    } else {
                        if (isIncome) eveningInc = eveningInc.add(amt); else eveningExp = eveningExp.add(amt);
                    }
                }
                runningSurplus = runningSurplus.add(morningInc.subtract(morningExp));
                points.add(createPoint("Morning", morningInc, morningExp, runningSurplus));

                runningSurplus = runningSurplus.add(middayInc.subtract(middayExp));
                points.add(createPoint("Midday", middayInc, middayExp, runningSurplus));

                runningSurplus = runningSurplus.add(afternoonInc.subtract(afternoonExp));
                points.add(createPoint("Afternoon", afternoonInc, afternoonExp, runningSurplus));

                runningSurplus = runningSurplus.add(eveningInc.subtract(eveningExp));
                points.add(createPoint("Evening", eveningInc, eveningExp, runningSurplus));
                break;
            }
            case "THIS_WEEK": {
                for (int i = 0; i < 7; i++) {
                    LocalDate day = startDate.plusDays(i);
                    String dayLabel = day.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

                    BigDecimal dayIncome = transactions.stream()
                            .filter(t -> t.getTransactionDate().equals(day) && t.getType() == TransactionType.INCOME)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    BigDecimal dayExpense = transactions.stream()
                            .filter(t -> t.getTransactionDate().equals(day) && t.getType() == TransactionType.EXPENSE)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    runningSurplus = runningSurplus.add(dayIncome.subtract(dayExpense));
                    points.add(createPoint(dayLabel, dayIncome, dayExpense, runningSurplus));
                }
                break;
            }
            case "THIS_MONTH": {
                // 4 Week buckets
                int daysInMonth = endDate.getDayOfMonth();
                int weekSize = daysInMonth / 4;
                for (int w = 1; w <= 4; w++) {
                    int wStart = (w - 1) * weekSize + 1;
                    int wEnd = (w == 4) ? daysInMonth : w * weekSize;
                    LocalDate chunkStart = startDate.withDayOfMonth(wStart);
                    LocalDate chunkEnd = startDate.withDayOfMonth(wEnd);

                    BigDecimal wIncome = transactions.stream()
                            .filter(t -> !t.getTransactionDate().isBefore(chunkStart) && !t.getTransactionDate().isAfter(chunkEnd) && t.getType() == TransactionType.INCOME)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    BigDecimal wExpense = transactions.stream()
                            .filter(t -> !t.getTransactionDate().isBefore(chunkStart) && !t.getTransactionDate().isAfter(chunkEnd) && t.getType() == TransactionType.EXPENSE)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    runningSurplus = runningSurplus.add(wIncome.subtract(wExpense));
                    points.add(createPoint("W" + w, wIncome, wExpense, runningSurplus));
                }
                break;
            }
            case "THIS_YEAR": {
                for (int m = 1; m <= 12; m++) {
                    final int monthNum = m;
                    String mLabel = java.time.Month.of(m).getDisplayName(TextStyle.SHORT, Locale.ENGLISH);

                    BigDecimal mIncome = transactions.stream()
                            .filter(t -> t.getTransactionDate().getMonthValue() == monthNum && t.getType() == TransactionType.INCOME)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    BigDecimal mExpense = transactions.stream()
                            .filter(t -> t.getTransactionDate().getMonthValue() == monthNum && t.getType() == TransactionType.EXPENSE)
                            .map(Transaction::getAmount)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);

                    runningSurplus = runningSurplus.add(mIncome.subtract(mExpense));
                    points.add(createPoint(mLabel, mIncome, mExpense, runningSurplus));
                }
                break;
            }
        }

        return points;
    }

    private TimeBucketChartPoint createPoint(String label, BigDecimal income, BigDecimal expense, BigDecimal surplus) {
        BigDecimal inc = income.setScale(2, RoundingMode.HALF_UP);
        BigDecimal exp = expense.setScale(2, RoundingMode.HALF_UP);
        BigDecimal sur = surplus.setScale(2, RoundingMode.HALF_UP);
        return TimeBucketChartPoint.builder()
                .label(label)
                .income(inc)
                .expense(exp)
                .net(inc.subtract(exp))
                .surplus(sur)
                .chartIncomeValue(inc.doubleValue())
                .chartExpenseValue(exp.doubleValue())
                .build();
    }
}
