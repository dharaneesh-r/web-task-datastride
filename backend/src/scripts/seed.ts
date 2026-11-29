import dotenv from 'dotenv';
dotenv.config();

import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import { User, IUser } from '../models/User.js';
import { Group } from '../models/Group.js';
import { DocumentModel } from '../models/Document.js';
import { StorageService } from '../services/storageService.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';

export const SEEDED_PASSWORD = 'Password123!';

export const SEEDED_USERS = [
  {
    name: 'Alice',
    email: 'alice@workspace.local',
    role: 'Admin' as const,
    intent: 'Full oversight of all documents and users.',
  },
  {
    name: 'Bob',
    email: 'bob@workspace.local',
    role: 'Editor' as const,
    intent: 'Can add and manage their own documents.',
  },
  {
    name: 'Charlie',
    email: 'charlie@workspace.local',
    role: 'Editor' as const,
    intent: 'Same as Bob; used to test separation between users.',
  },
  {
    name: 'David',
    email: 'david@workspace.local',
    role: 'Viewer' as const,
    intent: 'Can only see what others make available to them.',
  },
];

export const seedDatabase = async (): Promise<void> => {
  console.log('[Seed] Checking seeded accounts and initial workspace data...');
  StorageService.init();

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(SEEDED_PASSWORD, salt);

  const userMap = new Map<string, IUser>();

  for (const u of SEEDED_USERS) {
    let user = await User.findOne({ email: u.email });
    if (!user) {
      user = await User.create({
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
      });
      console.log(`[Seed] Created seeded user: ${u.name} (${u.role}) - ${u.email}`);
    } else {
      // Ensure role is preserved as required
      user.role = u.role;
      user.passwordHash = passwordHash;
      await user.save();
    }
    userMap.set(u.name, user);
  }

  const alice = userMap.get('Alice')!;
  const bob = userMap.get('Bob')!;
  const charlie = userMap.get('Charlie')!;
  const david = userMap.get('David')!;

  // Seed default groups if none exist
  let engGroup = await Group.findOne({ name: 'Engineering Team' });
  if (!engGroup) {
    engGroup = await Group.create({
      name: 'Engineering Team',
      description: 'Core product engineering and architecture team',
      members: [alice._id, bob._id, charlie._id],
      createdBy: alice._id,
    });
    console.log('[Seed] Created Engineering Team group');
  }

  let auditGroup = await Group.findOne({ name: 'Auditors & Stakeholders' });
  if (!auditGroup) {
    auditGroup = await Group.create({
      name: 'Auditors & Stakeholders',
      description: 'External view-only auditors',
      members: [david._id],
      createdBy: alice._id,
    });
    console.log('[Seed] Created Auditors group');
  }

  // Seed sample documents if database has 0 documents
  const existingDocsCount = await DocumentModel.countDocuments();
  if (existingDocsCount === 0) {
    console.log('[Seed] Seeding sample initial documents for Bob, Charlie, and Alice...');

    // 1. Bob's Q3 Financial Overview (CSV)
    const csvContent = `Quarter,Revenue,Expenses,NetProfit,Margin\nQ1,120000,85000,35000,29.1%\nQ2,145000,92000,53000,36.5%\nQ3,180000,105000,75000,41.6%`;
    const csvFilename = 'q3-financial-overview.csv';
    const csvSaved = await StorageService.saveFile({
      originalname: csvFilename,
      mimetype: 'text/csv',
      size: Buffer.byteLength(csvContent),
      buffer: Buffer.from(csvContent),
    } as any);

    await DocumentModel.create({
      filename: csvFilename,
      fileType: 'CSV',
      mimeType: 'text/csv',
      size: csvSaved.size,
      owner: bob._id,
      storagePath: csvSaved.storagePath,
      currentVersion: 1,
      versions: [
        {
          versionNumber: 1,
          storagePath: csvSaved.storagePath,
          filename: csvFilename,
          mimeType: 'text/csv',
          size: csvSaved.size,
          uploadedBy: bob._id,
          uploadedAt: new Date(),
        },
      ],
      directShares: [
        {
          user: david._id,
          permission: 'view',
          sharedBy: bob._id,
          sharedAt: new Date(),
        },
      ],
      groupShares: [],
      isDeleted: false,
    });

    // 2. Bob's System Architecture Guide (TXT)
    const txtContent = `SECURE DOCUMENT WORKSPACE ARCHITECTURE NOTES\n============================================\nOwner: Bob\nStrict access controls enforced server-side.\nRole-based and document-level permission matrix active.\nSoft-delete enables safe 7-day retention period.`;
    const txtFilename = 'system-architecture-notes.txt';
    const txtSaved = await StorageService.saveFile({
      originalname: txtFilename,
      mimetype: 'text/plain',
      size: Buffer.byteLength(txtContent),
      buffer: Buffer.from(txtContent),
    } as any);

    await DocumentModel.create({
      filename: txtFilename,
      fileType: 'TXT',
      mimeType: 'text/plain',
      size: txtSaved.size,
      owner: bob._id,
      storagePath: txtSaved.storagePath,
      currentVersion: 1,
      versions: [
        {
          versionNumber: 1,
          storagePath: txtSaved.storagePath,
          filename: txtFilename,
          mimeType: 'text/plain',
          size: txtSaved.size,
          uploadedBy: bob._id,
          uploadedAt: new Date(),
        },
      ],
      directShares: [],
      groupShares: [
        {
          group: engGroup._id,
          permission: 'edit',
          sharedBy: bob._id,
          sharedAt: new Date(),
        },
      ],
      isDeleted: false,
    });

    // 3. Charlie's Private Research Document (PDF mock)
    const pdfContent = `%PDF-1.4\n%Charlie's Private Product Research\n1 0 obj\n<< /Title (Charlie Research) >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF`;
    const pdfFilename = 'charlie-product-research.pdf';
    const pdfSaved = await StorageService.saveFile({
      originalname: pdfFilename,
      mimetype: 'application/pdf',
      size: Buffer.byteLength(pdfContent),
      buffer: Buffer.from(pdfContent),
    } as any);

    await DocumentModel.create({
      filename: pdfFilename,
      fileType: 'PDF',
      mimeType: 'application/pdf',
      size: pdfSaved.size,
      owner: charlie._id,
      storagePath: pdfSaved.storagePath,
      currentVersion: 1,
      versions: [
        {
          versionNumber: 1,
          storagePath: pdfSaved.storagePath,
          filename: pdfFilename,
          mimeType: 'application/pdf',
          size: pdfSaved.size,
          uploadedBy: charlie._id,
          uploadedAt: new Date(),
        },
      ],
      directShares: [],
      groupShares: [],
      isDeleted: false,
    });

    console.log('[Seed] Initial sample documents seeded.');
  }

  console.log('[Seed] Database seeding completed successfully.');
};

// If run directly from CLI
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  (async () => {
    try {
      await connectDatabase();
      await seedDatabase();
      await disconnectDatabase();
      process.exit(0);
    } catch (err) {
      console.error('[Seed Error]:', err);
      process.exit(1);
    }
  })();
}
