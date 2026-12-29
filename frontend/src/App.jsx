import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useDatasets, useDatasetCatalog, useAnalytics,
  useFileUpload, usePreviewUpload, useLlmHypotheses
} from './hooks/useFinSightQueries';
import DashboardLayout from './components/layout/DashboardLayout';
import LandingPage from './components/layout/LandingPage';
import UploadConfirmModal from './components/dashboard/UploadConfirmModal';

function guessClientCanonicalMapping(headers) {
  const pick = (patterns, used) => {
    for (const pat of patterns) {
      const match = headers.find((h) => !used.has(h) && pat.test(h.toLowerCase()));
      if (match) {
        used.add(match);
        return match;
      }
    }
    return '';
  };
  const used = new Set();
  return {
    user_id: pick([/^user_?id$/, /payer.*id|customer.*id|client.*id/, /^pan$/, /user|cust|uid|vpa|account|member/], used),
    timestamp: pick([/^ts$/, /date_of_credit|txn_?date|invoice_?date/, /date|time|created/], used),
    amount: pick([/amount_?inr|gross_?amount/, /^amount$|^total$|^price$/, /spend|balance|revenue|salary|value/], used),
    description: pick([/payee_?name|deductor_?name/, /description|product|merchant|category|income_?head|item|remarks/], used),
    status: pick([/^status$|^result$/, /response_?code|txn_?status/], used),
  };
}

async function buildClientCsvFallback(file) {
  try {
    const text = await file.slice(0, 200000).text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const headers = (lines[0] || '').split(',').map((h) => h.trim().replace(/^"|"$/g, '')).filter(Boolean);
    const approxRows = Math.max(0, lines.length - 1);
    const lowerCols = headers.map((h) => h.toLowerCase());
    let domain = 'generic';
    let domainLabel = 'Customer Activity Logs';
    if (lowerCols.some((c) => c.includes('upi') || c.includes('vpa') || c.includes('rrn'))) {
      domain = 'upi';
      domainLabel = 'UPI & Payment Logs';
    } else if (lowerCols.some((c) => c.includes('pan') || c.includes('tds') || c.includes('deductor'))) {
      domain = 'tax';
      domainLabel = 'Tax / Form 26AS Records';
    } else if (lowerCols.some((c) => c.includes('invoice') || c.includes('stock'))) {
      domain = 'retail';
      domainLabel = 'Retail Transactional Data';
    } else if (lowerCols.some((c) => c.includes('exited') || c.includes('creditscore') || c.includes('estimatedsalary'))) {
      domain = 'bank_churn';
      domainLabel = 'Banking Customer Accounts';
    }
    const canonical = guessClientCanonicalMapping(headers);
    const columnMapping = {};
    Object.entries(canonical).forEach(([target, src]) => {
      if (src) columnMapping[src] = target;
    });
    return {
      filename: file.name,
      domain,
      domain_label: domainLabel,
      missing_required: [],
      duplicate_ids: 0,
      available_columns: headers,
      canonical_mapping: canonical,
      dataset_profile: {
        row_count: approxRows,
        column_count: headers.length,
        clean_pct: 100,
        preview_columns: headers,
        column_mapping: columnMapping,
        canonical_mapping: canonical,
      },
    };
  } catch {
    return {
      filename: file.name,
      domain: 'generic',
      domain_label: 'Customer Activity Logs',
      missing_required: [],
      duplicate_ids: 0,
      available_columns: [],
      canonical_mapping: {},
      dataset_profile: { row_count: 0, column_count: 0, clean_pct: 100, preview_columns: [], column_mapping: {} },
    };
  }
}

