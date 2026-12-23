import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Table, CheckCircle2, ArrowRight, Columns } from 'lucide-react';

const MAPPING_LABELS = {
  user_id: { label: 'Customer ID', desc: 'Identifies each unique person' },
  timestamp: { label: 'Activity Date', desc: 'Used for recency & payment gaps' },
  amount: { label: 'Spend Amount', desc: 'Used for total spend & value at risk' },
  description: { label: 'Merchant / Item', desc: 'Product or payee breakdown' },
  status: { label: 'Success / Failure', desc: 'Spots failed payment friction' },
  tds_amount: { label: 'Tax Deductions (TDS & Rate)', desc: 'Used for TDS amount & effective TDS rate' },
  target_churn: { label: 'Left Flag', desc: 'Known churn label' },
  credit_score: { label: 'Credit Score', desc: 'Account financial health' },
  estimated_salary: { label: 'Estimated Income', desc: 'Income tier' },
  tenure_months: { label: 'Account Age', desc: 'Months active' },
  frequency: { label: 'Order Count', desc: 'How often they transact' },
  monetary: { label: 'Total Spend', desc: 'Cumulative value' },
  is_active: { label: 'Active Member Flag', desc: 'Account engagement indicator' },
  has_cr_card: { label: 'Credit Card Flag', desc: 'Card ownership indicator' },
  age: { label: 'Customer Age', desc: 'Demographic feature' },
  unit_price: { label: 'Unit Price', desc: 'Used to compute line-item spend' },
  quantity: { label: 'Item Quantity', desc: 'Used to compute line-item spend' },
  geography: { label: 'Region (text metadata)', desc: 'Account region metadata' },
  gender: { label: 'Gender (text metadata)', desc: 'Account demographic metadata' },
};

function resolveColumnMeaning(col) {
  const mappedInfo = col.mapped_to ? MAPPING_LABELS[col.mapped_to] : null;
  if (mappedInfo) {
    return {
      text: mappedInfo.label,
      color: '#047857',
      fontWeight: 700,
    };
  }
  if (col.mapped_to) {
    return {
      text: col.mapped_to.replace(/_/g, ' '),
      color: '#047857',
      fontWeight: 700,
    };
  }
  if (col.usage_kind === 'derived' && col.usage_label) {
    return {
      text: `Derived → ${col.usage_label}`,
      color: '#4338ca',
      fontWeight: 700,
    };
  }
  if (col.usage_kind === 'numeric_feature') {
    return {
      text: col.usage_label || 'Direct ML Feature',
      color: '#0369a1',
      fontWeight: 700,
    };
  }
  if (col.usage_kind === 'identifier' || col.usage_kind === 'metadata') {
    return {
      text: col.usage_label || 'Not modeled',
      color: '#64748b',
      fontWeight: 500,
    };
  }
  return {
    text: 'Extra attribute',
    color: '#596579',
    fontWeight: 500,
  };
}

const TYPE_STYLES = {
  Date: { bg: 'rgba(67,56,202,0.09)', color: '#4338ca' },
  Currency: { bg: 'rgba(4,120,87,0.09)', color: '#047857' },
  ID: { bg: 'rgba(180,83,9,0.1)', color: '#b45309' },
  Number: { bg: 'rgba(3,105,161,0.09)', color: '#0369a1' },
  Flag: { bg: 'rgba(109,40,217,0.09)', color: '#6d28d9' },
  Text: { bg: '#f1f5f9', color: '#475569' },
};

