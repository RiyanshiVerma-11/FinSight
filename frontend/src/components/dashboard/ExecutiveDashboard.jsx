import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  Users, TrendingUp, TrendingDown, Target, Zap, X,
  Briefcase, Activity, Lightbulb, Brain, Info, ShieldCheck,
  Filter, Send, Sparkles, ArrowRight
} from 'lucide-react';
import { COLORS, CHART_COLORS, PERSONA_DEFINITIONS, APP_VERSION } from '../../utils/constants';
import {
  formatCurrency, formatMetricPct, getSegmentDisplay,
  formatFeatureName, getRiskThresholds
} from '../../utils/formatters';
import MetricCards from './MetricCards';
import ExecutiveHeader from './ExecutiveHeader';
import ActionPlanSection from './ActionPlanSection';
import CampaignDrawer from './CampaignDrawer';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #e2e8f0',
      padding: '10px 12px',
      borderRadius: '10px',
      boxShadow: '0 8px 24px rgba(15,23,42,0.1)'
    }}>
      {label && (
        <p style={{ color: '#64748b', fontSize: '11px', fontWeight: 700, marginBottom: '4px' }}>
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
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: entry.color || entry.fill }} />
            <span style={{ color: '#0f172a', fontSize: '12px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {displayName}: {valStr}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const statusBadgeStyle = (status) => {
  if (status === 'CRITICAL') return { bg: 'rgba(225,29,72,0.1)', color: '#e11d48', border: 'rgba(225,29,72,0.22)' };
  if (status === 'WARNING') return { bg: 'rgba(217,119,6,0.12)', color: '#b45309', border: 'rgba(217,119,6,0.25)' };
  return { bg: 'rgba(5,150,105,0.1)', color: '#059669', border: 'rgba(5,150,105,0.22)' };
};

export default function ExecutiveDashboard({
  data,
  globalSimResult,
  onExportAll,
  onNavigate,
  onInspectUser,
  onQueueChange
}) {
  const domain = data?.summary?.domain || 'generic';
  const [showOnboardingList, setShowOnboardingList] = useState(false);
  const [selectedHypothesis, setSelectedHypothesis] = useState(null);
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [drawerState, setDrawerState] = useState({ open: false, payload: null });
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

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
  const confidence = s?.data_health?.score || 0;

  // Enrich segments with friendly labels, revenue share, and dynamic low-risk note
  const enrichedSegments = useMemo(() => {
    const bySegRev = {};
    (s?.revenue_at_risk?.by_segment || []).forEach((item) => {
      bySegRev[item.segment] = item;
    });

    const list = segChurn.map((seg, i) => {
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
    return list;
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

  // Dynamic priority segment (prioritize highest revenue-at-risk segment or Onboarding if large)
  const topRiskSeg = segmentsByChurn[0];
  const isOnboardingPriority = s?.metrics?.onboarding_risk_users > (totalUsers * 0.15);
  const prioritySegmentName = isOnboardingPriority ? 'New' : (segmentsByRevenue[0]?.segment || topRiskSeg?.segment || 'At Risk');
  const prioritySegmentDisplay = getSegmentDisplay(prioritySegmentName, segmentsByRevenue[0], baselineChurnRate);
  const priorityRiskCount = isOnboardingPriority
    ? (s?.metrics?.onboarding_risk_users || 0)
    : (segmentsByRevenue[0]?.high_risk_count || topRiskSeg?.high_risk_count || s?.metrics?.total_high_risk_users || 0);

  // Intervention ROI computed from backend intervention_cost
  const { nudgeCostTotal, roiMultiple, netProtected } = useMemo(() => {
    const users = data?.users || [];
    const flagged = users.filter((u) => (u.churn_probability || 0) >= thresholds.high);
    const totalCost = flagged.reduce((sum, u) => sum + Number(u.intervention_cost || 0), 0);
    if (totalCost > 0 && potentialSaved > 0) {
      return {
        nudgeCostTotal: totalCost,
        roiMultiple: (potentialSaved / totalCost).toFixed(1),
        netProtected: Math.max(0, potentialSaved - totalCost),
      };
    }
    return { nudgeCostTotal: 0, roiMultiple: null, netProtected: potentialSaved };
  }, [data?.users, thresholds.high, potentialSaved]);

  // Priority Accounts to Save Today (respects segment cross-filter!)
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
    <div className="executive-view-wrapper" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          width: '100%',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: '0 8px 28px rgba(15, 23, 42, 0.05)'
        }}
      >
        <ExecutiveHeader totalUsers={totalUsers} s={s} onExportAll={onExportAll} />

        {/* Expandable Segment Detail Panel (shows on clicking Top / Regular / Growing / Slowing / Fading / Inactive) */}
        <AnimatePresence>
          {selectedSegment && selectedSegObj && (() => {
            const def = PERSONA_DEFINITIONS[selectedSegment] || {};
            const whoText = def[domain] || def.description || selectedSegObj.tagline;
            const actionText = def.whatToDo || 'Run targeted retention outreach for flagged accounts.';
            const badge = statusBadgeStyle(selectedSegObj.status);
            const segDrivers = (selectedSegObj.top_drivers || []).slice(0, 3);
            return (
              <motion.div
                key={selectedSegment}
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                role="region"
                aria-label={`${selectedSegObj.displayLabel} segment details`}
                style={{
                  margin: '0.9rem 1.5rem 0',
                  padding: '0.95rem 1.15rem',
                  borderRadius: '12px',
                  background: '#f8fafc',
                  border: `1.5px solid ${selectedSegObj.color}55`,
                  borderLeft: `5px solid ${selectedSegObj.color}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.7rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.45rem' }}>
                      <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>{selectedSegObj.displayLabel}</span>
                      <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>({selectedSegObj.segment})</span>
                      <span style={{ fontSize: '0.66rem', fontWeight: 700, padding: '0.13rem 0.48rem', borderRadius: '999px', background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                        {selectedSegObj.riskNote || selectedSegObj.status || 'OK'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: '0.25rem', lineHeight: 1.45 }}>
                      <strong style={{ color: '#0f172a' }}>Who they are:</strong> {whoText}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => openDrawer({
                        title: `Retention Campaign — ${selectedSegObj.displayLabel}`,
                        audience: `${selectedSegObj.displayLabel} (${Number(selectedSegObj.count || 0).toLocaleString()} users)`,
                        driver: segDrivers[0]?.feature || 'recent activity',
                        estImpact: selectedSegObj.total_revenue_at_risk,
                        action: actionText,
                      })}
                      style={{ fontSize: '0.72rem', fontWeight: 700, color: '#fff', background: '#4f46e5', border: 'none', borderRadius: '7px', padding: '0.32rem 0.7rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <Send size={11} /> Draft Group Campaign
                    </button>
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate('users', selectedSegment)}
                        style={{ fontSize: '0.72rem', fontWeight: 700, color: '#0f172a', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '0.32rem 0.68rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        View Users <ArrowRight size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedSegment(null)}
                      style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', background: '#e2e8f0', border: 'none', borderRadius: '7px', padding: '0.32rem 0.6rem', cursor: 'pointer' }}
                    >
                      Close ×
                    </button>
                  </div>
                </div>

                {/* Quick numeric breakdown */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '0.5rem' }}>
                  {[
                    { k: 'Users', v: Number(selectedSegObj.count || 0).toLocaleString() },
                    { k: 'Avg Spend', v: formatCurrency(selectedSegObj.avg_monetary) },
                    { k: 'Avg Orders', v: selectedSegObj.avg_frequency ? Number(selectedSegObj.avg_frequency).toFixed(1) : '—' },
                    { k: 'Churn Risk', v: `${((selectedSegObj.avg_churn || 0) * 100).toFixed(1)}%` },
                    { k: 'Value at Risk', v: formatCurrency(selectedSegObj.total_revenue_at_risk) },
                    { k: 'Nudge Cost/User', v: formatCurrency(selectedSegObj.intervention_cost) },
                  ].map((stat) => (
                    <div key={stat.k} style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '0.42rem 0.6rem' }}>
                      <div style={{ fontSize: '0.64rem', fontWeight: 600, color: '#64748b' }}>{stat.k}</div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{stat.v}</div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', fontSize: '0.75rem' }}>
                  <div style={{ color: '#0f172a', fontWeight: 600 }}>
                    <strong style={{ color: selectedSegObj.color }}>What to do:</strong> {actionText}
                  </div>
                  {segDrivers.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.69rem', fontWeight: 700, color: '#64748b' }}>Top drivers:</span>
                      {segDrivers.map((d, idx) => (
                        <span key={idx} style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.14rem 0.48rem', borderRadius: '999px', background: d.direction === 'increases_churn' ? 'rgba(225,29,72,0.09)' : 'rgba(5,150,105,0.09)', color: d.direction === 'increases_churn' ? '#be123c' : '#047857' }}>
                          {formatFeatureName(d.feature)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {/* 1. Above-the-fold KPI Row (with target benchmark & ROI) */}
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

        {/* 2. Primary Visuals Row: Forecast Chart + Executive Briefing & ROI */}
        <div
          className="exec-grid-main"
          style={{
            padding: '1.05rem 1.5rem 0',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)',
            gap: '0.95rem',
            alignItems: 'stretch'
          }}
        >
          {/* Forecast Chart */}
          <div style={{ background: '#f8fafc', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a', letterSpacing: '-0.015em' }}>Intervention Impact Forecast</div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>Projected 6-month churn rate — baseline vs. intervention</div>
              </div>
              <div style={{ display: 'flex', gap: '0.8rem', fontSize: '0.71rem', fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#e11d48' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '3px', background: '#f43f5e' }} /> Baseline
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#059669' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '3px', background: '#10b981' }} /> With FinSight
                </span>
              </div>
            </div>
            <div style={{ height: 210, flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={forecastData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorBaseline" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorOptimized" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} dy={6} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="baseline" stroke="#f43f5e" strokeWidth={2.5} fillOpacity={1} fill="url(#colorBaseline)" name="No Intervention" />
                  <Area type="monotone" dataKey="risk" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOptimized)" name="With FinSight" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Executive Briefing & ROI Snapshot */}
          <div style={{ background: 'linear-gradient(155deg, #0f172a 0%, #1e293b 100%)', padding: '1.15rem 1.2rem', borderRadius: '13px', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.8rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.76rem', color: '#a5b4fc' }}>Executive Briefing</span>
                <span style={{ fontSize: '0.67rem', fontWeight: 700, color: driftStatus === 'STABLE' ? '#34d399' : '#fbbf24', background: driftStatus === 'STABLE' ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)', padding: '0.16rem 0.55rem', borderRadius: '999px' }}>
                  {driftStatus === 'STABLE' ? 'Data Reliable' : 'Drift Detected'}
                </span>
              </div>
              <h3 style={{ margin: '0 0 0.4rem 0', fontSize: '1.08rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.3 }}>
                {topTwoSharePct > 0
                  ? `${topTwoSharePct}% of revenue risk sits in just 2 customer groups`
                  : `${prioritySegmentDisplay.label} drives the highest exposure`}
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'rgba(255,255,255,0.78)', lineHeight: 1.5 }}>
                {segmentsByRevenue[0]
                  ? `Focus outreach on ${segmentsByRevenue[0].displayLabel} (${formatCurrency(segmentsByRevenue[0].total_revenue_at_risk)} at risk)${segmentsByRevenue[1] ? ` and ${segmentsByRevenue[1].displayLabel} (${formatCurrency(segmentsByRevenue[1].total_revenue_at_risk)})` : ''}.`
                  : `Top exposure is in ${prioritySegmentDisplay.label} (${priorityRiskCount} flagged accounts).`}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.55rem', paddingTop: '0.65rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '9px', padding: '0.55rem 0.7rem' }}>
                <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>Net Protected Value</div>
                <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(netProtected)}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '9px', padding: '0.55rem 0.7rem' }}>
                <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>Est. Campaign ROI</div>
                <div style={{ fontSize: '1.02rem', fontWeight: 800, color: '#fbbf24', fontVariantNumeric: 'tabular-nums' }}>
                  {roiMultiple ? `${roiMultiple}x` : formatMetricPct(s?.metrics?.roc_auc)}
                </div>
              </div>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('explainability')}
                style={{
                  width: '100%',
                  padding: '0.54rem 0.85rem',
                  borderRadius: '9px',
                  background: '#4f46e5',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.77rem',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <Brain size={14} /> Explore AI Drivers &amp; SHAP
              </button>
            )}
          </div>
        </div>

        {/* 3. Segments Row: Revenue at Risk Bar + Segment Distribution Donut + Clickable Risk Breakdown */}
        <div style={{ padding: '0.95rem 1.5rem 0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '0.95rem' }}>
          {/* Revenue at Risk by Segment (Horizontal Bar Chart) */}
          <div style={{ background: '#f8fafc', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Sparkles size={14} color="#d97706" /> Revenue at Risk by Group
              </span>
              <span style={{ fontSize: '0.67rem', color: '#64748b', fontWeight: 600 }}>Click bar for details</span>
            </div>
            <div style={{ height: 215, flex: 1 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={segmentsByRevenue} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="displayLabel"
                    width={74}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fontWeight: 700, fill: '#334155' }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="total_revenue_at_risk"
                    name="Revenue at Risk"
                    radius={[0, 6, 6, 0]}
                    cursor="pointer"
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

          {/* Segment Distribution Donut (Clickable!) */}
          <div style={{ background: '#f8fafc', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Users size={14} color="#4f46e5" /> Segment Distribution
              </span>
              <span style={{ fontSize: '0.67rem', color: '#64748b', fontWeight: 600 }}>Click group for details</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
              <div style={{ width: 150, height: 150, margin: '0 auto' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={enrichedSegments}
                      innerRadius={45}
                      outerRadius={68}
                      paddingAngle={3}
                      dataKey="count"
                      nameKey="displayLabel"
                      cursor="pointer"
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
              <div style={{ flex: 1, minWidth: '145px', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {enrichedSegments.slice(0, 6).map((seg, i) => {
                  const active = selectedSegment === seg.segment;
                  return (
                    <button
                      type="button"
                      key={i}
                      onClick={() => toggleSegmentFilter(seg.segment)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.73rem',
                        gap: '0.4rem',
                        padding: '0.26rem 0.45rem',
                        borderRadius: '7px',
                        border: active ? `1px solid ${seg.color}` : '1px solid transparent',
                        background: active ? `${seg.color}12` : 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        width: '100%'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.38rem', color: '#1e293b', fontWeight: 700, minWidth: 0 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: seg.color, flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{seg.displayLabel}</span>
                      </span>
                      <span style={{ fontWeight: 700, color: '#475569', fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
                        {Number(seg.count || 0).toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Risk Breakdown & Real Status Badges */}
          <div style={{ background: '#f8fafc', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <TrendingDown size={14} color="#e11d48" /> Risk Health by Customer Group
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {segmentsByChurn.slice(0, 6).map((seg, i) => {
                const badge = statusBadgeStyle(seg.status);
                const active = selectedSegment === seg.segment;
                return (
                  <div
                    key={i}
                    onClick={() => toggleSegmentFilter(seg.segment)}
                    style={{
                      cursor: 'pointer',
                      padding: '0.35rem 0.45rem',
                      borderRadius: '8px',
                      background: active ? '#ffffff' : 'transparent',
                      border: active ? `1px solid ${seg.color}` : '1px solid transparent'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', marginBottom: '0.2rem', gap: '0.4rem' }}>
                      <div style={{ minWidth: 0 }}>
                        <span style={{ color: '#0f172a', fontWeight: 700 }}>{seg.displayLabel}</span>
                        <span style={{ color: '#94a3b8', fontSize: '0.66rem', fontWeight: 600, marginLeft: '0.3rem' }}>{seg.segment}</span>
                      </div>
                      <span
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.42rem',
                          borderRadius: '999px',
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          fontVariantNumeric: 'tabular-nums',
                          flexShrink: 0
                        }}
                      >
                        {seg.riskNote || seg.status || 'OK'} · {((seg.avg_churn || 0) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div style={{ height: 6, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          height: '100%',
                          width: `${Math.min(100, Math.max(3, (seg.avg_churn || 0) * 100 * 3))}%`,
                          background: seg.color,
                          borderRadius: 999
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Priority Accounts to Save Today (Interactive Action Table!) */}
        <div style={{ padding: '0.95rem 1.5rem 0' }}>
          <div style={{ background: '#ffffff', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.7rem' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>
                  Priority Accounts to Save Today
                  {selectedSegObj && (
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#4f46e5', marginLeft: '0.45rem' }}>
                      — {selectedSegObj.displayLabel}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '0.71rem', color: '#64748b' }}>
                  Highest revenue-at-risk accounts · Click any row to inspect AI drivers
                </div>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('users', selectedSegment)}
                  style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#0f172a', padding: '0.35rem 0.72rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  View all in Customer List <ArrowRight size={12} />
                </button>
              )}
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Account</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Customer Group</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Total Spend</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Churn Risk</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Value at Risk</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700 }}>Est. Nudge Cost</th>
                    <th style={{ padding: '0.45rem 0.5rem', fontWeight: 700, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {priorityAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '1rem', textAlign: 'center', color: '#64748b' }}>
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
                          onClick={() => onInspectUser && onInspectUser(u.user_id)}
                          style={{ borderBottom: '1px solid #f1f5f9', cursor: onInspectUser ? 'pointer' : 'default' }}
                        >
                          <td style={{ padding: '0.52rem 0.5rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                            {u.user_id}
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.71rem', fontWeight: 700, color: segDisplay.color, background: `${segDisplay.color}14`, padding: '0.16rem 0.5rem', borderRadius: '999px' }}>
                              {segDisplay.label}
                            </span>
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem', fontWeight: 600, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(u.monetary)}
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem', fontWeight: 800, color: isCritical ? '#e11d48' : '#d97706', fontVariantNumeric: 'tabular-nums' }}>
                            {riskPct}%
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(u.revenue_at_risk)}
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem', fontWeight: 600, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                            {formatCurrency(u.intervention_cost)}
                          </td>
                          <td style={{ padding: '0.52rem 0.5rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {onInspectUser && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onInspectUser(u.user_id); }}
                                style={{ background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '0.26rem 0.55rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', marginRight: '0.35rem' }}
                              >
                                Inspect AI
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDrawer({
                                  title: `Win-Back Nudge — ${segDisplay.label}`,
                                  audience: segDisplay.label,
                                  userId: u.user_id,
                                  driver: s?.top_drivers?.[0]?.feature || 'recent activity',
                                  estImpact: Number(u.revenue_at_risk || 0),
                                  action: 'a personalized cashback / zero-fee perk',
                                });
                              }}
                              style={{ background: 'rgba(79,70,229,0.1)', color: '#4338ca', border: '1px solid rgba(79,70,229,0.22)', borderRadius: '7px', padding: '0.26rem 0.55rem', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                            >
                              <Send size={11} /> Draft Nudge
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* 5. Strategic Playbook Cards (3 Columns) */}
        <div style={{ padding: '0.95rem 1.5rem 0' }}>
          <div style={{ background: '#f8fafc', padding: '1rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <div style={{ background: 'rgba(5,150,105,0.12)', padding: '0.32rem', borderRadius: '8px', color: '#059669', display: 'flex' }}>
                  <Target size={15} />
                </div>
                <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#0f172a' }}>Your Action Recommendations</span>
                <span style={{ fontSize: '0.64rem', fontWeight: 700, background: '#059669', color: '#fff', padding: '0.13rem 0.48rem', borderRadius: '999px' }}>AI-Powered</span>
              </div>
              <button
                type="button"
                onClick={onNavigate ? () => onNavigate('simulation') : undefined}
                style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', padding: '0.34rem 0.72rem', borderRadius: '8px', fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Open Full Playbook
              </button>
            </div>

            {(s?.hypotheses || []).length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.8rem' }}>
                {(s?.hypotheses || []).slice(0, 3).map((h, idx) => (
                  <div
                    key={idx}
                    onClick={() => setSelectedHypothesis(h)}
                    style={{
                      padding: '0.9rem 0.95rem',
                      background: '#ffffff',
                      borderRadius: '11px',
                      border: '1px solid #e2e8f0',
                      borderLeft: `4px solid ${CHART_COLORS[idx % CHART_COLORS.length]}`,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '0.6rem'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.7rem', color: '#4f46e5' }}>{formatFeatureName(h.driver || 'Behavioral')}</span>
                        <span style={{ fontSize: '0.65rem', fontWeight: 700, background: h.impact === 'Critical' ? 'rgba(225,29,72,0.1)' : 'rgba(217,119,6,0.12)', color: h.impact === 'Critical' ? '#e11d48' : '#b45309', padding: '0.13rem 0.45rem', borderRadius: '999px' }}>
                          {h.impact} Impact
                        </span>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.88rem', marginBottom: '0.28rem', color: '#0f172a', lineHeight: 1.3 }}>{h.title}</div>
                      <div style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.45 }}>{h.hypothesis}</div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.38rem' }}>
                      <div style={{ padding: '0.45rem 0.6rem', background: 'rgba(79,70,229,0.05)', borderRadius: '8px', fontSize: '0.71rem', fontWeight: 600, color: '#4338ca', lineHeight: 1.35 }}>
                        <Zap size={12} style={{ verticalAlign: 'middle', marginRight: '0.25rem' }} />
                        {h.test || h.action}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem' }}>
                        {h.expected_lift_pct ? (
                          <span style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.22rem' }}>
                            <TrendingUp size={11} /> +{h.expected_lift_pct}% retention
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
                          style={{ background: 'transparent', border: 'none', padding: 0, fontWeight: 700, fontSize: '0.7rem', color: '#4f46e5', cursor: 'pointer' }}
                        >
                          Campaign template
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '0.85rem 1rem', background: '#ffffff', borderRadius: '10px', border: '1px dashed #cbd5e1', fontSize: '0.77rem', color: '#64748b' }}>
                No automated hypotheses generated yet — open the Action Playbook or run A/B hypothesis generation.
              </div>
            )}
          </div>
        </div>

        {/* 6. 5-Step Action Plan */}
        <div style={{ paddingTop: '0.95rem' }}>
          <ActionPlanSection
            prioritySegmentName={prioritySegmentName}
            priorityRiskCount={priorityRiskCount}
            s={s}
            potentialSaved={potentialSaved}
            confidence={confidence}
            driftStatus={driftStatus}
            onNavigate={onNavigate}
          />
        </div>

        {/* 7. Lifecycle Strip + Top Products */}
        <div style={{ padding: '0 1.5rem 1.15rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div style={{ background: '#f8fafc', padding: '0.95rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.65rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Activity size={14} color="#0891b2" /> Customer Lifecycle Stages
              </div>
              {(s?.lifecycle_stages?.['New'] || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setShowOnboardingList(true)}
                  style={{ background: '#0891b2', color: '#fff', border: 'none', padding: '0.32rem 0.7rem', borderRadius: '7px', fontSize: '0.71rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  View Onboarding List
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.6rem' }}>
              {Object.entries(s?.lifecycle_stages || {}).map(([stage, count]) => (
                <div key={stage} style={{ background: '#ffffff', padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.69rem', color: '#64748b', fontWeight: 600 }}>{stage}</div>
                  <div style={{ fontSize: '1.12rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: s?.product_mix?.overall?.length ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr', gap: '0.95rem' }}>
            {s?.product_mix?.overall && s.product_mix.overall.length > 0 && (
              <div style={{ background: '#f8fafc', padding: '0.95rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a', marginBottom: '0.55rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Briefcase size={14} color="#d97706" /> Top Products Correlated with Churn
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                        <th style={{ padding: '0.4rem 0', fontWeight: 700 }}>Product</th>
                        <th style={{ padding: '0.4rem 0', fontWeight: 700 }}>Orders</th>
                        <th style={{ padding: '0.4rem 0', fontWeight: 700 }}>Risk Signal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.product_mix.overall.slice(0, 4).map((p, i) => (
                        <tr key={i} style={{ borderBottom: i < 3 ? '1px solid #f1f5f9' : 'none' }}>
                          <td style={{ padding: '0.45rem 0', fontWeight: 600, color: '#0f172a', maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.product}>{p.product}</td>
                          <td style={{ padding: '0.45rem 0', fontWeight: 600, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>{p.count}</td>
                          <td style={{ padding: '0.45rem 0' }}>
                            <span style={{
                              padding: '0.16rem 0.42rem',
                              borderRadius: '6px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              background: p.risk_level === 'High' ? 'rgba(225,29,72,0.1)' : p.risk_level === 'Low' ? 'rgba(5,150,105,0.1)' : 'rgba(79,70,229,0.1)',
                              color: p.risk_level === 'High' ? '#e11d48' : p.risk_level === 'Low' ? '#059669' : '#4f46e5'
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

            <div style={{ background: '#f8fafc', padding: '0.95rem 1.15rem', borderRadius: '13px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.55rem' }}>
                <Lightbulb size={14} color="#4f46e5" />
                <span style={{ fontWeight: 800, fontSize: '0.9rem', color: '#0f172a' }}>Metric Reference</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.45rem' }}>
                {[
                  { term: 'Churn Risk', def: 'Probability a customer stops transacting soon.' },
                  { term: 'Revenue at Risk', def: 'Projected loss if flagged customers churn.' },
                  { term: 'Campaign ROI', def: 'Estimated recovery divided by nudge cost.' },
                  { term: 'ROC-AUC', def: 'Model discrimination score (above 75% is strong).' }
                ].map((g, i) => (
                  <div key={i} style={{ fontSize: '0.73rem', lineHeight: 1.4, background: '#ffffff', borderRadius: '8px', padding: '0.45rem 0.62rem', border: '1px solid #e2e8f0' }}>
                    <strong style={{ color: '#4338ca' }}>{g.term}:</strong>{' '}
                    <span style={{ color: '#475569' }}>{g.def}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '0.7rem 1.5rem', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.71rem', color: '#64748b', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <Info size={13} />
            Updated {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ color: '#059669', background: 'rgba(5,150,105,0.09)', padding: '0.18rem 0.58rem', borderRadius: '999px' }}>
            ROC-AUC {formatMetricPct(s?.metrics?.roc_auc)} {s?.metrics?.roc_auc === undefined ? '(awaiting model)' : (() => {
              const aucDiff = ((s.metrics.roc_auc / 0.68 - 1) * 100);
              return aucDiff >= 0 ? `(+${aucDiff.toFixed(1)}% vs baseline)` : `(${aucDiff.toFixed(1)}% vs baseline)`;
            })()}
          </span>
          <span>FinSight AI · {APP_VERSION}</span>
        </div>
      </motion.div>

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
              style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)', zIndex: 9998, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
              onClick={() => setShowOnboardingList(false)}
            >
              <motion.div
                initial={{ scale: 0.96, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.96, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                style={{ background: '#ffffff', width: '100%', maxWidth: '760px', borderRadius: '16px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 24px 50px rgba(15,23,42,0.35)', display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}
              >
                <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(8,145,178,0.06)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{ background: '#0891b2', color: '#fff', padding: '0.42rem', borderRadius: '9px', display: 'flex' }}><Activity size={18} /></div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>Onboarding Action List</h2>
                      <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b' }}>New accounts needing a second transaction to build habit.</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowOnboardingList(false)} style={{ background: '#e2e8f0', border: 'none', color: '#334155', cursor: 'pointer', width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
                </div>
                <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
                  <input
                    type="text"
                    placeholder="Search by User ID..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    style={{ width: '100%', padding: '0.55rem 0.8rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0f172a', fontSize: '0.82rem', outline: 'none' }}
                  />
                </div>
                <div style={{ padding: '0.75rem 1.25rem', overflowY: 'auto', flex: 1 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                        <th style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>User ID</th>
                        <th style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>RFM</th>
                        <th style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>Priority</th>
                        <th style={{ padding: '0.6rem 0.4rem', fontWeight: 700 }}>Churn Risk</th>
                        <th style={{ padding: '0.6rem 0.4rem', fontWeight: 700, textAlign: 'right' }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b' }}>No users match your search.</td></tr>
                      ) : (
                        currentUsers.map((user, i) => (
                          <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 700, color: '#0f172a' }}>{user.user_id}</td>
                            <td style={{ padding: '0.6rem 0.4rem', color: '#475569' }}>{user.rfm_raw || user.rfm_score || 'N/A'}</td>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 800, color: '#4f46e5' }}>{user.priority_score ? user.priority_score.toFixed(0) : '—'}</td>
                            <td style={{ padding: '0.6rem 0.4rem', fontWeight: 700, color: user.churn_probability > 0.4 ? '#e11d48' : user.churn_probability > 0.2 ? '#d97706' : '#059669' }}>
                              {user.churn_probability ? `${(user.churn_probability * 100).toFixed(1)}%` : 'N/A'}
                            </td>
                            <td style={{ padding: '0.6rem 0.4rem', textAlign: 'right' }}>
                              <button
                                type="button"
                                onClick={() => openDrawer({
                                  title: '2nd Purchase Welcome Nudge',
                                  audience: 'New Onboarding',
                                  userId: user.user_id,
                                  driver: 'onboarding completion',
                                  action: 'a ₹50 instant cashback on your 2nd transaction',
                                })}
                                style={{ background: 'rgba(79,70,229,0.1)', color: '#4338ca', border: '1px solid rgba(79,70,229,0.2)', padding: '0.3rem 0.65rem', borderRadius: '7px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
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
                <div style={{ padding: '0.75rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0', background: '#f8fafc', fontSize: '0.75rem', color: '#64748b' }}>
                  <span>Showing {filteredUsers.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}–{Math.min(currentPage * itemsPerPage, displayTotal)} of {displayTotal}</span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => p - 1)} style={{ padding: '0.3rem 0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.5 : 1 }}>Prev</button>
                    <button type="button" disabled={currentPage === totalPages} onClick={() => setCurrentPage((p) => p + 1)} style={{ padding: '0.3rem 0.65rem', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.5 : 1 }}>Next</button>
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
            style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.72)', backdropFilter: 'blur(6px)', zIndex: 9998, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
            onClick={() => setSelectedHypothesis(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              style={{ background: '#ffffff', width: '100%', maxWidth: '560px', borderRadius: '18px', overflow: 'hidden', border: '1px solid #e2e8f0', boxShadow: '0 24px 50px rgba(15,23,42,0.35)' }}
            >
              <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ background: '#4f46e5', color: '#fff', padding: '0.5rem', borderRadius: '10px', display: 'flex' }}><Lightbulb size={18} /></div>
                  <div>
                    <div style={{ fontSize: '0.69rem', fontWeight: 700, color: '#4f46e5' }}>Strategic Evidence</div>
                    <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{selectedHypothesis.title}</h2>
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedHypothesis(null)} style={{ background: '#e2e8f0', border: 'none', color: '#334155', cursor: 'pointer', width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={16} /></button>
              </div>
              <div style={{ padding: '1.35rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#1e293b', fontWeight: 600, lineHeight: 1.55 }}>{selectedHypothesis.hypothesis}</p>
                <div style={{ background: '#f8fafc', padding: '0.9rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.35rem', fontWeight: 800, fontSize: '0.8rem', color: '#0f172a' }}>
                    <ShieldCheck size={16} color="#059669" /> Dataset Evidence
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569', lineHeight: 1.5 }}>
                    {selectedHypothesis.evidence || 'Detected as a top churn driver for this cohort.'}
                  </p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ padding: '0.75rem', background: '#f0f9ff', borderRadius: '10px', border: '1px solid #bae6fd' }}>
                    <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#0369a1' }}>Baseline</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0c4a6e' }}>{selectedHypothesis.stat || 'N/A'}</div>
                  </div>
                  <div style={{ padding: '0.75rem', background: '#f0fdf4', borderRadius: '10px', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '0.67rem', fontWeight: 700, color: '#15803d' }}>Projected Uplift</div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#064e3b' }}>+{selectedHypothesis.expected_lift_pct || 5}% Retention</div>
                  </div>
                </div>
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
                  style={{ width: '100%', padding: '0.72rem', background: '#0f172a', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
                >
                  Approve &amp; Open Campaign Draft
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Campaign & Action Slide-Over Drawer (replaces alert() popups) */}
      <CampaignDrawer
        isOpen={drawerState.open}
        payload={drawerState.payload}
        onClose={() => setDrawerState({ open: false, payload: null })}
        onQueueChange={onQueueChange}
      />
    </div>
  );
}
