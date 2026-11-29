# THREAT MODEL NOTE

*A concise evaluation of attack vectors, defenses implemented, and documented risk acceptances.*

```
1. Identifier Guessing / IDOR Attacks: A malicious user iterates MongoDB ObjectIds to inspect or download other users' documents.
   -> DEFENDED: Centralized AuthorizationEngine enforces server-side ownership/sharing checks on every route; requests for unshared documents return 404 with zero metadata leakage.

2. Privilege Escalation via Stale JWT / Role Tampering: A demoted user (e.g. Admin -> Viewer) uses their existing token to upload or delete documents.
   -> DEFENDED: Live database user and role lookups occur on every authenticated request, enforcing immediate role restrictions regardless of token expiration.

3. Path Traversal & Unrestricted File Upload: An attacker uploads executable binaries (.exe, .sh) or uses relative paths (../../etc/passwd) to overwrite system files.
   -> DEFENDED: Strict MIME and extension validation (PDF, CSV, TXT only), 5 MB payload limits, and UUID content-addressed disk filenames with normalized paths.

4. Simultaneous Version Overwrite Race Condition: Two concurrent uploads corrupt version history or orphan uploaded files.
   -> DEFENDED: ConcurrencyService serializes version appends with atomic MongoDB push and optimistic lock versioning, guaranteeing monotonic version history.

5. Unauthorized Public Share Abuse: An outsider tries to guess share link tokens or access documents after link expiration or document deletion.
   -> DEFENDED: 256-bit cryptographically secure UUID tokens, active revocation checks, real-time expiration gates, and automatic cascade revocation on document trash.

6. Offline Screen Capture / Client-Side Document Copying: A recipient of a temporary view-only link takes a screenshot or prints the rendered content.
   -> CHOSEN NOT TO HANDLE: In web architectures, once bytes are rendered on client screens, perfect prevention of screenshots or photography is technically impossible without intrusive proprietary client DRM, which is out-of-scope for standard web platforms.
```
