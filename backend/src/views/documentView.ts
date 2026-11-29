import { IDocumentItem } from '../models/Document.js';
import { DocumentAccessResult } from '../services/authorizationEngine.js';

export class DocumentView {
  static formatOne(doc: any, access: DocumentAccessResult) {
    if (access.isTrashMetadataOnly) {
      // Stripped view for non-owner grantees in trash
      return {
        _id: doc._id,
        filename: doc.filename,
        fileType: doc.fileType,
        isDeleted: true,
        deletedAt: doc.deletedAt,
        deletedBy: doc.deletedBy
          ? {
              _id: doc.deletedBy._id || doc.deletedBy,
              name: doc.deletedBy.name || 'Unknown',
              email: doc.deletedBy.email || '',
            }
          : null,
        permissions: {
          canViewContent: false,
          canEdit: false,
          canDelete: false,
          canRestore: false,
          canPermanentDelete: false,
          canShare: false,
          canUploadVersion: false,
          effectivePermission: access.effectivePermission,
          isTrashMetadataOnly: true,
        },
      };
    }

    return {
      _id: doc._id,
      filename: doc.filename,
      fileType: doc.fileType,
      mimeType: doc.mimeType,
      size: doc.size,
      owner: doc.owner
        ? {
            _id: doc.owner._id || doc.owner,
            name: doc.owner.name || 'Unknown',
            email: doc.owner.email || '',
            role: doc.owner.role || 'Editor',
          }
        : null,
      currentVersion: doc.currentVersion || 1,
      versions: (doc.versions || []).map((v: any) => ({
        versionNumber: v.versionNumber,
        filename: v.filename,
        mimeType: v.mimeType,
        size: v.size,
        uploadedBy: v.uploadedBy
          ? {
              _id: v.uploadedBy._id || v.uploadedBy,
              name: v.uploadedBy.name || 'User',
            }
          : null,
        uploadedAt: v.uploadedAt,
      })),
      directShares: (doc.directShares || []).map((s: any) => ({
        user: s.user
          ? {
              _id: s.user._id || s.user,
              name: s.user.name || 'User',
              email: s.user.email || '',
              role: s.user.role || 'Viewer',
            }
          : null,
        permission: s.permission,
        sharedAt: s.sharedAt,
      })),
      groupShares: (doc.groupShares || []).map((g: any) => ({
        group: g.group
          ? {
              _id: g.group._id || g.group,
              name: g.group.name || 'Group',
            }
          : null,
        permission: g.permission,
        sharedAt: g.sharedAt,
      })),
      isDeleted: doc.isDeleted || false,
      deletedAt: doc.deletedAt || null,
      deletedBy: doc.deletedBy
        ? {
            _id: doc.deletedBy._id || doc.deletedBy,
            name: doc.deletedBy.name || 'User',
          }
        : null,
      purgeAfter: doc.purgeAfter || null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      permissions: {
        canViewContent: access.canViewContent,
        canEdit: access.canEdit,
        canDelete: access.canDelete,
        canRestore: access.canRestore,
        canPermanentDelete: access.canPermanentDelete,
        canShare: access.canShare,
        canUploadVersion: access.canUploadVersion,
        effectivePermission: access.effectivePermission,
        isTrashMetadataOnly: false,
      },
    };
  }

  static formatMany(docs: any[], accessMap: Map<string, DocumentAccessResult>) {
    return docs
      .map((doc) => {
        const access = accessMap.get(doc._id.toString());
        if (!access || !access.hasAccess) return null;
        return this.formatOne(doc, access);
      })
      .filter(Boolean);
  }
}
