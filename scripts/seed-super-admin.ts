import { readFileSync } from "fs";
import { resolve } from "path";
import { MongoClient, ObjectId } from "mongodb";

try {
  const envPath = resolve(import.meta.dirname || __dirname, "../.env");
  const envContent = readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
} catch { /* .env not found, use defaults */ }

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27117/blnk";
const EMAIL = "superadmin@blnk.local";
const PASSWORD = "superadmin123";
const NAME = "Super Admin";

async function main() {
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const db = client.db();

  // Delete old broken records
  const existing = await db.collection("user").findOne({ email: EMAIL });
  if (existing) {
    await db.collection("account").deleteMany({ accountId: String(existing._id) });
    await db.collection("user").deleteOne({ _id: existing._id });
    console.log("Deleted old broken records.");
  }

  // Use better-auth to create user properly
  const { createAuth } = await import("../src/lib/auth/server");
  const { getMongoDb } = await import("../src/lib/db");
  const mongodb = await getMongoDb();
  const auth = createAuth(mongodb);

  const result = await auth.api.createUser({
    body: {
      email: EMAIL,
      password: PASSWORD,
      name: NAME,
      role: "user",
    },
  });

  console.log("User created via better-auth:", result.user.id);

  // Now set the role to superAdmin and emailVerified
  await db.collection("user").updateOne(
    { _id: new ObjectId(result.user.id) },
    { $set: { role: "superAdmin", emailVerified: true } }
  );

  console.log("Super admin created:");
  console.log(`  Email:    ${EMAIL}`);
  console.log(`  Password: ${PASSWORD}`);
  console.log(`  Role:     superAdmin`);
  console.log("\nSign in at /sign-in with these credentials.");

  await client.close();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
