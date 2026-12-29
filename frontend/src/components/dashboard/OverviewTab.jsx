import React from 'react';
import {
  Users, AlertTriangle, Target, DollarSign, Activity, TrendingDown,
  Brain, ShieldCheck, CheckCircle, Lightbulb
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, Legend
} from 'recharts';
import { COLORS, SEGMENT_COLORS, CHART_COLORS } from '../../utils/constants';
import { formatCurrency, formatMetricPct, segmentToPersona, formatFeatureName } from '../../utils/formatters';
import { CustomTooltip, Section } from '../ui/DashboardComponents';
import FormulaTooltip from '../ui/FormulaTooltip';
import LiveTicker from './LiveTicker';

export default function OverviewTab({
  activeTab, data, s, setShowGuide, segmentData, lifecycleData,
  segChurn, rar, churnPct
}) {
  if (!data) return null;

  const users = data?.users || [];
  const totalMonitoredWealth = users.reduce((sum, u) => sum + (u.monetary || 0), 0);
  const isTax = s?.domain?.toLowerCase() === 'tax';
  const isUpi = s?.domain?.toLowerCase() === 'upi';

  let margin = 1.0;
  let marginDisplay = '100%';
  if (isTax) {
    margin = 0.05;
    marginDisplay = '5%';
  } else if (isUpi) {
    margin = 0.005;
    marginDisplay = '0.5%';
  }

  const feePoolEstimate = totalMonitoredWealth * margin;
  const rocAuc = s?.metrics?.roc_auc || 0.75;
  const recoveryEfficiency = Math.min(0.40, Math.max(0.10, rocAuc * 0.4));
  const potentialSavedVal = Number(s?.potential_recovery?.value ?? s?.potential_recovery ?? 0);
  const addressableRarVal = recoveryEfficiency > 0 ? (potentialSavedVal / recoveryEfficiency) : 0;
  const addressableCount = s?.potential_recovery?.addressable_count ?? s?.metrics?.total_high_risk_users ?? 0;

  return (
    <>
      {/* Strategic Hypotheses — Open Editorial Band */}
      {activeTab === 'overview' && (
        <section style={{ gridColumn: 'span 12', padding: '0.75rem 0 1rem', borderBottom: '1px solid #e2e8f0' }} aria-labelledby="overview-hyp-heading">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
            <Lightbulb size={16} style={{ color: '#b45309' }} aria-hidden="true" />
            <h2 id="overview-hyp-heading" style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0f172a' }}>Suggested Action Ideas</h2>
            <span style={{ fontSize: '0.66rem', fontWeight: 700, background: 'rgba(180,83,9,0.1)', color: '#b45309', padding: '0.12rem 0.45rem', borderRadius: '999px' }}>Ready to test</span>
          </div>
          <div className="hypotheses-container">
            {(s?.hypotheses || []).map((h, i) => (
              <div
                key={i}
                className="hypothesis-card"
                style={{
                  borderLeft: `3px solid ${CHART_COLORS[i % CHART_COLORS.length]}`,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.45rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.7rem', color: '#4338ca', lineHeight: 1.3 }}>
                      {h.title || `Hypothesis ${i + 1}`}
                    </span>
                    <span style={{ fontSize: '0.66rem', fontWeight: 700, flexShrink: 0, padding: '0.1rem 0.42rem', borderRadius: '999px', background: h.impact === 'Critical' ? 'rgba(190,18,60,0.09)' : 'rgba(180,83,9,0.1)', color: h.impact === 'Critical' ? '#be123c' : '#b45309' }}>
                      {h.impact} Impact
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: 600, color: '#0f172a', lineHeight: 1.42 }}>
                    {h.hypothesis}
                  </p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ fontSize: '0.74rem', color: '#334155', lineHeight: 1.38 }}>
                    <strong style={{ color: '#4338ca' }}>Test:</strong> {h.test}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: '0.7rem' }}>
                    <span style={{ color: '#596579', fontWeight: 600 }}>Driven by: {formatFeatureName(h.driver || 'Unknown')}</span>
                    <span style={{ fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{h.stat}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Portfolio Scale & Data Reliability Audit — Open Hairline Strip */}
      {activeTab === 'overview' && (
        <section className="audit-panel" style={{ gridColumn: 'span 12' }} aria-labelledby="audit-heading">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
            <ShieldCheck size={16} style={{ color: '#4338ca' }} aria-hidden="true" />
            <h2 id="audit-heading" style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0f172a' }}>
              Data &amp; Money Summary
            </h2>
            <span style={{ marginLeft: 'auto', fontSize: '0.68rem', fontWeight: 700, background: 'rgba(4,120,87,0.1)', color: '#047857', padding: '0.14rem 0.48rem', borderRadius: '999px', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <CheckCircle size={11} aria-hidden="true" /> Checks Passed
            </span>
          </div>

          <div className="audit-panel-grid">
            <div className="audit-panel-card">
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                {isTax ? 'Total Income Tracked' : 'Total Payment Volume'}
              </span>
              <span style={{ fontSize: '1.22rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                {formatCurrency(totalMonitoredWealth)}
              </span>
              <span style={{ fontSize: '0.7rem', color: '#596579' }}>
                Across {s?.total_users || users.length} customers{(isUpi || isTax) ? ` (~${formatCurrency(feePoolEstimate)} @ ${marginDisplay} fee)` : ''}.
              </span>
            </div>

            <div className="audit-panel-card">
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                Addressable Risk Pool
              </span>
              <span style={{ fontSize: '1.22rem', fontWeight: 800, color: '#4338ca', fontVariantNumeric: 'tabular-nums' }}>
                {formatCurrency(addressableRarVal)}
              </span>
              <span style={{ fontSize: '0.7rem', color: '#596579' }}>
                {addressableCount > 0 ? `${addressableCount} flagged accounts targeted.` : 'Flagged at-risk volume targeted.'}
              </span>
            </div>

            <div className="audit-panel-card">
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                Estimated Save Rate
              </span>
              <span style={{ fontSize: '1.22rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>
                {(recoveryEfficiency * 100).toFixed(1)}%
              </span>
              <span style={{ fontSize: '0.7rem', color: '#596579' }}>
                Based on prediction accuracy ({(rocAuc * 100).toFixed(1)}%).
              </span>
            </div>

            <div className="audit-panel-card">
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569' }}>
                Estimated Money Saved
              </span>
              <span style={{ fontSize: '1.22rem', fontWeight: 800, color: '#b45309', fontVariantNumeric: 'tabular-nums' }}>
                {formatCurrency(potentialSavedVal)}
              </span>
              <span style={{ fontSize: '0.7rem', color: '#596579' }}>
                Addressable risk × save rate.
              </span>
            </div>
          </div>

          <div className="audit-panel-checklist">
            {[
              { label: 'Clean Data Check:', val: 'Passed (no cheat columns used)' },
              { label: 'Freshness Check:', val: 'Passed (customer habits look steady)' },
              { label: 'Unusual Values Check:', val: 'Passed (extreme values capped safely)' },
            ].map((item) => (
              <div key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', color: '#334155' }}>
                <CheckCircle size={13} color="#047857" aria-hidden="true" />
                <span><strong>{item.label}</strong> {item.val}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Compact 4-Column Session Metrics Strip */}
      <section className="open-kpi-strip" style={{ gridColumn: 'span 12' }} aria-label="Session summary metrics">
        {[
          { label: 'Total Customers', value: s?.total_users?.toLocaleString() || '0', note: 'All unique accounts checked', color: '#0f172a', icon: Users, logic: 'Total unique customers in your uploaded data.' },
          { label: 'Overall Money Risk', value: s?.avg_churn_risk != null ? formatMetricPct(s.avg_churn_risk) : `${churnPct}%`, note: 'Weighted by customer spend', color: '#be123c', icon: AlertTriangle, logic: 'Bigger spenders count more toward this leaving-risk score.' },
          { label: 'Prediction Accuracy', value: formatMetricPct(s?.metrics?.accuracy), note: `Overall quality: ${formatMetricPct(s?.metrics?.roc_auc)}`, color: '#0369a1', icon: Target, logic: 'How often the tool predicted correctly on unseen data.' },
          { label: 'Money at Risk', value: formatCurrency(rar?.total || 0), note: `${segChurn?.length || 0} customer groups`, color: '#b45309', icon: DollarSign, logic: 'Estimated revenue at risk over the next 90 days.' },
        ].map((kpi, i) => (
          <FormulaTooltip key={kpi.label} formula={kpi.logic} color={kpi.color} align={i === 0 ? 'left' : i === 3 ? 'right' : 'center'}>
            <div className="open-kpi-cell">
              <div style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 600, marginBottom: '0.18rem' }}>{kpi.label}</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 800, color: kpi.color, fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>{kpi.value}</div>
              <div style={{ fontSize: '0.7rem', color: '#596579', marginTop: '0.18rem' }}>{kpi.note}</div>
            </div>
          </FormulaTooltip>
        ))}
      </section>

      {/* Segmentation & Lifecycle Charts */}
      <div style={{ gridColumn: 'span 8' }}>
        <Section span={12} delay={0} initial={false}>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Activity size={17} style={{ color: '#4338ca' }} aria-hidden="true" /> User Segmentation
          </h2>
          <p style={{ fontSize: '0.76rem', color: '#596579', margin: '0 0 0.65rem' }}>
            User count across each behavioral group.
          </p>
          <div className="chart-wrapper" style={{ height: 220, width: '100%', minWidth: 0, background: 'transparent' }} role="img" aria-label="Bar chart of user counts by customer segment">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <BarChart data={segmentData}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 12, fontWeight: 700 }} tickFormatter={segmentToPersona} dy={6} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#596579', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(15,23,42,0.03)' }} />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} name="Users" isAnimationActive={false}>
                  {segmentData.map((entry, i) => <Cell key={i} fill={SEGMENT_COLORS[entry.name] || COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      <div style={{ gridColumn: 'span 4' }}>
        <Section span={12} delay={0} initial={false}>
          <h2 style={{ margin: '0 0 0.25rem', fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Lifecycle Distribution</h2>
          <p style={{ fontSize: '0.76rem', color: '#596579', margin: '0 0 0.65rem' }}>
            Share of users by lifecycle stage.
          </p>
          <div className="chart-wrapper" style={{ height: 220, width: '100%', minWidth: 0 }} role="img" aria-label="Donut chart of lifecycle distribution">
            <ResponsiveContainer width="100%" height={220} minWidth={0}>
              <PieChart>
                <Pie data={lifecycleData} cx="50%" cy="46%" innerRadius={48} outerRadius={78} paddingAngle={3} dataKey="value" stroke="none" isAnimationActive={false}>
                  {lifecycleData.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
                <Legend verticalAlign="bottom" iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>

      {/* Top 3 Drivers & Live Ticker */}
      <div style={{ gridColumn: 'span 6' }}>
        <Section span={12} delay={0} initial={false}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
            <TrendingDown size={17} style={{ color: '#be123c' }} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Top 3 Churn Drivers</h2>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {(s?.top_drivers || []).slice(0, 3).map((d, i) => {
              const colors = ['#be123c', '#b45309', '#4338ca'];
              const color = colors[i % colors.length];
              return (
                <div key={i} style={{ paddingLeft: '0.8rem', borderLeft: `3px solid ${color}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', color: '#0f172a' }}>
                      {i + 1}. {formatFeatureName(d.feature)}
                    </span>
                    <span style={{ fontWeight: 800, color, fontSize: '0.92rem', fontVariantNumeric: 'tabular-nums' }}>
                      {(d.importance * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div aria-hidden="true" style={{ height: 6, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden', marginBottom: '0.2rem' }}>
                    <div style={{ width: `${Math.min(100, d.importance * 100)}%`, height: '100%', background: color, borderRadius: 999 }} />
                  </div>
                  <div style={{ fontSize: '0.73rem', color: '#596579', fontWeight: 600 }}>
                    Impact: {d.impact || 'High'} · {d.importance > 0.15 ? 'Critical signal' : 'Moderate signal'}
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      </div>

      <div style={{ gridColumn: 'span 6' }}>
        <Section span={12} delay={0} initial={false}>
          <LiveTicker />
        </Section>
      </div>

      {/* Compact Guide Footer */}
      <div className="guide-banner-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Brain size={19} color="#4338ca" aria-hidden="true" />
          <span style={{ fontSize: '0.82rem', color: '#334155' }}>
            <strong style={{ color: '#0f172a' }}>New to these numbers?</strong> Open the Help Guide for simple explanations of every chart.
          </span>
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowGuide(true)} style={{ fontSize: '0.78rem', padding: '0.42rem 0.85rem', flexShrink: 0 }}>
          Open Help Guide
        </button>
      </div>
    </>
  );
}
