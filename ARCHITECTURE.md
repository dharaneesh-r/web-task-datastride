# ARCHITECTURE & SYSTEM DESIGN

**Secure Document Workspace**  
*Comprehensive Technical Architecture, Access Control Specification, and Scalability Blueprint*

---

## 1. System Architecture & End-to-End Request Flow

The Secure Document Workspace employs a decoupled, multi-tier client-server architecture built on **TypeScript**, **React**, **Express.js (MVC)**, and **MongoDB**. All authorization, permission evaluation, role enforcement, and data mutations are strictly executed on the server.

### Architecture Topology Diagram

```mermaid
flowchart TD
    subgraph ClientTier["Client Tier (Browser SPA)"]
        UI["React SPA (Vite + Tailwind)"]
        Store["Auth State & Local Storage"]
    end

    subgraph EdgeTier["Edge & Reverse Proxy"]
        Nginx["Reverse Proxy / Nginx :80"]
    end

    subgraph AppTier["Application Tier (Express MVC API :5000)"]
        Router["Express API Gateway & Routers"]
        AuthMW["Authentication Middleware\n(Live DB Lookup)"]
        AuthEngine["Authorization Engine\n(Effective Permission Evaluator)"]
        Controllers["MVC Controllers\n(Docs, Shares, Trash, Groups, Roles)"]
        StorageSvc["Storage & Concurrency Service"]
        TrashSvc["7-Day Trash Purge Scheduler"]
    end

    subgraph PersistenceTier["Persistence & Storage Tier"]
        Mongo[("MongoDB Database\n(Users, Docs, Groups, Links, Audits)")]
        Disk[("Local Storage Volume\n(/uploads - UUID Content Addressed)")]
    end

    UI -->|HTTPS / API Requests| Nginx
    Nginx -->|Proxy /api| Router
    Router --> AuthMW
    AuthMW -->|Verify Token & Fetch Live Role| Mongo
    AuthMW --> Controllers
    Controllers --> AuthEngine
    AuthEngine -->|Query Permissions & Groups| Mongo
    Controllers --> StorageSvc
    StorageSvc -->|Read / Write Sanitized Files| Disk
    Controllers -->|Read / Write Metadata| Mongo
    TrashSvc -.->|Purge Expired Docs| Mongo
    TrashSvc -.->|Delete Stale Files| Disk
```

### End-to-End Request Flow: Browser to File Storage and Back

```mermaid
sequenceDiagram
    autonumber
    actor User as User Browser
    participant Router as Express Router
    participant AuthMW as Auth Middleware
    participant Controller as Document Controller
    participant Engine as Authorization Engine
    participant DB as MongoDB
    participant Storage as Storage Service (Disk)

    User->>Router: GET /api/documents/:id/download (Bearer JWT)
    Router->>AuthMW: Validate JWT
    AuthMW->>DB: User.findById(decoded.userId) [Live Role Resolution]
    DB-->>AuthMW: User record (e.g. role: 'Viewer')
    AuthMW->>Controller: req.user attached
    Controller->>DB: DocumentModel.findById(:id)
    DB-->>Controller: Document record + shares
    Controller->>Engine: evaluateDocumentAccess(user, doc)
    Engine->>DB: Query user's current group memberships
    DB-->>Engine: User groups list
    Note over Engine: Resolves direct + group grants.<br/>Enforces role ceiling (Viewers cannot edit).<br/>Checks soft-delete state.
    Engine-->>Controller: DocumentAccessResult (canViewContent: true)
    Controller->>Storage: getAbsolutePath(doc.storagePath)
    Storage-->>Controller: Verified Absolute Path (/uploads/uuid.pdf)
    Controller->>DB: AuditService.log('DOWNLOAD', ...)
    Controller-->>User: Binary Stream + Content-Disposition: attachment
```

---

## 2. Data Model Design & Indexing Strategy

### Entity Relationship Model

```mermaid
erDiagram
    USER ||--o{ DOCUMENT : "owns"
    USER ||--o{ GROUP : "member of"
    USER ||--o{ SHARE_LINK : "creates"
    USER ||--o{ AUDIT_LOG : "triggers"
    DOCUMENT ||--o{ DOCUMENT_VERSION : "contains"
    DOCUMENT ||--o{ DIRECT_SHARE : "shared with"
    DOCUMENT ||--o{ GROUP_SHARE : "shared with group"
    DOCUMENT ||--o{ SHARE_LINK : "public access"
    GROUP ||--o{ USER : "has members"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string role "Admin | Editor | Viewer"
        Date createdAt
    }

    DOCUMENT {
        ObjectId _id PK
        string filename
        string fileType "PDF | CSV | TXT"
        string mimeType
        number size
        ObjectId owner FK
        string storagePath
        number currentVersion
        boolean isDeleted
        Date deletedAt
        ObjectId deletedBy FK
        Date purgeAfter "TTL Index"
        number lockVersion
    }

    DOCUMENT_VERSION {
        number versionNumber
        string storagePath
        string filename
        number size
        ObjectId uploadedBy FK
        Date uploadedAt
    }

    GROUP {
        ObjectId _id PK
        string name UK
        string description
        ObjectId[] members FK
        ObjectId createdBy FK
    }

    SHARE_LINK {
        ObjectId _id PK
        string token UK
        ObjectId document FK
        Date expiresAt "Indexed"
        boolean isRevoked
        Date revokedAt
    }
```

