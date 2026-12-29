import { useMemo, useState } from 'react';
import {
  Zap, Users, Copy, Check, ChevronDown, ArrowRight,
  AlertTriangle, Clock, ShieldCheck, Sparkles
} from 'lucide-react';
import { formatCurrency, getRiskThresholds } from '../../utils/formatters';
import { buildActionRecommendations, buildPlaybookCopyText } from '../../utils/accountInsights';

const BUCKET_META = [
  {
    key: 'immediate',
    title: 'Immediate (High Impact)',
    subtitle: 'Act this week to protect your largest high-risk exposure',
    accent: '#be123c',
    badgeBg: 'rgba(190,18,60,0.09)',
    icon: AlertTriangle,
  },
  {
    key: 'followup',
    title: 'Follow-up (Medium Impact)',
    subtitle: 'Secondary plays to stabilize habits and prevent future drift',
    accent: '#b45309',
    badgeBg: 'rgba(180,83,9,0.1)',
    icon: Clock,
  },
  {
    key: 'preventive',
    title: 'Watch & Nurture (Preventive)',
    subtitle: 'Low-touch reminders for stable or early-watch cohorts',
    accent: '#0369a1',
    badgeBg: 'rgba(3,105,161,0.09)',
    icon: ShieldCheck,
  },
];

