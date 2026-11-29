# DECISION NOTES & ENGINEERING REFLECTIONS

**Secure Document Workspace**  
*Technical Decisions, Corrections to AI-Generated Code, and Verification Strategy*

---

## 1. Key Technical Architecture Decisions

1. **Express.js with MVC Architecture for Backend**:
   - Chose React for frontend and Express.js for backend to enforce clear separation of concerns.
   - Designed a clean MVC structure:
     - `models/`: Mongoose schemas with compound indexes and TTL purge indexes.
     - `views/`: View transformers (`DocumentView`, `UserView`) preventing sensitive data leaks (e.g. hiding version histories, storage paths, and downloads from trashed document metadata views).
     - `controllers/`: Thin request/response orchestrators.
     - `services/`: Encapsulated domain logic (`AuthorizationEngine`, `ConcurrencyService`, `StorageService`, `TrashPurgeService`, `CsvService`, `AuditService`).
2. **Live Database Authorization vs. Token Claims**:
   - To satisfy Requirement 5.3 ("Role changes take effect immediately"), we deliberately refrained from relying on JWT role claims for authorization decisions.
   - Instead, the `authenticateToken` middleware verifies token authenticity and immediately queries MongoDB for the live user record. If an admin changes David's role from Viewer to Editor, David's very next action recognizes the new role without requiring re-authentication.
3. **Fail-Closed 404 Invisibility**:
   - Requirement 4.2 states: *"A document someone is not allowed to see must be invisible to them in every way: in lists, search, counts, and direct requests."*
   - Returning `403 Forbidden` on direct requests (`GET /api/documents/:id`) would reveal that the document exists to an attacker guessing IDs. We strictly return `404 Not Found` when a user lacks access.
4. **Dual MongoDB Connectivity (Production URI + Zero-Config Memory Server)**:
   - In production or Docker, the backend connects to MongoDB via `MONGODB_URI`.
   - For standalone local runs or evaluation without requiring a pre-installed MongoDB daemon, the database layer automatically spins up an in-memory MongoDB instance via `mongodb-memory-server`.

---

## 2. AI-Generated Code Corrections & Critical Fixes

During the development and automated testing cycles, several subtle AI-generated patterns and bugs were detected and explicitly corrected:

### Correction 1: Populated Mongoose Document Comparison Bug in `AuthorizationEngine`
- **Initial AI Output**:
  ```ts
  const userIdStr = user._id.toString();
  const ownerIdStr = doc.owner.toString();
  const isOwner = userIdStr === ownerIdStr;
  ```
- **The Bug**:
  In `DocumentController.ts`, after creating a document or finding it, `.populate('owner', 'name email role')` was invoked. When a Mongoose reference is populated, `doc.owner` is no longer an `ObjectId`—it is a populated `User` document! Calling `.toString()` on a populated object returns `"[object Object]"` instead of the hex ID string. Consequently, `isOwner` evaluated to `false`, stripping owners of their legitimate permissions!
- **The Correction**:
  Implemented a resilient helper `getIdString`:
  ```ts
  const getIdString = (val: any): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    if (val._id) return val._id.toString();
    return val.toString();
  };
  ```
  Applied this across all ownership, direct share, and group share comparisons.

### Correction 2: Supertest Binary Download Buffer Parsing
- **Initial AI Output**:
  In automated test assertions for `GET /api/documents/:id/download` and `GET /api/public/shares/:token/content`:
  ```ts
  expect(res.text).toContain('%PDF-1.4 test file content');
  ```
- **The Bug**:
  Because the backend controller streams binary files using `res.download()` with `application/pdf`, Supertest stores the binary payload in `res.body` as a Buffer rather than populating `res.text`. This caused the test assertion to receive `undefined` and fail.
- **The Correction**:
  Updated the test suite to safely read from Buffer:
  ```ts
  const content = res.text || (res.body ? res.body.toString('utf-8') : '');
  expect(content).toContain('%PDF-1.4 test file content');
  ```