### Why This Data Model Was Chosen:
1. **Hybrid Document Embedding for Versions & Shares**:
   - `Document.versions`, `Document.directShares`, and `Document.groupShares` are stored as bounded subdocument arrays inside the `Document` document.
   - *Why?* A document's metadata, sharing rules, and complete version history are retrieved together in a single atomic database query. Version history for typical enterprise documents is bounded (tens to hundreds of versions), staying well beneath MongoDB's 16 MB BSON document size limit while guaranteeing zero cross-collection joining latency.
2. **Normalized User and Group References**:
   - `User` and `Group` entities are normalized in top-level collections. Group memberships are stored as an array of `User` ObjectIds on the `Group` model.
   - *Why?* When an admin adds or removes a user from a group, only a single atomic update on the `Group` collection is executed. The user's document access is updated across all documents instantly without modifying millions of document records.

### How Visibility Is Queried and Kept Fast as Scale Grows
To find what a user is allowed to see, the system constructs a filtered MongoDB query:
- **Admin**: `{ isDeleted: false }`
- **Editor / Viewer**: 
  ```json
  {
    "isDeleted": false,
    "$or": [
      { "owner": user._id },
      { "directShares.user": user._id },
      { "groupShares.group": { "$in": userGroupIds } }
    ]
  }
  ```
**Compound Indexing Strategy**:
1. `{ owner: 1, isDeleted: 1 }`: Accelerated lookup for files owned by the user.
2. `{ "directShares.user": 1, isDeleted: 1 }`: Multikey index on direct user shares.
3. `{ "groupShares.group": 1, isDeleted: 1 }`: Multikey index on group shares.
4. `{ filename: "text" }`: Full-text index supporting regex and substring searches without full collection scans.
5. `{ purgeAfter: 1 }` with `{ expireAfterSeconds: 0 }`: Native MongoDB TTL index backing the 7-day trash retention policy.

---

## 3. Request Authorization & Decision Engine

### Where Authorization Logic Lives
All access control logic is centralized in a single, dedicated security module: `AuthorizationEngine` (`backend/src/services/authorizationEngine.ts`). Controllers and route handlers never make ad-hoc, inline authorization decisions.

### Preventing Routes From Forgetting Authorization
1. **Mandatory Authentication Barrier**: All workspace routes are guarded by `authenticateToken` middleware.
2. **Live Database Role Resolution**: Rather than trusting stale role claims encoded in the JWT, `authenticateToken` queries MongoDB (`User.findById`) on **every single request**.
3. **Formal Policy Evaluation (`evaluateDocumentAccess`)**:
   Before performing any document action (viewing, downloading, versioning, sharing, deleting), controllers invoke:
   `const access = await AuthorizationEngine.evaluateDocumentAccess(user, doc);`
4. **Strict Role Ceiling Invariant**:
   The engine enforces:
   $$\text{EffectiveAccess} = \min(\text{GrantedPermission}, \text{RoleCeiling})$$
   - If `user.role === 'Viewer'`, the user's maximum ability is strictly capped at `view`. Even if an owner grants `edit` permission to a Viewer, `canEdit`, `canDelete`, `canRestore`, and `canUploadVersion` evaluate to `false`.
5. **Fail-Closed Default**:
   If a user has neither ownership nor any matching direct or group share, `access.hasAccess` evaluates to `false`. The API responds with `404 Not Found` (rather than `403 Forbidden`) to prevent identifier probing and existence disclosure.

---

## 4. Full Life Cycle of a Temporary Public Share Link

```mermaid
stateDiagram-v2
    [*] --> Active : Creator (Owner/Admin) specifies duration (e.g. 15m, 1h, 24h)
    Active --> Expired : Clock reaches expiresAt
    Active --> Revoked : Creator manually revokes early
    Active --> Revoked : Target document moved to Trash
    Expired --> [*] : Access Terminated (HTTP 410)
    Revoked --> [*] : Access Terminated (HTTP 410)
```

