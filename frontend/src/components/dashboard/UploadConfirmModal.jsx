import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle, Play, SlidersHorizontal } from 'lucide-react';

const MAPPING_FIELDS = [
  { key: 'user_id', label: 'Customer / User ID', required: true, hint: 'Unique person or account identifier' },
  { key: 'timestamp', label: 'Activity Date', required: true, hint: 'Transaction or credit date' },
  { key: 'amount', label: 'Amount / Spend', required: true, hint: 'Payment, gross credit, or balance value' },
  { key: 'description', label: 'Merchant / Payee / Item', required: false, hint: 'Optional breakdown for risk ranking' },
  { key: 'status', label: 'Payment Status', required: false, hint: 'Optional success/failure indicator' },
];

const DOMAIN_OPTIONS = [
  { value: 'upi', label: 'UPI & Payment Logs' },
  { value: 'tax', label: 'Tax / Form 26AS Records' },
  { value: 'retail', label: 'Retail Transactional Data' },
  { value: 'bank_churn', label: 'Banking Customer Accounts' },
  { value: 'generic', label: 'Generic Customer Activity' },
];

function resolveInitialCanonicalMapping(preview) {
  const direct = preview?.canonical_mapping || preview?.dataset_profile?.canonical_mapping;
  if (direct && Object.keys(direct).length > 0) {
    return {
      user_id: direct.user_id || '',
      timestamp: direct.timestamp || '',
      amount: direct.amount || '',
      description: direct.description || '',
      status: direct.status || '',
    };
  }
  const rawMap = preview?.dataset_profile?.column_mapping || {};
  const inverted = {};
  Object.entries(rawMap).forEach(([src, target]) => {
    if (target && !inverted[target]) inverted[target] = src;
  });
  return {
    user_id: inverted.user_id || '',
    timestamp: inverted.timestamp || '',
    amount: inverted.amount || '',
    description: inverted.description || '',
    status: inverted.status || '',
  };
}

