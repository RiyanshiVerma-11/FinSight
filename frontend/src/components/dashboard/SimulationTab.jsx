import { Section } from '../ui/DashboardComponents';
import WhatIfSandbox from './WhatIfSandbox';
import InterventionEngine from './InterventionEngine';
import ActionRecommendations from './ActionRecommendations';

export default function SimulationTab({
  s,
  users = [],
  segChurn,
  datasetKey,
  setGlobalSimResult,
  fetchLlmHypotheses,
  llmLoading,
  llmHypotheses,
  onViewAccounts,
}) {
  return (
    <>
      <div style={{ gridColumn: 'span 12' }}>
        <Section span={12} delay={0} className="tour-hypotheses" initial={false}>
          <ActionRecommendations
            s={s}
            users={users}
            segChurn={segChurn}
            llmHypotheses={llmHypotheses}
            llmLoading={llmLoading}
            onGenerateAi={fetchLlmHypotheses}
            onViewAccounts={onViewAccounts}
          />
        </Section>
      </div>

      <div style={{ gridColumn: 'span 12' }}>
        <Section span={12} delay={0} className="tour-whatif" initial={false}>
          <WhatIfSandbox
            segments={s?.segments}
            segChurn={segChurn}
            domain={s?.domain}
            topDrivers={s?.top_drivers}
            s={s}
            datasetKey={datasetKey || s?.dataset_key}
            onSimulationResult={setGlobalSimResult}
            hypotheses={llmHypotheses?.hypotheses || s?.hypotheses}
          />
        </Section>
      </div>

      {/* ── Intervention Engine ── */}
      <div style={{ gridColumn: 'span 12' }}>
        <Section span={12} delay={0} initial={false}>
          <InterventionEngine
            segments={s?.segments}
            segChurn={segChurn}
            metrics={s?.metrics}
            domain={s?.domain}
            datasetKey={datasetKey || s?.dataset_key}
          />
        </Section>
      </div>
    </>
  );
}