1. **Creation**:
   - Only document owners and Admins can create a temporary link.
   - Creator selects expiration duration ($\Delta t \in [1\text{m}, 43200\text{m}]$).
   - Server generates a 256-bit cryptographically random token (`uuidv4() + uuidv4()`), computes `expiresAt = now + duration`, and stores it in MongoDB.
2. **Use**:
   - An unauthenticated recipient accesses `/shared/:token` or calls `GET /api/public/shares/:token`.
   - The server validates:
     - Token exists.
     - `isRevoked === false`.
     - `new Date() <= expiresAt`.
     - Referenced document exists and `isDeleted === false`.
   - If valid, the recipient receives view-only metadata and a stream of the file content.
3. **Enforcement & Recipient Restrictions**:
   - The recipient is given zero authorization headers or sessions.
   - Recipient cannot view version history, cannot upload versions, cannot share, and cannot browse other documents.
4. **Expiry & Real-Time Lockout**:
   - Both the client UI (via live timer polling) and server middleware check `new Date() > expiresAt`.
   - When time expires, subsequent requests return `HTTP 410 Gone` with `{ isExpired: true, error: "This share link has expired." }`.
5. **Early Ending (Revocation)**:
   - The creator can view all active links and click "Revoke Now".
   - The server marks `isRevoked: true` and `revokedAt: new Date()`.
   - If the document is moved to trash, all active links are immediately marked revoked.
6. **Enforcement Boundaries & Trade-Offs Accepted**:
   - *View-Only vs. Saving a Copy*: In HTTP/browser technology, when a file (PDF/CSV/TXT) is transmitted to a browser to be displayed, the client receives the byte stream. While the system prohibits editing, sharing, or account creation, an external user could save or screenshot the rendered content. This is mathematically and technically accepted because preventing client-side caching of rendered pixels requires DRM sandboxing which is out-of-scope for standard web platforms.

---

## 5. Full Life Cycle of a Deleted Document

```mermaid
stateDiagram-v2
    Active --> Trash : Owner/Admin calls DELETE /api/trash/:id
    Trash --> Active : Owner/Admin calls POST /api/trash/:id/restore
    Trash --> Purged : 7 Days Elapsed (TrashPurgeService)
    Trash --> Purged : Owner/Admin calls DELETE /api/trash/:id/permanent
    Purged --> [*] : Physical files deleted from disk & DB records erased
```

1. **Deletion (Soft Delete)**:
   - When an authorized owner or admin deletes a document, it is not erased.
   - `doc.isDeleted` is set to `true`, `doc.deletedAt = new Date()`, `doc.deletedBy = user._id`, and `doc.purgeAfter = new Date(now + 7 * 24 * 3600 * 1000)`.
   - Any active temporary share links are revoked immediately.
2. **Access During Trash Period**:
   - **Non-owner Viewers and Editors who previously had access**: Can see the document name, who deleted it, and when in their trash view (`isTrashMetadataOnly: true`). They **cannot** view, download, or restore the document content.
   - **Owner & Admins**: Can view full content, download, restore, or permanently erase.
   - **Unrelated users**: Document remains completely invisible.
3. **Restoration**:
   - Owner or Admin triggers restore (`POST /api/trash/:id/restore`).
   - `isDeleted` resets to `false`, `deletedAt`, `deletedBy`, and `purgeAfter` are cleared.
   - All version history, direct shares, and group shares are restored exactly as they were prior to deletion.
4. **Permanent Purge**:
   - After 7 days, `TrashPurgeService` background job queries `purgeAfter <= now`.
   - The service iterates over all versions, unlinks every physical file from disk via `StorageService.deleteFile()`, removes any remaining `ShareLink` records, and deletes the document document from MongoDB.

---

## 6. Real-Time Propagation of Role and Group Changes

- **The Problem**: Traditional JWT systems bake the user's role and groups into token claims. When an admin changes Bob's role from Editor to Viewer, Bob remains an Editor until his token expires hours later.
- **Our Solution**:
  1. The JWT token stores only `userId`.
  2. The `authenticateToken` middleware executes `User.findById(decoded.userId)` on **every incoming HTTP request**.
  3. The `AuthorizationEngine` evaluates groups dynamically via `Group.find({ members: user._id })`.
- **User Experience**:
  - If Alice promotes David to Editor, David's very next click (e.g. Upload File) succeeds immediately with zero sign-out required.
  - If Alice demotes David back to Viewer, David's very next attempt to upload or delete is rejected with `HTTP 403 Forbidden` on the fly.
  - If Alice removes Charlie from "Engineering Team", Charlie loses access to all team documents on his very next request.

---

## 7. Failure Handling & Consistency Guarantees

