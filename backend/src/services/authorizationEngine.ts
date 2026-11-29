import { Types } from 'mongoose';
import { User, IUser, UserRole } from '../models/User.js';
import { Group } from '../models/Group.js';
import { DocumentModel, IDocumentItem } from '../models/Document.js';

export interface DocumentAccessResult {
  hasAccess: boolean;
  canViewContent: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canRestore: boolean;
  canPermanentDelete: boolean;
  canShare: boolean;
  canUploadVersion: boolean;
  isTrashMetadataOnly: boolean; // For soft-deleted docs where non-owners with view/edit access can only see name, deleter & deleted date
  role: UserRole;
  effectivePermission: 'none' | 'view' | 'edit' | 'owner' | 'admin';
  reason?: string;
}

const getIdString = (val: any): string => {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (val._id) return val._id.toString();
  return val.toString();
};

export class AuthorizationEngine {
  /**
   * Resolves the up-to-date user from DB to ensure immediate role change enforcement
   */
  static async getFreshUser(userId: string | Types.ObjectId): Promise<IUser | null> {
    return User.findById(userId).exec();
  }

  /**
   * Computes the user's effective permissions for a specific document.
   * Enforces role boundaries, group inheritance, and soft-delete visibility.
   */
  static async evaluateDocumentAccess(
    user: IUser,
    doc: IDocumentItem
  ): Promise<DocumentAccessResult> {
    const userIdStr = getIdString(user._id);
    const ownerIdStr = getIdString(doc.owner);
    const isOwner = userIdStr === ownerIdStr;
    const isAdmin = user.role === 'Admin';
    const isEditor = user.role === 'Editor';
    const isViewer = user.role === 'Viewer';

    // Base result structure
    const result: DocumentAccessResult = {
      hasAccess: false,
      canViewContent: false,
      canEdit: false,
      canDelete: false,
      canRestore: false,
      canPermanentDelete: false,
      canShare: false,
      canUploadVersion: false,
      isTrashMetadataOnly: false,
      role: user.role,
      effectivePermission: 'none',
    };

    // 1. ADMIN PRIVILEGES
    if (isAdmin) {
      if (doc.isDeleted) {
        // Admins can see content of trashed docs, restore them, or remove them permanently
        result.hasAccess = true;
        result.canViewContent = true;
        result.canRestore = true;
        result.canPermanentDelete = true;
        result.effectivePermission = 'admin';
        return result;
      }

      result.hasAccess = true;
      result.canViewContent = true;
      result.canEdit = true;
      result.canDelete = true;
      result.canShare = true;
      result.canUploadVersion = true;
      result.effectivePermission = 'admin';
      return result;
    }

    // 2. OWNER PRIVILEGES (Editor who owns the document)
    if (isOwner) {
      if (isViewer) {
        // If an owner was demoted to Viewer, role cap applies: Viewers can NEVER create/change/remove anything!
        if (doc.isDeleted) {
          result.hasAccess = true;
          result.canViewContent = true;
          result.effectivePermission = 'view';
          return result;
        }
        result.hasAccess = true;
        result.canViewContent = true;
        result.effectivePermission = 'view';
        return result;
      }

      // Normal Editor Owner
      if (doc.isDeleted) {
        result.hasAccess = true;
        result.canViewContent = true;
        result.canRestore = true;
        result.canPermanentDelete = true;
        result.effectivePermission = 'owner';
        return result;
      }

      result.hasAccess = true;
      result.canViewContent = true;
      result.canEdit = true;
      result.canDelete = true;
      result.canShare = true; // Editor owner can share (view access only to others)
      result.canUploadVersion = true;
      result.effectivePermission = 'owner';
      return result;
    }

    // 3. NON-OWNERS: Direct shares & Group shares evaluation
    // Check direct share
    let grantedPermission: 'none' | 'view' | 'edit' = 'none';

    const directShare = doc.directShares.find(
      (ds) => getIdString(ds.user) === userIdStr
    );
    if (directShare) {
      grantedPermission = directShare.permission;
    }

    // Check group shares
    // Fetch user's current groups
    const userGroups = await Group.find({ members: user._id }).select('_id').exec();
    const userGroupIds = new Set(userGroups.map((g) => g._id.toString()));

    for (const groupShare of doc.groupShares) {
      if (userGroupIds.has(getIdString(groupShare.group))) {
        if (groupShare.permission === 'edit') {
          grantedPermission = 'edit'; // edit takes precedence over view
        } else if (grantedPermission !== 'edit' && groupShare.permission === 'view') {
          grantedPermission = 'view';
        }
      }
    }

    // If user has no grant at all, they have zero access (invisible!)
    if (grantedPermission === 'none') {
      return result;
    }

    // 4. CRITICAL RULE: "A document-level permission can never give a person more power than their role allows. Viewers can never create, change or remove anything, regardless of what is shared with them."
    if (isViewer) {
      grantedPermission = 'view';
    }

    // 5. EVALUATE SOFT-DELETE STATE FOR NON-OWNER GRANTEES
    // "The people with account who had only view/edit access to the document can see the name of the document in their doc list, and who deleted that and when. The owner and admins can see content of trashed documents, restore them, or remove them permanently."
    if (doc.isDeleted) {
      result.hasAccess = true;
      result.isTrashMetadataOnly = true; // Can see name, deletedBy, deletedAt, but NOT content!
      result.canViewContent = false;
      result.canRestore = false;
      result.canPermanentDelete = false;
      result.effectivePermission = grantedPermission;
      return result;
    }

    // Active document access for non-owner:
    result.hasAccess = true;
    result.canViewContent = true;
    result.effectivePermission = grantedPermission;

    if (grantedPermission === 'edit' && !isViewer) {
      result.canEdit = true;
      result.canUploadVersion = true;
    }

    return result;
  }

  /**
   * Generates a MongoDB filter query for documents a user is allowed to see.
   * Guarantees that documents not visible to the user are invisible in lists, counts, and search!
   */
  static async getVisibleDocumentsFilter(user: IUser, includeTrash: boolean = false) {
    if (user.role === 'Admin') {
      return includeTrash ? { isDeleted: true } : { isDeleted: false };
    }

    // Find all groups the user belongs to
    const userGroups = await Group.find({ members: user._id }).select('_id').exec();
    const groupIds = userGroups.map((g) => g._id);

    const accessConditions: any[] = [
      { owner: user._id },
      { 'directShares.user': user._id },
      { 'groupShares.group': { $in: groupIds } },
    ];

    const baseFilter = {
      $or: accessConditions,
      isDeleted: includeTrash ? true : false,
    };

    return baseFilter;
  }
}
