package com.shrestha.bachat.service;

import com.shrestha.bachat.dto.LedgerSummaryResponse;
import com.shrestha.bachat.dto.TimeBucketChartPoint;
import com.shrestha.bachat.model.Transaction;
import com.shrestha.bachat.model.TransactionStatus;
import com.shrestha.bachat.model.TransactionType;
import com.shrestha.bachat.repository.TransactionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LedgerEngineServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @InjectMocks
    private LedgerEngineService ledgerEngineService;

    @Test
    void getSummaryTodayGroupsAllFourTimeSlotsAndCarriesOpeningSurplus() {
        LocalDate clientDate = LocalDate.of(2026, 12, 2);

        when(transactionRepository.sumAmountByTypeAndDateRange(TransactionType.INCOME, clientDate, clientDate))
                .thenReturn(new BigDecimal("45000.00"));
        when(transactionRepository.sumAmountByTypeAndDateRange(TransactionType.EXPENSE, clientDate, clientDate))
                .thenReturn(new BigDecimal("18000.00"));
        when(transactionRepository.sumAmountByTypeBeforeDate(TransactionType.INCOME, clientDate))
                .thenReturn(new BigDecimal("100000.00"));
        when(transactionRepository.sumAmountByTypeBeforeDate(TransactionType.EXPENSE, clientDate))
                .thenReturn(new BigDecimal("25000.00"));
        when(transactionRepository.sumAmountByTypeAndStatuses(
                TransactionType.INCOME, List.of(TransactionStatus.PENDING, TransactionStatus.OVERDUE)))
                .thenReturn(BigDecimal.ZERO);
        when(transactionRepository.sumAmountByTypeAndStatuses(
                TransactionType.INCOME, List.of(TransactionStatus.OVERDUE)))
                .thenReturn(BigDecimal.ZERO);

        List<Transaction> todayTx = List.of(
                Transaction.builder()
                        .type(TransactionType.INCOME)
                        .amount(new BigDecimal("15000.00"))
                        .transactionDate(clientDate)
                        .status(TransactionStatus.PAID)
                        .createdAt(LocalDateTime.of(2026, 12, 2, 2, 15))
                        .build(),
                Transaction.builder()
                        .type(TransactionType.EXPENSE)
                        .amount(new BigDecimal("5000.00"))
                        .transactionDate(clientDate)
                        .status(TransactionStatus.PAID)
                        .createdAt(LocalDateTime.of(2026, 12, 2, 12, 30))
                        .build(),
                Transaction.builder()
                        .type(TransactionType.INCOME)
                        .amount(new BigDecimal("30000.00"))
                        .transactionDate(clientDate)
                        .status(TransactionStatus.PAID)
                        .createdAt(LocalDateTime.of(2026, 12, 2, 16, 45))
                        .build(),
                Transaction.builder()
                        .type(TransactionType.EXPENSE)
                        .amount(new BigDecimal("13000.00"))
                        .transactionDate(clientDate)
                        .status(TransactionStatus.PAID)
                        .createdAt(LocalDateTime.of(2026, 12, 2, 19, 10))
                        .build()
        );

        when(transactionRepository.findByTransactionDateBetweenOrderByTransactionDateDescCreatedAtDesc(clientDate, clientDate))
                .thenReturn(todayTx);

        LedgerSummaryResponse res = ledgerEngineService.getSummary("TODAY", clientDate);

        assertThat(res.getOpeningSurplus()).isEqualByComparingTo("75000.00");
        assertThat(res.getNetMargin()).isEqualByComparingTo("27000.00");

        List<TimeBucketChartPoint> pts = res.getChartPoints();
        assertThat(pts).hasSize(4);

        // Morning (02:15): +15,000 => surplus 90,000
        assertThat(pts.get(0).getLabel()).isEqualTo("Morning");
        assertThat(pts.get(0).getIncome()).isEqualByComparingTo("15000.00");
        assertThat(pts.get(0).getExpense()).isEqualByComparingTo("0.00");
        assertThat(pts.get(0).getSurplus()).isEqualByComparingTo("90000.00");

        // Midday (12:30): -5,000 => surplus 85,000
        assertThat(pts.get(1).getLabel()).isEqualTo("Midday");
        assertThat(pts.get(1).getIncome()).isEqualByComparingTo("0.00");
        assertThat(pts.get(1).getExpense()).isEqualByComparingTo("5000.00");
        assertThat(pts.get(1).getSurplus()).isEqualByComparingTo("85000.00");

        // Afternoon (16:45): +30,000 => surplus 115,000
        assertThat(pts.get(2).getLabel()).isEqualTo("Afternoon");
        assertThat(pts.get(2).getIncome()).isEqualByComparingTo("30000.00");
        assertThat(pts.get(2).getExpense()).isEqualByComparingTo("0.00");
        assertThat(pts.get(2).getSurplus()).isEqualByComparingTo("115000.00");

        // Evening (19:10): -13,000 => surplus 102,000
        assertThat(pts.get(3).getLabel()).isEqualTo("Evening");
        assertThat(pts.get(3).getIncome()).isEqualByComparingTo("0.00");
        assertThat(pts.get(3).getExpense()).isEqualByComparingTo("13000.00");
        assertThat(pts.get(3).getSurplus()).isEqualByComparingTo("102000.00");
    }
}
