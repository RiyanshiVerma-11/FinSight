import { useQuery, useMutation } from '@tanstack/react-query';
import axios from 'axios';

let API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
if (API_URL && !API_URL.startsWith('http')) {
  API_URL = `https://${API_URL}`;
}

export const useDatasets = () => {
  return useQuery({
    queryKey: ['datasets'],
    queryFn: async () => {
      const { data } = await axios.get(`${API_URL}/list-datasets`);
      return data.datasets || [];
    },
    staleTime: 5 * 60 * 1000,
    retry: 1
  });
};

export const useDatasetCatalog = () => {
  return useQuery({
    queryKey: ['dataset-catalog'],
    queryFn: async () => {
      const { data } = await axios.get(`${API_URL}/list-datasets`);
      return data.dataset_details || [];
    },
    staleTime: 5 * 60 * 1000,
    retry: 1
  });
};

export const usePreviewUpload = () => {
  return useMutation({
    mutationFn: async (file) => {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await axios.post(`${API_URL}/preview-upload`, fd);
      return data;
    }
  });
};

export const useDemoFallback = (enabled = true) => {
  return useQuery({
    queryKey: ['demo-fallback'],
    queryFn: async () => {
      const { data } = await axios.get('/demo-fallback.json');
      return data;
    },
    enabled,
    staleTime: Infinity,
    retry: false,
  });
};

export const useAnalytics = (datasetName, options = {}) => {
  const { data: fallbackData } = useDemoFallback(!datasetName);

  return useQuery({
    queryKey: ['analytics', datasetName],
    queryFn: async () => {
      if (datasetName) {
        const { data } = await axios.get(`${API_URL}/analyze-local?filename=${encodeURIComponent(datasetName)}`);
        return data;
      } else {
        const { data } = await axios.get(`${API_URL}/demo-data`);
        return data;
      }
    },
    placeholderData: !datasetName ? fallbackData : undefined,
    staleTime: Infinity, // Analytics data is pretty static per dataset
    retry: (failureCount) => {
      // Retry demo data fetch while Render backend wakes up
      if (!datasetName && failureCount < 4) return true;
      return false;
    },
    retryDelay: 5000,
    ...options
  });
};

export const useLlmHypotheses = (options) => {
  return useMutation({
    mutationFn: async (datasetKey) => {
      const url = datasetKey
        ? `${API_URL}/llm-hypotheses?dataset=${encodeURIComponent(datasetKey)}`
        : `${API_URL}/llm-hypotheses`;
      const { data } = await axios.get(url);
      return data;
    },
    ...options
  });
};

export const useFileUpload = (options) => {
  return useMutation({
    mutationFn: async (input) => {
      const fd = new FormData();
      if (input instanceof File) {
        fd.append('file', input);
      } else {
        fd.append('file', input.file);
        if (input.columnMapping && Object.keys(input.columnMapping).length > 0) {
          fd.append('column_mapping', JSON.stringify(input.columnMapping));
        }
        if (input.domainOverride && input.domainOverride !== 'auto') {
          fd.append('domain_override', input.domainOverride);
        }
      }
      const { data } = await axios.post(`${API_URL}/analyze`, fd, { timeout: 180000 });
      return data;
    },
    ...options
  });
};
