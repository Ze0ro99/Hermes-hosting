export type CreatorAssetPermissionScope =
  | 'platform_improvement'
  | 'ai_training'
  | 'third_party_rental'
  | 'commercial_derivative'
  | 'permanent_transfer';

export type CreatorPermission = {
  scope: CreatorAssetPermissionScope;
  status: 'granted' | 'revoked';
  consentVersion: number;
  grantedAt: string;
  revokedAt: string | null;
};

export type CreatorAuditEvent = {
  id: string;
  eventType: 'ownership_attested' | 'permission_granted' | 'permission_revoked' | 'ownership_withdrawn' | 'ownership_transferred' | 'ownership_disputed';
  scope: CreatorAssetPermissionScope | null;
  reason: 'snapshot_changed' | 'owner_requested' | 'ownership_withdrawn' | null;
  createdAt: string;
};

export type CreatorAsset = {
  id: string;
  agentId: string;
  agentName: string;
  templateKey: string;
  fingerprintSha256: string;
  attestationVersion: number;
  status: 'declared' | 'withdrawn' | 'disputed';
  attestedAt: string;
  permissions: CreatorPermission[];
  activity: CreatorAuditEvent[];
};

export type OwnedAgent = {
  id: string;
  template_key: string;
  name: string;
  mission: string;
  status: string;
  created_at: string;
};
