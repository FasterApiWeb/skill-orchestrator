import {
  WORKFLOW_TEMPLATE_CAPABILITIES,
  WORKFLOW_TEMPLATE_LABELS,
  getTemplateCapabilities,
  listWorkflowTemplates,
} from './templates';

describe('workflow templates', () => {
  it('lists all template ids', () => {
    const ids = listWorkflowTemplates();
    expect(ids).toContain('CODING_REVIEW');
    expect(ids).toContain('TOKEN_OPTIMIZATION');
    expect(ids.length).toBe(6);
  });

  it('getTemplateCapabilities returns readonly sequence', () => {
    expect(getTemplateCapabilities('PITCH_DECK')).toEqual(
      WORKFLOW_TEMPLATE_CAPABILITIES.PITCH_DECK,
    );
  });

  it('has label for each template', () => {
    for (const id of listWorkflowTemplates()) {
      expect(WORKFLOW_TEMPLATE_LABELS[id].length).toBeGreaterThan(3);
    }
  });
});