function App() {
  const [view, setView] = useState("landing");
  const [selectedDataset, setSelectedDataset] = useState("");
  const [uploadedData, setUploadedData] = useState(null);
  const [pendingUpload, setPendingUpload] = useState({ file: null, preview: null, loading: false });
  const queryClient = useQueryClient();

  const { data: datasets = [] } = useDatasets();
  const { data: datasetDetails = [] } = useDatasetCatalog();

  const {
    data: analyticsData,
    isLoading: isAnalyticsLoading,
    isPlaceholderData,
    error: analyticsError,
  } = useAnalytics(selectedDataset, {
    enabled: !uploadedData
  });

  const { mutateAsync: uploadFileMutation, isPending: uploading } = useFileUpload();
  const { mutateAsync: previewUploadMutation } = usePreviewUpload();
  const { mutateAsync: fetchLlmHypothesesMutation, data: llmHypotheses, isPending: llmLoading } = useLlmHypotheses();

  const data = uploadedData || analyticsData;
  const loading = isAnalyticsLoading && !data && !uploadedData;
  const isSyncingLive = Boolean(isPlaceholderData && !uploadedData);
  const error = !data && analyticsError ? (analyticsError.response?.data?.detail || "The analytics engine is taking longer than usual to warm up. Please wait a moment and try clicking 'Demo Data' again.") : null;

  const handleDatasetChange = (f) => {
    if (f !== undefined) {
      setSelectedDataset(f);
      setUploadedData(null);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPendingUpload({ file, preview: null, loading: true });
    try {
      const preview = await previewUploadMutation(file);
      setPendingUpload({ file, preview, loading: false });
    } catch {
      const fallback = file.name.toLowerCase().endsWith('.csv')
        ? await buildClientCsvFallback(file)
        : {
            filename: file.name,
            domain_label: 'Spreadsheet Dataset',
            missing_required: [],
            duplicate_ids: 0,
            dataset_profile: { row_count: 0, column_count: 0, clean_pct: 100, column_mapping: {} },
          };
      setPendingUpload({ file, preview: fallback, loading: false });
    }
  };

  const handleConfirmUpload = async (columnMapping, domainOverride) => {
    const file = pendingUpload.file;
    if (!file) return;
    try {
      const responseData = await uploadFileMutation({ file, columnMapping, domainOverride });
      setUploadedData(responseData);
      setSelectedDataset("");
      setPendingUpload({ file: null, preview: null, loading: false });
      setView("dashboard");
    } catch (err) {
      setPendingUpload({ file: null, preview: null, loading: false });
      const msg =
        err.response?.data?.detail ||
        (err.code === 'ECONNABORTED'
          ? 'Upload analysis timed out on the server. Please retry — cached files load much faster.'
          : err.message || 'Error processing file.');
      alert(msg);
    }
  };

  const fetchDemoData = () => {
    setSelectedDataset("");
    setUploadedData(null);
    queryClient.invalidateQueries({ queryKey: ['analytics', ''] });
    setView("dashboard");
  };

  if (view === "landing") {
    return <LandingPage onLaunchDashboard={() => setView("dashboard")} />;
  }

  return (
    <>
      <DashboardLayout
        data={data}
        loading={loading}
        error={error}
        isSyncingLive={isSyncingLive}
        isUploaded={Boolean(uploadedData)}
        datasets={datasets}
        datasetDetails={datasetDetails}
        selectedDataset={selectedDataset}
        onDatasetChange={handleDatasetChange}
        onFileUpload={handleFileUpload}
        uploading={uploading}
        fetchDemoData={fetchDemoData}
        llmHypotheses={llmHypotheses}
        fetchLlmHypothesesMutation={fetchLlmHypothesesMutation}
        llmLoading={llmLoading}
        onShowLanding={() => setView("landing")}
      />
      <UploadConfirmModal
        isOpen={Boolean(pendingUpload.file)}
        loading={pendingUpload.loading}
        preview={pendingUpload.preview}
        file={pendingUpload.file}
        analyzing={uploading}
        onCancel={() => setPendingUpload({ file: null, preview: null, loading: false })}
        onConfirm={handleConfirmUpload}
      />
    </>
  );
}

export default App;
