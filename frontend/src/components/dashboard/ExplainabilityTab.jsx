import React from 'react';
import { motion } from 'framer-motion';
import {
  Users, AlertTriangle, Target, DollarSign, Activity, TrendingDown,
  Brain, Zap, ShieldCheck, CheckCircle, Database, BarChart2,
  PieChart as PieChartIcon, Search, Download, Trash2, Sliders, RefreshCw,
  Lightbulb, FlaskConical, Filter, CalendarRange, ChevronRight, Play, ShoppingBag
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, 
  PieChart, Pie, Legend, CartesianGrid, ReferenceLine, ScatterChart, 
  Scatter, ZAxis, AreaChart, Area, ComposedChart, Line
} from 'recharts';
import { COLORS, SEGMENT_COLORS, CHART_COLORS, PERSONA_DEFINITIONS, getDomainUi } from '../../utils/constants';
import { formatCurrency, formatMetricPct, getRiskThresholds, segmentToPersona, getPersona, getROIStatus, formatFeatureName } from '../../utils/formatters';
import { CustomTooltip, StatCard, Section } from '../ui/DashboardComponents';
import FormulaTooltip from '../ui/FormulaTooltip';
import LiveTicker from './LiveTicker';
import ActiveExperiments from './ActiveExperiments';
import CohortMatrix from './CohortMatrix';
import WhatIfSandbox from './WhatIfSandbox';

