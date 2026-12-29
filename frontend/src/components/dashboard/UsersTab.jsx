import { useMemo, useState } from 'react';
import { Users, Search, Download, X, ChevronRight } from 'lucide-react';
import { COLORS } from '../../utils/constants';
import { formatCurrency, getRiskThresholds, segmentToPersona, getPersona } from '../../utils/formatters';
import {
  derivePrimaryTrigger,
  computePriorityScore,
  filterPriorityAccounts,
  exportAccountsToCsv,
} from '../../utils/accountInsights';
import { Section } from '../ui/DashboardComponents';
import CohortMatrix from './CohortMatrix';
import CustomerDrilldownDrawer from './CustomerDrilldownDrawer';

const QUICK_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical Risk' },
  { id: 'high_value', label: 'High Value at Risk' },
  { id: 'dormant', label: 'Dormant' },
];

export default function UsersTab({
  setShapUser,
  data,
  s,
  cohorts,
  segmentFilter,
  onClearSegmentFilter,
  customAccountFilter,
  onClearCustomFilter,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const activeActionId = customAccountFilter?.id ?? null;
  const [quickFilterState, setQuickFilterState] = useState({ value: 'all', actionId: activeActionId });
  const quickFilter = quickFilterState.actionId === activeActionId ? quickFilterState.value : 'all';
  const setQuickFilter = (value) => setQuickFilterState({ value, actionId: activeActionId });
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const thresholds = getRiskThresholds(s);
  const riskThreshold = thresholds.high;
  const criticalThreshold = thresholds.critical;
  const rawUsers = useMemo(() => data?.users || [], [data?.users]);

  const chipCounts = useMemo(() => {
    const base = {
      searchQuery: '',
      customFilter: customAccountFilter,
      segmentFilter,
      thresholds,
    };
    return {
      all: filterPriorityAccounts(rawUsers, { ...base, quickFilter: 'all' }).length,
      critical: filterPriorityAccounts(rawUsers, { ...base, quickFilter: 'critical' }).length,
      high_value: filterPriorityAccounts(rawUsers, { ...base, quickFilter: 'high_value' }).length,
      dormant: filterPriorityAccounts(rawUsers, { ...base, quickFilter: 'dormant' }).length,
    };
  }, [rawUsers, customAccountFilter, segmentFilter, thresholds]);

  const sortedAccounts = useMemo(() => {
    const filtered = filterPriorityAccounts(rawUsers, {
      searchQuery,
      quickFilter,
      customFilter: customAccountFilter,
      segmentFilter,
      thresholds,
    });
    const maxLtv = Math.max(...filtered.map((u) => u.predicted_ltv || u.monetary || 0), 1);
    return [...filtered]
      .map((u) => ({
        ...u,
        _computedPriority: computePriorityScore(u, maxLtv),
      }))
      .sort((a, b) => b._computedPriority - a._computedPriority);
  }, [rawUsers, searchQuery, quickFilter, customAccountFilter, segmentFilter, thresholds]);

  const visibleAccounts = sortedAccounts.slice(0, 50);
  const flaggedHighRiskCount = rawUsers.length > 0 && rawUsers.length >= (s?.total_users || 0)
    ? rawUsers.filter((u) => u.churn_probability >= riskThreshold).length
    : (s?.metrics?.total_high_risk_users ?? rawUsers.filter((u) => u.churn_probability >= riskThreshold).length);
  const avgOneYrValue = rawUsers.length
    ? rawUsers.reduce((acc, u) => acc + (u.predicted_ltv || u.monetary || 0), 0) / rawUsers.length
    : 0;

  return (
    <>
      <CustomerDrilldownDrawer
        user={selectedCustomer}
        thresholds={thresholds}
        onClose={() => setSelectedCustomer(null)}
        onInspectShap={(uid) => {
          setSelectedCustomer(null);
          if (setShapUser) setShapUser(uid);
        }}
      />

      <div style={{ gridColumn: 'span 12' }} className="tour-ltv">
        <Section span={12} delay={0} initial={false}>
          {/* Header Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem', marginBottom: '0.85rem' }}>
            <div>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1rem', fontWeight: 800 }}>
                <Users size={17} style={{ color: '#4338ca' }} aria-hidden="true" /> Priority Accounts
              </h2>
              <p className="text-muted" style={{ fontSize: '0.74rem', marginTop: '0.2rem', marginBottom: 0 }}>
                Showing {sortedAccounts.length.toLocaleString()} matching accounts · Click any row for spend trend &amp; RFM breakdown
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>High-Risk Customers</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#be123c', fontVariantNumeric: 'tabular-nums' }}>
                  {flaggedHighRiskCount}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>Avg. 1-Yr Value</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#4338ca', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(avgOneYrValue)}
                </div>
              </div>
              <button
                type="button"
                disabled={sortedAccounts.length === 0}
                onClick={() => exportAccountsToCsv(sortedAccounts, thresholds)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.5rem 0.9rem',
                  borderRadius: '9px',
                  border: '1px solid #cbd5e1',
                  background: sortedAccounts.length === 0 ? '#f1f5f9' : '#0f172a',
                  color: sortedAccounts.length === 0 ? '#94a3b8' : '#ffffff',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: sortedAccounts.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <Download size={14} aria-hidden="true" /> Export Filtered CSV
              </button>
            </div>
          </div>

          {/* Search + Quick Filter Chips */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
            marginBottom: '0.9rem',
            padding: '0.75rem 0.9rem',
            background: '#f8fafc',
            borderRadius: '10px',
            border: '1px solid #e2e8f0',
          }}>
            <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '340px' }}>
              <Search
                size={15}
                aria-hidden="true"
                style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: '#596579' }}
              />
              <input
                type="search"
                aria-label="Search priority accounts"
                placeholder="Search ID, group, or trigger..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.46rem 0.75rem 0.46rem 2.15rem',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '0.8rem',
                  fontWeight: 500,
                }}
              />
            </div>

            <div role="group" aria-label="Quick account filters" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              {QUICK_FILTERS.map((chip) => {
                const active = quickFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setQuickFilter(chip.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.38rem 0.78rem',
                      borderRadius: '999px',
                      border: active ? '1px solid #4338ca' : '1px solid #cbd5e1',
                      background: active ? '#4338ca' : '#ffffff',
                      color: active ? '#ffffff' : '#334155',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{chip.label}</span>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '0.05rem 0.4rem',
                      borderRadius: '999px',
                      background: active ? 'rgba(255,255,255,0.2)' : '#f1f5f9',
                      color: active ? '#ffffff' : '#475569',
                      fontVariantNumeric: 'tabular-nums',
                    }}>
                      {chipCounts[chip.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Context Pills (from Segment click or Action Recommendation CTA) */}
          {(segmentFilter || customAccountFilter) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
              {segmentFilter && (
                <button
                  type="button"
                  onClick={onClearSegmentFilter}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#4338ca',
                    background: 'rgba(67,56,202,0.09)',
                    border: '1px solid rgba(67,56,202,0.25)',
                    padding: '0.26rem 0.65rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Segment: {segmentToPersona(segmentFilter)} <X size={12} aria-hidden="true" />
                </button>
              )}
              {customAccountFilter && (
                <button
                  type="button"
                  onClick={onClearCustomFilter}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#be123c',
                    background: 'rgba(190,18,60,0.08)',
                    border: '1px solid rgba(190,18,60,0.22)',
                    padding: '0.26rem 0.65rem',
                    borderRadius: '999px',
                    cursor: 'pointer',
                  }}
                >
                  Recommendation: {customAccountFilter.label} <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Clean 5-Column Priority Accounts Table */}
          <div style={{ overflowX: 'auto' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col" style={{ width: '20%' }}>Customer ID</th>
                  <th scope="col" style={{ width: '26%' }}>Risk Level</th>
                  <th scope="col" style={{ width: '16%' }}>Total Spend</th>
                  <th scope="col" style={{ width: '14%' }}>Last Active</th>
                  <th scope="col" style={{ width: '24%' }}>Primary Trigger</th>
                </tr>
              </thead>
              <tbody>
                {visibleAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#596579' }}>
                      No accounts match the current filters.
                    </td>
                  </tr>
                ) : (
                  visibleAccounts.map((u, i) => {
                    const prob = Number(u.churn_probability || 0);
                    const isCritical = prob >= criticalThreshold;
                    const isWatch = prob >= riskThreshold;
                    const riskColor = isCritical ? '#be123c' : isWatch ? '#b45309' : '#047857';
                    const riskLabel = isCritical ? 'Critical' : isWatch ? 'Watch' : 'Healthy';
                    const trigger = derivePrimaryTrigger(u, thresholds);
                    const lastActiveStr = typeof u.recency === 'number' ? `${Math.round(u.recency)}d ago` : '—';

                    return (
                      <tr
                        key={u.user_id}
                        tabIndex={0}
                        onClick={() => setSelectedCustomer(u)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedCustomer(u);
                          }
                        }}
                        style={{
                          cursor: 'pointer',
                          borderLeft: `3px solid ${isCritical ? '#be123c' : 'transparent'}`,
                        }}
                      >
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <div style={{
                              width: 28,
                              height: 28,
                              borderRadius: '8px',
                              background: `linear-gradient(135deg, ${COLORS[i % COLORS.length]}, ${COLORS[(i + 1) % COLORS.length]})`,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              flexShrink: 0,
                            }}>
                              {String(u.user_id).slice(-2)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.82rem', fontVariantNumeric: 'tabular-nums' }}>
                                {u.user_id}
                              </div>
                              <div style={{ fontSize: '0.68rem', color: '#596579', fontWeight: 600 }}>
                                {getPersona(u) || 'Account'} · #{i + 1}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <span style={{ fontWeight: 800, color: riskColor, fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums' }}>
                                Risk: {(prob * 100).toFixed(0)}%
                              </span>
                              <span style={{
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                color: '#475569',
                                background: '#f1f5f9',
                                border: '1px solid #e2e8f0',
                                padding: '0.08rem 0.42rem',
                                borderRadius: '999px',
                                whiteSpace: 'nowrap',
                              }}>
                                {trigger.pill}
                              </span>
                              <span style={{ fontSize: '0.67rem', fontWeight: 700, color: riskColor }}>
                                {riskLabel}
                              </span>
                            </div>
                            <div className="churn-bar-track" style={{ width: '100%', maxWidth: '155px', height: 5, background: '#e2e8f0' }}>
                              <div className="churn-bar-fill" style={{ width: `${Math.min(100, prob * 100)}%`, backgroundColor: riskColor }} />
                            </div>
                          </div>
                        </td>

                        <td>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(u.monetary)}
                          </div>
                          <div style={{ fontSize: '0.67rem', color: '#596579', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                            At risk: {formatCurrency(u.revenue_at_risk ?? 0)}
                          </div>
                        </td>

                        <td>
                          <div style={{ fontSize: '0.79rem', fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                            {lastActiveStr}
                          </div>
                          {typeof u.frequency === 'number' && (
                            <div style={{ fontSize: '0.67rem', color: '#596579', fontWeight: 600 }}>
                              {Math.round(u.frequency)} txns
                            </div>
                          )}
                        </td>

                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.45rem' }}>
                            <span style={{ fontSize: '0.74rem', color: '#334155', fontWeight: 600, lineHeight: 1.35 }}>
                              {trigger.detail}
                            </span>
                            <ChevronRight size={15} color="#94a3b8" aria-hidden="true" style={{ flexShrink: 0 }} />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {sortedAccounts.length > 50 && (
            <div style={{ marginTop: '0.75rem', fontSize: '0.75rem', color: '#596579', fontWeight: 600, textAlign: 'right' }}>
              Showing top 50 of {sortedAccounts.length.toLocaleString()} matching accounts — use Export Filtered CSV for all rows.
            </div>
          )}
        </Section>
      </div>

      <CohortMatrix cohorts={cohorts} />
    </>
  );
}