export default function DatasetDrawer({ isOpen, onClose, datasetLabel, data }) {
  const [activeTab, setActiveTab] = useState('preview');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const s = data?.summary || {};
  const profile = s?.dataset_profile || {};
  const mapping = profile?.column_mapping || s?.column_mapping || {};
  const mappingEntries = Object.entries(mapping);

  // Fallback preview rows from users if dataset_profile isn't attached (e.g. older backend cache)
  const fallbackUsers = (data?.users || []).slice(0, 8);
  const previewCols = profile?.preview_columns?.length
    ? profile.preview_columns
    : fallbackUsers.length
      ? ['user_id', 'segment', 'frequency', 'monetary', 'recency', 'churn_probability']
      : [];
  const previewRows = profile?.preview_rows?.length ? profile.preview_rows : fallbackUsers;

  const columnsHealth = profile?.columns_health?.length
    ? profile.columns_health
    : previewCols.map((c) => ({
        name: c,
        data_type: c.includes('monetary') ? 'Currency' : c.includes('id') ? 'ID' : 'Number',
        missing_pct: 0,
        mapped_to: null,
      }));
  const derivedColumns = columnsHealth.filter(
    (col) => col.usage_kind === 'derived' && col.usage_label
  );
  const directNumericColumns = columnsHealth.filter(
    (col) => col.usage_kind === 'numeric_feature' && col.usage_label
  );
  const signalRows = [
    ...mappingEntries.map(([rawCol, target]) => ({
      key: `mapped-${rawCol}`,
      source: rawCol,
      target: MAPPING_LABELS[target]?.label || target.replace(/_/g, ' '),
      color: '#047857',
    })),
    ...derivedColumns.map((col) => ({
      key: `derived-${col.name}`,
      source: `${col.name} (derived)`,
      target: col.usage_label,
      color: '#4338ca',
    })),
    ...directNumericColumns.map((col) => ({
      key: `numeric-${col.name}`,
      source: col.name,
      target: col.usage_label,
      color: '#0369a1',
    })),
  ];
  if (!s?.is_summary_data && signalRows.length > 0) {
    signalRows.push({
      key: 'derived-gap_days',
      source: 'gap_days (derived)',
      target: 'Days Between Payments',
      color: '#4338ca',
    });
  }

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
            background: 'rgba(15, 23, 42, 0.5)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-dataset-title"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '720px',
              height: '100vh',
              background: '#ffffff',
              boxShadow: '-12px 0 40px rgba(15, 23, 42, 0.18)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
              <div>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4338ca' }}>Inspect Dataset</div>
                <h2 id="inspect-dataset-title" style={{ margin: '0.1rem 0 0', fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>
                  {datasetLabel || 'Active Dataset'}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dataset inspector"
                style={{ background: '#e2e8f0', border: 'none', borderRadius: '8px', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#0f172a' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: '1rem 1.25rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
              {/* Auto-Mapping Block: How FinSight Read Your Data */}
              <section aria-labelledby="auto-mapping-title" style={{ borderLeft: '3px solid #4338ca', paddingLeft: '0.9rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.45rem' }}>
                  <CheckCircle2 size={15} color="#047857" aria-hidden="true" />
                  <h3 id="auto-mapping-title" style={{ margin: 0, fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>
                    How FinSight Read Your Data
                  </h3>
                </div>
                <p style={{ margin: '0 0 0.6rem', fontSize: '0.76rem', color: '#475569' }}>
                  Columns from your file were automatically matched to FinSight tracking signals:
                </p>
                {signalRows.length > 0 ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.45rem 0.9rem' }}>
                    {signalRows.map((item) => (
                      <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', padding: '0.32rem 0', borderBottom: '1px solid #eef2f6' }}>
                        <code style={{ background: '#f1f5f9', color: '#0f172a', padding: '0.12rem 0.4rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.74rem' }}>
                          {item.source}
                        </code>
                        <ArrowRight size={12} color="#596579" aria-hidden="true" />
                        <span style={{ fontWeight: 700, color: item.color }}>{item.target}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: '0.76rem', color: '#596579' }}>
                    Standard schema columns detected directly.
                  </p>
                )}
              </section>

              {/* Drawer Tabs */}
              <div role="tablist" aria-label="Dataset views" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.5rem' }}>
                {[
                  { id: 'preview', label: `Preview (${previewRows.length} rows)`, icon: Table },
                  { id: 'columns', label: `Columns & Health (${columnsHealth.length})`, icon: Columns },
                ].map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(id)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        padding: '0.42rem 0.85rem',
                        borderRadius: '7px',
                        border: active ? '1px solid #4338ca' : '1px solid transparent',
                        background: active ? 'rgba(67,56,202,0.08)' : 'transparent',
                        color: active ? '#4338ca' : '#475569',
                        fontWeight: 700,
                        fontSize: '0.8rem',
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={14} aria-hidden="true" /> {label}
                    </button>
                  );
                })}
              </div>

              {/* Tab 1: Preview */}
              {activeTab === 'preview' && (
                <div role="tabpanel" aria-label="Dataset preview rows" style={{ overflowX: 'auto' }}>
                  {previewRows.length === 0 ? (
                    <p style={{ color: '#596579', fontSize: '0.82rem' }}>No sample rows available.</p>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                          {previewCols.map((col) => (
                            <th key={col} scope="col" style={{ padding: '0.48rem 0.55rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((row, idx) => (
                          <tr key={idx} className="open-table-row" style={{ borderBottom: '1px solid #eef2f6' }}>
                            {previewCols.map((col) => (
                              <td key={col} style={{ padding: '0.45rem 0.55rem', color: '#0f172a', whiteSpace: 'nowrap', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums' }} title={String(row[col] ?? '')}>
                                {row[col] !== '' && row[col] !== undefined && row[col] !== null ? String(row[col]) : '—'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Tab 2: Columns & Health */}
              {activeTab === 'columns' && (
                <div role="tabpanel" aria-label="Columns and data health" style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                        <th scope="col" style={{ padding: '0.5rem 0.5rem', fontWeight: 700 }}>Column</th>
                        <th scope="col" style={{ padding: '0.5rem 0.5rem', fontWeight: 700 }}>Type</th>
                        <th scope="col" style={{ padding: '0.5rem 0.5rem', fontWeight: 700 }}>Mapped Meaning</th>
                        <th scope="col" style={{ padding: '0.5rem 0.5rem', fontWeight: 700, textAlign: 'right' }}>Missing</th>
                      </tr>
                    </thead>
                    <tbody>
                      {columnsHealth.map((col) => {
                        const typeStyle = TYPE_STYLES[col.data_type] || TYPE_STYLES.Text;
                        const meaning = resolveColumnMeaning(col);
                        const hasMissing = col.missing_pct > 0;
                        return (
                          <tr key={col.name} style={{ borderBottom: '1px solid #eef2f6' }}>
                            <td style={{ padding: '0.52rem 0.5rem', fontWeight: 700, color: '#0f172a' }}>{col.name}</td>
                            <td style={{ padding: '0.52rem 0.5rem' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.14rem 0.48rem', borderRadius: '999px', background: typeStyle.bg, color: typeStyle.color }}>
                                {col.data_type}
                              </span>
                            </td>
                            <td style={{ padding: '0.52rem 0.5rem', color: meaning.color, fontWeight: meaning.fontWeight }}>
                              {meaning.text}
                            </td>
                            <td style={{ padding: '0.52rem 0.5rem', textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: hasMissing ? '#b45309' : '#047857' }}>
                              {col.missing_pct}%
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
