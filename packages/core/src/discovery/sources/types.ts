import type { RemoteSkillEntry } from '../../models/remote-registry';

export interface DiscoveryQuery {
  text: string;
  limit: number;
}

/** Minimal fetch surface so tests can stub network without node-fetch. */
export type DiscoveryHttpFetch = (url: string, init?: unknown) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export interface DiscoverySource {
  readonly id: string;
  search(query: DiscoveryQuery, httpFetch: DiscoveryHttpFetch): Promise<RemoteSkillEntry[]>;
}
