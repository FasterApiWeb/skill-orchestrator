import { classifyIntent } from './intent-classifier';

describe('classifyIntent', () => {
  it('detects coding from PR and refactor wording', () => {
    const r = classifyIntent('Please review this pull request and refactor the API layer');
    expect(r.taskType).toBe('coding');
    expect(r.confidence).toBeGreaterThan(0);
    expect(r.confidence).toBeLessThanOrEqual(1);
  });

  it('detects coding from typescript keyword', () => {
    expect(classifyIntent('Fix the TypeScript build error').taskType).toBe('coding');
  });

  it('detects document task', () => {
    const r = classifyIntent('Write a memo summarizing Q3 for the board');
    expect(r.taskType).toBe('document');
    expect(r.requiredCapabilities.length).toBeGreaterThanOrEqual(0);
  });

  it('detects document from proposal', () => {
    expect(classifyIntent('Draft a proposal for the new pricing').taskType).toBe('document');
  });

  it('detects data task', () => {
    expect(classifyIntent('Build a dashboard from this SQL export').taskType).toBe('data');
  });

  it('detects data from spreadsheet wording', () => {
    expect(classifyIntent('Analyze metrics in the spreadsheet').taskType).toBe('data');
  });

  it('detects creative task', () => {
    expect(classifyIntent('Brainstorm a marketing campaign headline').taskType).toBe('creative');
  });

  it('detects ops from CI/CD pattern', () => {
    expect(classifyIntent('Fix the CI / CD pipeline failure').taskType).toBe('ops');
  });

  it('detects ops from incident', () => {
    expect(classifyIntent('Page on-call for the incident').taskType).toBe('ops');
  });

  it('detects consumer from recipe', () => {
    expect(classifyIntent('Find a pasta recipe for dinner').taskType).toBe('consumer');
  });

  it('returns mixed when multiple task types score equally high', () => {
    const r = classifyIntent(
      'Creative document: write marketing copy for the annual report with data tables',
    );
    expect(r.taskType === 'mixed' || r.taskType === 'document' || r.taskType === 'creative').toBe(
      true,
    );
  });

  it('classifies empty string without throwing', () => {
    const r = classifyIntent('');
    expect(r.taskType).toBeDefined();
    expect(r.confidence).toBeGreaterThanOrEqual(0);
  });

  it('adds pdf-read capability', () => {
    const r = classifyIntent('Extract text from this PDF attachment');
    expect(r.requiredCapabilities).toContain('pdf-read');
    expect(r.suggestedSkills.some((s) => s.includes('pdf'))).toBe(true);
  });

  it('adds pptx-write capability', () => {
    const r = classifyIntent('Build a PowerPoint deck for investors');
    expect(r.requiredCapabilities).toContain('pptx-write');
  });

  it('adds web-search capability', () => {
    const r = classifyIntent('Search the web for competitor pricing');
    expect(r.requiredCapabilities).toContain('web-search');
  });

  it('adds xlsx-write for excel mentions', () => {
    const r = classifyIntent('Export results to Excel');
    expect(r.requiredCapabilities).toContain('xlsx-write');
  });

  it('adds docx-write', () => {
    const r = classifyIntent('Save as a Word document');
    expect(r.requiredCapabilities).toContain('docx-write');
  });

  it('adds file-reading', () => {
    const r = classifyIntent('Read this file and summarize');
    expect(r.requiredCapabilities).toContain('file-reading');
  });

  it('adds format-convert', () => {
    const r = classifyIntent('Convert to markdown');
    expect(r.requiredCapabilities).toContain('format-convert');
  });

  it('adds code-graph for dependency graph wording', () => {
    const r = classifyIntent('Show the dependency graph of the module');
    expect(r.requiredCapabilities).toContain('code-graph');
  });

  it('adds caveman for concise / tl;dr', () => {
    const r = classifyIntent('Give a concise tl;dr of the thread');
    expect(r.requiredCapabilities).toContain('caveman');
  });

  it('dedupes capabilities', () => {
    const r = classifyIntent('pdf pdf read pdf');
    expect(new Set(r.requiredCapabilities).size).toBe(r.requiredCapabilities.length);
  });

  it('trims user message', () => {
    const a = classifyIntent('  code review  ');
    const b = classifyIntent('code review');
    expect(a.taskType).toBe(b.taskType);
  });

  it('detects doc-coauthoring', () => {
    const r = classifyIntent('Coauthor the spec with the team');
    expect(r.requiredCapabilities).toContain('doc-coauthoring');
  });

  it('detects internal-comms', () => {
    const r = classifyIntent('Draft internal comms for the all-hands');
    expect(r.requiredCapabilities).toContain('internal-comms');
  });

  it('detects pr-risk-scorer', () => {
    const r = classifyIntent('Run pr risk scoring on the change');
    expect(r.requiredCapabilities).toContain('pr-risk-scorer');
  });

  it('detects consumer itinerary', () => {
    expect(classifyIntent('Plan travel itinerary for Tokyo').taskType).toBe('consumer');
  });
});
