import type { HelpContext, HelpResponse } from '../types';

export async function helpSearch(ctx: HelpContext, query: string): Promise<HelpResponse> {
  const q = query.trim();
  if (!q) {
    return {
      content: 'Usage: `/help search <query>`. Example: `/help search pdf`',
      format: 'text',
    };
  }

  if (!ctx.discovery) {
    return {
      content:
        'SkillDiscovery is not configured on HelpContext. Wire `discovery: skillDiscoveryInstance` when constructing HelpEngine.',
      format: 'text',
    };
  }

  const res = await ctx.discovery.search(q, 10);
  const payload = {
    query: res.query,
    totalCount: res.totalCount,
    items: res.items.map((e) => ({
      name: e.name,
      description: e.description,
      category: e.category,
      deprecated: e.deprecated,
    })),
  };

  return {
    content: JSON.stringify(payload, null, 2),
    format: 'json',
  };
}
