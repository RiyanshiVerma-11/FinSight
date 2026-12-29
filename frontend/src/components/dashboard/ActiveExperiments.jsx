import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FlaskConical, Beaker, Play, CheckCircle, Clock, Zap, Users, ExternalLink, Check, Plus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatCurrency, getRiskThresholds } from '../../utils/formatters';

export default function ActiveExperiments({ hypotheses, segments, metrics, summary, users = [], onNavigate }) {
  const [deployedKeys, setDeployedKeys] = useState(() => new Set());
  const [customExperiments, setCustomExperiments] = useState([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customAction, setCustomAction] = useState('');
  const [toastMsg, setToastMsg] = useState(null);
  const [activeExperiment, setActiveExperiment] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const allHypotheses = [...(hypotheses || []), ...customExperiments];

  const getExpKey = (h, i) => `${i}:${h.title || `exp-${i}`}`;
  const isRunning = (h, i) => i === 0 || h._forceRunning || deployedKeys.has(getExpKey(h, i));

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(null), 3500);
  };

  const getDynamicMetrics = (h) => {
    const liftMatch = h.hypothesis?.match(/([\d.]+)%/);
    const predictedLift = h.expected_lift_pct ? String(h.expected_lift_pct) : (liftMatch ? liftMatch[1] : '5.0');

    const segTotal = segments ? Object.values(segments).reduce((acc, v) => acc + Number(v || 0), 0) : 0;
    const totalUsers = summary?.total_users || segTotal || metrics?.user_volume || metrics?.total_users || 500;
    const thresholds = getRiskThresholds(summary || { metrics });
    const highRiskCohort = Array.isArray(users) && users.length > 0
      ? users.filter((u) => Number(u.churn_probability || 0) >= thresholds.high)
      : [];
    const highRiskUsers = highRiskCohort.length > 0
      ? highRiskCohort.length
      : (metrics?.total_high_risk_users || Math.floor(totalUsers * 0.25));
    const testGroupSize = Math.max(10, Math.floor(highRiskUsers * 0.20));

    const isTax = (summary?.domain || '').toLowerCase() === 'tax';
    const duration = isTax ? 30 : 14;
    const horizonDays = isTax ? 365 : 90;

    // Ground expected protection in actual Revenue at Risk (or monetary exposure) of high-risk users
    const totalRar = Number(summary?.revenue_at_risk?.total ?? summary?.revenue_at_risk ?? 0);
    const cohortAvgRar = highRiskCohort.length > 0
      ? highRiskCohort.reduce((acc, u) => acc + Number(u.revenue_at_risk || u.monetary || 0), 0) / highRiskCohort.length
      : 0;
    const fallbackPerUserValue = cohortAvgRar > 0
      ? cohortAvgRar
      : (totalRar > 0 && highRiskUsers > 0
        ? totalRar / highRiskUsers
        : (metrics?.avg_ltv || (metrics?.total_revenue ? metrics.total_revenue / Math.max(totalUsers, 1) : 1200)));
    const revImpact = Math.max(0, testGroupSize * (Number(predictedLift) / 100) * fallbackPerUserValue);
    const revFormatted = formatCurrency(revImpact);

    return { predictedLift, testGroupSize, duration, horizonDays, revFormatted };
  };

  const totalTests = allHypotheses.length;
  const runningCount = allHypotheses.filter((h, i) => isRunning(h, i)).length;
  const avgTargetLift = totalTests > 0
    ? (allHypotheses.reduce((acc, h) => acc + Number(getDynamicMetrics(h).predictedLift), 0) / totalTests).toFixed(1)
    : '0.0';
  const totalSampleSize = allHypotheses.reduce((acc, h) => acc + getDynamicMetrics(h).testGroupSize, 0);

  const nextProposedIndex = allHypotheses.findIndex((h, i) => !isRunning(h, i));

  const handleDeploySpecific = (h, i) => {
    const key = getExpKey(h, i);
    setDeployedKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    showToast(`Launched "${h.title || `Experiment ${i + 1}`}" to active test pipeline`);
  };

  const handleDeployButtonClick = () => {
    if (nextProposedIndex >= 0) {
      const target = allHypotheses[nextProposedIndex];
      handleDeploySpecific(target, nextProposedIndex);
    } else {
      setShowCustomForm((prev) => !prev);
    }
  };

  const handleCreateCustom = (e) => {
    e.preventDefault();
    const title = customTitle.trim() || 'Custom Retention Nudge Test';
    const action = customAction.trim() || 'Targeted cashback offer vs control holdout';
    setCustomExperiments((prev) => [
      ...prev,
      {
        title,
        driver: 'Custom Strategy',
        hypothesis: action,
        test: action,
        expected_lift_pct: 6.5,
        _forceRunning: true,
      },
    ]);
    setCustomTitle('');
    setCustomAction('');
    setShowCustomForm(false);
    showToast(`Created and launched "${title}"`);
  };

  const handleViewAnalytics = (h, i) => {
    setActiveExperiment({ exp: h, index: i });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {activeExperiment && (() => {
            const { exp, index } = activeExperiment;
            const m = getDynamicMetrics(exp);
            const alreadyRunning = isRunning(exp, index);
            return (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.72)', backdropFilter: 'blur(6px)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
                onClick={() => setActiveExperiment(null)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0, y: 12 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 12 }}
                  style={{ background: '#ffffff', padding: '1.35rem 1.45rem', borderRadius: '16px', maxWidth: '540px', width: '100%', maxHeight: '88vh', overflowY: 'auto', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px rgba(15,23,42,0.28)' }}
                  onClick={e => e.stopPropagation()}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.9rem' }}>
                    <div>
                      <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#4338ca', background: 'rgba(67,56,202,0.1)', padding: '0.2rem 0.55rem', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {exp.driver || 'Behavioral Target'}
                      </span>
                      <h2 style={{ margin: '0.55rem 0 0 0', fontSize: '1.08rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.3 }}>{exp.title || 'Test Idea'}</h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Close experiment analytics modal"
                      onClick={() => setActiveExperiment(null)}
                      style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', cursor: 'pointer', fontSize: '1.15rem', width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                    >
                      &times;
                    </button>
                  </div>

                  <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px dashed #cbd5e1', marginBottom: '0.95rem' }}>
                    <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.3rem', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Beaker size={13} aria-hidden="true" /> The Idea
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#334155', lineHeight: 1.5 }}>{exp.hypothesis || 'Running this test is expected to keep more customers.'}</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.95rem' }}>
                    <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.22)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                      <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: '0.25rem', letterSpacing: '0.05em' }}>Projected Retention Lift</div>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#047857', lineHeight: 1.05 }}>+{m.predictedLift}%</div>
                      <div style={{ fontSize: '0.7rem', color: '#059669', marginTop: '0.25rem', fontWeight: 600 }}>vs. Control Group</div>
                    </div>
                    <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.22)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                      <div style={{ fontSize: '0.66rem', fontWeight: 800, color: '#4338ca', textTransform: 'uppercase', marginBottom: '0.25rem', letterSpacing: '0.05em' }}>Revenue Protection</div>
                      <div style={{ fontSize: '1.55rem', fontWeight: 900, color: '#4338ca', lineHeight: 1.05 }}>+{m.revFormatted}</div>
                      <div style={{ fontSize: '0.7rem', color: '#4f46e5', marginTop: '0.25rem', fontWeight: 600 }}>Over {m.horizonDays} Days</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', background: '#ffffff', padding: '0.85rem 1rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(16,185,129,0.1)', color: '#047857', padding: '0.35rem', borderRadius: '7px' }}><Users size={15} /></div>
                      <div style={{ flex: 1 }}>Target Audience: <strong style={{ color: '#0f172a' }}>{m.testGroupSize} High-Risk Users</strong></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(245,158,11,0.1)', color: '#b45309', padding: '0.35rem', borderRadius: '7px' }}><Clock size={15} /></div>
                      <div style={{ flex: 1 }}>Minimum Duration: <strong style={{ color: '#0f172a' }}>{m.duration} Days</strong></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.8rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(99,102,241,0.1)', color: '#4338ca', padding: '0.35rem', borderRadius: '7px' }}><Zap size={15} /></div>
                      <div style={{ flex: 1 }}>What to Run: <strong style={{ color: '#0f172a' }}>{exp.test || exp.action || 'Send automated offer'}</strong></div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1rem', display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ flex: 2, padding: '0.65rem 0.9rem', fontSize: '0.82rem', justifyContent: 'center' }}
                      disabled={alreadyRunning}
                      onClick={() => {
                        handleDeploySpecific(exp, index);
                        setActiveExperiment(null);
                      }}
                    >
                      {alreadyRunning ? <><Check size={15} /> Already Running</> : <><Play size={15} /> Deploy to Production</>}
                    </button>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ flex: 1, padding: '0.65rem 0.9rem', fontSize: '0.82rem', justifyContent: 'center' }}
                      onClick={() => {
                        setActiveExperiment(null);
                        (onNavigate ? onNavigate('simulation') : document.getElementById('tab-simulation')?.click());
                      }}
                    >
                      <Beaker size={15} /> Tune in Engine
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            );
          })()}
        </AnimatePresence>,
        document.body
      )}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {toastMsg && (
            <motion.div
              initial={{ opacity: 0, y: -30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              role="status"
              style={{
                position: 'fixed', top: '1.25rem', right: '1.25rem', zIndex: 10060,
                background: '#059669', color: '#fff', padding: '0.7rem 1.15rem',
                borderRadius: '10px', boxShadow: '0 10px 25px rgba(5,150,105,0.35)',
                display: 'flex', alignItems: 'center', gap: '0.55rem', fontWeight: 700, fontSize: '0.8rem'
              }}
            >
              <Check size={16} /> {toastMsg}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Compact 3-Column KPI Strip */}
      <div className="open-split-3" style={{ padding: '0.35rem 0 0.85rem', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ borderLeft: '3px solid #4338ca', paddingLeft: '0.75rem' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#596579' }}>Active Experiments</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
            {runningCount} <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#596579' }}>/ {totalTests} total</span>
          </div>
        </div>
        <div style={{ borderLeft: '3px solid #047857', paddingLeft: '0.75rem' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#596579' }}>Target Avg. Lift</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{avgTargetLift}%</div>
        </div>
        <div style={{ borderLeft: '3px solid #b45309', paddingLeft: '0.75rem' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#596579' }}>Total Sample Size</div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{totalSampleSize.toLocaleString()}</div>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>Active &amp; Planned Tests</h2>
          <button
            type="button"
            className="btn-primary"
            onClick={handleDeployButtonClick}
            style={{ fontSize: '0.76rem', padding: '0.4rem 0.85rem' }}
          >
            {nextProposedIndex >= 0
              ? <><Zap size={14} /> Deploy New Experiment</>
              : <><Plus size={14} /> {showCustomForm ? 'Close Form' : 'New Custom Experiment'}</>}
          </button>
        </div>

        {showCustomForm && (
          <form
            onSubmit={handleCreateCustom}
            style={{
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
              borderRadius: '10px',
              padding: '0.85rem 1rem',
              marginBottom: '0.9rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.8rem', color: '#0f172a' }}>Create Custom A/B Test</strong>
              <button type="button" onClick={() => setShowCustomForm(false)} aria-label="Close custom experiment form" style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}>
                <X size={15} />
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.6rem' }}>
              <input
                type="text"
                placeholder="Experiment title (e.g., VIP Fee Waiver)"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                style={{ padding: '0.42rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.78rem' }}
              />
              <input
                type="text"
                placeholder="Treatment vs control action"
                value={customAction}
                onChange={(e) => setCustomAction(e.target.value)}
                style={{ padding: '0.42rem 0.65rem', borderRadius: '7px', border: '1px solid #cbd5e1', fontSize: '0.78rem' }}
              />
            </div>
            <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start', fontSize: '0.76rem', padding: '0.38rem 0.85rem' }}>
              <Play size={13} /> Launch Custom Test
            </button>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {allHypotheses.map((h, i) => {
            const m = getDynamicMetrics(h);
            const running = isRunning(h, i);
            return (
              <div
                key={getExpKey(h, i)}
                style={{
                  padding: '0.75rem 0 0.75rem 0.85rem',
                  borderBottom: '1px solid #e2e8f0',
                  borderLeft: `3px solid ${running ? '#047857' : '#4338ca'}`,
                  marginBottom: '0.6rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.85rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 'min(100%, 220px)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#4338ca', background: 'rgba(67,56,202,0.08)', padding: '0.12rem 0.45rem', borderRadius: '999px' }}>
                        {h.driver || 'Behavioral'}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: '#596579', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={12} aria-hidden="true" /> {running ? 'Active in pipeline' : 'Model-generated · Ready to deploy'}
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 0.25rem', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>{h.title || `Experiment ${i + 1}`}</h3>
                    <p style={{ margin: '0 0 0.55rem', fontSize: '0.77rem', color: '#334155', lineHeight: 1.45, maxWidth: '75ch' }}>
                      {h.hypothesis}
                    </p>
                    <dl style={{ display: 'flex', gap: '1.35rem', margin: 0, flexWrap: 'wrap' }}>
                      <div>
                        <dt style={{ fontSize: '0.66rem', fontWeight: 700, color: '#596579' }}>Test Group Size</dt>
                        <dd style={{ margin: '0.08rem 0 0', fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.testGroupSize} Users</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.66rem', fontWeight: 700, color: '#596579' }}>Est. Duration</dt>
                        <dd style={{ margin: '0.08rem 0 0', fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.duration} Days</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.66rem', fontWeight: 700, color: '#596579' }}>Predicted Lift</dt>
                        <dd style={{ margin: '0.08rem 0 0', fontSize: '0.8rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>+{m.predictedLift}%</dd>
                      </div>
                    </dl>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.7rem', fontWeight: 700, color: running ? '#047857' : '#4338ca', background: running ? 'rgba(4,120,87,0.09)' : 'rgba(67,56,202,0.09)', padding: '0.2rem 0.55rem', borderRadius: '999px' }}>
                      {running ? <><Play size={12} aria-hidden="true" /> Running</> : <><CheckCircle size={12} aria-hidden="true" /> Proposed</>}
                    </span>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                      {!running && (
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ padding: '0.28rem 0.62rem', fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}
                          onClick={() => handleDeploySpecific(h, i)}
                        >
                          <Play size={11} aria-hidden="true" /> Deploy
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: '0.28rem 0.62rem', fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: '0.28rem' }}
                        onClick={() => handleViewAnalytics(h, i)}
                      >
                        <ExternalLink size={11} aria-hidden="true" /> View Analytics
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '0.65rem 0 0.2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>Need more statistical confidence?</h3>
          <p style={{ margin: '0.15rem 0 0', color: '#475569', fontSize: '0.76rem' }}>Try an offer on paper before sending it to real customers.</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          style={{ fontSize: '0.76rem', padding: '0.4rem 0.85rem' }}
          onClick={() => (onNavigate ? onNavigate('simulation') : document.getElementById('tab-simulation')?.click())}
        >
          Open Action Playbook
        </button>
      </div>
    </div>
  );
}
