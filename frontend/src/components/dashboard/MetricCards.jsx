import React from 'react';
import { ArrowRight } from 'lucide-react';
import FormulaTooltip from '../ui/FormulaTooltip';
import { formatCurrency } from '../../utils/formatters';
import { getDomainUi } from '../../utils/constants';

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
  const domainUi = getDomainUi(domain);
  const projectionDays = isTax ? 365 : 90;
  const numericChurn = Number(churnPct) || 0;
  const churnTargetGap = (numericChurn - 5.0).toFixed(1);
  const churnBenchmarkText = numericChurn > 5
    ? `${churnTargetGap} pts above 5% goal · Money-weighted ${revenueWeightedPct}%`
    : `Within 5% goal · Money-weighted ${revenueWeightedPct}%`;

  const recoverySub = roiMultiple
    ? `${roiMultiple}x return per ₹1 spent · Cost ${formatCurrency(nudgeCostTotal)}`
    : 'Estimated savings if you reach out now';

  const items = [
    {
      id: 'market',
      label: 'Total Customers',
      value: totalUsers.toLocaleString(),
      accent: '#4338ca',
      note: `${domainUi.label} checked`,
      logic: `We checked ${totalUsers.toLocaleString()} unique ${domainUi.customerPlural} in your data.`
    },
    {
      id: 'risk',
      label: 'Customers at Risk of Leaving',
      value: `${churnPct}%`,
      accent: '#be123c',
      note: churnBenchmarkText,
      logic: `About ${churnPct} out of every 100 customers show signs of leaving soon. Healthy goal is under 5%.`
    },
    {
      id: 'exposure',
      label: 'Revenue You Could Lose',
      value: formatCurrency(revAtRisk),
      accent: '#b45309',
      note: `Next ${projectionDays} days if we do nothing`,
      logic: `Estimated money you could lose over the next ${projectionDays} days if these customers stop buying.`
    },
    {
      id: 'capture',
      label: 'Revenue You Can Save',
      value: formatCurrency(potentialSaved),
      accent: '#047857',
      note: recoverySub,
      action: 'simulation',
      logic: `Estimated money you can protect by sending targeted offers to at-risk customers.`
    },
  ];

  return (
    <section className="open-kpi-strip" aria-label="Key numbers">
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
