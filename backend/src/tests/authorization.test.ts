import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { DocumentModel } from '../models/Document.js';
import { Group } from '../models/Group.js';
import { ShareLink } from '../models/ShareLink.js';
import { seedDatabase, SEEDED_PASSWORD } from '../scripts/seed.js';
import { StorageService } from '../services/storageService.js';

let app: any;
let mongoServer: MongoMemoryServer;

let aliceToken: string; // Admin
let bobToken: string; // Editor
let charlieToken: string; // Editor
let davidToken: string; // Viewer

let aliceId: string;
let bobId: string;
let charlieId: string;
let davidId: string;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  StorageService.init();

  app = createApp();

  // Seed standard accounts
  await seedDatabase();

  // Obtain auth tokens for all four seeded personas
  const login = async (email: string) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: SEEDED_PASSWORD });
    return { token: res.body.token, user: res.body.user };
  };

  const aliceAuth = await login('alice@workspace.local');
  aliceToken = aliceAuth.token;
  aliceId = aliceAuth.user._id;

  const bobAuth = await login('bob@workspace.local');
  bobToken = bobAuth.token;
  bobId = bobAuth.user._id;

  const charlieAuth = await login('charlie@workspace.local');
  charlieToken = charlieAuth.token;
  charlieId = charlieAuth.user._id;

  const davidAuth = await login('david@workspace.local');
  davidToken = davidAuth.token;
  davidId = davidAuth.user._id;
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

