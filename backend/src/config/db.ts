import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongoMemoryServer: MongoMemoryServer | null = null;

export const connectDatabase = async (): Promise<string> => {
  const uriFromEnv = process.env.MONGODB_URI;

  if (uriFromEnv) {
    try {
      console.log(`[Database] Connecting to configured MongoDB: ${uriFromEnv}...`);
      await mongoose.connect(uriFromEnv);
      console.log('[Database] Successfully connected to MongoDB.');
      return uriFromEnv;
    } catch (err: any) {
      console.warn(`[Database] Failed to connect to ${uriFromEnv}: ${err.message}.`);
      console.log('[Database] Falling back to automated in-memory MongoDB instance...');
    }
  }

  // Fallback to MongoMemoryServer for flawless zero-dependency local execution
  try {
    mongoMemoryServer = await MongoMemoryServer.create();
    const memoryUri = mongoMemoryServer.getUri();
    await mongoose.connect(memoryUri);
    console.log(`[Database] Connected to automated MongoMemoryServer at ${memoryUri}`);
    return memoryUri;
  } catch (err: any) {
    console.error('[Database] Failed to initialize database:', err);
    throw err;
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
    if (mongoMemoryServer) {
      await mongoMemoryServer.stop();
      mongoMemoryServer = null;
    }
    console.log('[Database] Disconnected.');
  } catch (err) {
    console.error('[Database] Error disconnecting database:', err);
  }
};
