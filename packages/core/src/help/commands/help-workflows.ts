import { WORKFLOW_TEMPLATE_LABELS, listWorkflowTemplates } from '../../chainer/templates';
import type { HelpContext, HelpResponse } from '../types';

export function helpWorkflows(_ctx: HelpContext): HelpResponse {
  const ids = listWorkflowTemplates();
  const lines = [
    '# Pre-built workflows (chainer templates)',
    '',
    '| Template | Summary |',
    '| --- | --- |',
    ...ids.map((id) => `| ${id} | ${WORKFLOW_TEMPLATE_LABELS[id]} |`),
    '',
    'Use the chainer `resolveWorkflow` API with `templateId` to materialize these chains.',
  ];
  return { content: lines.join('\n'), format: 'table' };
}
