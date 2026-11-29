# KNOWN LIMITATIONS & HONEST TECHNICAL DISCLOSURES

**Secure Document Workspace**  
*Explicit, transparent documentation of system boundaries and non-implemented behaviors.*

---

1. **Local Filesystem Storage (Non-Distributed Node)**:
   - *Current Implementation*: Uploaded files are persisted on the local server filesystem under the `uploads/` directory with UUID-prefixed filenames.
   - *Limitation*: If scaled to multiple server instances behind a load balancer without Docker volume mapping or Amazon S3, an upload served by Instance A would not be downloadable from Instance B.
   - *Mitigation Documented*: For production, Amazon S3 pre-signed URLs or an Amazon EFS mount should replace local disk storage as detailed in `ARCHITECTURE.md` (Question 8 & 9).

2. **In-Memory Mutex for Simultaneous Uploads**:
   - *Current Implementation*: Version upload race conditions are sequenced using a per-document `Map<string, Promise<void>>` mutex combined with MongoDB's atomic `$push` and `$inc`.
   - *Limitation*: The in-memory mutex coordinates concurrency within a single Node.js process. In a distributed multi-node cluster, two requests hitting different nodes simultaneously would rely solely on MongoDB's atomic version checks.
   - *Mitigation Documented*: In multi-node production, replace the local mutex with Redis Distributed Locks (Redlock).

3. **Background Trash Purge Scheduling**:
   - *Current Implementation*: Trashed documents are automatically purged after 7 days using an active `setInterval` scheduler in `TrashPurgeService` in addition to a MongoDB TTL index on `purgeAfter`.
   - *Limitation*: If the server process is stopped or down, the background interval timer is paused (though the next startup immediately checks and purges expired documents).
   - *Mitigation Documented*: In enterprise AWS environments, run trash purging as an independent AWS EventBridge cron trigger invoking an AWS Lambda function.

4. **Client-Side Document Capture**:
   - *Current Implementation*: View-only temporary share links strip all editing, versioning, and sharing controls.
   - *Limitation*: When a PDF or CSV file is rendered in a recipient's browser, a determined user can print the screen or capture browser cache bytes. Preventing client-side screen capture requires intrusive operating-system-level DRM, which is technically impossible on standard web browsers without native desktop plugins.

5. **No Password Reset / Self-Registration**:
   - *Current Implementation*: Seeded demo personas (Alice, Bob, Charlie, David) are provisioned out of the box with fixed credentials. Self-service password recovery and registration were explicitly designated as out-of-scope by the assessment brief.