| Operation | Potential Mid-Way Failure | How the Design Copes |
| :--- | :--- | :--- |
| **New Document Upload** | Multer writes file to disk, but MongoDB insert fails | `try/catch` block in `DocumentController` invokes `StorageService.deleteFile()` on the uploaded file, preventing orphaned files. |
| **New Version Upload** | File is written, but version metadata fails to append | `ConcurrencyService.appendVersionSafely` wraps the operation in a localized lock. If the MongoDB atomic push fails, the newly written version file is cleaned up from disk. |
| **Simultaneous Uploads** | Two users upload v2 of the same document simultaneously | Handled via `ConcurrencyService` mutex + atomic `$push` and `$inc` in MongoDB. Each upload acquires a document lock, computes monotonic version numbers, and updates the pointer without collision. |
| **Permanent Deletion** | MongoDB document deleted, but filesystem crashes before files are removed | Deletion routine deletes physical files first across all versions. Even if a disk unlink fails, `TrashPurgeService` verifies and reconciles on future passes. |

---

## 8. AWS Production Architecture Blueprint

```mermaid
flowchart LR
    CloudFront["AWS CloudFront CDN\n(TLS Termination & Edge Caching)"]
    ALB["Application Load Balancer"]
    ECS["Amazon ECS / Fargate\n(Stateless Express Containers)"]
    S3["Amazon S3 Bucket\n(Encrypted Private Storage)"]
    DocDB["Amazon DocumentDB / MongoDB Atlas\n(Multi-AZ Replica Set)"]
    Secrets["AWS Secrets Manager / KMS"]

    CloudFront -->|Static Frontend Assets| S3
    CloudFront -->|Dynamic API /api/*| ALB
    ALB --> ECS
    ECS --> DocDB
    ECS --> S3
    ECS -.->|Fetch JWT & DB Credentials| Secrets
```

1. **Storage (Amazon S3)**:
   - Replace local disk with an S3 bucket configured with `Block Public Access = true`, default SSE-KMS encryption, and bucket versioning.
2. **Private File Downloads**:
   - Files are never made public.
   - When an authorized user requests a download, the API generates a time-limited **S3 Pre-signed URL** (valid for 60 seconds) with `ResponseContentDisposition: attachment`.
3. **Secrets Management**:
   - Database connection strings, JWT signing keys, and KMS master keys are stored in **AWS Secrets Manager** and injected into ECS task environments at container startup.
4. **Deployment & Orchestration**:
   - Frontend built as static SPA distributed via **AWS S3 + CloudFront CDN**.
   - Backend packaged as Docker container deployed to **AWS ECS Fargate** with an Application Load Balancer and auto-scaling rules.

---

## 9. Distributed Multi-Node Operation Behind a Load Balancer

If this application runs across multiple horizontal container replicas behind an Application Load Balancer:

| Challenge | Root Cause in Single-Node | Multi-Node Production Fix |
| :--- | :--- | :--- |
| **Local Uploads Storage** | Files stored on local container disk `/uploads` are not shared between instances | Store files in **Amazon S3** or mount an **Amazon EFS** (Elastic File System) shared volume across containers. |
| **In-Memory Concurrency Locks** | Node.js `Map`-based mutex in `ConcurrencyService` only locks within a single process | Replace local memory mutex with **Redis Distributed Locks (Redlock)** or rely on MongoDB atomic conditional updates (`findOneAndUpdate` with `lockVersion`). |
| **In-Memory Scheduled Purge** | Multiple containers would run `setInterval` duplicate purge jobs concurrently | Run the trash purge as a decoupled serverless cron job via **AWS EventBridge + AWS Lambda**, or use a distributed task scheduler (e.g. BullMQ on Redis). |
| **Websocket / Live Token Events** | Real-time events sent to one container do not reach clients connected to another | Implement **Redis Pub/Sub** to broadcast expiration and role change events across all server instances. |

---

## 10. Deliberate Omissions & Future Roadmap

### Deliberately Left Out (Scope Boundary)
1. **Self-Registration & Password Reset**: The assessment brief specified fixed seeded accounts with demo credentials.
2. **Cloud S3 in Default Setup**: Kept on local disk for zero-dependency local evaluation without requiring cloud credentials or billing.
3. **Full In-Browser PDF/Office Editor**: View-only preview is supported; real-time collaborative text editing was omitted in favor of strict version control.

### What We Would Build Next
1. **Webhooks & Slack/Teams Notifications**: Notify users when a document is shared with them or when a new version is uploaded.
2. **Virus & Malware Scanning Pipeline**: Run uploads through an asynchronous ClamAV / AWS GuardDuty container before marking them active.
3. **Granular Watermarking for View-Only Links**: Embed recipient IP, timestamp, and "Confidential" watermarks dynamically across PDF pages when accessed via temporary public share links.
4. **End-to-End Client-Side Encryption (E2EE)**: Zero-knowledge encryption where files are encrypted in the browser with AES-GCM before upload, ensuring even database admins cannot inspect raw document contents.
