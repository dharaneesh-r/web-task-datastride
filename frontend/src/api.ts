import {
  WorkspaceDocument,
  User,
  ShareLinkItem,
  GroupItem,
  AuditLogItem,
  CsvInspection,
  SharePermission,
} from './types';

const API_BASE = '/api';

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('auth_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getToken(): string | null {
    return this.token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || `Request failed with status ${res.status}`);
    }

    return data as T;
  }

  // Auth
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const res = await this.request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.token);
    return res;
  }

  async demoLogin(name: 'Alice' | 'Bob' | 'Charlie' | 'David'): Promise<{ token: string; user: User }> {
    const res = await this.request<{ token: string; user: User }>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    this.setToken(res.token);
    return res;
  }

  async getMe(): Promise<{ user: User }> {
    return this.request<{ user: User }>('/auth/me');
  }

  logout() {
    this.setToken(null);
  }

  // Documents
  async listDocuments(search?: string, fileType?: string): Promise<{ documents: WorkspaceDocument[] }> {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (fileType) params.append('fileType', fileType);
    return this.request<{ documents: WorkspaceDocument[] }>(`/documents?${params.toString()}`);
  }

  async getDocument(id: string): Promise<{ document: WorkspaceDocument }> {
    return this.request<{ document: WorkspaceDocument }>(`/documents/${id}`);
  }

  async uploadDocument(file: File): Promise<{ document: WorkspaceDocument; message: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.request<{ document: WorkspaceDocument; message: string }>('/documents/upload', {
      method: 'POST',
      body: formData,
    });
  }

  async uploadNewVersion(id: string, file: File): Promise<{ document: WorkspaceDocument; message: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.request<{ document: WorkspaceDocument; message: string }>(`/documents/${id}/versions`, {
      method: 'POST',
      body: formData,
    });
  }

  async downloadDocument(id: string, filename: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${API_BASE}/documents/${id}/download`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Download failed');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  async downloadVersion(id: string, versionNumber: number, filename: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${API_BASE}/documents/${id}/versions/${versionNumber}/download`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Version download failed');
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  async inspectCsv(id: string): Promise<{ inspection: CsvInspection }> {
    return this.request<{ inspection: CsvInspection }>(`/documents/${id}/csv-inspect`);
  }

  // Sharing
  async addDirectShare(
    docId: string,
    targetUserId: string,
    permission: SharePermission
  ): Promise<{ message: string; document: WorkspaceDocument }> {
    return this.request<{ message: string; document: WorkspaceDocument }>(
      `/shares/documents/${docId}/users`,
      {
        method: 'POST',
        body: JSON.stringify({ targetUserId, permission }),
      }
    );
  }

  async removeDirectShare(
    docId: string,
    targetUserId: string
  ): Promise<{ message: string; document: WorkspaceDocument }> {
    return this.request<{ message: string; document: WorkspaceDocument }>(
      `/shares/documents/${docId}/users/${targetUserId}`,
      {
        method: 'DELETE',
      }
    );
  }

  async addGroupShare(
    docId: string,
    groupId: string,
    permission: SharePermission
  ): Promise<{ message: string; document: WorkspaceDocument }> {
    return this.request<{ message: string; document: WorkspaceDocument }>(
      `/shares/documents/${docId}/groups`,
      {
        method: 'POST',
        body: JSON.stringify({ groupId, permission }),
      }
    );
  }

  async removeGroupShare(
    docId: string,
    groupId: string
  ): Promise<{ message: string; document: WorkspaceDocument }> {
    return this.request<{ message: string; document: WorkspaceDocument }>(
      `/shares/documents/${docId}/groups/${groupId}`,
      {
        method: 'DELETE',
      }
    );
  }

  // Temporary Share Links
  async createTempLink(
    docId: string,
    durationMinutes: number
  ): Promise<{ message: string; link: ShareLinkItem }> {
    return this.request<{ message: string; link: ShareLinkItem }>(
      `/shares/documents/${docId}/temporary-links`,
      {
        method: 'POST',
        body: JSON.stringify({ durationMinutes }),
      }
    );
  }

  async listTempLinks(docId: string): Promise<{ links: ShareLinkItem[] }> {
    return this.request<{ links: ShareLinkItem[] }>(`/shares/documents/${docId}/temporary-links`);
  }

  async revokeTempLink(linkId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/shares/temporary-links/${linkId}`, {
      method: 'DELETE',
    });
  }

  // Public Link Viewer
  async getPublicShare(token: string): Promise<{
    document: {
      filename: string;
      fileType: string;
      mimeType: string;
      size: number;
      ownerName: string;
      currentVersion: number;
      updatedAt: string;
    };
    link: {
      expiresAt: string;
      remainingSeconds: number;
    };
  }> {
    return this.request(`/public/shares/${token}`);
  }

  // Trash
  async listTrash(): Promise<{ documents: WorkspaceDocument[] }> {
    return this.request<{ documents: WorkspaceDocument[] }>('/trash');
  }

  async moveToTrash(id: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/trash/${id}`, {
      method: 'DELETE',
    });
  }

  async restoreFromTrash(id: string): Promise<{ message: string; document: WorkspaceDocument }> {
    return this.request<{ message: string; document: WorkspaceDocument }>(`/trash/${id}/restore`, {
      method: 'POST',
    });
  }

  async permanentDelete(id: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/trash/${id}/permanent`, {
      method: 'DELETE',
    });
  }

  // Users & Roles
  async listUsers(): Promise<{ users: User[] }> {
    return this.request<{ users: User[] }>('/users');
  }

  async updateUserRole(userId: string, role: string): Promise<{ message: string; user: User }> {
    return this.request<{ message: string; user: User }>(`/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  }

  // Groups
  async listGroups(): Promise<{ groups: GroupItem[] }> {
    return this.request<{ groups: GroupItem[] }>('/groups');
  }

  async createGroup(name: string, description: string): Promise<{ message: string; group: GroupItem }> {
    return this.request<{ message: string; group: GroupItem }>('/groups', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  }

  async addGroupMember(groupId: string, userId: string): Promise<{ message: string; group: GroupItem }> {
    return this.request<{ message: string; group: GroupItem }>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async removeGroupMember(groupId: string, userId: string): Promise<{ message: string; group: GroupItem }> {
    return this.request<{ message: string; group: GroupItem }>(`/groups/${groupId}/members/${userId}`, {
      method: 'DELETE',
    });
  }

  async deleteGroup(groupId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(`/groups/${groupId}`, {
      method: 'DELETE',
    });
  }

  // Audit
  async listAuditLogs(): Promise<{ logs: AuditLogItem[] }> {
    return this.request<{ logs: AuditLogItem[] }>('/audit');
  }
}

export const api = new ApiClient();
