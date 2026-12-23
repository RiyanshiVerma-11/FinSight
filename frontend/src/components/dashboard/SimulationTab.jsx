import React from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, Zap, FlaskConical } from 'lucide-react';
import { COLORS } from '../../utils/constants';
import { formatFeatureName } from '../../utils/formatters';
import { Section } from '../ui/DashboardComponents';
import WhatIfSandbox from './WhatIfSandbox';
import InterventionEngine from './InterventionEngine';

export default function SimulationTab({ s, segChurn, setGlobalSimResult, fetchLlmHypotheses, llmLoading, llmHypotheses }) {
  return (
    <>
      <div style={{ gridColumn: 'span 12' }}>
                <Section span={12} delay={0} className="tour-whatif" initial={false}>
                  <WhatIfSandbox segments={s?.segments} segChurn={segChurn} domain={s?.domain} topDrivers={s?.top_drivers} featureNames={s?.feature_names} s={s} onSimulationResult={setGlobalSimResult} hypotheses={llmHypotheses?.hypotheses || s?.hypotheses} isSummaryData={s?.is_summary_data} />
                </Section>
              </div>

              {/* ── Intervention Engine ── */}
              <div style={{ gridColumn: 'span 12' }}>
                <Section span={12} delay={0} initial={false}>
                  <InterventionEngine segments={s?.segments} segChurn={segChurn} metrics={s?.metrics} domain={s?.domain} />
                </Section>
              </div>

              <div style={{ gridColumn: 'span 12' }}>
                <Section span={12} delay={0} className="tour-hypotheses" initial={false}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h2 style={{ margin: 0 }}><Lightbulb size={20} style={{ color: '#b45309' }} aria-hidden="true" /> Suggested Action Ideas</h2>
                    <button className="btn-outline" onClick={fetchLlmHypotheses} disabled={llmLoading}><Zap size={13} /> {llmLoading ? 'Generating...' : 'AI Generate'}</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                    {(llmHypotheses?.hypotheses || s?.hypotheses)?.map((h, i) => {
                      // Use the full hypothesis text for richer keyword matching
                      const hTheme = (
                        (h.driver || '') + ' ' +
                        (h.title || '') + ' ' +
                        (h.hypothesis || '') + ' ' +
                        (h.action || '')
                      ).toLowerCase();
                      const findDriver = (keywords) =>
                        s?.top_drivers?.find(d =>
                          keywords.some(k => d.feature.toLowerCase().includes(k))
                        );

                      let driver = null;
                      if (
                        hTheme.includes('inactivity') ||
                        hTheme.includes('recency') ||
                        hTheme.includes('days since') ||
                        hTheme.includes('idle') ||
                        hTheme.includes('payment interval')
                      ) {
                        driver =
                          findDriver(['recency', 'delay', 'time since', 'payment_interval', 'days']) ||
                          s?.top_drivers?.[0];
                      } else if (
                        hTheme.includes('frequency') ||
                        hTheme.includes('transaction count') ||
                        hTheme.includes('upi transaction')
                      ) {
                        driver =
                          findDriver(['frequency', 'order count', 'upi_transaction', 'transaction_count']) ||
                          s?.top_drivers?.[1];
                      } else if (
                        hTheme.includes('wallet') ||
                        hTheme.includes('monetary') ||
                        hTheme.includes('spend') ||
                        hTheme.includes('min_spend') ||
                        hTheme.includes('payment') ||
                        hTheme.includes('amount') ||
                        hTheme.includes('cashback')
                      ) {
                        driver =
                          findDriver(['spending', 'monetary', 'wallet', 'amount', 'min_spend']) ||
                          s?.top_drivers?.[2];
                      } else {
                        driver = s?.top_drivers?.[i] ?? null; // Fallback to positional
                      }

                      const shapContext = (driver && typeof driver.importance === 'number')
                        ? `${formatFeatureName(driver.feature)} ${driver.direction === 'increases_churn' ? '↑' : '↓'} (${(driver.importance * 100).toFixed(0)}%)`
                        : null;
                      return (
                        <div
                          key={i}
                          className="hypothesis-card"
                          style={{ borderLeft: `3px solid ${COLORS[i % COLORS.length]}`, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#4338ca' }}>{formatFeatureName(h.driver || h.title)}</span>
                            {shapContext && (
                              <span style={{ fontSize: '0.7rem', background: 'rgba(67,56,202,0.08)', color: '#4338ca', borderRadius: '999px', padding: '0.12rem 0.48rem', fontWeight: 700 }}>
                                {shapContext}
                              </span>
                            )}
                          </div>
                          <p style={{ fontSize: '0.82rem', margin: 0, color: '#0f172a', lineHeight: 1.45, fontWeight: 500 }}>{h.hypothesis}</p>
                          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.74rem' }}>
                            {h.stat && <span style={{ color: '#596579', fontWeight: 700 }}>{h.stat}</span>}
                            <span style={{ color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                              <FlaskConical size={12} aria-hidden="true" /> {h.test || h.action}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Section>
              </div>
    </>
  );
}
