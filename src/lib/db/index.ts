import mongoose from "mongoose";
import { env, assertRuntimeConfig } from "@/lib/env";
import { createLogger } from "@/lib/logger";

const log = createLogger("db");

let connecting: Promise<typeof mongoose> | null = null;

export async function connectMongo(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1 && connecting) return connecting;
  assertRuntimeConfig();
  connecting ??= mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB || undefined,
    bufferCommands: false,
    serverSelectionTimeoutMS: 5_000,
  });
  try {
    const conn = await connecting;
    log.info("mongo connected");
    return conn;
  } catch (err) {
    connecting = null;
    throw err;
  }
}

export async function getMongoDb() {
  await connectMongo();
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB connection has no active db handle");
  return db;
}

function applyJsonTransform(schema: mongoose.Schema) {
  schema.set("toJSON", {
    virtuals: true,
    versionKey: false,
    transform(_doc: unknown, ret: Record<string, unknown>) {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  });
}

export { applyJsonTransform };
