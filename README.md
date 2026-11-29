# Secure Document Workspace

**AI-Assisted Technical Assessment**  
*Role-Based Document Management, Fine-Grained Sharing, Soft Delete & Real-Time Authorization*

---

## 1. Quick Start & Setup

You can run the entire system either with **Docker** (recommended for 1-command startup) or natively with **Node.js**.

### Option A: 1-Command Startup via Docker (Recommended)

Start the entire application (MongoDB + Backend API + Frontend SPA + Seeded Demo Data) with a single command:

```bash
docker-compose up --build
```

- **Frontend Workspace**: [http://localhost:80](http://localhost:80) or [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000/api](http://localhost:5000/api)
- **Health Check**: [http://localhost:5000/api/health](http://localhost:5000/api/health)

---

### Option B: Native Node.js Startup (Zero-Config In-Memory DB Included)

If you prefer running directly on your machine:

1. **Install Dependencies**:
   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Start Backend**:
   ```bash
   cd backend
   npm run dev
   ```
   *(Note: If no external MongoDB is running, the backend automatically spins up an in-memory database instance with `mongodb-memory-server` and seeds all demo data automatically!)*

3. **Start Frontend**:
   ```bash
   cd frontend
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 2. Running Automated Authorization Tests (Single Command)

To run the automated test suite verifying every role, permission boundary, identifier guessing attempt, trash state, temporary link expiry, group membership revocation, and simultaneous upload:

```bash
npm test
```
*(or from the backend directory: `cd backend && npm test`)*

**Test Coverage Summary**:
- 27 automated integration tests using Jest and Supertest.
- 100% pass rate covering all requirements and edge cases.

---

## 3. Seeded Demo Accounts & Credentials

The system comes pre-seeded with four demo user personas. You can either log in using the email/password form or click the **1-Click Demo Persona Switcher** at the top of the interface:

| Name | Role | Email | Password | Intent & Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| **Alice** | **Admin** | `alice@workspace.local` | `Password123!` | Full oversight of all documents, users, groups, and audit trails. |
| **Bob** | **Editor** | `bob@workspace.local` | `Password123!` | Can add, version, and manage own documents. Can share view access. |
| **Charlie** | **Editor** | `charlie@workspace.local` | `Password123!` | Editor used to test strict separation between users. |
| **David** | **Viewer** | `david@workspace.local` | `Password123!` | Strictly read-only. Cannot upload, edit, version, share, or delete. |

---

## 4. Architectural Highlights & Challenge Features

### 4.1 Documents & Multi-Version History
- Supports **PDF (.pdf)**, **CSV (.csv)**, and **Plain Text (.txt)** files up to **5 MB**. Any other format is rejected with clear error feedback.
- Document versions are preserved monotonically. Authorized users can view who uploaded each version, when, its size, and download earlier versions.
- **Simultaneous Uploads Handled (5.5)**: Handled via `ConcurrencyService` mutex and atomic MongoDB `$push` / `$inc` operations, ensuring no files are orphaned or overwritten when two users upload at the same time.

### 4.2 Sharing & Strict Role Ceilings
- **Direct User Shares**: Owners and Admins can share documents with `view` or `edit` access.
- **Role Ceiling Invariant**: Document-level grants can never elevate a user beyond their global role. A `Viewer` can never be given `edit` access; if attempted, the API rejects it.
- **Editor Sharing Limit**: Editors can only grant `view` access to others.
- **Invisibility Guarantee**: Documents a user is not permitted to see are completely invisible in listings, search, counts, and direct requests (returns 404 with zero metadata leakage).

### 4.3 Soft Delete & 7-Day Trash Retention (5.1)
- Deleting a document moves it to the trash instead of immediate deletion.
- **Non-owner Viewers and Editors who had access**: Can see the document name, who deleted it, and when in their trash view (`isTrashMetadataOnly: true`). They cannot view or download its content.
- **Owner & Admins**: Can view content, download, restore, or permanently remove.
- **7-Day Auto-Purge**: Trashed documents are automatically erased after 7 days by `TrashPurgeService` and MongoDB TTL index on `purgeAfter`.
- **Restoration**: Brings back all versions, direct shares, and group shares exactly as they were.

### 4.4 Temporary View-Only Public Share Links (5.2)
- Document owners or Admins can generate a temporary public link with a configurable expiration (15 min, 1 hr, 24 hr, 7 days).
- Unauthenticated users can view/download the document without an account.
- Recipients cannot edit, share, or browse other documents.
- Active countdown timer in the UI; once time expires or if the creator revokes it early, access terminates immediately with an HTTP 410 "Link expired/revoked" message.

### 4.5 Immediate Real-Time Role Enforcement (5.3)
- When an Admin changes a user's role (e.g. promoting David to Editor or demoting Bob to Viewer), the change takes effect on their **very next HTTP action**, even if they are already signed in.
- The `authenticateToken` middleware queries live user data from MongoDB on every request rather than trusting stale token claims.

### 4.6 User Groups (5.4)
- Admins can create user groups (e.g. "Engineering Team", "External Auditors") and manage group memberships.
- Documents can be shared with groups. A user's access is the union/most generous grant between direct and group shares (within role limits).
- Removing a user from a group immediately removes all associated access on their next request.

### 4.7 Optional Extras Implemented (Section 8)
- **Admin Audit Trail**: Immutable log of uploads, downloads, versions, shares, link creation/revocation, and role changes, with an Admin-only view.
- **CSV Inspection Service**: Standalone parser extracting row count, column count, column headers, and data preview with graceful failure handling.
- **Dockerization (Bonus)**: Production-ready `Dockerfile` (multi-stage builds) for backend and frontend, orchestrated with `docker-compose.yml`.

---

## 5. Assumptions

Where the brief was silent, the following reasonable decisions were made and implemented:
1. **Direct Request for Inaccessible Document**: Returns `404 Not Found` rather than `403 Forbidden` to prevent malicious actors from guessing identifiers and confirming document existence.
2. **Editor Ownership Powers**: An Editor who uploads a document is its Owner. An Editor cannot delete or share documents owned by another Editor, even if shared with them with `edit` permissions.
3. **Admin Powers**: Admins have global oversight. Admins can view, edit, share, restore, and delete any document across the workspace.
4. **View-Only Link Screen Capture**: The server enforces view-only access by withholding write/upload/share endpoints. Standard browser capabilities allow rendering bytes on screen; stopping OS-level screenshots or photography without invasive DRM is accepted as out-of-scope for standard web platforms.

---

## 6. Project Structure

```
d:/web-task/
├── .gitignore                  # Comprehensive root ignore (secrets, node_modules, build, uploads)
├── backend/
│   ├── src/
│   │   ├── config/             # DB connection (Mongo & MongoMemoryServer fallback)
│   │   ├── controllers/        # Express MVC Controllers
│   │   │   ├── AuthController.ts
│   │   │   ├── DocumentController.ts
│   │   │   ├── ShareController.ts
│   │   │   ├── TrashController.ts
│   │   │   ├── PublicLinkController.ts
│   │   │   ├── GroupController.ts
│   │   │   ├── UserController.ts
│   │   │   └── AuditController.ts
│   │   ├── middlewares/        # Auth, upload, and error handling middlewares
│   │   ├── models/             # Mongoose schemas (User, Document, Group, ShareLink, AuditLog)
│   │   ├── routes/             # Express API routers
│   │   ├── scripts/            # Database seed script & orphan cleanup script
│   │   ├── services/           # Domain logic (AuthorizationEngine, Storage, Concurrency, TrashPurge)
│   │   ├── tests/              # Automated authorization test suite (Jest + Supertest)
│   │   ├── views/              # View transformers (DocumentView, UserView)
│   │   ├── app.ts              # Express application factory
│   │   └── server.ts           # Server bootstrap & port listener
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/         # Clean, human-designed UI components
│   │   │   ├── Header.tsx      # Unified 64px navbar (brand, tabs, evaluator switcher, profile)
│   │   │   ├── DocumentList.tsx# Overview stats cards, search/filter, and document table
│   │   │   ├── UploadModal.tsx # Drag & drop upload dialog with file validation
│   │   │   ├── VersionModal.tsx# Version history and monotonic version uploader
│   │   │   ├── ShareModal.tsx  # Direct user and user group sharing
│   │   │   ├── TempLinkModal.tsx # Ephemeral view-only share link generator
│   │   │   ├── CsvInspectModal.tsx # Interactive CSV structure inspector
│   │   │   ├── TrashView.tsx   # 7-day retention management & metadata view
│   │   │   ├── GroupsView.tsx  # User groups and dynamic team permissions
│   │   │   ├── RolesView.tsx   # Immediate real-time role change enforcement
│   │   │   ├── AuditView.tsx   # Immutable audit log trail
│   │   │   ├── PublicShareView.tsx # Sandboxed view-only unauthenticated viewer
│   │   │   └── LoginModal.tsx  # Clean sign-in portal with 1-click personas & eye password toggle
│   │   ├── api.ts              # Strongly typed API client
│   │   ├── types.ts            # Domain TypeScript types
│   │   ├── App.tsx             # Main application orchestrator
│   │   └── main.tsx
│   ├── Dockerfile
│   ├── nginx.conf
│   └── package.json
│
├── imageof webs/               # Full visual screenshots of all workspace views and modals
├── ai-history/                 # Full AI prompting and conversation transcript logs
│   └── transcript.jsonl
├── AI_HISTORY_EXPORT.md        # Formatted export of AI conversation history (Evaluation Deliverable)
├── docker-compose.yml          # Single-command orchestrator for MongoDB + Backend + Frontend
├── ARCHITECTURE.md             # Detailed architecture design & 10 questions answered with diagrams
├── THREAT_MODEL.md             # Threat model notes & defended vectors
├── DECISION_NOTES.md           # Engineering decisions, AI corrections, verification notes
├── KNOWN_LIMITATIONS.md        # Honest technical boundaries & future improvements
└── README.md                   # Complete system documentation & demo instructions
```
