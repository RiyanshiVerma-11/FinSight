import React from 'react';
import { motion } from 'framer-motion';
import { Users, AlertTriangle, Target, DollarSign, Zap } from 'lucide-react';
import FormulaTooltip from '../ui/FormulaTooltip';

const formatCurrency = (val) => {
  try {
    if (val === undefined || val === null) return '₹0';
    let num;
    if (typeof val === 'object' && val !== null) {
      num = Number(val.value ?? val.amount ?? val.total ?? 0);
    } else {
      num = Number(val);
    }
    if (isNaN(num) || !isFinite(num)) return '₹0';
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(2)}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  } catch (e) {
    return '₹0';
  }
};

export default function MetricCards({ totalUsers, churnPct, revenueWeightedPct, revAtRisk, potentialSaved, onNavigate, domain = 'generic' }) {
  const isTax = domain === 'tax';
  const projectionDays = isTax ? 365 : 90;

  return (
    <div
      className="exec-kpi-row"
      style={{
        padding: '1.15rem 1.5rem 0',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
        gap: '0.9rem'
      }}
    >
      {[
        {
          id: 'market',
          icon: Users, label: 'Total Customers', value: totalUsers.toLocaleString(),
          sub: 'Profiles analyzed', color: '#4f46e5', bg: 'rgba(79,70,229,0.09)',
          desc: 'Unique customer records evaluated by the churn engine.',
          logic: `We counted ${totalUsers.toLocaleString()} unique customers in your dataset. Each one has been analysed for churn risk.`
        },
        {
          id: 'risk',
          icon: AlertTriangle, label: 'Customers at Risk of Leaving', value: `${churnPct}%`,
          sub: 'Baseline churn risk', color: '#e11d48', bg: 'rgba(225,29,72,0.09)',
          desc: `Revenue-weighted risk: ${revenueWeightedPct}%.`,
          logic: `This number tells you how many customers are likely to leave. A score of ${churnPct}% means roughly ${churnPct} people out of every 100 are showing warning signs. The AI calculated this by studying each person's buying habits, frequency, and recent activity.`
        },
        {
          id: 'exposure',
          icon: DollarSign, label: 'Revenue You Could Lose', value: formatCurrency(revAtRisk),
          sub: `${projectionDays}-day exposure`, color: '#d97706', bg: 'rgba(217,119,6,0.1)',
          desc: `Projected loss if no retention action is taken.`,
          logic: `This turns the "churn risk percentage" into actual money. It shows how much revenue is at stake if the at-risk customers stop buying. Calculated by multiplying each at-risk customer's average spend by the probability they leave.`
        },
        {
          id: 'capture',
          icon: Target, label: 'Revenue You Can Save', value: formatCurrency(potentialSaved),
          sub: 'Est. recovery', color: '#059669', bg: 'rgba(5,150,105,0.1)',
          action: 'simulation',
          desc: 'Recoverable through targeted playbook campaigns.',
          logic: `This is your opportunity. By following FinSight's suggested campaigns and outreach, you can win back a portion of at-risk customers and protect this amount of revenue. Click "Action Playbook" to see exactly what to do.`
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
              padding: '1rem 1.1rem',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              borderTop: `3px solid ${color}`,
              cursor: 'help',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'border-color 0.15s ease, background 0.15s ease'
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
                <div style={{ color, background: bg, width: 32, height: 32, borderRadius: '9px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={16} />
                </div>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b' }}>{sub}</span>
              </div>
              <div style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 600, marginBottom: '0.2rem', lineHeight: 1.25 }}>{label}</div>
              <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.15 }}>{value}</div>
              <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.71rem', color: '#64748b', fontWeight: 500, lineHeight: 1.35 }}>{desc}</p>
            </div>
            {action && onNavigate && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onNavigate(action); }}
                style={{
                  marginTop: '0.65rem',
                  padding: '0.38rem 0.65rem',
                  background: bg,
                  color,
                  borderRadius: '8px',
                  fontSize: '0.72rem',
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
