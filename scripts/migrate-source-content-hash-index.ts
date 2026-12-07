import mongoose from "mongoose";
import { connectMongo } from "@/lib/db";
import {
  Source,
  sourceContentHashIndex,
  sourceContentHashIndexOptions,
} from "@/lib/db/models/source";

async function main() {
  await connectMongo();
  await Source.collection.createIndex(sourceContentHashIndex, sourceContentHashIndexOptions);
  const indexes = await Source.collection.indexes();
  const legacyName = "userId_1_contentHash_1";
  const legacy = indexes.find((index) => index.name === legacyName);
  if (legacy?.unique && legacy.sparse) {
    try {
      await Source.collection.dropIndex(legacyName);
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === 27)) throw error;
    }
  }
  console.log("Source content hash index is up to date.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
