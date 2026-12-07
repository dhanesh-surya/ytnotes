/**
 * Create (or promote) an admin account.
 * Usage: npm run seed:admin -- --email you@example.com --password "long-password" --name "You"
 * Idempotent: existing users are only promoted to admin.
 */
import { getAuth } from "@/lib/auth/server";
import { getMongoDb, connectMongo } from "@/lib/db";

function arg(name: string, fallback?: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  const val = process.env[name.toUpperCase()];
  if (val) return val;
  if (fallback) return fallback;
  console.error(`Missing --${name}`);
  process.exit(1);
}

async function main() {
  const email = arg("email");
  const password = arg("password");
  const name = arg("name", email.split("@")[0]);

  await connectMongo();
  const auth = await getAuth();

  const res = await auth.api.signUpEmail({ body: { name, email, password } });
  if (res && "message" in (res as object) && !("user" in (res as object))) {
    console.log("Sign-up reported an issue (account may already exist) — continuing to promote.");
  }

  const db = await getMongoDb();
  const r = await db.collection("user").updateOne(
    { email },
    { $set: { role: "admin", emailVerified: true, updatedAt: new Date() } }
  );
  console.log(`✓ Admin ready: ${email} (matched=${r.matchedCount} modified=${r.modifiedCount})`);
  console.log("  You can now sign in; sessions with role=admin can reach /api/auth/admin/* endpoints.");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
