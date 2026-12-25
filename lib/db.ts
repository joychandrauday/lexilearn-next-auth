import mongoose from 'mongoose';

declare global {
  var mongooseCache: typeof mongoose | undefined;
  var mongoosePromise: Promise<typeof mongoose> | undefined;
}

const MONGODB_URI = process.env.MONGODB_URI || '';

if (!MONGODB_URI) {
  console.warn('MONGODB_URI not set');
}

export async function connectDb() {
  if (global.mongooseCache && mongoose.connection.readyState === 1) {
    return global.mongooseCache;
  }

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not set. Add it to .env.local.');
  }

  if (!global.mongoosePromise) {
    global.mongoosePromise = mongoose
      .connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 12000,
        connectTimeoutMS: 12000,
        socketTimeoutMS: 20000,
        maxPoolSize: 15,
        family: 4,
        compressors: ['zlib'],
      })
      .then((conn) => {
        global.mongooseCache = conn;
        return conn;
      })
      .catch((err) => {
        global.mongoosePromise = undefined;
        global.mongooseCache = undefined;
        throw err;
      });
  }

  return global.mongoosePromise;
}