### Correction 3: Strict Role Ceiling Enforcement in Group Sharing
- **Initial AI Output**:
  Group shares checked if a group granted `edit` access and directly assigned `edit` to the user.
- **The Bug**:
  Requirement 3 explicitly dictates: *"A document-level permission can never give a person more power than their role allows. Viewers can never create, change or remove anything, regardless of what is shared with them."* If a group has `edit` permissions on a document and a user with the role of `Viewer` is in that group, assigning `edit` would violate the core role constraint.
- **The Correction**:
  Enforced a post-evaluation cap in `AuthorizationEngine`:
  ```ts
  if (isViewer) {
    grantedPermission = 'view';
  }
  ```
  Additionally, in `ShareController`, attempts by an editor to share with `edit` access or any attempt to give `edit` access to a Viewer are blocked with validation errors.

### Correction 4: ESM `bcrypt.compare` Resolution on CommonJS Modules
- **Initial AI Output**:
  In `backend/src/models/User.ts`, password verification dynamically imported `bcryptjs`:
  ```ts
  const bcrypt = await import('bcryptjs');
  return bcrypt.compare(candidate, this.passwordHash);
  ```
- **The Bug**:
  In Node.js ES Modules, `bcryptjs` is distributed as CommonJS. Dynamic `import('bcryptjs')` returns an ESM module namespace object `{ default: { compare: ... } }`. Therefore, `bcrypt.compare` was `undefined`, throwing `TypeError: bcrypt.compare is not a function` on user login.
- **The Correction**:
  Imported `bcrypt from 'bcryptjs'` and resolved the compare function safely across both CommonJS and ESM environments:
  ```ts
  const compareFn = (bcrypt as any).compare || (bcrypt as any).default?.compare;
  return compareFn(candidate, this.passwordHash);
  ```

### Correction 5: Eliminating OS Dark-Mode Bleed for a Pure Light Workspace
- **Initial AI Output**:
  Frontend components contained `dark:*` Tailwind utility classes alongside light styling.
- **The Bug**:
  When dark-mode was removed from `tailwind.config.js`, Tailwind v3 defaulted to `darkMode: 'media'`. On operating systems with Dark Mode enabled (such as Windows system preferences), the browser automatically evaluated media queries and applied dark background cards (`bg-slate-900`) and dark tables, disrupting the clean white theme requested.
- **The Correction**:
  Configured `darkMode: 'class'` in `tailwind.config.js` and removed all 329 `dark:*` class occurrences from every frontend component, locking the interface permanently to a crisp, professional white SaaS design.

---

## 3. How the Implementation Was Verified

1. **Automated Test Suite (Jest + Supertest)**:
   - Developed 27 comprehensive tests in `backend/src/tests/authorization.test.ts`.
   - Verified 100% pass rate covering:
     - Document upload restrictions per role (Admin, Editor, Viewer).
     - File type validation (PDF, CSV, TXT) and 5MB size ceiling.
     - Separation between users (Charlie cannot see Bob's files).
     - ID guessing prevention (returns 404 with zero metadata leak).
     - Direct user sharing and role ceilings (Viewers can never be given edit access).
     - Soft delete, 7-day retention schedule, and trash metadata visibility for non-owner grantees.
     - Temporary public share links, countdown expiration, and early revocation.
     - Immediate role changes without logout (David upgraded to Editor can upload immediately; demoted to Viewer is blocked immediately).
     - User group creation, sharing inheritance, and immediate access loss upon group removal.
     - Simultaneous version uploads race condition handled monotonically without data loss.
2. **Build Verification**:
   - Frontend built cleanly to production bundle (`tsc && vite build`).
   - Backend built cleanly to production distribution (`tsc`).
3. **Docker Verification**:
   - Authored complete `Dockerfile` for backend, `Dockerfile` with Nginx for frontend, and `docker-compose.yml` linking MongoDB, Backend, and Frontend.