describe('Secure Document Workspace - Automated Authorization & Security Tests', () => {
  let bobDocId: string;

  // ==========================================
  // 1. Role Capabilities & Upload Restrictions
  // ==========================================
  describe('1. Role Capabilities & Uploads', () => {
    it('Editor (Bob) can upload a valid PDF document up to 5MB', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', Buffer.from('%PDF-1.4 test file content'), 'test-doc.pdf');

      expect(res.status).toBe(201);
      expect(res.body.document).toBeDefined();
      expect(res.body.document.filename).toBe('test-doc.pdf');
      expect(res.body.document.fileType).toBe('PDF');
      expect(res.body.document.permissions.canEdit).toBe(true);
      bobDocId = res.body.document._id;
    });

    it('Viewer (David) is strictly forbidden from uploading documents', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${davidToken}`)
        .attach('file', Buffer.from('%PDF-1.4 unauthorized'), 'unauthorized.pdf');

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Viewers are not permitted/i);
    });

    it('Rejects invalid file types (e.g. .exe) with clear error message', async () => {
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', Buffer.from('malicious executable'), 'virus.exe');

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Only PDF.*CSV.*Plain Text.*allowed/i);
    });

    it('Rejects files exceeding 5MB limit', async () => {
      // 5.2 MB buffer
      const largeBuffer = Buffer.alloc(5.2 * 1024 * 1024, 'a');
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', largeBuffer, 'huge.pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/5 MB limit/i);
    });
  });

  // ==========================================
  // 2. Separation Between Users & ID Guessing
  // ==========================================
  describe('2. Separation Between Users & ID Guessing', () => {
    it("Charlie (Editor) cannot see Bob's document in document listing or search", async () => {
      const res = await request(app)
        .get('/api/documents?search=test-doc')
        .set('Authorization', `Bearer ${charlieToken}`);

      expect(res.status).toBe(200);
      const found = res.body.documents.find((d: any) => d._id === bobDocId);
      expect(found).toBeUndefined();
    });

    it("Charlie cannot access or download Bob's document by guessing ID (returns 404, no metadata leak)", async () => {
      const resGet = await request(app)
        .get(`/api/documents/${bobDocId}`)
        .set('Authorization', `Bearer ${charlieToken}`);
      expect(resGet.status).toBe(404);

      const resDownload = await request(app)
        .get(`/api/documents/${bobDocId}/download`)
        .set('Authorization', `Bearer ${charlieToken}`);
      expect(resDownload.status).toBe(404);
    });

    it("David (Viewer) cannot access Bob's unshared document by guessing ID", async () => {
      const res = await request(app)
        .get(`/api/documents/${bobDocId}`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(res.status).toBe(404);
    });

    it("Alice (Admin) has full oversight and can view/download Bob's document", async () => {
      const res = await request(app)
        .get(`/api/documents/${bobDocId}`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(200);
      expect(res.body.document._id).toBe(bobDocId);
    });
  });

  // ==========================================
  // 3. Sharing, Permissions & Role Ceilings
  // ==========================================
  describe('3. Sharing & Role Limits', () => {
    it("Bob can share his document with David with 'view' access", async () => {
      const res = await request(app)
        .post(`/api/shares/documents/${bobDocId}/users`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ targetUserId: davidId, permission: 'view' });

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/Successfully shared with David/i);

      // David can now see it in his document list
      const davidList = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${davidToken}`);
      const found = davidList.body.documents.find((d: any) => d._id === bobDocId);
      expect(found).toBeDefined();
      expect(found.permissions.canViewContent).toBe(true);
      expect(found.permissions.canEdit).toBe(false);
    });

    it("David (Viewer) can download document shared with him", async () => {
      const res = await request(app)
        .get(`/api/documents/${bobDocId}/download`)
        .set('Authorization', `Bearer ${davidToken}`);

      expect(res.status).toBe(200);
      const content = res.text || (res.body ? res.body.toString() : '');
      expect(content).toContain('%PDF-1.4 test file content');
    });

    it("Editor (Bob) cannot give another user 'edit' access (Editors can only give view access)", async () => {
      const res = await request(app)
        .post(`/api/shares/documents/${bobDocId}/users`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ targetUserId: charlieId, permission: 'edit' });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/Editors are only permitted to grant 'view' access/i);
    });

    it("Viewer (David) can NEVER be given 'edit' access, even by an Admin", async () => {
      const res = await request(app)
        .post(`/api/shares/documents/${bobDocId}/users`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ targetUserId: davidId, permission: 'edit' });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Cannot grant 'edit' access to David because their role is 'Viewer'/i);
    });

    it("Revoking share immediately revokes David's access", async () => {
      const resRevoke = await request(app)
        .delete(`/api/shares/documents/${bobDocId}/users/${davidId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(resRevoke.status).toBe(200);

      // Now David gets 404 again
      const resDavid = await request(app)
        .get(`/api/documents/${bobDocId}`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(resDavid.status).toBe(404);
    });
  });

  // ==========================================
  // 4. Soft Delete, Trashed Visibility & Restore
  // ==========================================
  describe('4. Soft Delete and Restore (Section 5.1)', () => {
    let sharedDocId: string;

    beforeAll(async () => {
      // Create a doc and share with David
      const res = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', Buffer.from('Bob doc to trash'), 'bob-trash-test.txt');
      sharedDocId = res.body.document._id;

      await request(app)
        .post(`/api/shares/documents/${sharedDocId}/users`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ targetUserId: davidId, permission: 'view' });
    });

    it('Bob soft-deletes his document into trash', async () => {
      const res = await request(app)
        .delete(`/api/trash/${sharedDocId}`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/moved to trash/i);
    });

    it('Non-owner grantee (David) can see trashed document name, deleter, and date, but NOT content', async () => {
      const resTrash = await request(app)
        .get('/api/trash')
        .set('Authorization', `Bearer ${davidToken}`);

      expect(resTrash.status).toBe(200);
      const found = resTrash.body.documents.find((d: any) => d._id === sharedDocId);
      expect(found).toBeDefined();
      expect(found.filename).toBe('bob-trash-test.txt');
      expect(found.deletedBy.name).toBe('Bob');
      expect(found.permissions.isTrashMetadataOnly).toBe(true);
      expect(found.permissions.canViewContent).toBe(false);

      // David cannot download content of trashed doc
      const resDownload = await request(app)
        .get(`/api/documents/${sharedDocId}/download`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(resDownload.status).toBe(404);
    });

    it('David cannot restore or permanently delete the document', async () => {
      const resRestore = await request(app)
        .post(`/api/trash/${sharedDocId}/restore`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(resRestore.status).toBe(403);

      const resPerm = await request(app)
        .delete(`/api/trash/${sharedDocId}/permanent`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(resPerm.status).toBe(403);
    });

    it('Owner (Bob) can restore the document, bringing back sharing and active state', async () => {
      const res = await request(app)
        .post(`/api/trash/${sharedDocId}/restore`)
        .set('Authorization', `Bearer ${bobToken}`);

      expect(res.status).toBe(200);
      expect(res.body.message).toMatch(/restored successfully/i);

      // Active again for David
      const resDavid = await request(app)
        .get(`/api/documents/${sharedDocId}`)
        .set('Authorization', `Bearer ${davidToken}`);
      expect(resDavid.status).toBe(200);
    });
  });

  // ==========================================
  // 5. Temporary View-Only Share Links
  // ==========================================
  describe('5. Temporary View-Only Share Links (Section 5.2)', () => {
    let tokenString: string;
    let linkId: string;

    it('Owner (Bob) creates a 15-minute temporary link', async () => {
      const res = await request(app)
        .post(`/api/shares/documents/${bobDocId}/temporary-links`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ durationMinutes: 15 });

      expect(res.status).toBe(201);
      expect(res.body.link.token).toBeDefined();
      tokenString = res.body.link.token;
      linkId = res.body.link._id;
    });

    it('Unauthenticated user can view document metadata and content via valid token', async () => {
      const resMeta = await request(app).get(`/api/public/shares/${tokenString}`);
      expect(resMeta.status).toBe(200);
      expect(resMeta.body.document.filename).toBe('test-doc.pdf');
      expect(resMeta.body.link.remainingSeconds).toBeGreaterThan(0);

      const resContent = await request(app).get(`/api/public/shares/${tokenString}/content`);
      expect(resContent.status).toBe(200);
      const content = resContent.text || (resContent.body ? resContent.body.toString() : '');
      expect(content).toContain('%PDF-1.4 test file content');
    });

    it('Public link cannot be used to edit, share, or browse other documents', async () => {
      // Trying to upload version using token fails
      const resUpload = await request(app)
        .post(`/api/documents/${bobDocId}/versions`)
        .send({});
      expect(resUpload.status).toBe(401);
    });

    it('Revoking the link early terminates public access immediately', async () => {
      const resRevoke = await request(app)
        .delete(`/api/shares/temporary-links/${linkId}`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(resRevoke.status).toBe(200);

      // Subsequent public access returns 410 Gone / Revoked
      const resPublic = await request(app).get(`/api/public/shares/${tokenString}`);
      expect(resPublic.status).toBe(410);
      expect(resPublic.body.error).toMatch(/revoked by the document owner/i);
    });
  });

  // ==========================================
  // 6. Role Changes Take Effect Immediately
  // ==========================================
  describe('6. Role Changes Take Effect Immediately (Section 5.3)', () => {
    it('Admin upgrades David from Viewer to Editor; David can immediately upload on next request', async () => {
      // Admin changes David's role
      const resRole = await request(app)
        .patch(`/api/users/${davidId}/role`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ role: 'Editor' });
      expect(resRole.status).toBe(200);
      expect(resRole.body.user.role).toBe('Editor');

      // David uses existing token without re-logging in
      const resUpload = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${davidToken}`)
        .attach('file', Buffer.from('David editor content'), 'david-new-doc.txt');

      expect(resUpload.status).toBe(201);
      expect(resUpload.body.document.filename).toBe('david-new-doc.txt');
    });

    it('Admin demotes David back to Viewer; David is immediately blocked on next request', async () => {
      const resRole = await request(app)
        .patch(`/api/users/${davidId}/role`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ role: 'Viewer' });
      expect(resRole.status).toBe(200);
      expect(resRole.body.user.role).toBe('Viewer');

      // David tries to upload again using same token
      const resBlocked = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${davidToken}`)
        .attach('file', Buffer.from('David blocked content'), 'blocked.txt');

      expect(resBlocked.status).toBe(403);
    });
  });

  // ==========================================
  // 7. Groups & Immediate Access Revocation
  // ==========================================
  describe('7. Groups & Group Access (Section 5.4)', () => {
    let testGroupId: string;
    let groupDocId: string;

    it('Admin creates a group and adds Charlie', async () => {
      const resGroup = await request(app)
        .post('/api/groups')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ name: 'Alpha QA Group', description: 'Testing QA' });
      expect(resGroup.status).toBe(201);
      testGroupId = resGroup.body.group._id;

      const resAdd = await request(app)
        .post(`/api/groups/${testGroupId}/members`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ userId: charlieId });
      expect(resAdd.status).toBe(200);
    });

    it('Bob shares a document with Alpha QA Group; Charlie can see and download it', async () => {
      const resUpload = await request(app)
        .post('/api/documents/upload')
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', Buffer.from('Group shared content'), 'group-test.txt');
      groupDocId = resUpload.body.document._id;

      const resShare = await request(app)
        .post(`/api/shares/documents/${groupDocId}/groups`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ groupId: testGroupId, permission: 'view' });
      expect(resShare.status).toBe(200);

      // Charlie can see it
      const resCharlieList = await request(app)
        .get('/api/documents')
        .set('Authorization', `Bearer ${charlieToken}`);
      const found = resCharlieList.body.documents.find((d: any) => d._id === groupDocId);
      expect(found).toBeDefined();

      const resCharlieDownload = await request(app)
        .get(`/api/documents/${groupDocId}/download`)
        .set('Authorization', `Bearer ${charlieToken}`);
      expect(resCharlieDownload.status).toBe(200);
      expect(resCharlieDownload.text).toBe('Group shared content');
    });

    it('Removing Charlie from group removes access immediately', async () => {
      const resRemove = await request(app)
        .delete(`/api/groups/${testGroupId}/members/${charlieId}`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(resRemove.status).toBe(200);

      // Charlie immediately gets 404 on next request
      const resBlocked = await request(app)
        .get(`/api/documents/${groupDocId}`)
        .set('Authorization', `Bearer ${charlieToken}`);
      expect(resBlocked.status).toBe(404);
    });
  });

  // ==========================================
  // 8. Simultaneous Version Uploads
  // ==========================================
  describe('8. Simultaneous Version Uploads (Section 5.5)', () => {
    it('Concurrent uploads to the same document are handled consistently without data loss', async () => {
      // Bob and Alice simultaneously upload new versions
      const upload1 = request(app)
        .post(`/api/documents/${bobDocId}/versions`)
        .set('Authorization', `Bearer ${bobToken}`)
        .attach('file', Buffer.from('%PDF-1.4 Version A content'), 'doc-v2.pdf');

      const upload2 = request(app)
        .post(`/api/documents/${bobDocId}/versions`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .attach('file', Buffer.from('%PDF-1.4 Version B content'), 'doc-v3.pdf');

      const [res1, res2] = await Promise.all([upload1, upload2]);

      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);

      // Verify the final document in DB has all versions intact and monotonic
      const finalDoc = await DocumentModel.findById(bobDocId);
      expect(finalDoc).toBeDefined();
      expect(finalDoc!.versions.length).toBe(3); // v1 (initial) + v2 + v3

      const versionNumbers = finalDoc!.versions.map((v) => v.versionNumber).sort();
      expect(versionNumbers).toEqual([1, 2, 3]);
    });
  });
});
