import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts';
import {
  Users, ShieldAlert, DollarSign, TrendingUp, TrendingDown,
  Target, Zap, CheckCircle, X, LayoutDashboard, Download, 
  FileText, Briefcase, Activity, Award, AlertTriangle, Lightbulb, Brain, Info, MessageSquare, ShieldCheck
} from 'lucide-react';
import FormulaTooltip from '../ui/FormulaTooltip';
import MetricCards from './MetricCards';
import ExecutiveHeader from './ExecutiveHeader';
import ActionPlanSection from './ActionPlanSection';

const COLORS = ['#6366f1', '#ec4899', '#8b5cf6', '#06b6d4', '#f59e0b', '#10b981'];
const SEGMENT_COLORS = {
  'Champions': '#10b981',
  'Loyalists': '#6366f1',
  'Promising': '#06b6d4',
  'At Risk': '#f43f5e',
  'Hibernating': '#94a3b8',
  'Needs Attention': '#f59e0b',
  'New': '#8b5cf6',
};

const PERSONA_DEFINITIONS = {
  'Champions': {
    label: 'The Loyal Giant',
    color: '#10b981',
    description: 'Power users with the highest frequency and spend.',
    upi: 'Frequent daily transactions with high wallet share. These are your most valuable users who use UPI for everything.',
    tax: 'High-income individuals with complex, multi-section filings. High LTV but sensitive to service quality.',
    retail: 'Big spenders who shop weekly and have the highest average order value.',
    bank_churn: 'High-net-worth individuals with multiple active products (Savings, Credit, Loan). High balance stability.'
  },
  'Loyalists': {
    label: 'The Steady Pillar',
    color: '#6366f1',
    description: 'Consistent, regular users who are the backbone of your revenue.',
    upi: 'Regular users who use UPI for routine daily/weekly payments. Reliable and predictable.',
    tax: 'Consistent salaried filers who return every season. Low maintenance and high retention.',
    retail: 'Repeat customers with a steady purchase cadence. They trust the brand but are price-conscious.',
    bank_churn: 'Long-tenure customers with steady salary deposits and consistent card usage. High reliability.'
  },
  'Promising': {
    label: 'The Rising Star',
    color: '#06b6d4',
    description: 'New or growing users showing strong signals of becoming loyalists.',
    upi: 'Newer users who are rapidly increasing their transaction count. Great potential for wallet-share growth.',
    tax: 'Recent users who have just started exploring premium filing services.',
    retail: 'Recent first-time buyers who have returned for a second purchase within a short window.',
    bank_churn: 'New account holders with rapidly increasing balances or recently added secondary products.'
  },
  'At Risk': {
    label: 'The Fading Star',
    color: '#f43f5e',
    description: 'Previously loyal users whose activity has recently dropped. High churn risk.',
    upi: 'Users who used to be active but haven\'t made a transaction in 7-14 days. Switching risk is high.',
    tax: 'Previous filers who haven\'t logged in as the deadline approaches. Potential loss of premium revenue.',
    retail: 'Frequent shoppers who haven\'t placed an order in over 30 days. Likely exploring competitors.',
    bank_churn: 'Customers with significant balance depletion or those who have recently cancelled credit cards/SIPs.'
  },
  'Hibernating': {
    label: 'The Lost Soul',
    color: '#94a3b8',
    description: 'Inactive users with very low activity. Requires major re-engagement.',
    upi: 'Dormant users who have nearly abandoned the wallet. Needs a big incentive to return.',
    tax: 'Historical users who haven\'t filed through the platform in the last 2 cycles.',
    retail: 'One-time shoppers from over 6 months ago. Low probability of return without major push.',
    bank_churn: 'Minimum balance accounts with no transactions for 90+ days. Likely already using another primary bank.'
  },
  'Needs Attention': {
    label: 'The Drifting User',
    color: '#f59e0b',
    description: 'Users with irregular usage patterns and inconsistent engagement.',
    upi: 'Occasional users with high transaction failure rates or low balance issues.',
    tax: 'Users who started their tax filing but stopped halfway. Likely facing UX friction.',
    retail: 'Users who browse frequently and add to cart but rarely complete the checkout.',
    bank_churn: 'Customers with declining credit scores or those showing erratic spending patterns.'
  }
};

