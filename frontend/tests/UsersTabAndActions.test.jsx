import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

import UsersTab from '../src/components/dashboard/UsersTab.jsx';
import ActionRecommendations from '../src/components/dashboard/ActionRecommendations.jsx';
import {
  derivePrimaryTrigger,
  buildFilteredAccountsCsv,
  buildCustomerSpendTrend,
} from '../src/utils/accountInsights.js';

const MOCK_USERS = [
  {
    user_id: 'USR_CRIT_1',
    segment: 'About to Sleep',
    lifecycle: 'Established',
    churn_probability: 0.88,
    monetary: 45000,
    revenue_at_risk: 28000,
    predicted_ltv: 62000,
    recency: 45,
    ipi_median: 14,
    ipi_ratio: 3.2,
    monetary_trend: 0.4,
    frequency_trend: 0.6,
    frequency: 12,
    avg_basket_value: 3750,
    max_spend: 9000,
    r_score: 1,
    f_score: 4,
    m_score: 5,
    rfm_score: 10,
    rfm_raw: '1-4-5',
  },
  {
    user_id: 'USR_DORMANT_2',
    segment: 'Hibernating',
    lifecycle: 'Established',
    churn_probability: 0.64,
    monetary: 8500,
    revenue_at_risk: 3200,
    predicted_ltv: 11000,
    recency: 72,
    ipi_median: 30,
    ipi_ratio: 2.4,
    monetary_trend: 0.9,
    frequency_trend: 0.85,
    frequency: 5,
    avg_basket_value: 1700,
    max_spend: 3200,
    r_score: 1,
    f_score: 2,
    m_score: 2,
    rfm_score: 5,
    rfm_raw: '1-2-2',
  },
  {
    user_id: 'USR_HEALTHY_3',
    segment: 'Champions',
    lifecycle: 'Established',
    churn_probability: 0.12,
    monetary: 95000,
    revenue_at_risk: 1200,
    predicted_ltv: 130000,
    recency: 4,
    ipi_median: 7,
    ipi_ratio: 0.6,
    monetary_trend: 1.15,
    frequency_trend: 1.1,
    frequency: 32,
    avg_basket_value: 2968,
    max_spend: 12000,
    r_score: 5,
    f_score: 5,
    m_score: 5,
    rfm_score: 15,
    rfm_raw: '5-5-5',
  },
];

const MOCK_SUMMARY = {
  domain: 'upi',
  total_users: 3,
  baseline_churn_rate: 0.3,
  avg_churn_risk: 0.3,
  metrics: { optimal_threshold: 0.45, total_high_risk_users: 2 },
  hypotheses: [
    {
      title: 'The Inactivity Recovery Playbook',
      driver: 'recency',
      impact: 'Critical',
      hypothesis: 'Customers inactive beyond 30 days show 2.8x higher attrition.',
      test: 'Trigger a ₹75 instant cashback nudge at Day 21 of inactivity.',
      stat: 'Target: 14d (-25%)',
      expected_lift_pct: 14,
    },
    {
      title: 'The Habit Consistency Playbook',
      driver: 'frequency',
      impact: 'Medium',
      hypothesis: 'Accounts dropping below 6 repeat transactions lose habit lock-in.',
      test: 'Run a 3-payment streak milestone reward.',
      stat: 'Target: 6 txns',
      expected_lift_pct: 8,
    },
  ],
  segment_churn: [
    { segment: 'About to Sleep', count: 1, avg_churn: 0.88, total_revenue_at_risk: 28000 },
    { segment: 'Hibernating', count: 1, avg_churn: 0.64, total_revenue_at_risk: 3200 },
    { segment: 'Champions', count: 1, avg_churn: 0.12, total_revenue_at_risk: 1200 },
  ],
};

describe('accountInsights pure helpers', () => {
  it('derives crisp trigger pills and consistent spend trends', () => {
    expect(derivePrimaryTrigger(MOCK_USERS[0]).pill).toBe('Spend -60%');
    expect(derivePrimaryTrigger({ recency: 45, ipi_median: 14, ipi_ratio: 3.2 }).pill).toBe('Missed cycle');
    expect(derivePrimaryTrigger({ recency: 45 }).pill).toBe('45d inactive');

    const trend = buildCustomerSpendTrend(MOCK_USERS[0]);
    expect(trend.points).toHaveLength(4);
    expect(trend.trendPct).toBe(-60);
  });

  it('builds escaped CSV rows for filtered accounts', () => {
    const csv = buildFilteredAccountsCsv([MOCK_USERS[0]], { high: 0.45, critical: 0.6 });
    expect(csv).toContain('customer_id,segment,risk_pct,risk_level,total_spend,last_active_days,primary_trigger');
    expect(csv).toContain('USR_CRIT_1,Fading,88.0%,Critical,45000.00,45,Spend -60%');
  });
});

