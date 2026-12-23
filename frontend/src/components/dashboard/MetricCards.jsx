import React from 'react';
import { ArrowRight } from 'lucide-react';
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
    : 'Estimated recovery via retention nudges';

  const items = [
    {
      id: 'market',
      label: 'Total Customers',
      value: totalUsers.toLocaleString(),
      accent: '#4338ca',
      note: `${domain === 'generic' ? 'Unique' : domain.toUpperCase()} accounts scored by ML`,
      logic: `We counted ${totalUsers.toLocaleString()} unique customers in your dataset. Each one has been scored for churn risk.`
    },
    {
      id: 'risk',
      label: 'Customers at Risk of Leaving',
      value: `${churnPct}%`,
      accent: '#be123c',
      note: churnBenchmarkText,
      logic: `Baseline churn risk is ${churnPct}% across all users; revenue-weighted churn risk is ${revenueWeightedPct}%. Target benchmark is under 5%.`
    },
    {
      id: 'exposure',
      label: 'Revenue You Could Lose',
      value: formatCurrency(revAtRisk),
      accent: '#b45309',
      note: `${projectionDays}-day forecast without action`,
      logic: `Calculated by multiplying each at-risk customer's expected spend by their churn probability over a ${projectionDays}-day window.`
    },
    {
      id: 'capture',
      label: 'Revenue You Can Save',
      value: formatCurrency(potentialSaved),
      accent: '#047857',
      note: recoverySub,
      action: 'simulation',
      logic: `Estimated recoverable revenue after running targeted retention campaigns on high-risk accounts.`
    },
  ];

  return (
    <section className="open-kpi-strip" aria-label="Key churn metrics">
      {items.map(({ id, label, value, accent, note, action, logic }, i) => (
        <FormulaTooltip
          key={id}
          formula={logic}
          color={accent}
          align={i === 0 ? 'left' : i === 3 ? 'right' : 'center'}
        >
          <div className="open-kpi-cell">
            <div>
              <div style={{ fontSize: '0.8rem', color: '#475569', fontWeight: 600, marginBottom: '0.35rem', lineHeight: 1.3 }}>
                {label}
              </div>
              <div style={{ fontSize: '2.05rem', fontWeight: 800, color: id === 'market' ? '#0f172a' : accent, letterSpacing: '-0.035em', fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}>
                {value}
              </div>
              <p style={{ margin: '0.4rem 0 0', fontSize: '0.75rem', color: '#596579', fontWeight: 500, lineHeight: 1.4 }}>
                {note}
              </p>
            </div>
            {action && onNavigate && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onNavigate(action); }}
                style={{
                  marginTop: '0.6rem',
                  padding: 0,
                  background: 'transparent',
                  color: '#047857',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  cursor: 'pointer',
                  border: 'none',
                  alignSelf: 'flex-start'
                }}
              >
                Open Action Plan <ArrowRight size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </FormulaTooltip>
      ))}
    </section>
  );
}
