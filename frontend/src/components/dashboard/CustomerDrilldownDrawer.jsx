import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Brain, TrendingDown, TrendingUp, Clock, Activity, DollarSign } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatCurrency, segmentToPersona } from '../../utils/formatters';
import { buildCustomerSpendTrend, derivePrimaryTrigger } from '../../utils/accountInsights';

const SpendTrendTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: '#ffffff',
      border: '1px solid #cbd5e1',
      borderRadius: '8px',
      padding: '0.45rem 0.65rem',
      boxShadow: '0 6px 18px rgba(15,23,42,0.12)',
      fontSize: '0.75rem',
    }}>
      <div style={{ fontWeight: 700, color: '#475569', marginBottom: '0.15rem' }}>{label}</div>
      <div style={{ fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
        {formatCurrency(payload[0]?.value)}
      </div>
    </div>
  );
};

function RfmScoreBar({ label, score, subtitle, detail, color }) {
  const safeScore = Math.max(0, Math.min(5, Number(score ?? 0)));
  const pct = (safeScore / 5) * 100;
  return (
    <div style={{
      padding: '0.75rem',
      borderRadius: '10px',
      border: '1px solid #e2e8f0',
      background: '#f8fafc',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.35rem',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>{label}</span>
        <span style={{ fontSize: '0.84rem', fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>
          {score != null ? `${safeScore}/5` : '—'}
        </span>
      </div>
      <div aria-hidden="true" style={{ height: 6, borderRadius: 999, background: '#e2e8f0', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 999 }} />
      </div>
      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
        {subtitle}
      </div>
      <div style={{ fontSize: '0.71rem', color: '#596579', lineHeight: 1.35 }}>
        {detail}
      </div>
    </div>
  );
}

export default function CustomerDrilldownDrawer({
  user,
  thresholds = { high: 0.5, critical: 0.7 },
  onClose,
  onInspectShap,
}) {
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, onClose]);

  const isOpen = Boolean(user);
  const prob = Number(user?.churn_probability ?? 0);
  const riskPct = `${(prob * 100).toFixed(0)}%`;
  const isCritical = prob >= thresholds.critical;
  const isWatch = prob >= thresholds.high;
  const riskColor = isCritical ? '#be123c' : isWatch ? '#b45309' : '#047857';
  const riskLabel = isCritical ? 'Critical Risk' : isWatch ? 'Watch' : 'Healthy';

  const trigger = derivePrimaryTrigger(user, thresholds);
  const trend = buildCustomerSpendTrend(user);
  const hasTrendDrop = trend.trendPct < 0;
  const trendStroke = hasTrendDrop ? '#e11d48' : '#059669';
  const gradId = `customerSpendGrad-${String(user?.user_id || 'u').replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const recencyText = typeof user?.recency === 'number' ? `${Math.round(user.recency)}d ago` : '—';
  const ipiText = typeof user?.ipi_median === 'number' && user.ipi_median > 0
    ? `Usual cycle: ${Math.round(user.ipi_median)}d`
    : 'Cycle based on recent cadence';
  const freqCount = typeof user?.frequency === 'number' ? `${Math.round(user.frequency)} txns` : '—';
  const freqDelta = typeof user?.frequency_trend === 'number'
    ? `Trend: ${user.frequency_trend >= 1 ? '+' : ''}${Math.round((user.frequency_trend - 1) * 100)}%`
    : (user?.lifecycle ? `Stage: ${user.lifecycle}` : 'Activity cadence');
  const avgOrderText = typeof user?.avg_basket_value === 'number'
    ? `Avg order: ${formatCurrency(user.avg_basket_value)}`
    : 'Cumulative customer value';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.45)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-drilldown-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '520px',
              height: '100vh',
              background: '#ffffff',
              boxShadow: '-12px 0 40px rgba(15, 23, 42, 0.18)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', background: '#f8fafc' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca' }}>Customer Drill-Down</span>
                  {user.segment && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, background: 'rgba(67,56,202,0.09)', color: '#4338ca', padding: '0.12rem 0.5rem', borderRadius: '999px' }}>
                      {segmentToPersona(user.segment)} ({user.segment})
                    </span>
                  )}
                </div>
                <h2 id="customer-drilldown-title" style={{ margin: '0.2rem 0 0', fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                  {user.user_id}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close customer drawer"
                style={{ background: '#e2e8f0', border: 'none', borderRadius: '8px', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#0f172a', flexShrink: 0 }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.15rem 1.25rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {/* Risk + Primary Trigger Callout */}
              <div style={{
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                borderLeft: `4px solid ${riskColor}`,
                background: '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.35rem',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: riskColor, fontVariantNumeric: 'tabular-nums' }}>
                    Risk: {riskPct} ({riskLabel})
                  </span>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    background: '#e2e8f0',
                    color: '#334155',
                    padding: '0.14rem 0.52rem',
                    borderRadius: '999px',
                  }}>
                    {trigger.pill}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                  {trigger.detail}
                </p>
              </div>

              {/* Quick KPI Strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                {[
                  { label: 'Total Spend', value: formatCurrency(user.monetary), icon: DollarSign, color: '#0f172a' },
                  { label: 'Revenue at Risk', value: formatCurrency(user.revenue_at_risk ?? 0), icon: Activity, color: riskColor },
                  { label: 'Est. 1-Yr Value', value: formatCurrency(user.predicted_ltv ?? user.monetary), icon: TrendingUp, color: '#4338ca' },
                  { label: 'Last Active', value: recencyText, icon: Clock, color: '#334155' },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div key={stat.label} style={{ padding: '0.7rem 0.85rem', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', fontWeight: 600, color: '#596579' }}>
                        <Icon size={13} aria-hidden="true" /> {stat.label}
                      </div>
                      <div style={{ marginTop: '0.22rem', fontSize: '1.05rem', fontWeight: 800, color: stat.color, fontVariantNumeric: 'tabular-nums' }}>
                        {stat.value}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mini Spend Trend Chart */}
              <section aria-label="Customer mini spend trend" style={{ padding: '0.9rem 1rem', borderRadius: '12px', border: '1px solid #e2e8f0', background: '#ffffff' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>Spend Trend</h3>
                    <p style={{ margin: '0.1rem 0 0', fontSize: '0.72rem', color: '#596579' }}>
                      Early vs. recent period trajectory
                    </p>
                  </div>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    padding: '0.16rem 0.55rem',
                    borderRadius: '999px',
                    background: hasTrendDrop ? 'rgba(190,18,60,0.09)' : 'rgba(4,120,87,0.09)',
                    color: hasTrendDrop ? '#be123c' : '#047857',
                    fontVariantNumeric: 'tabular-nums',
                  }}>
                    {hasTrendDrop ? <TrendingDown size={13} aria-hidden="true" /> : <TrendingUp size={13} aria-hidden="true" />}
                    {trend.trendPct > 0 ? `+${trend.trendPct}%` : `${trend.trendPct}%`} vs. earlier
                  </span>
                </div>

                <div style={{ height: 145, width: '100%', minWidth: 0 }} role="img" aria-label={`Spend trend chart for ${user.user_id}`}>
                  <ResponsiveContainer width="100%" height={145} minWidth={0}>
                    <AreaChart data={trend.points} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={trendStroke} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={trendStroke} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                      <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#596579' }} tickFormatter={(v) => formatCurrency(v)} width={56} />
                      <Tooltip content={<SpendTrendTooltip />} />
                      <Area type="monotone" dataKey="spend" stroke={trendStroke} strokeWidth={2.2} fill={`url(#${gradId})`} isAnimationActive={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #eef2f6', fontSize: '0.73rem', color: '#475569', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                  <span>{avgOrderText}</span>
                  <span>Peak txn: {formatCurrency(user.max_spend ?? user.monetary)}</span>
                </div>
              </section>

              {/* Exact RFM Breakdown */}
              <section aria-label="RFM breakdown">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>Exact RFM Breakdown</h3>
                  <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, background: 'rgba(67,56,202,0.09)', color: '#4338ca', padding: '0.14rem 0.52rem', borderRadius: '999px', fontVariantNumeric: 'tabular-nums' }}>
                      RFM: {user.rfm_raw || '—'}
                    </span>
                    {typeof user.rfm_score === 'number' && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, background: '#f1f5f9', color: '#334155', padding: '0.14rem 0.52rem', borderRadius: '999px', fontVariantNumeric: 'tabular-nums' }}>
                        Total {user.rfm_score}/15
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.55rem' }}>
                  <RfmScoreBar
                    label="Recency (R)"
                    score={user.r_score}
                    subtitle={recencyText}
                    detail={ipiText}
                    color={Number(user.r_score ?? 3) <= 2 ? '#be123c' : '#047857'}
                  />
                  <RfmScoreBar
                    label="Frequency (F)"
                    score={user.f_score}
                    subtitle={freqCount}
                    detail={freqDelta}
                    color="#4338ca"
                  />
                  <RfmScoreBar
                    label="Monetary (M)"
                    score={user.m_score}
                    subtitle={formatCurrency(user.monetary)}
                    detail={avgOrderText}
                    color="#0369a1"
                  />
                </div>
              </section>
            </div>

            {/* Footer */}
            {onInspectShap && (
              <div style={{ padding: '0.85rem 1.25rem', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>
                  Want per-feature SHAP weights?
                </span>
                <button
                  type="button"
                  onClick={() => onInspectShap(user.user_id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.45rem 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: '#4338ca',
                    color: '#ffffff',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Brain size={14} aria-hidden="true" /> Inspect AI SHAP
                </button>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
