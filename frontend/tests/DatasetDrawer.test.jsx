import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import DatasetDrawer from '../src/components/dashboard/DatasetDrawer.jsx';

describe('DatasetDrawer column usage and health display', () => {
  it('displays derived tax features and honest metadata roles instead of marking all as Extra attribute', () => {
    const data = {
      summary: {
        is_summary_data: false,
        dataset_profile: {
          column_mapping: {
            user_id: 'user_id',
            date_of_credit: 'timestamp',
            gross_amount_inr: 'amount',
            deductor_name: 'description',
            tds_amount_inr: 'tds_amount',
          },
          preview_columns: ['user_id', 'income_head', 'tds_amount_inr'],
          preview_rows: [
            { user_id: 'USR1', income_head: 'SALARY', tds_amount_inr: 10000 },
          ],
          columns_health: [
            { name: 'user_id', data_type: 'ID', mapped_to: 'user_id', usage_kind: 'mapped', missing_pct: 0 },
            { name: 'pan', data_type: 'ID', mapped_to: null, usage_kind: 'identifier', usage_label: 'Domain ID · Excluded from ML', missing_pct: 0 },
            { name: 'fy', data_type: 'Text', mapped_to: null, usage_kind: 'metadata', usage_label: 'Domain detection only', missing_pct: 0 },
            { name: 'income_head', data_type: 'Text', mapped_to: null, usage_kind: 'derived', usage_label: 'Income Source Diversity', missing_pct: 0 },
            { name: 'deductor_name', data_type: 'Text', mapped_to: 'description', usage_kind: 'mapped', missing_pct: 0 },
            { name: 'tds_amount_inr', data_type: 'Currency', mapped_to: 'tds_amount', usage_kind: 'mapped', missing_pct: 0 },
            { name: 'section', data_type: 'Text', mapped_to: null, usage_kind: 'derived', usage_label: 'TDS Section Coverage', missing_pct: 12.5 },
            { name: 'quarter', data_type: 'Text', mapped_to: null, usage_kind: 'derived', usage_label: 'Active Quarters', missing_pct: 0 },
            { name: 'date_of_credit', data_type: 'Date', mapped_to: 'timestamp', usage_kind: 'mapped', missing_pct: 0 },
            { name: 'gross_amount_inr', data_type: 'Currency', mapped_to: 'amount', usage_kind: 'mapped', missing_pct: 0 },
          ],
        },
      },
      users: [],
    };

    render(
      <DatasetDrawer
        isOpen
        onClose={vi.fn()}
        datasetLabel="tax_form26as_style.csv"
        data={data}
      />
    );

    // Top auto-mapping summary includes TDS and derived tax signals
    expect(screen.getByText('Tax Deductions (TDS & Rate)')).toBeInTheDocument();
    expect(screen.getByText('income_head (derived)')).toBeInTheDocument();
    expect(screen.getByText('section (derived)')).toBeInTheDocument();
    expect(screen.getByText('quarter (derived)')).toBeInTheDocument();

    // Switch to Columns & Health tab
    fireEvent.click(screen.getByRole('tab', { name: /Columns & Health/i }));

    expect(screen.getByText('Derived → Income Source Diversity')).toBeInTheDocument();
    expect(screen.getByText('Derived → TDS Section Coverage')).toBeInTheDocument();
    expect(screen.getByText('Derived → Active Quarters')).toBeInTheDocument();
    expect(screen.getByText('Domain ID · Excluded from ML')).toBeInTheDocument();
    expect(screen.getByText('Domain detection only')).toBeInTheDocument();
    expect(screen.queryByText('Extra attribute')).not.toBeInTheDocument();
  });

  it('falls back gracefully to Extra attribute for legacy cached profiles without usage_kind', () => {
    const legacyData = {
      summary: {
        is_summary_data: false,
        dataset_profile: {
          column_mapping: { ts: 'timestamp' },
          preview_columns: ['ts', 'currency'],
          preview_rows: [{ ts: '2025-01-01', currency: 'INR' }],
          columns_health: [
            { name: 'ts', data_type: 'Date', mapped_to: 'timestamp', missing_pct: 0 },
            { name: 'currency', data_type: 'Text', mapped_to: null, missing_pct: 0 },
          ],
        },
      },
      users: [],
    };

    render(
      <DatasetDrawer
        isOpen
        onClose={vi.fn()}
        datasetLabel="upi_transactions.csv"
        data={legacyData}
      />
    );

    fireEvent.click(screen.getByRole('tab', { name: /Columns & Health/i }));
    expect(screen.getByText('Extra attribute')).toBeInTheDocument();
  });
});
