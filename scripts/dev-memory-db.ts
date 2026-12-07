/**
 * Zero-setup local MongoDB for development (no Docker required).
 * Runs an in-process mongod on port 27117 (matches .env.example guidance).
 * Data lives in a temp dir and disappears when stopped.
 *
 * Usage: npm run dev:db   (keep running while `npm run dev`)
 */
import { MongoMemoryServer } from "mongodb-memory-server";

async function main() {
  const mongod = await MongoMemoryServer.create({
    instance: { port: 27117, dbName: "blnk" },
  });
  console.log(`✔ in-memory MongoDB ready at ${mongod.getUri("blnk")}`);
  console.log("  waiting for connections — Ctrl+C to stop");
  const stop = async () => {
    await mongod.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  setInterval(() => {}, 1 << 30);
}

main().catch((err) => {
  console.error("Failed to start in-memory MongoDB:", err);
  process.exit(1);
});
