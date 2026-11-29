import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { DocumentModel } from '../models/Document.js';

async function runCleanup() {
  await connectDatabase();
  const docs = await DocumentModel.find();
  const referenced = new Set<string>();

  for (const d of docs) {
    if (d.storagePath) referenced.add(d.storagePath);
    for (const v of d.versions) {
      if (v.storagePath) referenced.add(v.storagePath);
    }
  }

  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    console.log('No uploads directory found.');
    await disconnectDatabase();
    process.exit(0);
  }

  const files = fs.readdirSync(uploadsDir);
  let removed = 0;
  for (const file of files) {
    if (!referenced.has(file)) {
      try {
        fs.unlinkSync(path.join(uploadsDir, file));
        removed++;
      } catch (err) {
        console.error(`Error deleting ${file}:`, err);
      }
    }
  }

  console.log(`[Cleanup] Active referenced documents: ${referenced.size}. Cleaned up ${removed} orphaned test files.`);
  await disconnectDatabase();
  process.exit(0);
}

runCleanup();
