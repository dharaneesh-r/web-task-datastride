import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { seedDatabase } from './scripts/seed.js';
import { TrashPurgeService } from './services/trashPurgeService.js';
import { StorageService } from './services/storageService.js';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    StorageService.init();

    // Connect to database
    await connectDatabase();

    // Automatically seed default workspace users and demo assets
    await seedDatabase();

    // Start background auto-purge scheduler for 7-day trash cleanup
    TrashPurgeService.startScheduler();

    const app = createApp();

    app.listen(PORT, () => {
      console.log(`===================================================`);
      console.log(`🚀 Secure Document Workspace API running on port ${PORT}`);
      console.log(`📡 URL: http://localhost:${PORT}`);
      console.log(`🩺 Health: http://localhost:${PORT}/api/health`);
      console.log(`===================================================`);
    });
  } catch (error) {
    console.error('Fatal error starting server:', error);
    process.exit(1);
  }
};

startServer();