function RecommendationCard({ rec, bucketMeta, domain, onViewAccounts }) {
  const [expanded, setExpanded] = useState(false);
  const [channel, setChannel] = useState('whatsapp');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = buildPlaybookCopyText(rec, domain, channel);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderLeft: `4px solid ${bucketMeta.accent}`,
        borderRadius: '10px',
        padding: '0.82rem 0.95rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '0.6rem',
        minWidth: 0,
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
      }}
    >
      {/* Top Row: Driver & Impact Badges */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.73rem', fontWeight: 800, color: '#4338ca' }}>
            {rec.driver}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <span style={{
              fontSize: '0.71rem',
              fontWeight: 800,
              background: bucketMeta.badgeBg,
              color: bucketMeta.accent,
              padding: '0.16rem 0.55rem',
              borderRadius: '999px',
              fontVariantNumeric: 'tabular-nums',
            }}>
              {rec.accountsCount.toLocaleString()} Accounts Affected
            </span>
            {rec.revenueAtRisk > 0 && (
              <span style={{
                fontSize: '0.71rem',
                fontWeight: 800,
                background: 'rgba(15,23,42,0.06)',
                color: '#0f172a',
                padding: '0.16rem 0.55rem',
                borderRadius: '999px',
                fontVariantNumeric: 'tabular-nums',
              }}>
                {formatCurrency(rec.revenueAtRisk)} Revenue at Risk
              </span>
            )}
          </div>
        </div>

        <h4 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>
          {rec.title}
        </h4>
        <p style={{ margin: 0, fontSize: '0.76rem', fontWeight: 600, color: '#334155', lineHeight: 1.45 }}>
          {rec.summary}
        </p>
      </div>

      {/* Collapsible "Why this action?" */}
      <div style={{ borderTop: '1px solid #eef2f6', paddingTop: '0.5rem' }}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            background: 'transparent',
            border: 'none',
            padding: 0,
            color: '#475569',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <ChevronDown
            size={14}
            aria-hidden="true"
            style={{
              transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.18s ease',
            }}
          />
          Why this action?
        </button>

        {expanded && (
          <div style={{
            marginTop: '0.55rem',
            padding: '0.65rem 0.75rem',
            borderRadius: '8px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '0.78rem',
            color: '#334155',
            lineHeight: 1.5,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
          }}>
            <p style={{ margin: 0 }}>{rec.reasoning}</p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
              {rec.stat && <span>Signal: {rec.stat}</span>}
              {rec.expectedLiftPct && (
                <span style={{ color: '#047857' }}>Est. +{rec.expectedLiftPct}% retention lift</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Actionable CTAs */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', paddingTop: '0.25rem' }}>
        <button
          type="button"
          onClick={() => onViewAccounts && onViewAccounts({
            id: rec.id,
            label: rec.filterLabel,
            userIds: rec.userIds,
          })}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.42rem 0.78rem',
            borderRadius: '8px',
            border: 'none',
            background: '#4338ca',
            color: '#ffffff',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <Users size={13} aria-hidden="true" />
          View Accounts
          <ArrowRight size={12} aria-hidden="true" />
        </button>

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', maxWidth: '100%' }}>
          <div role="group" aria-label={`Template channel for ${rec.title}`} style={{ display: 'inline-flex', border: '1px solid #cbd5e1', borderRadius: '7px', overflow: 'hidden', flexShrink: 0 }}>
            {['whatsapp', 'email'].map((ch) => {
              const active = channel === ch;
              return (
                <button
                  key={ch}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChannel(ch)}
                  style={{
                    padding: '0.32rem 0.5rem',
                    border: 'none',
                    background: active ? '#e0e7ff' : '#ffffff',
                    color: active ? '#3730a3' : '#596579',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    textTransform: 'capitalize',
                  }}
                >
                  {ch === 'whatsapp' ? 'WhatsApp' : 'Email'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.4rem 0.72rem',
              borderRadius: '8px',
              border: copied ? '1px solid #047857' : '1px solid #cbd5e1',
              background: copied ? 'rgba(4,120,87,0.09)' : '#ffffff',
              color: copied ? '#047857' : '#0f172a',
              fontSize: '0.75rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
            {copied ? 'Copied!' : 'Copy Playbook / Message'}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ActionRecommendations({
  s,
  users = [],
  segChurn = [],
  llmHypotheses,
  llmLoading = false,
  onGenerateAi,
  onViewAccounts,
}) {
  const thresholds = getRiskThresholds(s);
  const domain = (s?.domain || 'generic').toLowerCase();

  const buckets = useMemo(() => {
    const hypotheses = llmHypotheses?.hypotheses || s?.hypotheses || [];
    return buildActionRecommendations({ hypotheses, users, segChurn, s, thresholds });
  }, [llmHypotheses, users, segChurn, s, thresholds]);

  const visibleBuckets = BUCKET_META.filter((b) => (buckets[b.key] || []).length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.65rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Sparkles size={16} style={{ color: '#4338ca' }} aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
              Action Recommendations
            </h2>
          </div>
          <p style={{ margin: '0.15rem 0 0', fontSize: '0.74rem', color: '#596579', fontWeight: 500 }}>
            Prioritized into action buckets — jump straight to affected accounts or copy a ready-to-send message.
          </p>
        </div>

        {onGenerateAi && (
          <button
            type="button"
            className="btn-outline"
            onClick={onGenerateAi}
            disabled={llmLoading}
            style={{ fontSize: '0.74rem', padding: '0.4rem 0.8rem' }}
          >
            <Zap size={12} aria-hidden="true" /> {llmLoading ? 'Generating...' : 'AI Generate'}
          </button>
        )}
      </div>

      {/* Priority Buckets */}
      {visibleBuckets.length === 0 ? (
        <p style={{ margin: 0, fontSize: '0.78rem', color: '#596579' }}>
          No recommendations generated for the active dataset yet.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {visibleBuckets.map((meta) => {
            const Icon = meta.icon;
            const list = buckets[meta.key] || [];
            return (
              <section key={meta.key} aria-label={meta.title} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.4rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.4rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Icon size={15} style={{ color: meta.accent }} aria-hidden="true" />
                    <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                      {meta.title}
                    </h3>
                    <span style={{
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      background: meta.badgeBg,
                      color: meta.accent,
                      padding: '0.1rem 0.44rem',
                      borderRadius: '999px',
                    }}>
                      {list.length}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.71rem', color: '#596579', fontWeight: 500 }}>
                    {meta.subtitle}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))', gap: '0.8rem' }}>
                  {list.map((rec) => (
                    <RecommendationCard
                      key={rec.id}
                      rec={rec}
                      bucketMeta={meta}
                      domain={domain}
                      onViewAccounts={onViewAccounts}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
