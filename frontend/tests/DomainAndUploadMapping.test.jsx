import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

vi.mock('recharts', () => {
  const DummyChart = ({ children }) => <svg data-testid="recharts-svg">{children}</svg>;
  return {
    ResponsiveContainer: ({ children }) => <div style={{ width: 800, height: 800 }}>{children}</div>,
    LineChart: DummyChart,
    AreaChart: DummyChart,
    BarChart: DummyChart,
    PieChart: DummyChart,
    ComposedChart: DummyChart,
    ScatterChart: DummyChart,
    Line: () => null,
    Area: () => null,
    Bar: () => null,
    Pie: () => null,
    Scatter: () => null,
    ZAxis: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    Legend: () => null,
    Cell: () => null,
    ReferenceLine: () => null,
  };
});

import ExecutiveDashboard from '../src/components/dashboard/ExecutiveDashboard.jsx';
import ExplainabilityTab from '../src/components/dashboard/ExplainabilityTab.jsx';
import UploadConfirmModal from '../src/components/dashboard/UploadConfirmModal.jsx';

function buildSummaryForDomain(domain, productOverall = []) {
  return {
    domain,
    total_users: 400,
    avg_churn_risk: 0.25,
    baseline_churn_rate: 0.25,
    segments: { Champions: 200, 'At Risk': 200 },
    segment_churn: [
      { segment: 'At Risk', avg_churn: 0.45, revenue_at_risk: 100000, status: 'CRITICAL', count: 200 },
      { segment: 'Champions', avg_churn: 0.05, revenue_at_risk: 10000, status: 'STABLE', count: 200 },
    ],
    revenue_at_risk: { total: 110000 },
    potential_recovery: { value: 45000, efficiency_pct: 40 },
    top_drivers: [
      { feature: 'frequency', importance: 0.22, direction: 'reduces_churn' },
      { feature: 'frequency_velocity', importance: 0.14, direction: 'reduces_churn' },
    ],
    product_mix: { by_segment: {}, overall: productOverall },
    metrics: { roc_auc: 0.9, recall: 0.85, precision: 0.82, f1: 0.83 },
    data_health: { score: 95 },
  };
}

describe('Domain-adaptive UI labels & empty breakdown guard', () => {
  it('renders UPI domain breakdown labels on ExecutiveDashboard', () => {
    const summary = buildSummaryForDomain('upi', [
      { product: 'Zomato', count: 120, risk_insight: 'Lower leaving risk (15.0% below avg).', risk_level: 'Low' },
    ]);
    render(
      <ExecutiveDashboard
        data={{ summary, users: [] }}
        onExportAll={vi.fn()}
        onNavigate={vi.fn()}
        onInspectUser={vi.fn()}
      />
    );
    expect(screen.getByText('Top Payees & Merchants by Risk')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Payee / Merchant' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Payers' })).toBeInTheDocument();
  });

  it('renders Tax domain breakdown labels on ExecutiveDashboard', () => {
    const summary = buildSummaryForDomain('tax', [
      { product: 'TCS LTD', count: 80, risk_insight: 'Matches average customer risk.', risk_level: 'Neutral' },
    ]);
    render(
      <ExecutiveDashboard
        data={{ summary, users: [] }}
        onExportAll={vi.fn()}
        onNavigate={vi.fn()}
        onInspectUser={vi.fn()}
      />
    );
    expect(screen.getByText('Top Deductors & Income Sources')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Deductor / Source' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Taxpayers' })).toBeInTheDocument();
  });

  it('differentiates Transaction Pace insight from UPI Transaction Count and hides empty breakdown table', () => {
    const summary = buildSummaryForDomain('upi', []);
    render(
      <ExplainabilityTab
        data={{ summary, users: [] }}
        s={summary}
        globalSimResult={null}
        exportPDF={vi.fn()}
        setActiveTab={vi.fn()}
        setShowGuide={vi.fn()}
        segmentData={[]}
        lifecycleData={[]}
        segChurn={summary.segment_churn}
        shapData={summary.top_drivers}
        cohorts={[]}
        productMix={summary.product_mix}
        rar={110000}
        totalUsers={400}
        churnPct={25}
      />
    );
    expect(screen.getByText(/Fewer repeat UPI payments overall/i)).toBeInTheDocument();
    expect(screen.getByText(/Noticeable slowdown in recent payment pace/i)).toBeInTheDocument();
    expect(screen.queryByText(/Top Payees & Merchants by Risk/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Top Products Correlated with Churn/i)).not.toBeInTheDocument();
  });
});

describe('UploadConfirmModal editable column mapping & domain override', () => {
  it('allows overriding column mapping and domain before clicking Analyze Dashboard', () => {
    const onConfirm = vi.fn();
    const preview = {
      filename: 'raw_logs.csv',
      domain: 'generic',
      domain_label: 'Customer Activity Logs',
      duplicate_ids: 0,
      available_columns: ['acct_col', 'date_col', 'amt_col', 'merchant_col', 'alt_amt_col'],
      canonical_mapping: {
        user_id: 'acct_col',
        timestamp: 'date_col',
        amount: 'amt_col',
        description: '',
        status: '',
      },
      dataset_profile: {
        row_count: 150,
        column_count: 5,
        clean_pct: 99.2,
      },
    };

    render(
      <UploadConfirmModal
        isOpen
        loading={false}
        analyzing={false}
        file={{ name: 'raw_logs.csv' }}
        preview={preview}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    fireEvent.change(screen.getByLabelText(/Dataset Type/i), { target: { value: 'upi' } });
    fireEvent.change(screen.getByLabelText(/Amount \/ Spend/i), { target: { value: 'alt_amt_col' } });
    fireEvent.change(screen.getByLabelText(/Merchant \/ Payee \/ Item/i), { target: { value: 'merchant_col' } });

    fireEvent.click(screen.getByRole('button', { name: /Analyze Dashboard/i }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith(
      {
        user_id: 'acct_col',
        timestamp: 'date_col',
        amount: 'alt_amt_col',
        description: 'merchant_col',
        status: '',
      },
      'upi'
    );
  });

  it('shows live staged progress message while analyzing an upload', () => {
    render(
      <UploadConfirmModal
        isOpen
        loading={false}
        analyzing
        file={{ name: 'raw_logs.csv' }}
        preview={{
          filename: 'raw_logs.csv',
          domain: 'upi',
          domain_label: 'UPI & Payment Logs',
          available_columns: ['payer_user_id', 'ts', 'amount_inr'],
          canonical_mapping: { user_id: 'payer_user_id', timestamp: 'ts', amount: 'amount_inr' },
          dataset_profile: { row_count: 150, column_count: 3, clean_pct: 100 },
        }}
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent(/Preparing schema & engineering behavioral features/i);
    expect(screen.getByRole('button', { name: /Analyzing Dataset/i })).toBeDisabled();
  });
});
