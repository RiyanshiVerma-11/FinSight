import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  TrendingUp, X, ArrowRight, Brain, Info, ShieldCheck, Send
} from 'lucide-react';
import { COLORS, CHART_COLORS, PERSONA_DEFINITIONS, APP_VERSION, getDomainUi } from '../../utils/constants';
import {
  formatCurrency, formatMetricPct, getSegmentDisplay,
  formatFeatureName, getRiskThresholds
} from '../../utils/formatters';
import MetricCards from './MetricCards';
import ExecutiveHeader from './ExecutiveHeader';
import DatasetContextBar from './DatasetContextBar';
import ActionPlanSection from './ActionPlanSection';
import CampaignDrawer from './CampaignDrawer';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #cbd5e1',
      padding: '10px 12px',
      borderRadius: '8px',
      boxShadow: '0 8px 24px rgba(15,23,42,0.12)'
    }}>
      {label && (
        <p style={{ color: '#475569', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
          {label}
        </p>
      )}
      {payload.map((entry, index) => {
        let valStr = entry.value;
        if (entry.dataKey === 'baseline' || entry.dataKey === 'risk') {
          valStr = `${Number(entry.value).toFixed(1)}%`;
        } else if (entry.dataKey === 'total_revenue_at_risk' || entry.dataKey === 'revenue_at_risk') {
          valStr = formatCurrency(entry.value);
        } else if (entry.dataKey === 'count') {
          valStr = `${Number(entry.value).toLocaleString('en-IN')} users`;
        }
        const displayName = entry.payload?.displayLabel || entry.name;
        return (
          <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: entry.color || entry.fill }} />
            <span style={{ color: '#0f172a', fontSize: '12px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {displayName}: {valStr}
            </span>
          </div>
        );
      })}
    </div>
  );
};

// WCAG AA compliant badge colors (>= 5:1 text contrast)
const statusBadgeStyle = (status) => {
  if (status === 'CRITICAL') return { bg: 'rgba(190,18,60,0.09)', color: '#be123c' };
  if (status === 'WARNING') return { bg: 'rgba(180,83,9,0.1)', color: '#b45309' };
  return { bg: 'rgba(4,120,87,0.09)', color: '#047857' };
};