export default function ExplainabilityTab({ data, s, globalSimResult, exportPDF, setActiveTab, setShowGuide, segmentData, lifecycleData, segChurn, shapData, cohorts, productMix, rar, totalUsers, churnPct }) {
  const activeDomain = (s?.domain || 'generic').toLowerCase();
  const domainUi = getDomainUi(activeDomain);
  return (
    <>

              <div style={{ gridColumn: 'span 6' }}>
                <Section span={12} delay={0} className="tour-shap" initial={false}>
                  <h2><Brain size={20} style={{ color: '#6d28d9' }} aria-hidden="true" /> What Causes Customers to Leave</h2>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                    Red bars pushing right raise the chance a customer leaves. Green bars pushing left help keep them coming back. Longer bars matter more.
                  </p>
                  <div className="chart-wrapper">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        data={shapData.slice(0, 15).map(s => {
                          const isIncrease = s.direction === 'increases_churn';
                          return { 
                            ...s, 
                            shap_val: isIncrease ? Math.abs(s.importance || 0) : -Math.abs(s.importance || 0) 
                          };
                        })} 
                        layout="vertical"
                        margin={{ left: 20, right: 30 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} vertical={true} />
                        <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} />
                        <YAxis type="category" dataKey="feature" width={160} tickFormatter={formatFeatureName} tick={{ fontSize: 11, fill: '#334155', fontWeight: 700 }} axisLine={false} tickLine={false} />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="shap_val" radius={[0, 4, 4, 0]}>
                          {shapData.slice(0, 15).map((s, i) => (
                            <Cell 
                              key={i} 
                              fill={s.direction === 'increases_churn' ? '#f43f5e' : '#10b981'} 
                            />
                          ))}
                        </Bar>
                        <ReferenceLine x={0} stroke="#64748b" strokeWidth={2} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Section>
              </div>




              {/* ── Top 3 Global Churn Drivers ── */}
              <Section span={6} delay={0.3}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
                  <AlertTriangle size={20} style={{ color: '#f43f5e' }} />
                  <h2 style={{ margin: 0 }}>Top 3 Reasons Customers Leave</h2>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, background: 'rgba(190,18,60,0.09)', color: '#be123c', padding: '0.14rem 0.5rem', borderRadius: '999px' }}>Key Factors</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {(() => {
                    const topDrivers = (s?.top_drivers || []).slice(0, 3);
                    const maxImportance = Math.max(...topDrivers.map(d => d.importance || 0), 0.01);
                    const domain = s?.domain || 'generic';
                    return topDrivers.map((d, i) => {
                      const isIncrease = d.direction === 'increases_churn';
                      const pct = ((d.importance || 0) * 100).toFixed(1);
                      const barPct = Math.round(((d.importance || 0) / maxImportance) * 100);
                      const barColor = isIncrease ? '#be123c' : '#047857';
                      
                      // Domain-aware strategic insights
                      const getInsight = () => {
                        const feat = formatFeatureName(d.feature);
                        const raw = `${d.raw_feature || ''} ${d.feature || ''}`.toLowerCase();
                        if (domain === 'tax') {
                          if (raw.includes('velocity') || raw.includes('pace'))
                            return isIncrease
                              ? `Sudden jump in recent credit filings compared to past quarters can signal year-end adjustments or catch-up entries.`
                              : `Slowdown in recent credit pace suggests fewer ongoing TDS filings through monitored sources.`;
                          if (raw.includes('frequency') || raw.includes('payment'))
                            return isIncrease 
                              ? `Higher filing frequency correlates with multi-deductor complexity, which may raise compliance fatigue.`
                              : `Declining filing frequency signals reduced tax activity through the platform.`;
                          if (raw.includes('monetary') || raw.includes('income') || raw.includes('amount'))
                            return isIncrease
                              ? `High-income taxpayers tend to expect concierge service and switch faster when friction appears.`
                              : `Declining taxable income flow indicates taxpayers may be routing credits through other channels.`;
                          if (raw.includes('recency'))
                            return `Longer gaps since the last recorded tax credit strongly indicate falling activity before filing season.`;
                        }
                        if (domain === 'upi') {
                          if (raw.includes('velocity') || raw.includes('pace'))
                            return isIncrease
                              ? `Recent surge in payment speed compared to past months can indicate temporary bursts or wallet testing.`
                              : `Noticeable slowdown in recent payment pace shows the payer is cooling off week-over-week.`;
                          if (raw.includes('frequency'))
                            return isIncrease
                              ? `Unusually high total payment count can indicate split transfers or shared-account usage.`
                              : `Fewer repeat UPI payments overall signals payers are shifting daily transfers to competing apps.`;
                          if (raw.includes('monetary') || raw.includes('amount') || raw.includes('spent'))
                            return isIncrease
                              ? `Higher spending via UPI leaves payers less tolerant of payment failures — fast resolution protects loyalty.`
                              : `Declining transaction size shows payers are moving larger transfers to alternative channels.`;
                          if (raw.includes('ipi') || raw.includes('cycle') || raw.includes('gap'))
                            return `Irregular gaps between payments show changing habits. Steady payers who break their routine show early leaving risk.`;
                        }
                        // Generic fallback
                        return isIncrease
                          ? `Higher ${feat} links closely to customers leaving (${pct}% influence).`
                          : `Drop in ${feat} is an early sign a customer may stop using the platform (${pct}% influence).`;
                      };

                      return (
                        <motion.div key={i} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.1 }}
                          style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', maxWidth: '60%' }}>
                              {formatFeatureName(d.feature)}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                              <span style={{ fontSize: '0.73rem', color: barColor, fontWeight: 700, whiteSpace: 'nowrap' }}>
                                {isIncrease ? 'High → churn' : 'Drop → churn'}
                              </span>
                              <div style={{ textAlign: 'right', minWidth: '58px' }}>
                                <div style={{ fontSize: '0.68rem', color: '#596579', fontWeight: 700 }}>
                                  Weight
                                </div>
                                <div style={{ fontWeight: 800, color: barColor, fontSize: '1.05rem', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                                  {pct}%
                                </div>
                              </div>
                            </div>
                          </div>
                          <div style={{ height: 10, background: 'var(--bg-input)', borderRadius: 5, overflow: 'hidden', marginBottom: '0.2rem' }}>
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${barPct}%` }}
                              transition={{ delay: 0.2 + i * 0.1, duration: 0.9, ease: 'easeOut' }}
                              style={{ height: '100%', background: `linear-gradient(90deg, ${barColor}88, ${barColor})`, borderRadius: 5, boxShadow: `0 0 10px ${barColor}40` }}
                            />
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500, background: 'rgba(0,0,0,0.02)', padding: '0.5rem 0.75rem', borderRadius: '0.4rem', borderLeft: `3px solid ${barColor}`, lineHeight: 1.4 }}>
                            <span><strong>Strategic Insight:</strong> {getInsight()}</span>
                          </div>
                        </motion.div>
                      );
                    });
                  })()}
                </div>
              </Section>

              {Array.isArray(productMix?.overall) && productMix.overall.length > 0 && (
                <>
                  <Section span={12} delay={0.34}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                      <h2 style={{ margin: 0 }}><ShoppingBag size={20} style={{ color: '#f59e0b' }} aria-hidden="true" /> {domainUi.breakdownTitle}</h2>
                      <span className="version-badge" style={{ background: '#b45309' }}>{domainUi.breakdownBadge}</span>
                    </div>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
                      <strong>How to read this:</strong> {domainUi.breakdownDesc}
                    </p>
                    
                    <div className="intervention-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th scope="col" style={{ width: '40%' }}>{domainUi.entityColumn}</th>
                            <th scope="col" style={{ width: '20%' }}>{domainUi.countColumn}</th>
                            <th scope="col" style={{ width: '40%' }}>Risk Correlation</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(productMix.overall || []).map((p, i) => (
                            <tr key={i}>
                              <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.product}</td>
                              <td style={{ fontWeight: 600 }}>{p.count.toLocaleString()}</td>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <div style={{ 
                                    width: 8, height: 8, borderRadius: '50%', 
                                    background: p.risk_level === 'High' ? '#be123c' : p.risk_level === 'Low' ? '#047857' : '#596579' 
                                  }} />
                                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                    {p.risk_insight || 'Neutral behavioral footprint.'}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Section>
                </>
              )}

              <Section span={12} delay={0.34}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1.25rem' }}>
                  <ShieldCheck size={20} style={{ color: '#10b981' }} />
                  <h2 style={{ margin: 0 }}>How Trustworthy Are These Predictions?</h2>
                  <span className="version-badge" style={{ background: '#047857' }}>LIVE CHECK</span>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
                  Shows how accurately past predictions held up and whether customer habits have shifted enough to refresh the system.
                </p>

                {/* Main open 3-column layout */}
                <div className="open-split-3" style={{ padding: '0.5rem 0 0', borderBottom: 'none' }}>
                  {/* Column 1: Accuracy */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', borderTop: '2px solid #047857', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Prediction Accuracy
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                      <div style={{ width: 56, height: 56 }} role="img" aria-label={`Prediction accuracy ${formatMetricPct(s?.metrics?.roc_auc)}`}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={[{ value: s?.metrics?.roc_auc || 0 }, { value: 1 - (s?.metrics?.roc_auc || 0) }]}
                              cx="50%" cy="50%" innerRadius={19} outerRadius={26} startAngle={90} endAngle={-270}
                              dataKey="value" stroke="none">
                              <Cell fill="#059669" />
                              <Cell fill="#e2e8f0" />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
                          {formatMetricPct(s?.metrics?.roc_auc)}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600, marginTop: '0.2rem' }} title="Technical name: ROC-AUC">Overall Accuracy</div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #eef2f6', paddingTop: '0.6rem', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: '0.76rem', color: '#475569', fontWeight: 600 }} title="Cross-validation average">Consistency Check</span>
                      <span style={{ fontSize: '1rem', fontWeight: 800, color: '#4338ca', fontVariantNumeric: 'tabular-nums' }}>
                        {s?.metrics?.cv_auc_mean ? `${(s.metrics.cv_auc_mean * 100).toFixed(1)}%` : 'N/A'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', fontSize: '0.76rem' }}>
                      <span style={{ color: '#475569', fontWeight: 600 }} title="Technical name: F1-Score">Catch-Rate Balance</span>
                      <span style={{ fontWeight: 700, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{s?.metrics?.f1 ? `${(s.metrics.f1 * 100).toFixed(1)}%` : 'N/A'}</span>
                    </div>

                    <div style={{ borderTop: '1px solid #eef2f6', paddingTop: '0.6rem' }}>
                      <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 700, marginBottom: '0.45rem' }}>How Often It Was Right</div>
                      <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.55rem 0.75rem', margin: 0 }}>
                        {(() => {
                          const cm = s?.metrics?.confusion_matrix;
                          return [
                            { label: 'Caught Leavers', val: cm ? `${cm.tp_rate}%` : '—', color: '#047857' },
                            { label: 'False Alarms', val: cm ? `${cm.fp_rate}%` : '—', color: '#b45309' },
                            { label: 'Missed Leavers', val: cm ? `${cm.fn_rate}%` : '—', color: '#be123c' },
                            { label: 'Correctly Kept', val: cm ? `${cm.tn_rate}%` : '—', color: '#4338ca' }
                          ];
                        })().map((m, i) => (
                          <div key={i} style={{ borderLeft: `3px solid ${m.color}`, paddingLeft: '0.55rem' }}>
                            <dd style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: m.color, fontVariantNumeric: 'tabular-nums' }}>{m.val}</dd>
                            <dt style={{ fontSize: '0.72rem', fontWeight: 600, color: '#334155' }}>{m.label}</dt>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>

                  {/* Column 2: Data Freshness */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '2px solid #4338ca', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Is the Data Still Fresh?
                    </div>

                    <div>
                      <div style={{ fontSize: '0.74rem', color: '#596579', fontWeight: 600 }}>Current Status</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, color: s?.metrics?.drift?.status === 'STABLE' ? '#047857' : s?.metrics?.drift?.status === 'LOW DRIFT' ? '#b45309' : '#be123c' }}>
                        {s?.metrics?.drift?.status === 'STABLE' ? 'Fresh & Steady' : s?.metrics?.drift?.status === 'LOW DRIFT' ? 'Slightly Changed' : s?.metrics?.drift?.status ? 'Needs Refresh' : 'N/A'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '0.15rem' }}>
                        {s?.metrics?.drift?.drifted_count != null
                          ? `${s.metrics.drift.drifted_count} of ${s.metrics.drift.total_features} habits changed (${s.metrics.drift.drifted_pct}%)`
                          : 'Habits match past data.'
                        }
                      </div>
                    </div>

                    {s?.metrics?.drift?.severity_reason && (
                      <div style={{ borderLeft: `3px solid ${s?.metrics?.drift?.status === 'STABLE' ? '#047857' : '#b45309'}`, paddingLeft: '0.75rem' }}>
                        <p style={{ fontSize: '0.78rem', color: '#334155', margin: 0, lineHeight: 1.45 }}>
                          {s.metrics.drift.severity_reason}
                        </p>
                        {(s?.metrics?.drift?.top_drifted || []).length > 0 && (
                          <div style={{ marginTop: '0.45rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                            {s.metrics.drift.top_drifted.map((f, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>{formatFeatureName(f.feature)}</span>
                                <span style={{ color: '#be123c', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>Shift: {Math.round((f.ks_statistic || 0) * 100)}%</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Column 3: Next Steps */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '2px solid #b45309', paddingTop: '0.65rem' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a' }}>
                      Recommended Next Steps
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      {(s?.metrics?.drift?.recommended_actions || []).length > 0 ? (
                        s.metrics.drift.recommended_actions.map((action, i) => (
                          <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', color: '#334155', lineHeight: 1.4 }}>
                            <CheckCircle size={14} style={{ color: '#047857', marginTop: '0.12rem', flexShrink: 0 }} aria-hidden="true" />
                            <span>{action}</span>
                          </div>
                        ))
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem', fontSize: '0.78rem', color: '#334155', lineHeight: 1.4 }}>
                          <CheckCircle size={14} style={{ color: '#047857', marginTop: '0.12rem', flexShrink: 0 }} aria-hidden="true" />
                          <span>No refresh needed right now.</span>
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#475569', lineHeight: 1.45, borderTop: '1px solid #eef2f6', paddingTop: '0.55rem' }}>
                      <strong>Accuracy:</strong> How well past leavers were spotted (75%+ is strong).<br />
                      <strong>Data Freshness:</strong> Checks whether customer habits changed recently.
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#047857', fontWeight: 700, marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <CheckCircle size={14} aria-hidden="true" />
                      <span>Using <strong>{s?.model_info?.features_used?.length || 0}</strong> customer signals</span>
                    </div>
                  </div>
                </div>
              </Section>


            
    </>
  );
}