export default function UploadConfirmModal({
  isOpen,
  loading,
  preview,
  file,
  onCancel,
  onConfirm,
  analyzing
}) {
  const [domainOverride, setDomainOverride] = useState('generic');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mappingState, setMappingState] = useState({
    user_id: '',
    timestamp: '',
    amount: '',
    description: '',
    status: '',
  });

  useEffect(() => {
    if (!analyzing) {
      setElapsedSec(0);
      return;
    }
    const timer = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(timer);
  }, [analyzing]);

  useEffect(() => {
    if (!preview) return;
    setDomainOverride(preview.domain || 'generic');
    setMappingState(resolveInitialCanonicalMapping(preview));
  }, [preview]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !analyzing) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, analyzing, onCancel]);

  const profile = preview?.dataset_profile || {};
  const availableColumns = useMemo(() => {
    const cols = preview?.available_columns || profile?.preview_columns || [];
    return Array.isArray(cols) ? cols : [];
  }, [preview?.available_columns, profile?.preview_columns]);

  const isBankSummary = domainOverride === 'bank_churn';

  const validation = useMemo(() => {
    if (availableColumns.length === 0) {
      return {
        missing: preview?.missing_required || [],
        hasDuplicate: false,
      };
    }
    const missing = [];
    if (!mappingState.user_id) missing.push('Customer / User ID');
    if (!isBankSummary && !mappingState.timestamp) missing.push('Activity Date');
    if (!mappingState.amount) missing.push('Amount / Spend');

    const chosen = Object.values(mappingState).filter(Boolean);
    const hasDuplicate = new Set(chosen).size !== chosen.length;
    return { missing, hasDuplicate };
  }, [availableColumns.length, mappingState, isBankSummary, preview?.missing_required]);

  const canAnalyze = !analyzing && validation.missing.length === 0 && !validation.hasDuplicate;

  const handleFieldChange = (fieldKey, colValue) => {
    setMappingState((prev) => ({ ...prev, [fieldKey]: colValue }));
  };

  const handleConfirmClick = () => {
    onConfirm(mappingState, domainOverride);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !analyzing && onCancel()}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.25rem',
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upload-check-title"
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              width: '100%',
              maxWidth: '600px',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: '14px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 24px 50px rgba(15, 23, 42, 0.28)',
            }}
          >
            {/* Header */}
            <div style={{ padding: '0.95rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca' }}>Quick Data Check &amp; Column Alignment</div>
                <h2 id="upload-check-title" style={{ margin: '0.1rem 0 0', fontSize: '1.06rem', fontWeight: 800, color: '#0f172a' }}>
                  {file?.name || preview?.filename || 'Uploaded File'}
                </h2>
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={onCancel}
                aria-label="Cancel upload"
                style={{ background: '#e2e8f0', border: 'none', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: analyzing ? 'not-allowed' : 'pointer', color: '#0f172a' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1.1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              {loading ? (
                <div style={{ padding: '1.75rem 0', textAlign: 'center', color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>
                  Scanning columns and checking data quality...
                </div>
              ) : (
                <>
                  {/* Detection Headline */}
                  <div style={{ borderLeft: `3px solid ${validation.missing.length ? '#be123c' : '#047857'}`, paddingLeft: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                      {validation.missing.length ? (
                        <AlertTriangle size={16} color="#be123c" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={16} color="#047857" aria-hidden="true" />
                      )}
                      Detected: {preview?.domain_label || 'Customer Activity Logs'}
                    </div>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                      {Number(profile.row_count || 0).toLocaleString()} rows · {profile.column_count || availableColumns.length || 0} columns · {preview?.duplicate_ids ?? 0} duplicate IDs · {profile.clean_pct ?? 100}% clean
                    </p>
                  </div>

                  {/* Domain Override */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', paddingBottom: '0.7rem', borderBottom: '1px solid #eef2f6' }}>
                    <label htmlFor="upload-domain-select" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0f172a' }}>
                      Dataset Type
                      <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 500, color: '#596579' }}>
                        Adjusts labels and risk rules across the dashboard
                      </span>
                    </label>
                    <select
                      id="upload-domain-select"
                      value={domainOverride}
                      disabled={analyzing}
                      onChange={(e) => setDomainOverride(e.target.value)}
                      style={{
                        minWidth: '215px',
                        padding: '0.42rem 0.65rem',
                        borderRadius: '7px',
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        color: '#0f172a',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                      }}
                    >
                      {DOMAIN_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Editable Column Mapping */}
                  {availableColumns.length > 0 && (
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.2rem' }}>
                        <SlidersHorizontal size={14} color="#4338ca" aria-hidden="true" />
                        Verify &amp; Adjust Column Mapping
                      </div>
                      <p style={{ margin: '0 0 0.55rem', fontSize: '0.74rem', color: '#596579' }}>
                        Check that FinSight matched each role to the right column in your file. Change any dropdown if needed.
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                        {MAPPING_FIELDS.map((field) => {
                          const isReq = field.key === 'timestamp' ? !isBankSummary : field.required;
                          const val = mappingState[field.key] || '';
                          return (
                            <div
                              key={field.key}
                              style={{
                                display: 'grid',
                                gridTemplateColumns: '1fr 220px',
                                alignItems: 'center',
                                gap: '0.75rem',
                                padding: '0.42rem 0',
                                borderBottom: '1px solid #f1f5f9',
                              }}
                            >
                              <label htmlFor={`map-select-${field.key}`} style={{ fontSize: '0.79rem', fontWeight: 700, color: '#0f172a' }}>
                                {field.label}
                                {isReq ? (
                                  <span style={{ color: '#be123c', marginLeft: '0.2rem' }}>*</span>
                                ) : (
                                  <span style={{ color: '#596579', fontWeight: 500, marginLeft: '0.3rem', fontSize: '0.71rem' }}>(optional)</span>
                                )}
                                <span style={{ display: 'block', fontSize: '0.71rem', fontWeight: 500, color: '#596579' }}>
                                  {field.hint}
                                </span>
                              </label>
                              <select
                                id={`map-select-${field.key}`}
                                value={val}
                                disabled={analyzing}
                                onChange={(e) => handleFieldChange(field.key, e.target.value)}
                                style={{
                                  width: '100%',
                                  padding: '0.4rem 0.6rem',
                                  borderRadius: '7px',
                                  border: `1px solid ${isReq && !val ? '#be123c' : '#cbd5e1'}`,
                                  background: val ? '#f8fafc' : '#ffffff',
                                  color: '#0f172a',
                                  fontSize: '0.79rem',
                                  fontWeight: val ? 700 : 500,
                                }}
                              >
                                <option value="">{isReq ? '— Select column —' : 'None (skip this field)'}</option>
                                {availableColumns.map((col) => (
                                  <option key={col} value={col}>{col}</option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {validation.missing.length > 0 && (
                    <div role="alert" style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: 'rgba(190,18,60,0.08)', color: '#be123c', fontSize: '0.78rem', fontWeight: 600 }}>
                      Please select columns for required fields: {validation.missing.join(', ')}.
                    </div>
                  )}

                  {validation.hasDuplicate && (
                    <div role="alert" style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: 'rgba(180,83,9,0.1)', color: '#b45309', fontSize: '0.78rem', fontWeight: 600 }}>
                      Two roles currently point to the same column. Choose distinct columns before analyzing.
                    </div>
                  )}

                  {analyzing && (
                    <div
                      role="status"
                      aria-live="polite"
                      style={{
                        padding: '0.55rem 0.85rem',
                        borderRadius: '8px',
                        background: 'rgba(67, 56, 202, 0.06)',
                        border: '1px solid rgba(67, 56, 202, 0.18)',
                        color: '#312e81',
                        fontSize: '0.77rem',
                        fontWeight: 600,
                      }}
                    >
                      {elapsedSec < 6
                        ? `Preparing schema & engineering behavioral features (${elapsedSec}s)…`
                        : elapsedSec < 18
                          ? `Training & validating churn models on your columns (${elapsedSec}s)…`
                          : `Computing SHAP explainability & 6-month forecast (${elapsedSec}s)…`}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', paddingTop: '0.55rem', borderTop: '1px solid #e2e8f0' }}>
                    <button
                      type="button"
                      disabled={analyzing}
                      onClick={onCancel}
                      style={{ padding: '0.52rem 0.95rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!canAnalyze}
                      onClick={handleConfirmClick}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.52rem 1.05rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: canAnalyze ? '#4338ca' : '#cbd5e1',
                        color: canAnalyze ? '#ffffff' : '#475569',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: canAnalyze ? 'pointer' : 'not-allowed',
                      }}
                    >
                      <Play size={14} aria-hidden="true" />
                      {analyzing ? 'Analyzing Dataset…' : 'Analyze Dashboard'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