export default function ExecutiveDashboard({
  data,
  globalSimResult,
  onExportAll,
  onNavigate,
  onInspectUser,
  onQueueChange,
  onInspectDataset
}) {
  const domain = data?.summary?.domain || 'generic';
  const domainUi = getDomainUi(domain);
  const [showOnboardingList, setShowOnboardingList] = useState(false);
  const [selectedHypothesis, setSelectedHypothesis] = useState(null);
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [drawerState, setDrawerState] = useState({ open: false, payload: null });
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Close open modals on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedHypothesis) setSelectedHypothesis(null);
        else if (showOnboardingList) setShowOnboardingList(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedHypothesis, showOnboardingList]);

  const s = data?.summary || {};
  const segChurn = useMemo(() => s?.segment_churn || [], [s?.segment_churn]);
  const totalUsers = s?.total_users || 0;
  const baselineChurnRate = s?.baseline_churn_rate || s?.avg_churn_risk || 0;
  const revenueWeightedRisk = s?.avg_churn_risk || 0;
  const thresholds = getRiskThresholds(s);

  const revAtRisk = useMemo(() => {
    const raw = s?.revenue_at_risk;
    if (typeof raw === 'object' && raw !== null) return Number(raw.total ?? raw.value ?? 0);
    return Number(raw) || 0;
  }, [s?.revenue_at_risk]);

  const potentialSaved = useMemo(() => {
    const raw = s?.potential_recovery;
    if (typeof raw === 'object' && raw !== null) return Number(raw.value ?? raw.amount ?? 0);
    return Number(raw) || 0;
  }, [s?.potential_recovery]);

  const forecastData = useMemo(() => s?.forecast || [], [s?.forecast]);

  let currentChurnRisk = baselineChurnRate;
  if (globalSimResult && totalUsers > 0) {
    const churnDecrease = ((globalSimResult.original_churn - globalSimResult.simulated_churn) * globalSimResult.users_affected) / totalUsers;
    currentChurnRisk -= churnDecrease;
  }
  const churnPct = (currentChurnRisk * 100 || 0).toFixed(1);
  const revenueWeightedPct = (revenueWeightedRisk * 100).toFixed(1);
  const driftStatus = s?.metrics?.drift?.status || 'STABLE';
  const confidence = s?.metrics?.roc_auc != null
    ? Number((s.metrics.roc_auc * 100).toFixed(1))
    : (s?.data_health?.score || 0);

  const enrichedSegments = useMemo(() => {
    const bySegRev = {};
    (s?.revenue_at_risk?.by_segment || []).forEach((item) => {
      bySegRev[item.segment] = item;
    });

    return segChurn.map((seg, i) => {
      const display = getSegmentDisplay(seg.segment, seg, baselineChurnRate);
      const revInfo = bySegRev[seg.segment];
      const segRevAtRisk = Number(seg.total_revenue_at_risk ?? seg.revenue_at_risk ?? revInfo?.revenue_at_risk ?? 0);
      const highRiskUsers = Number(seg.high_risk_count ?? revInfo?.high_risk_count ?? 0);
      return {
        ...seg,
        displayLabel: display.label,
        tagline: display.tagline,
        color: display.color || COLORS[i % COLORS.length],
        riskNote: display.riskNote,
        total_revenue_at_risk: segRevAtRisk,
        high_risk_count: highRiskUsers,
      };
    });
  }, [segChurn, s?.revenue_at_risk?.by_segment, baselineChurnRate]);

  const segmentsByRevenue = useMemo(
    () => [...enrichedSegments].sort((a, b) => b.total_revenue_at_risk - a.total_revenue_at_risk),
    [enrichedSegments]
  );

  const segmentsByChurn = useMemo(
    () => [...enrichedSegments].sort((a, b) => (b.avg_churn || 0) - (a.avg_churn || 0)),
    [enrichedSegments]
  );

  const topTwoSharePct = useMemo(() => {
    const total = segmentsByRevenue.reduce((acc, seg) => acc + seg.total_revenue_at_risk, 0);
    if (total <= 0 || segmentsByRevenue.length < 2) return 0;
    return Math.round(((segmentsByRevenue[0].total_revenue_at_risk + segmentsByRevenue[1].total_revenue_at_risk) / total) * 100);
  }, [segmentsByRevenue]);

  const topRiskSeg = segmentsByChurn[0];
  const isOnboardingPriority = s?.metrics?.onboarding_risk_users > (totalUsers * 0.15);
  const prioritySegmentName = isOnboardingPriority ? 'New' : (segmentsByRevenue[0]?.segment || topRiskSeg?.segment || 'At Risk');
  const prioritySegmentDisplay = getSegmentDisplay(prioritySegmentName, segmentsByRevenue[0], baselineChurnRate);
  const priorityRiskCount = isOnboardingPriority
    ? (s?.metrics?.onboarding_risk_users || 0)
    : (segmentsByRevenue[0]?.high_risk_count || topRiskSeg?.high_risk_count || s?.metrics?.total_high_risk_users || 0);

  const { nudgeCostTotal, roiMultiple, netProtected } = useMemo(() => {
    const backendCost = Number(s?.potential_recovery?.addressable_cost || 0);
    const users = data?.users || [];
    const flagged = users.filter((u) => (u.churn_probability || 0) >= thresholds.high);
    const fallbackCost = flagged.reduce((sum, u) => sum + Number(u.intervention_cost || 0), 0);
    const totalCost = backendCost > 0 ? backendCost : fallbackCost;
    if (totalCost > 0 && potentialSaved > 0) {
      return {
        nudgeCostTotal: totalCost,
        roiMultiple: (potentialSaved / totalCost).toFixed(1),
        netProtected: Math.max(0, potentialSaved - totalCost),
      };
    }
    return { nudgeCostTotal: 0, roiMultiple: null, netProtected: potentialSaved };
  }, [s?.potential_recovery?.addressable_cost, data?.users, thresholds.high, potentialSaved]);

  const priorityAccounts = useMemo(() => {
    const users = data?.users || [];
    const scoped = selectedSegment ? users.filter((u) => u.segment === selectedSegment) : users;
    return [...scoped]
      .sort((a, b) => (b.revenue_at_risk || 0) - (a.revenue_at_risk || 0))
      .slice(0, 8);
  }, [data?.users, selectedSegment]);

  const toggleSegmentFilter = (segKey) => {
    setSelectedSegment((prev) => (prev === segKey ? null : segKey));
  };

  const openDrawer = (payload) => {
    setDrawerState({ open: true, payload });
  };

  const selectedSegObj = selectedSegment ? enrichedSegments.find((x) => x.segment === selectedSegment) : null;

  return (
    <div className="executive-open-canvas" style={{ width: '100%' }}>
      <ExecutiveHeader totalUsers={totalUsers} s={s} onExportAll={onExportAll} />

      <DatasetContextBar data={data} onInspect={onInspectDataset} />

      {/* Expandable Segment Detail Band (splashed directly on canvas with left accent) */}
      <AnimatePresence>
        {selectedSegment && selectedSegObj && (() => {
          const def = PERSONA_DEFINITIONS[selectedSegment] || {};
          const whoText = def[domain] || def.description || selectedSegObj.tagline;
          const actionText = def.whatToDo || 'Run targeted retention outreach for flagged accounts.';
          const badge = statusBadgeStyle(selectedSegObj.status);
          const segDrivers = (selectedSegObj.top_drivers || []).slice(0, 3);
          return (
            <motion.section
              key={selectedSegment}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              role="region"
              aria-label={`${selectedSegObj.displayLabel} segment details`}
              style={{
                padding: '1.15rem 0 1.15rem 1.15rem',
                borderBottom: '1px solid #e2e8f0',
                borderLeft: `4px solid ${selectedSegObj.color}`,
                background: 'linear-gradient(90deg, #f8fafc 0%, #ffffff 75%)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.8rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>{selectedSegObj.displayLabel}</h2>
                    <span style={{ fontSize: '0.78rem', color: '#596579', fontWeight: 600 }}>({selectedSegObj.segment})</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.14rem 0.55rem', borderRadius: '999px', background: badge.bg, color: badge.color }}>
                      {selectedSegObj.riskNote || selectedSegObj.status || 'OK'}
                    </span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: '#334155', margin: '0.3rem 0 0', lineHeight: 1.5, maxWidth: '72ch' }}>
                    <strong style={{ color: '#0f172a' }}>Who they are:</strong> {whoText}
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => openDrawer({
                      title: `Retention Campaign — ${selectedSegObj.displayLabel}`,
                      audience: `${selectedSegObj.displayLabel} (${Number(selectedSegObj.count || 0).toLocaleString()} users)`,
                      driver: segDrivers[0]?.feature || 'recent activity',
                      estImpact: selectedSegObj.total_revenue_at_risk,
                      action: actionText,
                    })}
                    style={{ fontSize: '0.78rem', fontWeight: 700, color: '#ffffff', background: '#4338ca', border: 'none', borderRadius: '7px', padding: '0.42rem 0.8rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <Send size={13} aria-hidden="true" /> Draft Group Campaign
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate('users', selectedSegment)}
                      style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '0.4rem 0.78rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      View Users <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedSegment(null)}
                    aria-label="Close segment details"
                    style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', background: 'transparent', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '0.4rem 0.65rem', cursor: 'pointer' }}
                  >
                    Close ×
                  </button>
                </div>
              </div>

              <dl style={{ display: 'flex', flexWrap: 'wrap', gap: '1.75rem', margin: 0 }}>
                {[
                  { k: 'Users', v: Number(selectedSegObj.count || 0).toLocaleString() },
                  { k: 'Avg Spend', v: formatCurrency(selectedSegObj.avg_monetary) },
                  { k: domainUi.avgActivityLabel, v: selectedSegObj.avg_frequency ? Number(selectedSegObj.avg_frequency).toFixed(1) : '—' },
                  { k: 'Churn Risk', v: `${((selectedSegObj.avg_churn || 0) * 100).toFixed(1)}%` },
                  { k: 'Value at Risk', v: formatCurrency(selectedSegObj.total_revenue_at_risk) },
                  { k: 'Nudge Cost/User', v: formatCurrency(selectedSegObj.intervention_cost) },
                ].map((stat) => (
                  <div key={stat.k}>
                    <dt style={{ fontSize: '0.72rem', fontWeight: 600, color: '#596579' }}>{stat.k}</dt>
                    <dd style={{ margin: '0.1rem 0 0', fontSize: '1.05rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{stat.v}</dd>
                  </div>
                ))}
              </dl>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.82rem' }}>
                <div style={{ color: '#0f172a', fontWeight: 500 }}>
                  <strong style={{ color: '#0f172a' }}>What to do:</strong> {actionText}
                </div>
                {segDrivers.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#596579' }}>Top drivers:</span>
                    {segDrivers.map((d, idx) => (
                      <span key={idx} style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.16rem 0.52rem', borderRadius: '999px', background: d.direction === 'increases_churn' ? 'rgba(190,18,60,0.09)' : 'rgba(4,120,87,0.09)', color: d.direction === 'increases_churn' ? '#be123c' : '#047857' }}>
                        {formatFeatureName(d.feature)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </motion.section>
          );
        })()}
      </AnimatePresence>

      {/* 1. Open 4-Column KPI Strip */}
      <MetricCards
        totalUsers={totalUsers}
        churnPct={churnPct}
        revenueWeightedPct={revenueWeightedPct}
        revAtRisk={revAtRisk}
        potentialSaved={potentialSaved}
        roiMultiple={roiMultiple}
        nudgeCostTotal={nudgeCostTotal}
        onNavigate={onNavigate}
        domain={domain}
      />

      {/* 2. Open 2-Column Forecast & Executive Briefing */}
      <section className="open-split-2" aria-label="Forecast and briefing">
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.85rem', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: 0, fontWeight: 800, fontSize: '1.08rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
                6-Month Forecast (Action vs. No Action)
              </h2>
              <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#596579', fontWeight: 500 }}>
                Estimated % of customers leaving over the next 6 months
              </p>
            </div>
            <div style={{ display: 'flex', gap: '0.9rem', fontSize: '0.75rem', fontWeight: 700 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#be123c' }}>
                <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '2px', background: '#e11d48' }} /> If we do nothing
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#047857' }}>
                <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '2px', background: '#059669' }} /> With our plan
              </span>
            </div>
          </div>
          <div style={{ width: '100%', minWidth: 0, height: 190 }} role="img" aria-label="Area chart comparing baseline churn forecast against FinSight intervention forecast over six months">
            <ResponsiveContainer width="100%" height={190} minWidth={0}>
              <AreaChart data={forecastData} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorBaseline" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e11d48" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorOptimized" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#475569' }} dy={6} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#596579' }} tickFormatter={(v) => `${v}%`} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="baseline" stroke="#e11d48" strokeWidth={2.5} fillOpacity={1} fill="url(#colorBaseline)" name="No Intervention" isAnimationActive={false} />
                <Area type="monotone" dataKey="risk" stroke="#059669" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOptimized)" name="With FinSight" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Open Executive Briefing Column */}
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem', paddingLeft: '1.25rem', borderLeft: '3px solid #4338ca' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <span style={{ fontWeight: 700, fontSize: '0.78rem', color: '#4338ca' }}>Key Takeaway</span>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: driftStatus === 'STABLE' ? '#047857' : '#b45309', background: driftStatus === 'STABLE' ? 'rgba(4,120,87,0.09)' : 'rgba(180,83,9,0.1)', padding: '0.16rem 0.55rem', borderRadius: '999px' }}>
                {driftStatus === 'STABLE' ? 'Data is fresh' : 'Data shifted'}
              </span>
            </div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.3, letterSpacing: '-0.02em' }}>
              {topTwoSharePct > 0
                ? `${topTwoSharePct}% of revenue risk sits in just 2 customer groups`
                : `${prioritySegmentDisplay.label} drives the highest exposure`}
            </h2>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#334155', lineHeight: 1.55 }}>
              {segmentsByRevenue[0]
                ? `Focus outreach on ${segmentsByRevenue[0].displayLabel} (${formatCurrency(segmentsByRevenue[0].total_revenue_at_risk)} at risk)${segmentsByRevenue[1] ? ` and ${segmentsByRevenue[1].displayLabel} (${formatCurrency(segmentsByRevenue[1].total_revenue_at_risk)})` : ''}.`
                : `Top exposure is in ${prioritySegmentDisplay.label} (${priorityRiskCount} flagged accounts).`}
            </p>
          </div>

          <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', margin: 0, paddingTop: '0.85rem', borderTop: '1px solid #e2e8f0' }}>
            <div>
              <dt style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>Net Money Saved</dt>
              <dd style={{ margin: '0.15rem 0 0', fontSize: '1.3rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(netProtected)}</dd>
            </div>
            <div>
              <dt style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>Return per ₹1 Spent</dt>
              <dd style={{ margin: '0.15rem 0 0', fontSize: '1.3rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                {roiMultiple ? `${roiMultiple}x` : formatMetricPct(s?.metrics?.roc_auc)}
              </dd>
            </div>
          </dl>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('explainability')}
              style={{
                alignSelf: 'flex-start',
                padding: '0.5rem 0.95rem',
                borderRadius: '8px',
                background: '#4338ca',
                border: 'none',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem'
              }}
            >
              <Brain size={15} aria-hidden="true" /> See Why Customers Leave
            </button>
          )}
        </div>
      </section>

      {/* 3. Open 3-Column Customer Groups Band */}
      <section className="open-split-3" aria-label="Customer groups breakdown">
        {/* Revenue at Risk Bars */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.65rem' }}>
            <h2 style={{ margin: 0, fontWeight: 800, fontSize: '0.96rem', color: '#0f172a' }}>Revenue at Risk by Group</h2>
            <span style={{ fontSize: '0.72rem', color: '#596579', fontWeight: 600 }}>Click bar for details</span>
          </div>
          <div style={{ width: '100%', minWidth: 0, height: 185 }} role="img" aria-label="Horizontal bar chart of revenue at risk by customer group">
            <ResponsiveContainer width="100%" height={185} minWidth={0}>
              <BarChart data={segmentsByRevenue} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <XAxis type="number" hide />
                <YAxis
                  type="category"
                  dataKey="displayLabel"
                  width={74}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fontWeight: 700, fill: '#1e293b' }}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="total_revenue_at_risk"
                  name="Revenue at Risk"
                  radius={[0, 5, 5, 0]}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(barData) => barData?.segment && toggleSegmentFilter(barData.segment)}
                >
                  {segmentsByRevenue.map((entry, idx) => (
                    <Cell
                      key={`rev-bar-${idx}`}
                      fill={entry.color}
                      fillOpacity={!selectedSegment || selectedSegment === entry.segment ? 1 : 0.3}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Segment Distribution Donut */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.65rem' }}>
            <h2 style={{ margin: 0, fontWeight: 800, fontSize: '0.96rem', color: '#0f172a' }}>Segment Distribution</h2>
            <span style={{ fontSize: '0.72rem', color: '#596579', fontWeight: 600 }}>Click group for details</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
            <div style={{ width: 150, height: 150, margin: '0 auto', flexShrink: 0 }} role="img" aria-label="Donut chart showing customer counts across segments">
              <ResponsiveContainer width={150} height={150}>
                <PieChart>
                  <Pie
                    data={enrichedSegments}
                    innerRadius={45}
                    outerRadius={68}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="displayLabel"
                    cursor="pointer"
                    isAnimationActive={false}
                    onClick={(slice) => slice?.segment && toggleSegmentFilter(slice.segment)}
                  >
                    {enrichedSegments.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color}
                        fillOpacity={!selectedSegment || selectedSegment === entry.segment ? 1 : 0.3}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, minWidth: '140px', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              {enrichedSegments.map((seg, i) => {
                const active = selectedSegment === seg.segment;
                return (
                  <button
                    type="button"
                    key={i}
                    className="open-row-btn"
                    onClick={() => toggleSegmentFilter(seg.segment)}
                    aria-pressed={active}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.8rem',
                      gap: '0.4rem',
                      padding: '0.32rem 0.45rem',
                      borderRadius: '6px',
                      border: 'none',
                      borderLeft: active ? `3px solid ${seg.color}` : '3px solid transparent',
                      background: active ? '#f8fafc' : 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      width: '100%'
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#0f172a', fontWeight: 700, minWidth: 0 }}>
                      <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: seg.color, flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{seg.displayLabel}</span>
                    </span>
                    <span style={{ fontWeight: 700, color: '#334155', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                      {Number(seg.count || 0).toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Risk Health List (accessible buttons) */}
        <div>
          <h2 style={{ margin: '0 0 0.65rem', fontWeight: 800, fontSize: '0.96rem', color: '#0f172a' }}>Risk Health by Group</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {segmentsByChurn.map((seg, i) => {
              const badge = statusBadgeStyle(seg.status);
              const active = selectedSegment === seg.segment;
              return (
                <button
                  type="button"
                  key={i}
                  className="open-row-btn"
                  onClick={() => toggleSegmentFilter(seg.segment)}
                  aria-pressed={active}
                  style={{
                    cursor: 'pointer',
                    padding: '0.32rem 0.4rem',
                    borderRadius: '6px',
                    background: active ? '#f8fafc' : 'transparent',
                    border: 'none',
                    borderLeft: active ? `3px solid ${seg.color}` : '3px solid transparent',
                    textAlign: 'left',
                    width: '100%'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.79rem', marginBottom: '0.22rem', gap: '0.4rem' }}>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>{seg.displayLabel}</span>
                      <span style={{ color: '#596579', fontSize: '0.72rem', fontWeight: 500, marginLeft: '0.35rem' }}>{seg.segment}</span>
                    </span>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '0.1rem 0.48rem',
                        borderRadius: '999px',
                        background: badge.bg,
                        color: badge.color,
                        fontVariantNumeric: 'tabular-nums',
                        flexShrink: 0
                      }}
                    >
                      {seg.riskNote || seg.status || 'OK'} · {((seg.avg_churn || 0) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div aria-hidden="true" style={{ height: 5, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, Math.max(3, (seg.avg_churn || 0) * 100 * 3))}%`,
                        background: seg.color,
                        borderRadius: 999
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Open Full-Width Priority Accounts Table */}
      <section className="open-band" aria-labelledby="priority-accounts-heading">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.85rem' }}>
          <div>
            <h2 id="priority-accounts-heading" style={{ margin: 0, fontWeight: 800, fontSize: '1.08rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
              Priority Accounts to Save Today
              {selectedSegObj && (
                <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#4338ca', marginLeft: '0.5rem' }}>
                  — {selectedSegObj.displayLabel}
                </span>
              )}
            </h2>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#596579' }}>
              Highest value-at-risk accounts · Select any row to inspect AI churn drivers
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('users', selectedSegment)}
              style={{ background: 'transparent', border: 'none', color: '#4338ca', padding: 0, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              View all in Customer List <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Account</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Group</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Total Spend</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Churn Risk</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Value at Risk</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700 }}>Est. Offer Cost</th>
                <th scope="col" style={{ padding: '0.55rem 0.6rem', fontWeight: 700, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {priorityAccounts.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '1.25rem', textAlign: 'center', color: '#596579' }}>
                    No accounts match this segment filter.
                  </td>
                </tr>
              ) : (
                priorityAccounts.map((u) => {
                  const segDisplay = getSegmentDisplay(u.segment, null, baselineChurnRate);
                  const riskPct = ((u.churn_probability || 0) * 100).toFixed(1);
                  const isCritical = (u.churn_probability || 0) >= thresholds.critical;
                  return (
                    <tr
                      key={u.user_id}
                      className="open-table-row"
                      tabIndex={onInspectUser ? 0 : undefined}
                      onClick={() => onInspectUser && onInspectUser(u.user_id)}
                      onKeyDown={(e) => {
                        if (onInspectUser && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          onInspectUser(u.user_id);
                        }
                      }}
                      style={{ borderBottom: '1px solid #eef2f6', cursor: onInspectUser ? 'pointer' : 'default' }}
                    >
                      <td style={{ padding: '0.62rem 0.6rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                        {u.user_id}
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', fontWeight: 700, color: '#0f172a' }}>
                          <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: segDisplay.color }} />
                          {segDisplay.label}
                        </span>
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem', fontWeight: 600, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(u.monetary)}
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem', fontWeight: 800, color: isCritical ? '#be123c' : '#b45309', fontVariantNumeric: 'tabular-nums' }}>
                        {riskPct}%
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(u.revenue_at_risk)}
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem', fontWeight: 600, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCurrency(u.intervention_cost)}
                      </td>
                      <td style={{ padding: '0.62rem 0.6rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {onInspectUser && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onInspectUser(u.user_id); }}
                            style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.28rem 0.6rem', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', marginRight: '0.4rem' }}
                          >
                            See Why
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDrawer({
                              title: `Win-Back Offer — ${segDisplay.label}`,
                              audience: segDisplay.label,
                              userId: u.user_id,
                              driver: s?.top_drivers?.[0]?.feature || 'recent activity',
                              estImpact: Number(u.revenue_at_risk || 0),
                              action: 'a personalized cashback / zero-fee perk',
                            });
                          }}
                          style={{ background: '#4338ca', color: '#ffffff', border: 'none', borderRadius: '6px', padding: '0.3rem 0.62rem', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}
                        >
                          <Send size={11} aria-hidden="true" /> Send Message
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. Open 3-Column Action Recommendations */}
      <section className="open-band" aria-labelledby="action-recs-heading">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
            <h2 id="action-recs-heading" style={{ margin: 0, fontWeight: 800, fontSize: '1.08rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
              Your Action Recommendations
            </h2>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, background: 'rgba(4,120,87,0.1)', color: '#047857', padding: '0.14rem 0.52rem', borderRadius: '999px' }}>AI-Powered</span>
          </div>
          <button
            type="button"
            onClick={onNavigate ? () => onNavigate('simulation') : undefined}
            style={{ background: 'transparent', border: 'none', color: '#4338ca', padding: 0, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
          >
            Open Full Playbook <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        {(s?.hypotheses || []).length > 0 ? (
          <div className="open-split-3" style={{ padding: 0, borderBottom: 'none' }}>
            {(s?.hypotheses || []).slice(0, 3).map((h, idx) => (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedHypothesis(h)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedHypothesis(h);
                  }
                }}
                style={{
                  paddingLeft: '0.95rem',
                  borderLeft: `3px solid ${CHART_COLORS[idx % CHART_COLORS.length]}`,
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '0.6rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.74rem', color: '#4338ca' }}>{formatFeatureName(h.driver || 'Behavioral')}</span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, background: h.impact === 'Critical' ? 'rgba(190,18,60,0.09)' : 'rgba(180,83,9,0.1)', color: h.impact === 'Critical' ? '#be123c' : '#b45309', padding: '0.12rem 0.48rem', borderRadius: '999px' }}>
                      {h.impact} Impact
                    </span>
                  </div>
                  <h3 style={{ margin: '0 0 0.3rem', fontWeight: 800, fontSize: '0.94rem', color: '#0f172a', lineHeight: 1.3 }}>{h.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>{h.hypothesis}</p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#334155', lineHeight: 1.4 }}>
                    <strong style={{ color: '#0f172a' }}>Test:</strong> {h.test || h.action}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.76rem' }}>
                    {h.expected_lift_pct ? (
                      <span style={{ color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <TrendingUp size={13} aria-hidden="true" /> +{h.expected_lift_pct}% retention
                      </span>
                    ) : <span />}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDrawer({
                          title: h.title,
                          audience: `${formatFeatureName(h.driver || 'Behavioral')} Segment`,
                          driver: h.driver,
                          action: h.test || h.action,
                          estImpact: h.expected_lift_pct ? `+${h.expected_lift_pct}% retention` : null,
                        });
                      }}
                      style={{ background: 'transparent', border: 'none', padding: 0, fontWeight: 700, fontSize: '0.76rem', color: '#4338ca', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: '2px' }}
                    >
                      Campaign template
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ margin: 0, fontSize: '0.82rem', color: '#596579' }}>
            No suggested ideas yet — open the Action Playbook to generate ideas.
          </p>
        )}
      </section>

      {/* 6. Open 5-Step Action Plan */}
      <ActionPlanSection
        prioritySegmentName={prioritySegmentName}
        priorityRiskCount={priorityRiskCount}
        s={s}
        potentialSaved={potentialSaved}
        confidence={confidence}
        driftStatus={driftStatus}
        onNavigate={onNavigate}
      />

      {/* 7. Open Lifecycle Strip */}
      <section className="open-band" aria-labelledby="lifecycle-heading">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.85rem' }}>
          <h2 id="lifecycle-heading" style={{ margin: 0, fontWeight: 800, fontSize: '1.04rem', color: '#0f172a', letterSpacing: '-0.02em' }}>
            Customer Lifecycle Stages
          </h2>
          {(s?.lifecycle_stages?.['New'] || 0) > 0 && (
            <button
              type="button"
              onClick={() => setShowOnboardingList(true)}
              style={{ background: 'transparent', border: 'none', color: '#0369a1', padding: 0, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
            >
              View Onboarding List <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
        </div>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '1rem', margin: 0 }}>
          {Object.entries(s?.lifecycle_stages || {}).map(([stage, count]) => (
            <div key={stage} style={{ borderLeft: '2px solid #cbd5e1', paddingLeft: '0.75rem' }}>
              <dt style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>{stage}</dt>
              <dd style={{ margin: '0.15rem 0 0', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString()}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 8. Open Domain Breakdown & Metric Reference */}
      <section className={s?.product_mix?.overall?.length ? 'open-split-2' : 'open-band'} style={{ borderBottom: 'none' }} aria-label="Breakdown and glossary">
        {s?.product_mix?.overall && s.product_mix.overall.length > 0 && (
          <div>
            <h2 style={{ margin: '0 0 0.7rem', fontWeight: 800, fontSize: '1rem', color: '#0f172a' }}>
              {domainUi.breakdownTitle}
            </h2>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.81rem' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                    <th scope="col" style={{ padding: '0.45rem 0', fontWeight: 700 }}>{domainUi.entityColumn}</th>
                    <th scope="col" style={{ padding: '0.45rem 0', fontWeight: 700 }}>{domainUi.countColumn}</th>
                    <th scope="col" style={{ padding: '0.45rem 0', fontWeight: 700 }}>Risk Signal</th>
                  </tr>
                </thead>
                <tbody>
                  {s.product_mix.overall.slice(0, 4).map((p, i) => (
                    <tr key={i} style={{ borderBottom: i < 3 ? '1px solid #eef2f6' : 'none' }}>
                      <td style={{ padding: '0.52rem 0', fontWeight: 600, color: '#0f172a', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.product}>{p.product}</td>
                      <td style={{ padding: '0.52rem 0', fontWeight: 600, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{p.count}</td>
                      <td style={{ padding: '0.52rem 0' }}>
                        <span style={{
                          padding: '0.16rem 0.48rem',
                          borderRadius: '999px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          background: p.risk_level === 'High' ? 'rgba(190,18,60,0.09)' : p.risk_level === 'Low' ? 'rgba(4,120,87,0.09)' : 'rgba(67,56,202,0.09)',
                          color: p.risk_level === 'High' ? '#be123c' : p.risk_level === 'Low' ? '#047857' : '#4338ca'
                        }}>
                          {p.risk_insight}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div>
          <h2 style={{ margin: '0 0 0.7rem', fontWeight: 800, fontSize: '1rem', color: '#0f172a' }}>Quick Guide</h2>
          <dl style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', margin: 0, fontSize: '0.8rem', lineHeight: 1.45 }}>
            {[
              { term: 'Leaving Risk', def: 'Chance a customer stops using your product soon.' },
              { term: 'Money at Risk', def: 'Revenue you could lose if those customers leave.' },
              { term: 'Return per ₹1 Spent', def: 'Money saved divided by the cost of offers sent.' },
              { term: 'Prediction Accuracy', def: 'How often the tool spots leavers correctly (75%+ is strong).' }
            ].map((g) => (
              <div key={g.term} style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <dt style={{ fontWeight: 700, color: '#0f172a' }}>{g.term}:</dt>
                <dd style={{ margin: 0, color: '#475569' }}>{g.def}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ padding: '1rem 0 0', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.75rem', color: '#596579', fontWeight: 600 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <Info size={14} aria-hidden="true" />
          Updated {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
        <span style={{ color: '#047857', fontWeight: 700 }} title="Technical score (ROC-AUC)">
          {formatMetricPct(s?.metrics?.roc_auc)} accurate {s?.metrics?.roc_auc === undefined ? '(warming up)' : (() => {
            const aucDiff = ((s.metrics.roc_auc / 0.68 - 1) * 100);
            return aucDiff >= 0 ? `(+${aucDiff.toFixed(1)}% vs basic rules)` : `(${aucDiff.toFixed(1)}% vs basic rules)`;
          })()}
        </span>
        <span>FinSight AI · {APP_VERSION}</span>
      </footer>

      {/* Onboarding Users Modal */}
      <AnimatePresence>
        {showOnboardingList && (() => {
          const onboardingUsers = (data?.users || [])
            .filter((u) => u.lifecycle === 'New')
            .sort((a, b) => (b.churn_probability || 0) - (a.churn_probability || 0));

          const filteredUsers = onboardingUsers.filter((u) =>
            String(u.user_id).toLowerCase().includes(searchTerm.toLowerCase())
          );

          const totalOnboardingCount = s?.lifecycle_stages?.['New'] || onboardingUsers.length;
          const displayTotal = searchTerm.trim() ? filteredUsers.length : totalOnboardingCount;
          const totalPages = Math.ceil(displayTotal / itemsPerPage) || 1;
          const currentUsers = filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 9998, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
              onClick={() => setShowOnboardingList(false)}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="onboarding-modal-title"
                initial={{ scale: 0.96, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#ffffff', width: '100%', maxWidth: '760px', borderRadius: '14px', overflow: 'hidden', border: '1px solid #cbd5e1', boxShadow: '0 24px 50px rgba(15,23,42,0.3)', display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}
              >
                <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h2 id="onboarding-modal-title" style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>Onboarding Action List</h2>
                    <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#596579' }}>New accounts needing a second transaction to build habit.</p>
                  </div>
                  <button type="button" onClick={() => setShowOnboardingList(false)} aria-label="Close onboarding list" style={{ background: '#e2e8f0', border: 'none', color: '#0f172a', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
                </div>
                <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
                  <label htmlFor="onboarding-search" className="skip-link">Search onboarding users by ID</label>
                  <input
                    id="onboarding-search"
                    type="text"
                    placeholder="Search by User ID..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    style={{ width: '100%', padding: '0.55rem 0.8rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: '0.84rem' }}
                  />
                </div>
                <div style={{ padding: '0.75rem 1.25rem', overflowY: 'auto', flex: 1 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                        <th scope="col" style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>User ID</th>
                        <th scope="col" style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>RFM</th>
                        <th scope="col" style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>Priority</th>
                        <th scope="col" style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>Churn Risk</th>
                        <th scope="col" style={{ padding: '0.6rem 0.4rem', fontWeight: 700, textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#596579' }}>No users match your search.</td></tr>
                      ) : (
                        currentUsers.map((user, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #eef2f6' }}>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 700, color: '#0f172a' }}>{user.user_id}</td>
                            <td style={{ padding: '0.6rem 0.4rem', color: '#334155' }}>{user.rfm_raw || user.rfm_score || 'N/A'}</td>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 800, color: '#4338ca' }}>{user.priority_score ? user.priority_score.toFixed(0) : '—'}</td>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 700, color: user.churn_probability > 0.4 ? '#be123c' : user.churn_probability > 0.2 ? '#b45309' : '#047857' }}>
                              {user.churn_probability ? `${(user.churn_probability * 100).toFixed(1)}%` : 'N/A'}
                            </td>
                            <td style={{ padding: '0.6rem 0.4rem', textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => openDrawer({
                                  title: '2nd Purchase Welcome Nudge',
                                  audience: 'New',
                                  userId: user.user_id,
                                  driver: 'onboarding completion',
                                  action: 'a ₹50 instant cashback on your 2nd transaction',
                                })}
                                style={{ background: '#4338ca', color: '#ffffff', border: 'none', padding: '0.32rem 0.68rem', borderRadius: '6px', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer' }}
                              >
                                Draft Nudge
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <div style={{ padding: '0.75rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '0.78rem', color: '#475569' }}>
                  <span>Showing {filteredUsers.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, displayTotal)} of {displayTotal}</span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)} style={{ padding: '0.32rem 0.68rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.5 : 1 }}>Prev</button>
                    <button type="button" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)} style={{ padding: '0.32rem 0.68rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', color: '#0f172a', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.5 : 1 }}>Next</button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Hypothesis Evidence Modal */}
      <AnimatePresence>
        {selectedHypothesis && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', zIndex: 9998, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
            onClick={() => setSelectedHypothesis(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="hypothesis-modal-title"
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              style={{ background: '#ffffff', width: '100%', maxWidth: '560px', borderRadius: '14px', overflow: 'hidden', border: '1px solid #cbd5e1', boxShadow: '0 24px 50px rgba(15,23,42,0.3)' }}
            >
              <div style={{ padding: '1.15rem 1.4rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca' }}>Why We Suggest This</div>
                  <h2 id="hypothesis-modal-title" style={{ margin: '0.1rem 0 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{selectedHypothesis.title}</h2>
                </div>
                <button type="button" onClick={() => setSelectedHypothesis(null)} aria-label="Close hypothesis evidence" style={{ background: '#e2e8f0', border: 'none', color: '#0f172a', cursor: 'pointer', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
              </div>
              <div style={{ padding: '1.3rem 1.4rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <p style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a', fontWeight: 600, lineHeight: 1.55 }}>{selectedHypothesis.hypothesis}</p>
                <div style={{ borderLeft: '3px solid #047857', paddingLeft: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.25rem', fontWeight: 800, fontSize: '0.82rem', color: '#047857' }}>
                    <ShieldCheck size={16} aria-hidden="true" /> Dataset Evidence
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#334155', lineHeight: 1.5 }}>
                    {selectedHypothesis.evidence || 'Detected as a top churn driver for this cohort.'}
                  </p>
                </div>
                <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', margin: 0, paddingTop: '0.85rem', borderTop: '1px solid #e2e8f0' }}>
                  <div>
                    <dt style={{ fontSize: '0.72rem', fontWeight: 700, color: '#596579' }}>Baseline</dt>
                    <dd style={{ margin: '0.15rem 0 0', fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>{selectedHypothesis.stat || 'N/A'}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '0.72rem', fontWeight: 700, color: '#596579' }}>Projected Uplift</dt>
                    <dd style={{ margin: '0.15rem 0 0', fontSize: '1rem', fontWeight: 800, color: '#047857' }}>+{selectedHypothesis.expected_lift_pct || 5}% Retention</dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => {
                    const h = selectedHypothesis;
                    setSelectedHypothesis(null);
                    openDrawer({
                      title: h.title,
                      audience: `${formatFeatureName(h.driver || 'Behavioral')} Segment`,
                      driver: h.driver,
                      action: h.test || h.action,
                      estImpact: h.expected_lift_pct ? `+${h.expected_lift_pct}% retention` : null,
                    });
                  }}
                  style={{ width: '100%', padding: '0.7rem', background: '#0f172a', color: '#ffffff', border: 'none', borderRadius: '8px', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
                >
                  Approve &amp; Open Campaign Draft
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <CampaignDrawer
        isOpen={drawerState.open}
        payload={drawerState.payload}
        onClose={() => setDrawerState({ open: false, payload: null })}
        onQueueChange={onQueueChange}
      />
    </div>
  );
}