describe('UsersTab (Priority Accounts)', () => {
  beforeEach(() => {
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-csv');
    globalThis.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  });

  it('renders 5 columns, reason tag next to risk score, quick filter chips, drill-down drawer, and CSV export', () => {
    const onInspectShap = vi.fn();
    render(
      <UsersTab
        data={{ summary: MOCK_SUMMARY, users: MOCK_USERS }}
        s={MOCK_SUMMARY}
        cohorts={[]}
        setShapUser={onInspectShap}
      />
    );

    // 5 clean column headers
    const headers = screen.getAllByRole('columnheader').map((el) => el.textContent);
    expect(headers).toEqual(['Customer ID', 'Risk Level', 'Total Spend', 'Last Active', 'Primary Trigger']);

    // Risk score with adjacent muted trigger pill
    expect(screen.getByText('Risk: 88%')).toBeInTheDocument();
    expect(screen.getByText('Spend -60%')).toBeInTheDocument();

    // Quick filter chips work
    fireEvent.click(screen.getByRole('button', { name: /Critical Risk/i }));
    expect(screen.getByText('USR_CRIT_1')).toBeInTheDocument();
    expect(screen.queryByText('USR_HEALTHY_3')).not.toBeInTheDocument();

    // Search filters within list
    const searchInput = screen.getByLabelText(/Search priority accounts/i);
    fireEvent.change(searchInput, { target: { value: 'NO_SUCH_USER' } });
    expect(screen.getByText(/No accounts match the current filters/i)).toBeInTheDocument();
    fireEvent.change(searchInput, { target: { value: '' } });

    // Dormant filter
    fireEvent.click(screen.getByRole('button', { name: /Dormant/i }));
    expect(screen.getByText('USR_DORMANT_2')).toBeInTheDocument();

    // Switch back to All and click row to open Customer Drill-down Drawer
    fireEvent.click(screen.getByRole('button', { name: /^All/i }));
    fireEvent.click(screen.getByText('USR_CRIT_1'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Spend Trend')).toBeInTheDocument();
    expect(screen.getByText('Exact RFM Breakdown')).toBeInTheDocument();
    expect(screen.getByText('RFM: 1-4-5')).toBeInTheDocument();

    // Export Filtered CSV button calls Blob URL export
    fireEvent.click(screen.getByRole('button', { name: /Export Filtered CSV/i }));
    expect(globalThis.URL.createObjectURL).toHaveBeenCalledTimes(1);
  });
});

describe('ActionRecommendations (Priority Buckets & CTAs)', () => {
  it('groups into Priority Buckets, displays Impact Badges, toggles Why this action, copies template, and triggers View Accounts', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onViewAccounts = vi.fn();

    render(
      <ActionRecommendations
        s={MOCK_SUMMARY}
        users={MOCK_USERS}
        segChurn={MOCK_SUMMARY.segment_churn}
        onViewAccounts={onViewAccounts}
      />
    );

    // Priority buckets
    expect(screen.getByText('Immediate (High Impact)')).toBeInTheDocument();
    expect(screen.getByText('Follow-up (Medium Impact)')).toBeInTheDocument();

    // Impact Badges
    expect(screen.getAllByText(/Accounts Affected/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Revenue at Risk/i).length).toBeGreaterThan(0);

    // Why this action collapsible toggle (collapsed by default)
    expect(screen.queryByText(/Customers inactive beyond 30 days show 2\.8x/i)).not.toBeInTheDocument();
    const toggles = screen.getAllByRole('button', { name: /Why this action\?/i });
    fireEvent.click(toggles[0]);
    expect(screen.getByText(/Customers inactive beyond 30 days show 2\.8x/i)).toBeInTheDocument();

    // Copy Playbook / Message copies WhatsApp/Email template
    const copyBtns = screen.getAllByRole('button', { name: /Copy Playbook \/ Message/i });
    fireEvent.click(copyBtns[0]);
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('Reply YES');

    // View Accounts triggers tab navigation + account filter
    const viewBtns = screen.getAllByRole('button', { name: /View Accounts/i });
    fireEvent.click(viewBtns[0]);
    expect(onViewAccounts).toHaveBeenCalledTimes(1);
    expect(onViewAccounts.mock.calls[0][0].userIds).toContain('USR_CRIT_1');
  });
});
