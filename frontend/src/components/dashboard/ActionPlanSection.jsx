import React from 'react';
import { Zap, TrendingUp, Brain } from 'lucide-react';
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
  const topDriverRaw = s?.top_drivers?.[0]?.feature;
  const topDriverLabel = formatFeatureName(topDriverRaw || 'Behavioral Trend');

  const steps = [
    {
      num: '1',
      label: 'Target Group',
      accent: '#d97706',
      bg: 'rgba(245,158,11,0.06)',
      border: 'rgba(245,158,11,0.2)',
      value: friendlySegment,
      detail: `${priorityRiskCount} high-risk accounts to reach first.`
    },
    {
      num: '2',
      label: 'Primary Signal',
      accent: '#e11d48',
      bg: 'rgba(244,63,94,0.05)',
      border: 'rgba(244,63,94,0.18)',
      value: topDriverLabel,
      detail: `SHAP flags ${s?.top_drivers?.[0]?.direction === 'increases_churn' ? 'risk-increasing shift' : 'activity drop'}.`
    },
    {
      num: '3',
      label: 'Recoverable Value',
      accent: '#059669',
      bg: 'rgba(16,185,129,0.06)',
      border: 'rgba(16,185,129,0.2)',
      value: formatCurrency(potentialSaved),
      detail: 'Calibrated from user LTV and lift probability.'
    },
    {
      num: '4',
      label: 'Recommended Test',
      accent: '#4f46e5',
      bg: 'rgba(99,102,241,0.06)',
      border: 'rgba(99,102,241,0.2)',
      value: s?.hypotheses?.[0]?.test || 'Personalized re-engagement offer',
      detail: s?.hypotheses?.[0]?.expected_lift_pct
        ? `Expected lift: +${s.hypotheses[0].expected_lift_pct}% retention.`
        : 'Run targeted outreach to top-risk users.',
      lift: s?.hypotheses?.[0]?.expected_lift_pct
    },
    {
      num: '5',
      label: 'Decision Confidence',
      accent: '#7c3aed',
      bg: 'rgba(139,92,246,0.06)',
      border: 'rgba(139,92,246,0.2)',
      value: `${confidence}%`,
      detail: confidence >= 75
        ? `Ready to deploy (Drift: ${driftStatus}).`
        : confidence >= 50
          ? `Run small pilot first (Drift: ${driftStatus}).`
          : `Add tenure history (Drift: ${driftStatus}).`
    }
  ];

  return (
    <div style={{ padding: '0 1.5rem 1rem' }}>
      <div
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          padding: '1rem 1.25rem',
          border: '1px solid #e2e8f0'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ background: 'rgba(245,158,11,0.12)', color: '#d97706', padding: '0.36rem', borderRadius: '8px', display: 'flex' }}>
              <Zap size={15} fill="#d97706" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.015em' }}>
                Your 5-Step Action Plan
              </h2>
              <p style={{ margin: 0, fontSize: '0.71rem', color: '#64748b', fontWeight: 500 }}>
                Prioritized execution sequence from the current model
              </p>
            </div>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('explainability')}
              style={{
                padding: '0.42rem 0.8rem',
                borderRadius: '8px',
                background: '#0f172a',
                border: 'none',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.74rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Brain size={13} /> View AI Evidence
            </button>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: '0.7rem'
          }}
        >
          {steps.map((step) => (
            <div
              key={step.num}
              style={{
                padding: '0.8rem',
                background: step.bg,
                borderRadius: '11px',
                border: `1px solid ${step.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <span
                  style={{
                    width: 21,
                    height: 21,
                    borderRadius: '50%',
                    background: step.accent,
                    color: '#fff',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {step.num}
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: step.accent }}>
                  {step.label}
                </span>
              </div>

              <div
                title={step.value}
                style={{
                  fontSize: step.num === '4' ? '0.76rem' : '0.9rem',
                  fontWeight: 800,
                  color: '#0f172a',
                  lineHeight: 1.3,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                {step.value}
              </div>

              <p style={{ margin: 0, fontSize: '0.7rem', color: '#475569', lineHeight: 1.35, fontWeight: 500 }}>
                {step.detail}
              </p>

              {step.lift && (
                <div style={{ fontSize: '0.68rem', color: '#059669', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem', marginTop: 'auto' }}>
                  <TrendingUp size={11} /> +{step.lift}% retention
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
