import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import InterventionEngine from '../src/components/dashboard/InterventionEngine.jsx';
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
});
