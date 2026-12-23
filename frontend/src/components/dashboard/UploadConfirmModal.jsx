import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle, ArrowRight, Play } from 'lucide-react';

const MAPPING_NAMES = {
  user_id: 'Customer ID',
  timestamp: 'Activity Date',
  amount: 'Spend Amount',
  description: 'Merchant / Item',
  status: 'Payment Status',
};

export default function UploadConfirmModal({
  isOpen,
  loading,
  preview,
  file,
  onCancel,
  onConfirm,
  analyzing
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !analyzing) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, analyzing, onCancel]);

  const profile = preview?.dataset_profile || {};
  const mapping = profile?.column_mapping || {};
  const mappingEntries = Object.entries(mapping);
  const missingReq = preview?.missing_required || [];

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
            padding: '1.5rem',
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
              maxWidth: '540px',
              borderRadius: '14px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 24px 50px rgba(15, 23, 42, 0.28)',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca' }}>Quick Data Check</div>
                <h2 id="upload-check-title" style={{ margin: '0.1rem 0 0', fontSize: '1.08rem', fontWeight: 800, color: '#0f172a' }}>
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
            <div style={{ padding: '1.15rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
              {loading ? (
                <div style={{ padding: '1.5rem 0', textAlign: 'center', color: '#475569', fontSize: '0.88rem', fontWeight: 600 }}>
                  Scanning columns and checking data quality...
                </div>
              ) : (
                <>
                  {/* Detection Headline */}
                  <div style={{ borderLeft: `3px solid ${missingReq.length ? '#be123c' : '#047857'}`, paddingLeft: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.92rem', fontWeight: 800, color: '#0f172a' }}>
                      {missingReq.length ? (
                        <AlertTriangle size={16} color="#be123c" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 size={16} color="#047857" aria-hidden="true" />
                      )}
                      Detected: {preview?.domain_label || 'Customer Activity Logs'}
                    </div>
                    <p style={{ margin: '0.25rem 0 0', fontSize: '0.8rem', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                      {Number(profile.row_count || 0).toLocaleString()} rows · {profile.column_count || 0} columns · {preview?.duplicate_ids ?? 0} duplicate IDs · {profile.clean_pct ?? 100}% clean
                    </p>
                  </div>

                  {missingReq.length > 0 && (
                    <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'rgba(190,18,60,0.08)', color: '#be123c', fontSize: '0.78rem', fontWeight: 600 }}>
                      Could not auto-detect: {missingReq.join(', ')}. Ensure your file has Customer ID, Date, and Amount columns.
                    </div>
                  )}

                  {/* Auto-Mapping Summary */}
                  {mappingEntries.length > 0 && (
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.45rem' }}>
                        How FinSight matched your columns
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        {mappingEntries.map(([src, target]) => (
                          <span key={src} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '0.24rem 0.52rem' }}>
                            <strong style={{ color: '#0f172a' }}>{src}</strong>
                            <ArrowRight size={11} color="#596579" aria-hidden="true" />
                            <span style={{ color: '#047857', fontWeight: 700 }}>{MAPPING_NAMES[target] || target}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', paddingTop: '0.5rem', borderTop: '1px solid #e2e8f0' }}>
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
                      disabled={analyzing || missingReq.length > 0}
                      onClick={onConfirm}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.52rem 1.05rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: missingReq.length > 0 ? '#cbd5e1' : '#4338ca',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: analyzing || missingReq.length > 0 ? 'not-allowed' : 'pointer',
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
