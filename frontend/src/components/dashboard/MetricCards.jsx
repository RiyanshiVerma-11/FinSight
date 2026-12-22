import React from 'react';
import { Users, AlertTriangle, Target, DollarSign, Zap } from 'lucide-react';
import FormulaTooltip from '../ui/FormulaTooltip';
import { formatCurrency } from '../../utils/formatters';

export default function MetricCards({
  totalUsers,
  churnPct,
  revenueWeightedPct,
  revAtRisk,
  potentialSaved,
  roiMultiple,
  nudgeCostTotal,
  onNavigate,
  domain = 'generic'
}) {
  const isTax = domain === 'tax';
  const projectionDays = isTax ? 365 : 90;
  const numericChurn = Number(churnPct) || 0;
  const churnTargetGap = (numericChurn - 5.0).toFixed(1);
  const churnBenchmarkText = numericChurn > 5
    ? `${churnTargetGap} pts above 5% target · Weighted ${revenueWeightedPct}%`
    : `Within 5% target · Weighted ${revenueWeightedPct}%`;

  const recoverySub = roiMultiple
    ? `${roiMultiple}x est. ROI · Cost ${formatCurrency(nudgeCostTotal)}`
    : 'Recoverable through targeted playbook campaigns.';

  return (
    <div
      className="exec-kpi-row"
      style={{
        padding: '1.05rem 1.5rem 0',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
        gap: '0.85rem'
      }}
    >
      {[
        {
          id: 'market',
          icon: Users, label: 'Total Customers', value: totalUsers.toLocaleString(),
          sub: 'Profiles analyzed', color: '#4f46e5', bg: 'rgba(79,70,229,0.09)',
          desc: `Unique ${domain === 'generic' ? 'customer' : domain.toUpperCase()} accounts scored by ML.`,
          logic: `We counted ${totalUsers.toLocaleString()} unique customers in your dataset. Each one has been scored for churn risk.`
        },
        {
          id: 'risk',
          icon: AlertTriangle, label: 'Customers at Risk of Leaving', value: `${churnPct}%`,
          sub: 'Target: <5.0%', color: '#e11d48', bg: 'rgba(225,29,72,0.09)',
          desc: churnBenchmarkText,
          logic: `Baseline churn risk is ${churnPct}% across all users; revenue-weighted churn risk is ${revenueWeightedPct}%. Target benchmark for healthy retention is under 5%.`
        },
        {
          id: 'exposure',
          icon: DollarSign, label: 'Revenue You Could Lose', value: formatCurrency(revAtRisk),
          sub: `${projectionDays}-day exposure`, color: '#d97706', bg: 'rgba(217,119,6,0.1)',
          desc: `Projected loss over ${projectionDays} days without action.`,
          logic: `Calculated by multiplying each at-risk customer's expected spend by their churn probability over a ${projectionDays}-day window.`
        },
        {
          id: 'capture',
          icon: Target, label: 'Revenue You Can Save', value: formatCurrency(potentialSaved),
          sub: roiMultiple ? `${roiMultiple}x Est. ROI` : 'Est. recovery', color: '#059669', bg: 'rgba(5,150,105,0.1)',
          action: 'simulation',
          desc: recoverySub,
          logic: `Estimated recoverable revenue after running targeted retention campaigns on high-risk accounts.`
        },
      ].map(({ id, icon: Icon, label, value, sub, color, bg, action, desc, logic }, i) => (
        <FormulaTooltip
          key={id}
          formula={logic}
          color={color}
          align={i === 0 ? 'left' : i === 3 ? 'right' : 'center'}
        >
          <div
            style={{
              background: '#f8fafc',
              padding: '0.95rem 1.05rem',
              borderRadius: '13px',
              border: '1px solid #e2e8f0',
              borderTop: `3px solid ${color}`,
              cursor: 'help',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.4rem' }}>
                <div style={{ color, background: bg, width: 30, height: 30, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Icon size={15} />
                </div>
                <span style={{ fontSize: '0.67rem', fontWeight: 700, color: id === 'capture' && roiMultiple ? '#059669' : '#64748b', background: id === 'capture' && roiMultiple ? 'rgba(5,150,105,0.1)' : 'transparent', padding: id === 'capture' && roiMultiple ? '0.12rem 0.45rem' : 0, borderRadius: '999px' }}>{sub}</span>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 600, marginBottom: '0.18rem', lineHeight: 1.25 }}>{label}</div>
              <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>{value}</div>
              <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.69rem', color: '#64748b', fontWeight: 500, lineHeight: 1.35 }}>{desc}</p>
            </div>
            {action && onNavigate && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onNavigate(action); }}
                style={{
                  marginTop: '0.6rem',
                  padding: '0.36rem 0.65rem',
                  background: bg,
                  color,
                  borderRadius: '8px',
                  fontSize: '0.71rem',
                  fontWeight: 700,
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '0.35rem',
                  cursor: 'pointer',
                  border: `1px solid ${color}33`,
                  width: '100%'
                }}
              >
                <Zap size={12} /> Open Action Plan
              </button>
            )}
          </div>
        </FormulaTooltip>
      ))}
    </div>
  );
}
