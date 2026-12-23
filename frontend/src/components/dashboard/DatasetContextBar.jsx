import React, { useMemo } from 'react';
import { Eye } from 'lucide-react';

const DOMAIN_NAMES = {
  upi: 'UPI & Fintech',
  tax: 'Tax / Form 26AS',
  retail: 'Retail Orders',
  bank_churn: 'Banking Accounts',
  generic: 'Customer Logs',
};

export default function DatasetContextBar({ data, onInspect }) {
  const s = data?.summary || {};
  const profile = s?.dataset_profile;
  const health = s?.data_health || {};
  const domain = (s?.domain || 'generic').toLowerCase();
  const domainLabel = DOMAIN_NAMES[domain] || 'Customer Logs';

  const totalCustomers = profile?.unique_users || s?.total_users || 0;
  const rowCount = profile?.row_count;
  const volumeLabel = rowCount
    ? `${rowCount.toLocaleString()} rows · ${totalCustomers.toLocaleString()} customers`
    : `${totalCustomers.toLocaleString()} customers`;

  const timeSpanLabel = useMemo(() => {
    if (profile?.date_range?.label) return profile.date_range.label;
    const days = health?.metrics?.days_of_history;
    if (days && days > 0) {
      const months = Math.max(1, Math.round(days / 30.4));
      return `${days} days (${months} ${months === 1 ? 'month' : 'months'})`;
    }
    return 'Current snapshot';
  }, [profile?.date_range, health?.metrics?.days_of_history]);

  const cleanPct = useMemo(() => {
    if (typeof profile?.clean_pct === 'number') return profile.clean_pct.toFixed(1);
    const nullPct = Number(health?.metrics?.null_pct ?? 0);
    return Math.max(0, 100 - nullPct).toFixed(1);
  }, [profile?.clean_pct, health?.metrics?.null_pct]);

  const isClean = Number(cleanPct) >= 90;

  return (
    <div
      role="region"
      aria-label="Dataset context summary"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem 1.5rem',
        padding: '0.55rem 0.9rem',
        background: '#f8fafc',
        borderBottom: '1px solid #cbd5e1',
        fontSize: '0.78rem',
        color: '#334155',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.55rem 1.35rem' }}>
        <div>
          <span style={{ color: '#596579', fontWeight: 600 }}>Detected Domain: </span>
          <strong style={{ color: '#0f172a', fontWeight: 800 }}>{domainLabel}</strong>
        </div>

        <span aria-hidden="true" style={{ color: '#cbd5e1' }}>|</span>

        <div style={{ fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ color: '#596579', fontWeight: 600 }}>Volume: </span>
          <strong style={{ color: '#0f172a', fontWeight: 700 }}>{volumeLabel}</strong>
        </div>

        <span aria-hidden="true" style={{ color: '#cbd5e1' }}>|</span>

        <div>
          <span style={{ color: '#596579', fontWeight: 600 }}>Time Span: </span>
          <strong style={{ color: '#0f172a', fontWeight: 700 }}>{timeSpanLabel}</strong>
        </div>

        <span aria-hidden="true" style={{ color: '#cbd5e1' }}>|</span>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span style={{ color: '#596579', fontWeight: 600 }}>Data Quality:</span>
          <span
            aria-hidden="true"
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: isClean ? '#059669' : '#d97706',
              flexShrink: 0,
            }}
          />
          <strong style={{ color: isClean ? '#047857' : '#b45309', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
            {cleanPct}% clean
          </strong>
        </div>
      </div>

      {onInspect && (
        <button
          type="button"
          onClick={onInspect}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.24rem 0.6rem',
            borderRadius: '6px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#0f172a',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Eye size={13} aria-hidden="true" /> Inspect Data
        </button>
      )}
    </div>
  );
}
