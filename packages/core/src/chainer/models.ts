import { z } from 'zod';

import type { SkillManifest } from '../models/skill-manifest';
import type { RemoteSkillEntry } from '../models/remote-registry';

/** High-level task categories inferred from user text. */
export type TaskType = 'coding' | 'document' | 'data' | 'creative' | 'ops' | 'consumer' | 'mixed';

export const taskTypeSchema = z.enum([
  'coding',
  'document',
  'data',
  'creative',
  'ops',
  'consumer',
  'mixed',
]);

/** Classified user intent with required tooling capabilities. */
export interface TaskIntent {
  taskType: TaskType;
  requiredCapabilities: string[];
  suggestedSkills: string[];
  /** 0–1 heuristic confidence from keyword overlap */
  confidence: number;
}

export const taskIntentSchema = z.object({
  taskType: taskTypeSchema,
  requiredCapabilities: z.array(z.string()),
  suggestedSkills: z.array(z.string()),
  confidence: z.number().min(0).max(1),
});

/** Installed skill with normalized chaining metadata (derived from manifest). */
export interface ResolvedSkill {
  name: string;
  manifest: SkillManifest;
  capabilities: string[];
  consumes: string[];
  produces: string[];
}

export const resolvedSkillSchema = z
  .object({
    name: z.string(),
    manifest: z.record(z.unknown()),
    capabilities: z.array(z.string()),
    consumes: z.array(z.string()),
    produces: z.array(z.string()),
  })
  .passthrough();

/** One unit of work in a workflow. */
export interface WorkflowStep {
  id: string;
  order: number;
  capability: string;
  /** Matched installed skill, if any */
  skill: ResolvedSkill | null;
  /** Registry candidates when `skill` is null (up to 5) */
  candidates: RemoteSkillEntry[];
  consumes: string[];
  produces: string[];
}

export const workflowStepSchema = z.object({
  id: z.string(),
  order: z.number().int().nonnegative(),
  capability: z.string(),
  skill: resolvedSkillSchema.nullable(),
  candidates: z.array(z.record(z.unknown())).default([]),
  consumes: z.array(z.string()),
  produces: z.array(z.string()),
});

/** A required capability with no local skill match. */
export interface SkillGap {
  capability: string;
  candidates: RemoteSkillEntry[];
}

export const skillGapSchema = z.object({
  capability: z.string(),
  candidates: z.array(z.record(z.unknown())),
});

export type WorkflowTemplateId =
  | 'CODING_REVIEW'
  | 'DOCUMENT_CONVERT'
  | 'PITCH_DECK'
  | 'QUARTERLY_REPORT'
  | 'PRODUCT_LAUNCH'
  | 'TOKEN_OPTIMIZATION';

export const workflowTemplateIdSchema = z.enum([
  'CODING_REVIEW',
  'DOCUMENT_CONVERT',
  'PITCH_DECK',
  'QUARTERLY_REPORT',
  'PRODUCT_LAUNCH',
  'TOKEN_OPTIMIZATION',
]);

/** Resolved execution plan. */
export interface Workflow {
  id: string;
  intent: TaskIntent;
  steps: WorkflowStep[];
  gaps: SkillGap[];
  estimatedTimeMinutes: number;
  templateId?: WorkflowTemplateId;
}

export const workflowSchema = z.object({
  id: z.string(),
  intent: taskIntentSchema,
  steps: z.array(workflowStepSchema),
  gaps: z.array(skillGapSchema),
  estimatedTimeMinutes: z.number().nonnegative(),
  templateId: workflowTemplateIdSchema.optional(),
});

export type WorkflowEventType =
  | 'step.start'
  | 'step.complete'
  | 'step.error'
  | 'gap.found'
  | 'gap.resolved'
  | 'workflow.complete';

export type WorkflowEvent =
  | { type: 'step.start'; stepIndex: number; step: WorkflowStep; context: WorkflowContext }
  | { type: 'step.complete'; stepIndex: number; step: WorkflowStep; output: unknown }
  | { type: 'step.error'; stepIndex: number; step: WorkflowStep; error: string }
  | { type: 'gap.found'; gap: SkillGap }
  | { type: 'gap.resolved'; gap: SkillGap; selected: RemoteSkillEntry | null }
  | { type: 'workflow.complete'; success: boolean; context: WorkflowContext };

/** Accumulated state passed between steps. */
export interface WorkflowContext {
  userMessage: string;
  /** Outputs keyed by step id */
  stepOutputs: Record<string, unknown>;
  /** Last step output for convenience */
  lastOutput?: unknown;
}

export const workflowContextSchema = z.object({
  userMessage: z.string(),
  stepOutputs: z.record(z.unknown()),
  lastOutput: z.unknown().optional(),
});

export function parseTaskIntent(input: unknown): TaskIntent {
  return taskIntentSchema.parse(input) as TaskIntent;
}

export function parseWorkflow(input: unknown): Workflow {
  return workflowSchema.parse(input) as unknown as Workflow;
}

export function parseWorkflowContext(input: unknown): WorkflowContext {
  return workflowContextSchema.parse(input) as WorkflowContext;
}
