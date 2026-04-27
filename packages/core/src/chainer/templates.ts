import type { WorkflowTemplateId } from './models';

/**
 * Pre-built capability sequences for common multi-skill workflows.
 * Names align with discoverable/registry skill slugs where possible.
 */
export const WORKFLOW_TEMPLATE_CAPABILITIES: Record<WorkflowTemplateId, readonly string[]> = {
  CODING_REVIEW: ['code-graph', 'pr-risk-scorer', 'caveman'],
  DOCUMENT_CONVERT: ['file-reading', 'format-convert'],
  PITCH_DECK: ['pdf-reading', 'doc-coauthoring', 'pptx-write'],
  QUARTERLY_REPORT: ['file-reading', 'xlsx-write', 'docx-write', 'pptx-write'],
  PRODUCT_LAUNCH: ['doc-coauthoring', 'pptx-write', 'docx-write', 'internal-comms'],
  /** Meta-template: concise summarization layer over another flow */
  TOKEN_OPTIMIZATION: ['caveman'],
};

/** Human-readable labels for templates. */
export const WORKFLOW_TEMPLATE_LABELS: Record<WorkflowTemplateId, string> = {
  CODING_REVIEW: 'Code review: graph → risk → summary',
  DOCUMENT_CONVERT: 'Document convert: read file → target format',
  PITCH_DECK: 'Pitch deck: PDF → coauthor → slides',
  QUARTERLY_REPORT: 'Quarterly report: files → spreadsheet → doc → deck',
  PRODUCT_LAUNCH: 'Launch: doc → deck → doc → comms',
  TOKEN_OPTIMIZATION: 'Token optimization: caveman wrap',
};

export function listWorkflowTemplates(): WorkflowTemplateId[] {
  return [
    'CODING_REVIEW',
    'DOCUMENT_CONVERT',
    'PITCH_DECK',
    'QUARTERLY_REPORT',
    'PRODUCT_LAUNCH',
    'TOKEN_OPTIMIZATION',
  ];
}

export function getTemplateCapabilities(id: WorkflowTemplateId): readonly string[] {
  return WORKFLOW_TEMPLATE_CAPABILITIES[id];
}
