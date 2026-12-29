import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FlaskConical, Beaker, Play, CheckCircle, Clock, Zap, TrendingUp, Users, ExternalLink, Check, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ActiveExperiments({ hypotheses, segments, metrics, onNavigate }) {
  const [deploying, setDeploying] = useState(false);
  const [deployed, setDeployed] = useState(false);
  const [activeExperiment, setActiveExperiment] = useState(null);
  const activeHypotheses = hypotheses || [];

  const getDynamicMetrics = (h) => {
    // Attempt to extract lift from hypothesis text or direct expected_lift_pct
    const liftMatch = h.hypothesis?.match(/([\d.]+)%/);
    const predictedLift = h.expected_lift_pct ? String(h.expected_lift_pct) : (liftMatch ? liftMatch[1] : '5.0');
    
    // Scale test group dynamically based on actual risk population
    const totalUsers = metrics?.user_volume || metrics?.total_users || 500;
    const highRiskUsers = metrics?.total_high_risk_users || Math.floor(totalUsers * 0.25);
    const testGroupSize = Math.max(20, Math.floor(highRiskUsers * 0.20));
    
    // Standard A/B testing sprint window (14 days)
    const duration = 14;
    
    // Financial impact based on actual LTV and predicted lift over test cohort
    const avgLtv = metrics?.avg_ltv || (metrics?.total_revenue ? metrics.total_revenue / (metrics.user_volume || 1) : 1200);
    const revImpact = (testGroupSize * (Number(predictedLift) / 100)) * avgLtv;
    const revLakhs = Math.max(0.1, revImpact / 100000).toFixed(1);
    
    return { predictedLift, testGroupSize, duration, revLakhs };
  };

  // Pre-calculate aggregates for the top stat headers
  const totalTests = activeHypotheses.length;
  const avgTargetLift = totalTests > 0 
    ? (activeHypotheses.reduce((acc, h) => acc + Number(getDynamicMetrics(h).predictedLift), 0) / totalTests).toFixed(1) 
    : '0.0';
  const totalSampleSize = activeHypotheses.reduce((acc, h) => acc + getDynamicMetrics(h).testGroupSize, 0);

  const handleDeploy = () => {
    setDeploying(true);
    setTimeout(() => {
      setDeploying(false);
      setDeployed(true);
      setTimeout(() => setDeployed(false), 3000);
    }, 1500);
  };

  const handleViewAnalytics = (h) => {
    setActiveExperiment(h);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {activeExperiment && (() => {
            const m = getDynamicMetrics(activeExperiment);
            return (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.72)', backdropFilter: 'blur(6px)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
                onClick={() => setActiveExperiment(null)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0, y: 16 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 16 }}
                  style={{ background: '#ffffff', padding: '2rem', borderRadius: '20px', maxWidth: '600px', width: '100%', maxHeight: '88vh', overflowY: 'auto', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px rgba(15,23,42,0.28)' }}
                  onClick={e => e.stopPropagation()}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1.25rem' }}>
                    <div>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#4338ca', background: 'rgba(67,56,202,0.1)', padding: '0.28rem 0.7rem', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {activeExperiment.driver || 'Behavioral Target'}
                      </span>
                      <h2 style={{ margin: '0.85rem 0 0 0', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' }}>{activeExperiment.title || 'Test Idea'}</h2>
                    </div>
                    <button
                      type="button"
                      aria-label="Close experiment analytics modal"
                      onClick={() => setActiveExperiment(null)}
                      style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', color: '#334155', cursor: 'pointer', fontSize: '1.35rem', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                    >
                      &times;
                    </button>
                  </div>

                  <div style={{ background: '#f8fafc', padding: '1.25rem', borderRadius: '14px', border: '1px dashed #cbd5e1', marginBottom: '1.5rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', marginBottom: '0.5rem', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Beaker size={14} aria-hidden="true" /> The Idea
                    </div>
                    <p style={{ margin: 0, fontSize: '0.92rem', color: '#334155', lineHeight: 1.6 }}>{activeExperiment.hypothesis || 'Running this test is expected to keep more customers.'}</p>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                    <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.22)', padding: '1.25rem', borderRadius: '16px' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: '0.4rem', letterSpacing: '0.05em' }}>Projected Retention Lift</div>
                      <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#047857', lineHeight: 1 }}>+{m.predictedLift}%</div>
                      <div style={{ fontSize: '0.75rem', color: '#059669', marginTop: '0.4rem', fontWeight: 600 }}>vs. Control Group</div>
                    </div>
                    <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.22)', padding: '1.25rem', borderRadius: '16px' }}>
                      <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#4338ca', textTransform: 'uppercase', marginBottom: '0.4rem', letterSpacing: '0.05em' }}>Revenue Protection</div>
                      <div style={{ fontSize: '2.1rem', fontWeight: 900, color: '#4338ca', lineHeight: 1 }}>+₹{m.revLakhs}L</div>
                      <div style={{ fontSize: '0.75rem', color: '#4f46e5', marginTop: '0.4rem', fontWeight: 600 }}>Over 90 Days</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', background: '#ffffff', padding: '1.25rem', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.9rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(16,185,129,0.1)', color: '#047857', padding: '0.45rem', borderRadius: '8px' }}><Users size={17} /></div>
                      <div style={{ flex: 1 }}>Target Audience: <strong style={{ color: '#0f172a' }}>{m.testGroupSize} High-Risk Users</strong></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.9rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(245,158,11,0.1)', color: '#b45309', padding: '0.45rem', borderRadius: '8px' }}><Clock size={17} /></div>
                      <div style={{ flex: 1 }}>Minimum Duration: <strong style={{ color: '#0f172a' }}>{m.duration} Days</strong></div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.9rem', color: '#334155' }}>
                      <div style={{ background: 'rgba(99,102,241,0.1)', color: '#4338ca', padding: '0.45rem', borderRadius: '8px' }}><Zap size={17} /></div>
                      <div style={{ flex: 1 }}>What to Run: <strong style={{ color: '#0f172a' }}>{activeExperiment.test || activeExperiment.action || 'Send automated offer'}</strong></div>
                    </div>
                  </div>

                  <div style={{ marginTop: '1.75rem', display: 'flex', gap: '0.85rem' }}>
                    <button type="button" className="btn-primary" style={{ flex: 2, padding: '0.85rem', fontSize: '0.92rem' }} onClick={() => { handleDeploy(); setActiveExperiment(null); }}>
                      <Play size={16} /> Deploy to Production
                    </button>
                    <button type="button" className="btn-outline" style={{ flex: 1, padding: '0.85rem', fontSize: '0.92rem' }} onClick={() => { setActiveExperiment(null); (onNavigate ? onNavigate('simulation') : document.getElementById('tab-simulation')?.click()); }}>
                      <Beaker size={16} /> Tune in Engine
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
          {deployed && (
            <motion.div
              initial={{ opacity: 0, y: -30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -30 }}
              role="status"
              style={{
                position: 'fixed', top: '1.5rem', right: '1.5rem', zIndex: 10060,
                background: '#059669', color: '#fff', padding: '0.85rem 1.4rem',
                borderRadius: '12px', boxShadow: '0 10px 25px rgba(5,150,105,0.35)',
                display: 'flex', alignItems: 'center', gap: '0.65rem', fontWeight: 700, fontSize: '0.85rem'
              }}
            >
              <Check size={18} /> Experiment Pipeline Updated Successfully!
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Open 3-Column KPI Strip */}
      <div className="open-split-3" style={{ padding: '0.5rem 0 1rem', borderBottom: '1px solid #e2e8f0' }}>
        <div style={{ borderLeft: '3px solid #4338ca', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Active Experiments</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{totalTests}</div>
        </div>
        <div style={{ borderLeft: '3px solid #047857', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Target Avg. Lift</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>{avgTargetLift}%</div>
        </div>
        <div style={{ borderLeft: '3px solid #b45309', paddingLeft: '0.85rem' }}>
          <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#596579' }}>Total Sample Size</div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{totalSampleSize.toLocaleString()}</div>
        </div>
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Active &amp; Planned Tests</h2>
          <button
            type="button"
            className="btn-primary"
            onClick={handleDeploy}
            disabled={deploying}
            style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
          >
            {deploying ? <><RefreshCw className="spin" size={15} /> Deploying...</> : deployed ? <><Check size={15} /> Deployed</> : <><Zap size={15} /> Deploy New Experiment</>}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {activeHypotheses.map((h, i) => {
            const m = getDynamicMetrics(h);
            return (
              <div
                key={i}
                style={{
                  padding: '0.95rem 0 0.95rem 0.95rem',
                  borderBottom: '1px solid #e2e8f0',
                  borderLeft: `3px solid ${i === 0 ? '#047857' : '#4338ca'}`,
                  marginBottom: '0.75rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '240px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca', background: 'rgba(67,56,202,0.08)', padding: '0.14rem 0.5rem', borderRadius: '999px' }}>
                        {h.driver || 'Behavioral'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#596579', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={13} aria-hidden="true" /> Created 2 days ago
                      </span>
                    </div>
                    <h3 style={{ margin: '0 0 0.3rem', fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>{h.title || `Experiment ${i + 1}`}</h3>
                    <p style={{ margin: '0 0 0.65rem', fontSize: '0.82rem', color: '#334155', lineHeight: 1.48, maxWidth: '75ch' }}>
                      {h.hypothesis}
                    </p>
                    <dl style={{ display: 'flex', gap: '1.75rem', margin: 0, flexWrap: 'wrap' }}>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Test Group Size</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.testGroupSize} Users</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Est. Duration</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{m.duration} Days</dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: '0.7rem', fontWeight: 700, color: '#596579' }}>Predicted Lift</dt>
                        <dd style={{ margin: '0.1rem 0 0', fontSize: '0.88rem', fontWeight: 800, color: '#047857', fontVariantNumeric: 'tabular-nums' }}>+{m.predictedLift}%</dd>
                      </div>
                    </dl>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', alignItems: 'flex-end' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.74rem', fontWeight: 700, color: i === 0 ? '#047857' : '#4338ca', background: i === 0 ? 'rgba(4,120,87,0.09)' : 'rgba(67,56,202,0.09)', padding: '0.24rem 0.6rem', borderRadius: '999px' }}>
                      {i === 0 ? <><Play size={13} aria-hidden="true" /> Running</> : <><CheckCircle size={13} aria-hidden="true" /> Proposed</>}
                    </span>
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ padding: '0.34rem 0.72rem', fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                      onClick={() => handleViewAnalytics(h)}
                    >
                      <ExternalLink size={12} aria-hidden="true" /> View Analytics
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '0.9rem 0 0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>Need more statistical confidence?</h3>
          <p style={{ margin: '0.15rem 0 0', color: '#475569', fontSize: '0.8rem' }}>Try an offer on paper before sending it to real customers.</p>
        </div>
        <button
          type="button"
          className="btn-primary"
          style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem' }}
          onClick={() => (onNavigate ? onNavigate('simulation') : document.getElementById('tab-simulation')?.click())}
        >
          Open Action Playbook
        </button>
      </div>
    </div>
  );
}