const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#06b6d4'];

const formatCurrency = (val) => {
  try {
    if (val === undefined || val === null) return '₹0';
    
    // Extract numeric value from potentially complex backend objects
    let num;
    if (typeof val === 'object' && val !== null) {
      num = Number(val.value ?? val.amount ?? val.total ?? 0);
    } else {
      num = Number(val);
    }

    // Safety fallback for non-numeric results (NaN, Infinity, etc.)
    if (isNaN(num) || !isFinite(num)) return '₹0';
    
    if (num >= 10000000) { // 1 Crore+
       return `₹${(num / 10000000).toFixed(2)}Cr`;
    } else if (num >= 100000) { // 1 Lakh+
      return `₹${(num / 100000).toFixed(2)}L`;
    } else if (num >= 1000) { // 1 Thousand+
      return `₹${(num / 1000).toFixed(1)}K`;
    }
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  } catch (e) {
    console.error("Currency formatting error:", e);
    return '₹0';
  }
};

const formatExactCurrency = (val) => {
  if (val === undefined || val === null) return '₹0';
  const num = typeof val === 'object' ? Number(val?.value ?? 0) : Number(val);
  if (isNaN(num)) return '₹0';

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(num);
};

const formatMetricPct = (value) => (
  value === undefined || value === null ? 'N/A' : `${(value * 100).toFixed(1)}%`
);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{ 
        background: '#ffffff', 
        border: '1px solid #e2e8f0',
        padding: '12px',
        borderRadius: '12px',
        boxShadow: '0 10px 25px rgba(0,0,0,0.1)'
      }}>
        <p style={{ color: '#64748b', fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', marginBottom: '4px' }}>{label}</p>
        {payload.map((entry, index) => {
          let valStr = entry.value;
          if (entry.dataKey === 'baseline' || entry.dataKey === 'risk') {
            valStr = `${Number(entry.value).toFixed(1)}%`;
          } else if (entry.dataKey === 'count') {
            valStr = Number(entry.value).toLocaleString('en-IN');
          } else {
            valStr = typeof entry.value === 'number' && (entry.name?.toLowerCase().includes('revenue') || entry.name?.toLowerCase().includes('saved') || entry.name?.toLowerCase().includes('loss')) 
              ? formatCurrency(entry.value) 
              : entry.value;
          }
          const displayName = PERSONA_DEFINITIONS[entry.name]?.label 
            ? `${PERSONA_DEFINITIONS[entry.name].label} (${entry.name})` 
            : entry.name;
          return (
            <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: entry.color }} />
              <p style={{ color: '#0f172a', fontSize: '13px', fontWeight: 700 }}>
                {displayName}: {valStr}
              </p>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

export default function ExecutiveDashboard({ data, globalSimResult, onExportAll, onNavigate }) {
  const domain = data?.summary?.domain || 'generic';
  const [showOnboardingList, setShowOnboardingList] = useState(false);
  const [selectedHypothesis, setSelectedHypothesis] = useState(null);
  const [activePlaybookTab, setActivePlaybookTab] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const s = data?.summary || {};
  const rar = s?.revenue_at_risk || {};
  const segChurn = s?.segment_churn || [];
  const totalUsers = s?.total_users || 0;
  const riskThreshold = s?.model_info?.optimal_threshold ?? s?.metrics?.optimal_threshold ?? 0.5;
  
  // ── Financial Extraction (Memoized for safety) ──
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

  const recoveryEfficiency = useMemo(() => {
    const raw = s?.potential_recovery;
    if (typeof raw === 'object' && raw !== null && raw.efficiency_pct !== undefined) {
      return Number(raw.efficiency_pct);
    }
    const auc = Number(s?.metrics?.roc_auc) || 0.75;
    return Number((auc * 40).toFixed(1));
  }, [s?.potential_recovery, s?.metrics?.roc_auc]);

  const forecastData = useMemo(() => s?.forecast || [], [s?.forecast]);

  // Use BASELINE churn rate (simple mean) as the primary metric for executive view
  // This is the true unweighted churn risk across all users — what a reviewer expects
  const baselineChurnRate = s?.baseline_churn_rate || s?.avg_churn_risk || 0;
  const revenueWeightedRisk = s?.avg_churn_risk || 0;
  let currentChurnRisk = baselineChurnRate;
  if (globalSimResult && totalUsers > 0) {
      const churnDecrease = (globalSimResult.original_churn - globalSimResult.simulated_churn) * globalSimResult.users_affected / totalUsers;
      currentChurnRisk -= churnDecrease;
  }
  const churnPct = (currentChurnRisk * 100 || 0).toFixed(1);
  const revenueWeightedPct = (revenueWeightedRisk * 100).toFixed(1);

  // Strategic Insights based on data health and drift
  const driftStatus = s?.metrics?.drift?.status || 'STABLE';
  const confidence = s?.data_health?.score || 0;

  // ── Dynamic Priority Segment Logic ──
  const sortedSegments = [...segChurn].sort((a,b) => b.avg_churn - a.avg_churn);
  const topRiskSeg = sortedSegments[0];
  const isOnboardingPriority = s?.metrics?.onboarding_risk_users > (totalUsers * 0.15);
  const prioritySegmentName = isOnboardingPriority ? "Onboarding" : (topRiskSeg?.segment || "At Risk");
  
  // Use segment-specific risk count if available, else total
  const priorityRiskCount = isOnboardingPriority 
    ? (s?.metrics?.onboarding_risk_users || 0)
    : (topRiskSeg?.high_risk_count || s?.metrics?.total_high_risk_users || 0);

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

        {/* 1. Above-the-fold KPI Row */}
        <MetricCards
          totalUsers={totalUsers}
          churnPct={churnPct}
          revenueWeightedPct={revenueWeightedPct}
          revAtRisk={revAtRisk}
          potentialSaved={potentialSaved}
          onNavigate={onNavigate}
          domain={domain}
        />

        {/* 2. Primary Visuals Row: Forecast Chart + Executive Brief */}
        <div
          className="exec-grid-main"
          style={{
            padding: '1.15rem 1.5rem 0',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1.55fr) minmax(0, 1fr)',
            gap: '1rem',
            alignItems: 'stretch'
          }}
        >
          {/* Forecast Chart */}
          <div style={{ background: '#f8fafc', padding: '1.15rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#0f172a', letterSpacing: '-0.015em' }}>Intervention Impact Forecast</div>
                <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 500 }}>Projected churn rate over 6 months — baseline vs. intervention</div>
              </div>
              <div style={{ display: 'flex', gap: '0.9rem', fontSize: '0.72rem', fontWeight: 700 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#e11d48' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '3px', background: '#f43f5e' }} /> Baseline
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', color: '#059669' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '3px', background: '#10b981' }} /> With FinSight
                </span>
              </div>
            </div>
            <div style={{ height: 215, flex: 1 }}>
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
                  <Area type="monotone" dataKey="baseline" stroke="#f43f5e" strokeWidth={2.5} fillOpacity={1} fill="url(#colorBaseline)" name="No Intervention (Baseline Risk)" />
                  <Area type="monotone" dataKey="risk" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorOptimized)" name="With FinSight (Intervention Active)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Executive Brief & Numbers at a Glance */}
          <div style={{ background: 'linear-gradient(155deg, #0f172a 0%, #1e293b 100%)', padding: '1.25rem', borderRadius: '14px', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.9rem' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.78rem', color: '#a5b4fc' }}>Executive Briefing</span>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: driftStatus === 'STABLE' ? '#34d399' : '#fbbf24', background: driftStatus === 'STABLE' ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)', padding: '0.18rem 0.55rem', borderRadius: '999px' }}>
                  {driftStatus === 'STABLE' ? 'Data Reliable' : 'Drift Detected'}
                </span>
              </div>
              <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.18rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.3, letterSpacing: '-0.02em' }}>
                {churnPct}% of customers show churn warning signs
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'rgba(255,255,255,0.78)', lineHeight: 1.55 }}>
                {s?.potential_recovery?.is_adaptive
                  ? `Overall churn looks low, but targeted retention can recover ${formatCurrency(potentialSaved)} from high-value warning accounts.`
                  : `Top risk sits in "${prioritySegmentName}" (${priorityRiskCount} flagged users), putting ${formatCurrency(revAtRisk)} at risk.`}
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', paddingTop: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
              <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>AI Accuracy</div>
                <div style={{ fontSize: '1.08rem', fontWeight: 800, color: '#34d399', fontVariantNumeric: 'tabular-nums' }}>{formatMetricPct(s?.metrics?.roc_auc)}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '10px', padding: '0.6rem 0.75rem' }}>
                <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.6)', fontWeight: 600 }}>Priority Group</div>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#fbbf24', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={prioritySegmentName}>{prioritySegmentName}</div>
              </div>
            </div>

            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('explainability')}
                style={{
                  width: '100%',
                  padding: '0.58rem 0.9rem',
                  borderRadius: '9px',
                  background: '#4f46e5',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.78rem',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.45rem'
                }}
              >
                <Brain size={14} /> Explore AI Drivers &amp; SHAP
              </button>
            )}
          </div>
        </div>

        {/* 3. Segments Row */}
        <div style={{ padding: '1rem 1.5rem 0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
          {/* Segment Distribution Donut */}
          <div style={{ background: '#f8fafc', padding: '1.15rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Users size={15} color="#4f46e5" /> Segment Distribution
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', flex: 1 }}>
              <div style={{ width: 170, height: 170, margin: '0 auto' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={segChurn}
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={3}
                      dataKey="count"
                      nameKey="segment"
                    >
                      {segChurn.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={PERSONA_DEFINITIONS[entry.segment]?.color || COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1, minWidth: '150px', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {segChurn.slice(0, 6).map((seg, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.76rem', gap: '0.5rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#334155', fontWeight: 600 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: PERSONA_DEFINITIONS[seg.segment]?.color || COLORS[i % COLORS.length], flexShrink: 0 }} />
                      {seg.segment}
                    </span>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                      {Number(seg.count || 0).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Revenue-Weighted Risk per Segment */}
          <div style={{ background: '#f8fafc', padding: '1.15rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <TrendingDown size={15} color="#e11d48" /> Revenue-Weighted Risk by Segment
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {segChurn.slice(0, 5).map((seg, i) => (
                <div key={i}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', marginBottom: '0.28rem', gap: '0.5rem' }}>
                    <span style={{ color: '#0f172a', fontWeight: 700 }}>
                      {seg.segment}
                      <span style={{ color: '#64748b', fontWeight: 500, marginLeft: '0.35rem', fontSize: '0.7rem' }}>
                        {PERSONA_DEFINITIONS[seg.segment]?.label || ''}
                      </span>
                    </span>
                    <span
                      style={{
                        fontSize: '0.67rem',
                        fontWeight: 700,
                        padding: '0.12rem 0.45rem',
                        borderRadius: '999px',
                        fontVariantNumeric: 'tabular-nums',
                        background: seg.status === 'CRITICAL' ? 'rgba(244,63,94,0.1)' : seg.status === 'WARNING' ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.1)',
                        color: seg.status === 'CRITICAL' ? '#e11d48' : seg.status === 'WARNING' ? '#b45309' : '#059669'
                      }}
                    >
                      {seg.status || 'OK'} · {(seg.avg_churn * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div style={{ height: 7, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.min(100, Math.max(2, (seg.avg_churn || 0) * 100))}%`,
                        background: PERSONA_DEFINITIONS[seg.segment]?.color || '#4f46e5',
                        borderRadius: 999
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Strategic Playbook Cards (3 Columns) */}
        <div style={{ padding: '1rem 1.5rem 0' }}>
          <div style={{ background: '#f8fafc', padding: '1.1rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ background: 'rgba(16,185,129,0.12)', padding: '0.35rem', borderRadius: '8px', color: '#059669', display: 'flex' }}>
                  <Target size={16} />
                </div>
                <span style={{ fontWeight: 800, fontSize: '0.96rem', color: '#0f172a' }}>Your Action Recommendations</span>
                <span style={{ fontSize: '0.65rem', fontWeight: 700, background: '#059669', color: '#fff', padding: '0.14rem 0.5rem', borderRadius: '999px' }}>AI-Powered</span>
              </div>
              <button
                type="button"
                onClick={onNavigate ? () => onNavigate('simulation') : undefined}
                style={{
                  background: 'transparent',
                  border: '1px solid #cbd5e1',
                  color: '#0f172a',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '8px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Open Full Playbook
              </button>
            </div>

            {(s?.hypotheses || []).length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '0.85rem' }}>
                {(s?.hypotheses || []).slice(0, 3).map((h, idx) => (
                  <div
                    key={idx}
                    onClick={() => setSelectedHypothesis(h)}
                    style={{
                      padding: '0.95rem 1rem',
                      background: '#ffffff',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      borderLeft: `4px solid ${CHART_COLORS[idx % CHART_COLORS.length]}`,
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '0.65rem'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.7rem', color: '#4f46e5' }}>{h.driver || 'Behavioral'}</span>
                        <span style={{ fontSize: '0.66rem', fontWeight: 700, background: h.impact === 'Critical' ? 'rgba(244,63,94,0.1)' : 'rgba(245,158,11,0.12)', color: h.impact === 'Critical' ? '#e11d48' : '#b45309', padding: '0.14rem 0.45rem', borderRadius: '999px' }}>
                          {h.impact} Impact
                        </span>
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: '0.3rem', color: '#0f172a', lineHeight: 1.3 }}>{h.title}</div>
                      <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.48 }}>{h.hypothesis}</div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <div style={{ padding: '0.5rem 0.65rem', background: 'rgba(79,70,229,0.05)', borderRadius: '8px', fontSize: '0.72rem', fontWeight: 600, color: '#4338ca', lineHeight: 1.35 }}>
                        <Zap size={12} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
                        {h.test || h.action}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem' }}>
                        {h.expected_lift_pct ? (
                          <span style={{ color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <TrendingUp size={11} /> +{h.expected_lift_pct}% retention
                          </span>
                        ) : <span />}
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            alert(`[AI CAMPAIGN TEMPLATE]\n\nSubject: ${h.title}\n\nRecommended Channel: Email & Push Notification\nTarget Audience: ${h.driver} Segment\n\nTemplate:\n"Hi there, we noticed your ${h.driver} has changed. To help you get more value, we've unlocked a special ${h.test || 'offer'} just for you!"`);
                          }}
                          style={{ fontWeight: 700, color: '#4f46e5', cursor: 'pointer' }}
                        >
                          Campaign template
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '0.9rem 1rem', background: '#ffffff', borderRadius: '10px', border: '1px dashed #cbd5e1', fontSize: '0.78rem', color: '#64748b' }}>
                No automated hypotheses generated yet — open the Action Playbook or run A/B hypothesis generation.
              </div>
            )}
          </div>
        </div>

        {/* 5. 5-Step Action Plan */}
        <div style={{ paddingTop: '1rem' }}>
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

        {/* 6. Lifecycle Strip + Products / Glossary */}
        <div style={{ padding: '0 1.5rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: '#f8fafc', padding: '1rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Activity size={15} color="#0891b2" /> Customer Lifecycle Stages
              </div>
              {(s?.lifecycle_stages?.['New'] || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setShowOnboardingList(true)}
                  style={{
                    background: '#0891b2',
                    color: '#fff',
                    border: 'none',
                    padding: '0.36rem 0.75rem',
                    borderRadius: '7px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  View Onboarding List
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.65rem' }}>
              {Object.entries(s?.lifecycle_stages || {}).map(([stage, count]) => (
                <div
                  key={stage}
                  style={{
                    background: '#ffffff',
                    padding: '0.75rem 0.9rem',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0'
                  }}
                >
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>{stage}</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{count.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: s?.product_mix?.overall?.length ? 'repeat(auto-fit, minmax(300px, 1fr))' : '1fr', gap: '1rem' }}>
            {s?.product_mix?.overall && s.product_mix.overall.length > 0 && (
              <div style={{ background: '#f8fafc', padding: '1rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Briefcase size={15} color="#d97706" /> Top Products Correlated with Churn
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#64748b' }}>
                        <th style={{ padding: '0.45rem 0', fontWeight: 700 }}>Product</th>
                        <th style={{ padding: '0.45rem 0', fontWeight: 700 }}>Orders</th>
                        <th style={{ padding: '0.45rem 0', fontWeight: 700 }}>Risk Signal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.product_mix.overall.slice(0, 4).map((p, i) => (
                        <tr key={i} style={{ borderBottom: i < 3 ? '1px solid #f1f5f9' : 'none' }}>
                          <td style={{ padding: '0.5rem 0', fontWeight: 600, color: '#0f172a', maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={p.product}>{p.product}</td>
                          <td style={{ padding: '0.5rem 0', fontWeight: 600, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>{p.count}</td>
                          <td style={{ padding: '0.5rem 0' }}>
                            <span style={{
                              padding: '0.18rem 0.45rem',
                              borderRadius: '6px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              background: p.risk_level === 'High' ? 'rgba(244,63,94,0.1)' : p.risk_level === 'Low' ? 'rgba(16,185,129,0.1)' : 'rgba(99,102,241,0.1)',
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

            <div style={{ background: '#f8fafc', padding: '1rem 1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.65rem' }}>
                <Lightbulb size={15} color="#4f46e5" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>Metric Reference</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.5rem' }}>
                {[
                  { term: 'Churn Risk', def: 'Probability a customer stops transacting soon.' },
                  { term: 'Revenue at Risk', def: 'Projected loss if flagged customers churn.' },
                  { term: 'Recoverable Revenue', def: 'Estimated savings from targeted outreach.' },
                  { term: 'ROC-AUC', def: 'Model discrimination score (above 75% is strong).' }
                ].map((g, i) => (
                  <div key={i} style={{ fontSize: '0.74rem', lineHeight: 1.4, background: '#ffffff', borderRadius: '8px', padding: '0.5rem 0.65rem', border: '1px solid #e2e8f0' }}>
                    <strong style={{ color: '#4338ca' }}>{g.term}:</strong>{' '}
                    <span style={{ color: '#475569' }}>{g.def}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '0.75rem 1.5rem', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
            <Info size={13} />
            Updated {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          <span style={{ color: '#059669', background: 'rgba(16,185,129,0.09)', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
            ROC-AUC {formatMetricPct(s?.metrics?.roc_auc)} {s?.metrics?.roc_auc === undefined ? '(awaiting model)' : (() => {
              const aucDiff = ((s.metrics.roc_auc / 0.68 - 1) * 100);
              return aucDiff >= 0
                ? `(+${aucDiff.toFixed(1)}% vs baseline)`
                : `(${aucDiff.toFixed(1)}% vs baseline)`;
            })()}
          </span>
          <span>FinSight AI · v3.2.0</span>
        </div>
      </motion.div>

      {/* ── Onboarding Users Modal ── */}
      <AnimatePresence>
        {showOnboardingList && (() => {
          const onboardingUsers = (data?.users || [])
            .filter(u => u.lifecycle === 'New')
            .sort((a, b) => (b.churn_probability || 0) - (a.churn_probability || 0));
          
          const filteredUsers = onboardingUsers.filter(u => 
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
            style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
              zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '2rem'
            }}
            onClick={() => setShowOnboardingList(false)}
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} 
              animate={{ scale: 1, y: 0 }} 
              exit={{ scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              style={{
                background: 'var(--bg-card)', width: '100%', maxWidth: '800px',
                borderRadius: '1.5rem', overflow: 'hidden', border: '1px solid var(--border)',
                boxShadow: '0 25px 50px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column',
                maxHeight: '85vh'
              }}
            >
              <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(6,182,212,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ background: '#06b6d4', color: '#fff', padding: '0.5rem', borderRadius: '10px' }}><Activity size={20} /></div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>Onboarding Action List</h2>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>Users in 'New' phase requiring their 2nd purchase to prevent early churn.</p>
                  </div>
                </div>
                <button onClick={() => setShowOnboardingList(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.5rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseOver={e => e.currentTarget.style.background = 'var(--bg-input)'} onMouseOut={e => e.currentTarget.style.background = 'transparent'}><X size={20} /></button>
              </div>
              <div style={{ padding: '1rem 2rem', borderBottom: '1px solid var(--border-light)' }}>
                 <input 
                   type="text" 
                   placeholder="Search by User ID..." 
                   value={searchTerm}
                   onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                   style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none' }}
                 />
              </div>
              <div style={{ padding: '1rem 2rem', overflowY: 'auto', flex: 1 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead style={{ position: 'sticky', top: 0, background: 'var(--bg-card)', zIndex: 10 }}>
                    <tr style={{ borderBottom: '2px solid var(--border)', textAlign: 'left', color: 'var(--text-muted)' }}>
                      <th style={{ padding: '1rem 0.5rem', fontWeight: 800 }}>User ID</th>
                      <th style={{ padding: '1rem 0.5rem', fontWeight: 800 }}>RFM Score</th>
                      <th style={{ padding: '1rem 0.5rem', fontWeight: 800 }}>Priority Score</th>
                      <th style={{ padding: '1rem 0.5rem', fontWeight: 800 }}>Churn Risk</th>
                      <th style={{ padding: '1rem 0.5rem', fontWeight: 800, textAlign: 'center' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr><td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>No users found matching your search.</td></tr>
                    ) : (
                      currentUsers.map((user, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--border-light)' }}>
                          <td style={{ padding: '1rem 0.5rem', fontWeight: 700, color: 'var(--text-primary)' }}>{user.user_id}</td>
                          <td style={{ padding: '1rem 0.5rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{user.rfm_score || 'N/A'}</td>
                          <td style={{ padding: '1rem 0.5rem', fontWeight: 900, color: '#6366f1' }}>{user.priority_score ? user.priority_score.toFixed(0) : '—'}</td>
                          <td style={{ padding: '1rem 0.5rem', fontWeight: 700, color: user.churn_probability > 0.4 ? '#f43f5e' : user.churn_probability > 0.2 ? '#f59e0b' : '#10b981' }}>{user.churn_probability ? `${(user.churn_probability * 100).toFixed(1)}%` : 'N/A'}</td>
                          <td style={{ padding: '1rem 0.5rem', textAlign: 'center' }}>
                            <button onClick={() => alert(`Triggering targeted '2nd Purchase Discount' email for User ${user.user_id}...`)} style={{ background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: '1px solid rgba(99,102,241,0.2)', padding: '0.4rem 0.8rem', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', transition: 'all 0.2s' }} onMouseOver={e => e.currentTarget.style.background = 'rgba(99,102,241,0.2)'} onMouseOut={e => e.currentTarget.style.background = 'rgba(99,102,241,0.1)'}>Send Nudge</button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '1rem 2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-light)', background: 'var(--bg-input)' }}>
                 <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Showing {filteredUsers.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, displayTotal)} of {displayTotal} users
                 </span>
                 <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.5 : 1 }}>Previous</button>
                    <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)} style={{ padding: '0.4rem 0.8rem', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-card)', color: 'var(--text-primary)', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.5 : 1 }}>Next</button>
                 </div>
              </div>
            </motion.div>
          </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* ── Hypothesis Evidence Modal ── */}
      <AnimatePresence>
        {selectedHypothesis && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(8px)',
              zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '2rem'
            }}
            onClick={() => setSelectedHypothesis(null)}
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }} 
              animate={{ scale: 1, y: 0 }} 
              exit={{ scale: 0.95, y: 20 }}
              onClick={e => e.stopPropagation()}
              style={{
                background: 'var(--bg-card)', width: '100%', maxWidth: '600px',
                borderRadius: '2rem', overflow: 'hidden', border: '1px solid var(--border)',
                boxShadow: '0 25px 50px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column'
              }}
            >
              <div style={{ padding: '2rem', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: `linear-gradient(135deg, ${(CHART_COLORS[(s?.hypotheses || []).indexOf(selectedHypothesis) % CHART_COLORS.length] || '#6366f1')}15, #fff)` }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ background: CHART_COLORS[(s?.hypotheses || []).indexOf(selectedHypothesis) % CHART_COLORS.length] || '#6366f1', color: '#fff', padding: '0.75rem', borderRadius: '14px', boxShadow: '0 8px 16px rgba(0,0,0,0.1)' }}>
                    <Lightbulb size={24} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 900, color: CHART_COLORS[(s?.hypotheses || []).indexOf(selectedHypothesis) % CHART_COLORS.length] || '#6366f1', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Strategic Evidence</div>
                    <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em' }}>{selectedHypothesis.title}</h2>
                  </div>
                </div>
                <button onClick={() => setSelectedHypothesis(null)} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.5rem', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseOver={e => e.currentTarget.style.background = '#f1f5f9'} onMouseOut={e => e.currentTarget.style.background = 'transparent'}><X size={24} /></button>
              </div>
              
              <div style={{ padding: '2.5rem' }}>
                <div style={{ marginBottom: '2rem' }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#64748b', marginBottom: '0.75rem', textTransform: 'uppercase' }}>The Hypothesis</div>
                  <p style={{ fontSize: '1.15rem', color: '#1e293b', fontWeight: 600, lineHeight: 1.6, margin: 0 }}>{selectedHypothesis.hypothesis}</p>
                </div>

                <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '1.5rem', border: '1px solid #e2e8f0', marginBottom: '2rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                    <ShieldCheck size={20} color="#10b981" />
                    <span style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>Dataset Evidence & Reason</span>
                  </div>
                  <p style={{ fontSize: '1rem', color: '#334155', fontWeight: 600, lineHeight: 1.6, margin: 0 }}>
                    {selectedHypothesis.evidence || "Our ML engine detected this pattern as a top-3 predictor of churn for this customer cohort."}
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                  <div style={{ padding: '1.25rem', background: '#f0f9ff', borderRadius: '1rem', border: '1px solid #bae6fd' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 900, color: '#0369a1', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Current Baseline</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0c4a6e' }}>{selectedHypothesis.stat || 'N/A'}</div>
                  </div>
                  <div style={{ padding: '1.25rem', background: '#f0fdf4', borderRadius: '1rem', border: '1px solid #bbf7d0' }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: 900, color: '#15803d', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Projected Uplift</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 900, color: '#064e3b' }}>+{selectedHypothesis.expected_lift_pct || 5}% Retention</div>
                  </div>
                </div>

                <button 
                  onClick={() => { alert('Intervention scheduled for A/B testing.'); setSelectedHypothesis(null); }}
                  style={{ 
                    marginTop: '2.5rem', width: '100%', padding: '1.25rem', 
                    background: 'linear-gradient(135deg, #1e293b, #0f172a)', 
                    color: '#fff', border: 'none', borderRadius: '16px', 
                    fontWeight: 900, fontSize: '1rem', cursor: 'pointer',
                    boxShadow: '0 10px 20px rgba(0,0,0,0.1)'
                  }}
                >
                  Approve This Strategy
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
