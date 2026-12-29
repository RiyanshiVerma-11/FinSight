import React from 'react';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { formatCurrency, formatFeatureName, segmentToPersona } from '../../utils/formatters';

export default function ActionPlanSection({
  prioritySegmentName,
  priorityRiskCount,
  s,
  potentialSaved,
  confidence,
  driftStatus,
  onNavigate
}) {
  const friendlySegment = segmentToPersona(prioritySegmentName);
  const topDriverLabel = formatFeatureName(s?.top_drivers?.[0]?.feature || 'Activity Drop');
  const freshLabel = driftStatus === 'STABLE' ? 'Data is fresh' : 'Data shifted — refresh soon';

  const steps = [
    {
      num: '1',
      label: 'Who to Contact',
      accent: '#b45309',
      value: friendlySegment,
      detail: `${priorityRiskCount} ${priorityRiskCount === 1 ? 'customer needs' : 'customers need'} attention first.`
    },
    {
      num: '2',
      label: 'Main Reason',
      accent: '#be123c',
      value: topDriverLabel,
      detail: s?.top_drivers?.[0]?.direction === 'increases_churn'
        ? 'Higher values mean higher leaving risk.'
        : 'Drops here warn they may leave.'
    },
    {
      num: '3',
      label: 'Money You Can Save',
      accent: '#047857',
      value: formatCurrency(potentialSaved),
      detail: 'Based on customer spend and win-back odds.'
    },
    {
      num: '4',
      label: 'What to Try',
      accent: '#4338ca',
      value: s?.hypotheses?.[0]?.test || 'Send a personalized offer',
      detail: s?.hypotheses?.[0]?.expected_lift_pct
        ? `Could keep +${s.hypotheses[0].expected_lift_pct}% more customers.`
        : 'Start with a small test group.',
      lift: s?.hypotheses?.[0]?.expected_lift_pct
    },
    {
      num: '5',
      label: 'How Sure Are We?',
      accent: '#6d28d9',
      value: `${confidence}%`,
      detail: confidence >= 75
        ? `Safe to launch · ${freshLabel}.`
        : confidence >= 50
          ? `Test small first · ${freshLabel}.`
          : `Add more history · ${freshLabel}.`
    }
  ];

  return (
    <section className="open-band" aria-labelledby="action-plan-heading">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.85rem' }}>
        <div>
          <h2 id="action-plan-heading" style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>
            Your 5-Step Action Plan
          </h2>
          <p style={{ margin: '0.15rem 0 0', fontSize: '0.78rem', color: '#596579', fontWeight: 500 }}>
            Simple order of what to do first
          </p>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('explainability')}
            style={{
              padding: 0,
              background: 'transparent',
              border: 'none',
              color: '#4338ca',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem'
            }}
          >
            See Why <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <ol
        style={{
          listStyle: 'none',
          padding: 0,
          margin: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
          gap: '1.15rem'
        }}
      >
        {steps.map((step) => (
          <li
            key={step.num}
            style={{
              paddingLeft: '0.8rem',
              borderLeft: `3px solid ${step.accent}`,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.26rem'
            }}
          >
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: step.accent }}>
              {step.num}. {step.label}
            </div>
            <div
              title={step.value}
              style={{
                fontSize: step.num === '4' ? '0.8rem' : '0.98rem',
                fontWeight: 800,
                color: '#0f172a',
                lineHeight: 1.3,
                fontVariantNumeric: 'tabular-nums',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden'
              }}
            >
              {step.value}
            </div>
            <p style={{ margin: 0, fontSize: '0.75rem', color: '#475569', lineHeight: 1.4 }}>
              {step.detail}
            </p>
            {step.lift && (
              <div style={{ fontSize: '0.74rem', color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <TrendingUp size={12} aria-hidden="true" /> +{step.lift}% kept
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
