import React, { useState, useEffect } from 'react';
import { api } from './api';
import { User, WorkspaceDocument } from './types';
import { Header, TabType } from './components/Header';
import { DocumentList } from './components/DocumentList';
import { UploadModal } from './components/UploadModal';
import { VersionModal } from './components/VersionModal';
import { ShareModal } from './components/ShareModal';
import { TempLinkModal } from './components/TempLinkModal';
import { CsvInspectModal } from './components/CsvInspectModal';
import { TrashView } from './components/TrashView';
import { GroupsView } from './components/GroupsView';
import { RolesView } from './components/RolesView';
import { AuditView } from './components/AuditView';
import { PublicShareView } from './components/PublicShareView';
import { LoginModal } from './components/LoginModal';

export const App: React.FC = () => {
  // Enforce pure light/white theme as default
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.removeItem('app_theme');
  }, []);

  // Public share link check from URL (e.g. /?share=TOKEN)
  const urlParams = new URLSearchParams(window.location.search);
  const publicShareToken = urlParams.get('share');

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Workspace Navigation & Documents State
  const [activeTab, setActiveTab] = useState<TabType>('documents');
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [trashCount, setTrashCount] = useState(0);
  const [docsLoading, setDocsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFileType, setSelectedFileType] = useState('');

  // Modals state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedDocForVersions, setSelectedDocForVersions] = useState<WorkspaceDocument | null>(null);
  const [selectedDocForShare, setSelectedDocForShare] = useState<WorkspaceDocument | null>(null);
  const [selectedDocForTempLink, setSelectedDocForTempLink] = useState<WorkspaceDocument | null>(null);
  const [selectedDocForCsv, setSelectedDocForCsv] = useState<WorkspaceDocument | null>(null);

  useEffect(() => {
    if (!publicShareToken) {
      checkAuth();
    } else {
      setAuthLoading(false);
    }
  }, [publicShareToken]);

  const checkAuth = async () => {
    try {
      setAuthLoading(true);
      if (api.getToken()) {
        const res = await api.getMe();
        setCurrentUser(res.user);
      }
    } catch {
      api.logout();
      setCurrentUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadDocuments();
      loadTrashCount();
    }
  }, [currentUser, searchQuery, selectedFileType]);

  const loadDocuments = async () => {
    try {
      setDocsLoading(true);
      const res = await api.listDocuments(searchQuery, selectedFileType);
      setDocuments(res.documents);
    } catch (err: any) {
      console.error('Failed to load documents:', err);
    } finally {
      setDocsLoading(false);
    }
  };

  const loadTrashCount = async () => {
    try {
      const res = await api.listTrash();
      setTrashCount(res.documents.length);
    } catch {
      // ignore
    }
  };

  const handleSwitchUser = async (name: 'Alice' | 'Bob' | 'Charlie' | 'David') => {
    try {
      const res = await api.demoLogin(name);
      setCurrentUser(res.user);
      // Reset tab if current tab is restricted
      if (res.user.role !== 'Admin' && (activeTab === 'roles' || activeTab === 'audit')) {
        setActiveTab('documents');
      }
    } catch (err: any) {
      alert(`Failed to switch demo user: ${err.message}`);
    }
  };

  const handleLogout = () => {
    api.logout();
    setCurrentUser(null);
  };

  // If opening a public share link, render standalone unauthenticated viewer
  if (publicShareToken) {
    return <PublicShareView token={publicShareToken} />;
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginModal
        onLoginSuccess={(u) => setCurrentUser(u)}
      />
    );
  }

  const canUpload = currentUser.role !== 'Viewer';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Unified Professional Navbar with Brand, Navigation Tabs & Persona Switcher */}
      <Header
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
        onLogout={handleLogout}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        trashCount={trashCount}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'documents' && (
          <DocumentList
            documents={documents}
            loading={docsLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedFileType={selectedFileType}
            onFileTypeChange={setSelectedFileType}
            canUpload={canUpload}
            onOpenUpload={() => setIsUploadOpen(true)}
            onOpenVersions={(doc) => setSelectedDocForVersions(doc)}
            onOpenShare={(doc) => setSelectedDocForShare(doc)}
            onOpenTempLink={(doc) => setSelectedDocForTempLink(doc)}
            onOpenCsvInspect={(doc) => setSelectedDocForCsv(doc)}
            onDocumentDeleted={() => {
              loadDocuments();
              loadTrashCount();
            }}
          />
        )}

        {activeTab === 'trash' && (
          <TrashView
            onDocumentRestored={() => {
              loadDocuments();
              loadTrashCount();
            }}
          />
        )}

        {activeTab === 'groups' && (
          <GroupsView isAdmin={currentUser.role === 'Admin'} />
        )}

        {activeTab === 'roles' && (
          <RolesView currentUserId={currentUser._id} />
        )}

        {activeTab === 'audit' && <AuditView />}
      </main>

      {/* Modals */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onSuccess={() => loadDocuments()}
      />

      <VersionModal
        document={selectedDocForVersions}
        isOpen={!!selectedDocForVersions}
        onClose={() => setSelectedDocForVersions(null)}
        onVersionUploaded={(updatedDoc) => {
          setSelectedDocForVersions(updatedDoc);
          loadDocuments();
        }}
      />

      <ShareModal
        document={selectedDocForShare}
        isOpen={!!selectedDocForShare}
        onClose={() => setSelectedDocForShare(null)}
        currentUser={currentUser}
        onUpdated={(updatedDoc) => {
          setSelectedDocForShare(updatedDoc);
          loadDocuments();
        }}
      />

      <TempLinkModal
        document={selectedDocForTempLink}
        isOpen={!!selectedDocForTempLink}
        onClose={() => setSelectedDocForTempLink(null)}
      />

      <CsvInspectModal
        document={selectedDocForCsv}
        isOpen={!!selectedDocForCsv}
        onClose={() => setSelectedDocForCsv(null)}
      />
    </div>
  );
};

export default App;
