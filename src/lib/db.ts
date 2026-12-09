import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongoose: MongooseCache | undefined;
}

const cached: MongooseCache =
  global.mongoose ?? (global.mongoose = { conn: null, promise: null });

async function getResolvedUri(): Promise<string> {
  if (!MONGODB_URI) {
    throw new Error(
      "Please define the MONGODB_URI environment variable inside .env.local",
    );
  }
  // Let the MongoDB driver resolve SRV/TXT records and merge URI options.
  // Hand-rewriting this URI duplicated retryWrites/w and discarded TXT options.
  return MONGODB_URI;
}

async function connectToMongo(): Promise<typeof mongoose> {
  const uri = await getResolvedUri();
  return mongoose.connect(uri, { bufferCommands: false });
}

async function dbConnect(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = connectToMongo();
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

export default dbConnect;
