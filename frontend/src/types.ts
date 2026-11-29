export type UserRole = 'Admin' | 'Editor' | 'Viewer';
export type FileType = 'PDF' | 'CSV' | 'TXT';
export type SharePermission = 'view' | 'edit';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface DocumentVersion {
  versionNumber: number;
  filename: string;
  mimeType: string;
  size: number;
  uploadedBy: {
    _id: string;
    name: string;
  } | null;
  uploadedAt: string;
}

export interface DirectShare {
  user: {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
  permission: SharePermission;
  sharedAt: string;
}

export interface GroupShare {
  group: {
    _id: string;
    name: string;
  } | null;
  permission: SharePermission;
  sharedAt: string;
}

export interface DocumentPermissions {
  canViewContent: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canPermanentDelete: boolean;
  canShare: boolean;
  canUploadVersion: boolean;
  effectivePermission: 'none' | 'view' | 'edit' | 'owner' | 'admin';
  isTrashMetadataOnly: boolean;
}

export interface WorkspaceDocument {
  _id: string;
  filename: string;
  fileType: FileType;
  mimeType: string;
  size: number;
  owner: {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
  } | null;
  currentVersion: number;
  versions?: DocumentVersion[];
  directShares?: DirectShare[];
  groupShares?: GroupShare[];
  isDeleted: boolean;
  deletedAt?: string | null;
  deletedBy?: {
    _id: string;
    name: string;
    email: string;
  } | null;
  purgeAfter?: string | null;
  createdAt: string;
  updatedAt: string;
  permissions: DocumentPermissions;
}

export interface ShareLinkItem {
  _id: string;
  token: string;
  expiresAt: string;
  isRevoked: boolean;
  isExpired: boolean;
  createdBy: string;
  createdAt: string;
}

export interface GroupItem {
  _id: string;
  name: string;
  description: string;
  members: {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
  }[];
  createdBy: {
    _id: string;
    name: string;
  };
  createdAt: string;
}

export interface AuditLogItem {
  _id: string;
  action: string;
  actor: {
    _id: string;
    name: string;
    email: string;
    role: UserRole;
  };
  targetDocument?: {
    _id: string;
    filename: string;
  } | null;
  targetUser?: {
    _id: string;
    name: string;
    email: string;
  } | null;
  targetGroup?: {
    _id: string;
    name: string;
  } | null;
  details: Record<string, any>;
  ip?: string;
  createdAt: string;
}

export interface CsvInspection {
  available: boolean;
  rowCount: number;
  columnCount: number;
  columnNames: string[];
  previewRows: string[][];
  error?: string;
}
