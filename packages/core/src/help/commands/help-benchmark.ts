import type { HelpContext, HelpResponse } from '../types';

const DEFAULTS = {
  p50DiscoveryMs: 120,
  p95InstallMs: 2400,
  searchesLast24h: 0,
  avgChainDepth: 2.4,
};

export function helpBenchmark(ctx: HelpContext): HelpResponse {
  const b = { ...DEFAULTS, ...ctx.benchmark };
  const payload = {
    unit: 'milliseconds where noted',
    p50DiscoveryMs: b.p50DiscoveryMs,
    p95InstallMs: b.p95InstallMs,
    searchesLast24h: b.searchesLast24h,
    avgChainDepth: b.avgChainDepth,
    note: 'Populate HelpContext.benchmark from telemetry for live numbers.',
  };
  return {
    content: JSON.stringify(payload, null, 2),
    format: 'json',
  };
}
