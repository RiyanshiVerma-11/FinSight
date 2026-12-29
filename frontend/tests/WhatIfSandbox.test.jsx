/**
 * WhatIfPanel.test.jsx
 *
 * Tests the What-If Simulation Engine panel.
 * Covers: mode toggle, campaign card rendering + selection,
 * segment selector, run button state, and impact summary display.
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import WhatIfPanel from '../src/components/dashboard/WhatIfSandbox.jsx';

vi.mock('axios');
vi.mock('canvas-confetti', () => ({
  __esModule: true,
  default: vi.fn(),
}));



const MOCK_SEGMENTS = {
  'At Risk': 820,
  'Loyal': 1240,
};

const MOCK_RESULT = {
  original_churn: 0.72,
  simulated_churn: 0.54,
  churn_reduction_pct: -18.0,
  users_affected: 312,
  revenue_saved: 840000,
  revenue_protected: 840000,
  feature_importance: 0.24,
  recommendation: 'Increasing frequency by 20% could reduce churn significantly.',
};

describe('WhatIfPanel', () => {
  beforeEach(() => {
    vi.mocked(axios.post).mockResolvedValue({ data: MOCK_RESULT });
  });

  // ── Rendering ───────────────────────────────────────────────────────────
  it('renders the panel heading', () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    expect(screen.getByText(/Test What Happens/i)).toBeInTheDocument();
  });

  it('renders Manual and Campaigns mode buttons', () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    expect(screen.getByText(/Manual/i)).toBeInTheDocument();
    expect(screen.getByText(/Campaigns/i)).toBeInTheDocument();
  });

  it('renders segment selector', () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    expect(screen.getByText(/Customer Group/i)).toBeInTheDocument();
    // Use regex to find text that might be broken across nodes like "The Fading Star (At Risk)"
    expect(screen.getAllByText(/At Risk/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Loyal/i)[0]).toBeInTheDocument();
  });

  // ── Manual mode ─────────────────────────────────────────────────────────
  it('shows feature selector in Manual mode', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    expect(screen.getByText(/What to Change/i)).toBeInTheDocument();
  });

  it('shows delta slider in Manual mode', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    expect(screen.getByRole('slider')).toBeInTheDocument();
  });

  it('Run Simulation button disabled when no segment selected', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    const btn = screen.getByRole('button', { name: /See Result/i });
    expect(btn).toBeDisabled();
  });

  // ── Campaign mode ────────────────────────────────────────────────────────
  it('switches to Campaign mode on click', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    const campaignBtn = screen.getByRole('button', { name: /Campaigns/i });
    await userEvent.click(campaignBtn);
    expect(screen.getByText(/₹200 Cashback/i)).toBeInTheDocument();
  });

  it('renders all 5 campaign cards in Campaign mode', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Campaigns/i }));
    expect(screen.getByText(/₹200 Cashback/i)).toBeInTheDocument();
    expect(screen.getByText(/Push & SMS/i)).toBeInTheDocument();
    expect(screen.getByText(/Plan Upgrade/i)).toBeInTheDocument();
    expect(screen.getByText(/Loyalty Program/i)).toBeInTheDocument();
    expect(screen.getByText(/VIP Concierge/i)).toBeInTheDocument();
  });

  it('selecting a campaign card activates it', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Campaigns/i }));
    const cashbackCard = screen.getByText(/₹200 Cashback/i).closest('button');
    await userEvent.click(cashbackCard);
    expect(cashbackCard).toHaveClass('campaign-card--active');
  });

  // ── Simulation result ───────────────────────────────────────────────────
  it('displays impact hero card after successful simulation', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));

    // Select segment - use more specific selector
    const select = screen.getAllByRole('combobox')[0];
    await userEvent.selectOptions(select, 'At Risk');

    // Click Run
    const runBtn = screen.getByRole('button', { name: /See Result/i });
    await userEvent.click(runBtn);

    await waitFor(() => {
      expect(screen.getByText(/Estimated Money Saved/i)).toBeInTheDocument();
    });
  });

  it('shows What We Recommend section after simulation', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    const select = screen.getAllByRole('combobox')[0];
    await userEvent.selectOptions(select, 'At Risk');
    await userEvent.click(screen.getByRole('button', { name: /See Result/i }));

    await waitFor(() => {
      expect(screen.getByText(/What We Recommend/i)).toBeInTheDocument();
    });
  });

  it('shows recommendation text after simulation', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    const select = screen.getAllByRole('combobox')[0];
    await userEvent.selectOptions(select, 'At Risk');
    await userEvent.click(screen.getByRole('button', { name: /See Result/i }));

    await waitFor(() => {
      expect(screen.getByText(/Increasing frequency by 20% could reduce churn significantly/i)).toBeInTheDocument();
    });
  });

  // ── API call ─────────────────────────────────────────────────────────────
  it('calls axios.post /whatif with correct payload', async () => {
    render(<WhatIfPanel segments={MOCK_SEGMENTS} />);
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    const select = screen.getAllByRole('combobox')[0];
    await userEvent.selectOptions(select, 'At Risk');
    await userEvent.click(screen.getByRole('button', { name: /See Result/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/whatif'),
        expect.objectContaining({ segment: 'At Risk' })
      );
    });
  });

  // ── Anomaly regression fixes ─────────────────────────────────────────────
  it('maps humanized top_drivers using raw_feature, sends consistent ltv_saved to explain-roi, and renders loss & errors cleanly', async () => {
    vi.mocked(axios.post).mockImplementation((url) => {
      if (url.includes('/whatif')) {
        return Promise.resolve({
          data: {
            original_churn: 0.25,
            simulated_churn: 0.35,
            churn_reduction_pct: -40.0,
            absolute_reduction: -10.0,
            users_affected: 100,
            revenue_saved: 0,
            revenue_protected: 0,
            revenue_loss: 52500,
            ltv_saved: 0,
            ltv_loss: 120000,
            feature_importance: 0.32,
            recommendation: 'This intervention may increase churn.',
          },
        });
      }
      if (url.includes('/explain-roi')) {
        return Promise.resolve({ data: { explanation: 'Not profitable.' } });
      }
      return Promise.reject(new Error('Unexpected request'));
    });

    render(
      <WhatIfPanel
        segments={MOCK_SEGMENTS}
        domain="upi"
        segChurn={[{ segment: 'At Risk', avg_churn: 0.25, est_ltv: 99999, avg_monetary: 5000, intervention_cost: 150 }]}
        topDrivers={[{ feature: 'UPI Transaction Count', raw_feature: 'frequency', importance: 0.32 }]}
      />
    );

    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    const selects = screen.getAllByRole('combobox');
    // Feature option value must remain canonical 'frequency', not 'upi transaction count'
    expect(selects[1].value).toBe('frequency');

    await userEvent.selectOptions(selects[0], 'At Risk');
    await userEvent.click(screen.getByRole('button', { name: /See Result/i }));

    await waitFor(() => {
      expect(screen.getByText(/Potential Revenue Loss/i)).toBeInTheDocument();
      expect(screen.getByText('₹52,500')).toBeInTheDocument();
      expect(screen.getByText('-₹1,20,000')).toBeInTheDocument();
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/explain-roi'),
        expect.objectContaining({ ltv_gained: -120000, is_profitable: false })
      );
    });

    // Error state surfaced visibly instead of silent failure
    vi.mocked(axios.post).mockRejectedValueOnce({ response: { data: { detail: 'Backend simulation error' } } });
    await userEvent.click(screen.getByRole('button', { name: /See Result/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Backend simulation error');

    // Switching back to Manual clears stale result so mismatched campaign cost/AI text never co-exist
    await userEvent.click(screen.getByRole('button', { name: /AI Strategic Presets/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clears stale preset results when switching to Manual mode', async () => {
    render(
      <WhatIfPanel
        segments={{ ...MOCK_SEGMENTS, 'About to Sleep': 56 }}
        domain="upi"
        segChurn={[{ segment: 'At Risk', avg_churn: 0.25, est_ltv: 99999, avg_monetary: 5000, intervention_cost: 378 }]}
      />
    );
    await userEvent.click(screen.getByText(/Direct ₹100 Cashback Nudge/i).closest('button'));
    await waitFor(() => {
      expect(screen.getByText(/Retention ROI \(CAC vs LTV\)/i)).toBeInTheDocument();
    });
    await userEvent.click(screen.getByRole('button', { name: /Manual/i }));
    expect(screen.queryByText(/Retention ROI \(CAC vs LTV\)/i)).not.toBeInTheDocument();
  });

  it('places selected preset checkmark inline without overlapping badge and ignores stale async explain-roi responses', async () => {
    let resolveSlowExplain;
    const slowExplainPromise = new Promise((resolve) => {
      resolveSlowExplain = resolve;
    });

    vi.mocked(axios.post).mockImplementation((url, payload) => {
      if (url.includes('/whatif')) {
        const isFirst = payload.delta_pct === 20;
        return Promise.resolve({
          data: {
            original_churn: 0.25,
            simulated_churn: isFirst ? 0.22 : 0.20,
            churn_reduction_pct: isFirst ? -12 : -20,
            users_affected: 100,
            revenue_saved: isFirst ? 12345 : 25000,
            revenue_protected: isFirst ? 12345 : 25000,
            ltv_saved: isFirst ? 40000 : 90000,
            feature_importance: 0.25,
            recommendation: isFirst ? 'Slow sim' : 'Fast sim',
          },
        });
      }
      if (url.includes('/explain-roi')) {
        if (payload.ltv_gained === 40000) {
          return slowExplainPromise;
        }
        return Promise.resolve({ data: { explanation: 'Fresh explanation for latest slider state.' } });
      }
      return Promise.reject(new Error('Unexpected call'));
    });

    render(
      <WhatIfPanel
        segments={{ ...MOCK_SEGMENTS, 'About to Sleep': 56 }}
        domain="upi"
        segChurn={[{ segment: 'At Risk', avg_churn: 0.25, est_ltv: 5000, avg_monetary: 5000, intervention_cost: 150 }]}
      />
    );

    const cashbackBtn = screen.getByText(/Direct ₹100 Cashback Nudge/i).closest('button');
    await userEvent.click(cashbackBtn);

    await waitFor(() => {
      const check = screen.getByLabelText('Selected preset');
      expect(check).toBeInTheDocument();
      expect(check.style.position).toBe('static');
      expect(screen.getByText('₹12,345')).toBeInTheDocument();
    });

    // Launch a second preset before the slow first /explain-roi settles
    const idleBtn = screen.getByText(/Early Idle-Gap Recovery/i).closest('button');
    await userEvent.click(idleBtn);

    await waitFor(() => {
      expect(screen.getByText('Fresh explanation for latest slider state.')).toBeInTheDocument();
      expect(screen.getByText('₹25,000')).toBeInTheDocument();
    });

    // Even after the earlier slow /explain-roi resolves, stale copy must NOT overwrite the newer explanation
    resolveSlowExplain({ data: { explanation: 'Stale explanation from previous request.' } });
    await waitFor(() => {
      expect(screen.getByText('Fresh explanation for latest slider state.')).toBeInTheDocument();
      expect(screen.queryByText('Stale explanation from previous request.')).not.toBeInTheDocument();
    });
  });
});
