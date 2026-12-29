import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import InterventionEngine from '../src/components/dashboard/InterventionEngine.jsx';
import ActiveExperiments from '../src/components/dashboard/ActiveExperiments.jsx';
import LiveTicker from '../src/components/dashboard/LiveTicker.jsx';
import axios from 'axios';

vi.mock('axios');

const MOCK_SEGMENTS = {
  'At Risk': 820,
  'Loyal': 1240,
  'Champions': 650,
  'Promising': 430,
  'Hibernating': 280,
};

const MOCK_SEG_CHURN = [
  { segment: 'At Risk', avg_churn: 0.72 },
  { segment: 'Loyal', avg_churn: 0.18 },
  { segment: 'Champions', avg_churn: 0.08 },
  { segment: 'Promising', avg_churn: 0.35 },
  { segment: 'Hibernating', avg_churn: 0.58 },
];

describe('InterventionEngine', () => {
  beforeEach(() => {
    vi.mocked(axios.get).mockResolvedValue({ data: { interventions: [], source: 'rule_based' } });
  });

  it('renders the section heading', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    expect(await screen.findByText(/Cost & Return Planner/i)).toBeInTheDocument();
  });

  it('renders Auto-Calculated badge', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    expect(await screen.findByText(/Auto-Calculated/i)).toBeInTheDocument();
  });

  it('renders plain-English table headers', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    expect(await screen.findByText(/Customer Group/i)).toBeInTheDocument();
    expect(screen.getByText(/^Users$/i)).toBeInTheDocument();
    expect(screen.getByText(/Money at Risk/i)).toBeInTheDocument();
    expect(screen.getByText(/What to Do/i)).toBeInTheDocument();
    expect(screen.getByText(/Expected Return/i)).toBeInTheDocument();
  });

  it('renders a row for each segment', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    await screen.findByText(/Cost & Return Planner/i);
    Object.keys(MOCK_SEGMENTS).forEach((seg) => {
      expect(screen.getAllByText(new RegExp(seg, 'i'))[0]).toBeInTheDocument();
    });
  });

  it('shows user counts for each segment', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    expect(await screen.findByText('820')).toBeInTheDocument();
    expect(screen.getByText('1,240')).toBeInTheDocument();
  });

  it('shows urgent warning text for high-risk segment', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    const urgents = await screen.findAllByText(/Urgent: 72\.0% may leave/i);
    expect(urgents.length).toBeGreaterThan(0);
  });

  it('shows Worth Acting or Keep Costs Low badge', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    const badges = await screen.findAllByText(/Worth Acting|Keep Costs Low/i);
    expect(badges.length).toBeGreaterThan(0);
  });

  it('shows action text based on leaving risk', async () => {
    render(<InterventionEngine segments={MOCK_SEGMENTS} segChurn={MOCK_SEG_CHURN} />);
    const matches = await screen.findAllByText(/Urgent: 72\.0% may leave|Watch:/i);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders with empty segments without crashing', async () => {
    render(<InterventionEngine segments={{}} segChurn={[]} />);
    expect(await screen.findByText(/Cost & Return Planner/i)).toBeInTheDocument();
  });

  it('renders unknown segment using default action', async () => {
    render(
      <InterventionEngine
        segments={{ UnknownSegmentXYZ: 100 }}
        segChurn={[{ segment: 'UnknownSegmentXYZ', avg_churn: 0.5 }]}
      />
    );
    const elements = await screen.findAllByText(/UnknownSegmentXYZ/i);
    expect(elements.length).toBeGreaterThan(0);
  });

  it('uses segment total_revenue_at_risk and toggles Approve All Actions button', async () => {
    render(
      <InterventionEngine
        segments={{ 'At Risk': 10 }}
        segChurn={[{ segment: 'At Risk', avg_churn: 0.5, total_revenue_at_risk: 45000, est_ltv: 99999 }]}
      />
    );
    expect(await screen.findByText(/At risk: ₹45,000/i)).toBeInTheDocument();
    const approveBtn = screen.getByRole('button', { name: /Approve All Actions/i });
    fireEvent.click(approveBtn);
    expect(screen.getByRole('button', { name: /Approved \(1 Groups\)/i })).toBeInTheDocument();
  });

  it('connects LiveTicker WebSocket with query token parameter', () => {
    const sockets = [];
    const OriginalWebSocket = globalThis.WebSocket;
    globalThis.WebSocket = class MockWebSocket {
      constructor(url) {
        sockets.push(url);
        this.url = url;
      }
      close() {}
    };

    try {
      render(<LiveTicker />);
      fireEvent.click(screen.getByRole('button', { name: /Start Stream/i }));
      expect(sockets.length).toBe(1);
      expect(sockets[0]).toContain('/stream?token=');
    } finally {
      globalThis.WebSocket = OriginalWebSocket;
    }
  });

  it('does not label 13%-16% risk segments as Stable in Cost & Return Planner fallback', async () => {
    render(
      <InterventionEngine
        segments={{ 'Hibernating': 138, 'Champions': 114 }}
        segChurn={[
          { segment: 'Hibernating', avg_churn: 0.16, est_ltv: 2000, intervention_cost: 150 },
          { segment: 'Champions', avg_churn: 0.01, est_ltv: 5000, intervention_cost: 150 },
        ]}
      />
    );
    expect(await screen.findByText(/Elevated \(16\.0%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Stable \(1\.0%\)/i)).toBeInTheDocument();
  });

  it('promotes Proposed experiments to Running on Deploy New Experiment click', () => {
    render(
      <ActiveExperiments
        hypotheses={[
          { title: 'Exp One', driver: 'Recency', hypothesis: 'Test 1', expected_lift_pct: 5 },
          { title: 'Exp Two', driver: 'Frequency', hypothesis: 'Test 2', expected_lift_pct: 4 },
        ]}
        metrics={{ total_users: 800, total_high_risk_users: 100 }}
      />
    );
    expect(screen.getByText(/Proposed/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Deploy New Experiment/i }));
    expect(screen.queryByText(/^Proposed$/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/^Running$/i)).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent(/Exp Two/i);
  });

  it('computes A/B Test revenue protection from real dataset RAR instead of hardcoded ₹1,200 LTV', () => {
    render(
      <ActiveExperiments
        hypotheses={[{ title: 'High Impact Tax Test', driver: 'Recency', hypothesis: 'Saves 10.0%', expected_lift_pct: 10 }]}
        summary={{ total_users: 500, domain: 'tax', revenue_at_risk: { total: 50000000 }, metrics: { total_high_risk_users: 100 } }}
        users={Array.from({ length: 100 }, (_, i) => ({ user_id: `T${i}`, churn_probability: 0.6, revenue_at_risk: 500000 }))}
        metrics={{ total_high_risk_users: 100 }}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /View Analytics/i }));
    // 20 users * 10% lift * ₹5,00,000 RAR = ₹10.00L (over 365 days), not clamped ₹0.1L
    expect(screen.getByText('+₹10.00L')).toBeInTheDocument();
    expect(screen.getByText(/Over 365 Days/i)).toBeInTheDocument();
  });
});
