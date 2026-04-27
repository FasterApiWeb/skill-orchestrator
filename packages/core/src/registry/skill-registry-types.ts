import type { InstallStatus } from '../models/local-registry';

/** Input row for inserting or updating a skill (id assigned by database on insert). */
export interface UpsertSkillInput {
  name: string;
  version: string;
  category: string;
  install_path: string;
  manifest_json: string;
  checksum: string;
  enabled: number;
  status: InstallStatus;
  installed_at: string;
  updated_at: string;
  last_used_at: string | null;
  granted_permissions_json: string;
  install_target: string;
}
