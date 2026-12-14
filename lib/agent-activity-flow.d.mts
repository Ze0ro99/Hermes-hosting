export type AgentActivityRunInput = {
  id?: unknown;
  agent_id?: unknown;
  run_status?: unknown;
  execution_mode?: unknown;
  created_at?: unknown;
  result?: {
    riskScore?: unknown;
    findings?: unknown;
    summary?: unknown;
  } | null;
};

export type AgentActivityAgentInput = {
  id?: unknown;
  name?: unknown;
};

export type AgentActivityFlowItem = {
  id: string;
  agentName: string;
  runStatus: string;
  executionMode: string;
  createdAt: string;
  timestamp: number;
  findingsCount: number;
  riskScore: number | null;
  summary: string;
};

export function normalizeAgentActivityRuns(
  runs: AgentActivityRunInput[] | null | undefined,
  agents: AgentActivityAgentInput[] | null | undefined,
  limit?: number,
): AgentActivityFlowItem[];
