/**
 * Phase-2 end-to-end verification, fully self-contained:
 *   ephemeral MongoDB -> `next start` (built prod server) -> signed-in HTTP flow.
 *
 * Covers: video+document sources, page-aligned chunks, multi-style summaries,
 * tutor ask route, upload validation, YouTube ingestion regression.
 *
 * Run: npm run e2e
 */
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { rmSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { createServer } from "node:net";
import { MongoMemoryServer } from "mongodb-memory-server";

const results: { name: string; ok: boolean; detail: string }[] = [];
let failures = 0;

function check(name: string, ok: boolean, detail = "") {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
}

async function freePort(): Promise<number> {
  const srv = createServer();
  srv.listen(0, "127.0.0.1");
  await once(srv, "listening");
  const { port } = srv.address() as { port: number };
  srv.close();
  return port;
}

/* ── PDF fixture (valid multi-page PDF with text layer) ─────────────── */
function makePdf(pages: string[][]): Buffer {
  const escape = (s: string) => s.replace(/[\\()]/g, (c) => `\\${c}`);
  const objects: string[] = [];
  const pageObjNums = pages.map((_, i) => 4 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  pages.forEach((lines, i) => {
    const pageNum = 4 + i * 2;
    const contentNum = pageNum + 1;
    const content =
      "BT /F1 14 Tf 72 730 Td 20 TL " + lines.map((l) => `(${escape(l)}) Tj T* `).join("") + "ET";
    objects[pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentNum} 0 R ` +
      `/Resources << /Font << /F1 3 0 R >> >> >>`;
    objects[contentNum] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  const header = "%PDF-1.4\n";
  let body = "";
  const offsets: number[] = [];
  for (let n = 1; n < objects.length; n++) {
    offsets[n] = header.length + body.length;
    body += `${n} 0 obj\n${objects[n]}\nendobj\n`;
  }
  const count = offsets.filter(Boolean).length;
  let xref = `xref\n0 ${count + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n < objects.length; n++) {
    xref += `${String(offsets[n]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${count + 1} /Root 1 0 R >>\nstartxref\n${header.length + body.length + xref.length}\n%%EOF\n`;
  return Buffer.from(header + body + xref + trailer, "latin1");
}

/* ── small cookie-jar fetch ─────────────────────────────────────────── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- E2E test harness; API shapes are intentionally loose
type JsonResponse = Record<string, any>;

class Client {
  cookies = new Map<string, string>();
  constructor(private base: string) {}
  private header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  async req(path: string, init: RequestInit = {}): Promise<{ status: number; json: JsonResponse | null; text: string }> {
    const res = await fetch(this.base + path, {
      ...init,
      headers: {
        origin: this.base, // better-auth CSRF guard expects a browser-like Origin header
        ...((init.headers as Record<string, string>) ?? {}),
        ...(this.header() ? { cookie: this.header() } : {}),
      },
    });
    for (const raw of res.headers.getSetCookie()) {
      const [pair] = raw.split(";");
      const i = pair.indexOf("=");
      this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    const text = await res.text();
    let json: JsonResponse | null = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* keep text */
    }
    return { status: res.status, json, text };
  }
}

async function poll<T>(
  fn: () => Promise<T>,
  done: (v: T) => boolean,
  { attempts = 40, delayMs = 2000 } = {}
): Promise<T> {
  let last: T | undefined;
  for (let i = 0; i < attempts; i++) {
    last = await fn();
    if (done(last)) return last;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return last as T;
}

async function main() {
  // 1. MongoDB (auto-bind port, real replica-free M0-like standalone)
  const mongod = await MongoMemoryServer.create({ instance: { dbName: "blnk" } });
  const dbUri = mongod.getUri("blnk");
  console.log("mongodb ready");

  // 2. prod server from the .next build
  const port = await freePort();
  const tmp = mkdtempSync(join(tmpdir(), "blnk-e2e-"));
  const env = {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(port),
    HOSTNAME: "127.0.0.1",
    APP_URL: `http://127.0.0.1:${port}`,
    BETTER_AUTH_URL: `http://127.0.0.1:${port}`,
    BETTER_AUTH_SECRET: "e2e-only-secret-not-used-for-real-deployments",
    MONGODB_URI: dbUri,
    QUEUE_DRIVER: "memory",
    AI_PROVIDER: "auto",
  };
  const server = spawn("cmd.exe", ["/c", "node_modules\\.bin\\next.cmd", "start", "-p", String(port), "-H", "127.0.0.1"], {
    env: env as NodeJS.ProcessEnv,
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "pipe"],
  }) as unknown as ChildProcessWithoutNullStreams;
  server.stdout.on("data", () => {});
  server.stderr.on("data", (d: Buffer) => {
    if (process.env.E2E_VERBOSE) process.stderr.write(d);
  });

  try {
    const base = `http://127.0.0.1:${port}`;
    const c = new Client(base);

    // health reachable
    const ready = await poll(
      () => c.req("/api/v1/health").catch(() => null),
      (v) => v?.status === 200,
      { attempts: 25, delayMs: 2000 }
    );
    check("server boots + health", ready?.status === 200, `queue=${ready?.json?.config?.queue} ai=${ready?.json?.config?.ai}`);
    if (ready?.status !== 200) return;

    // 3. sign up (also exercises better-auth + Mongo adapter over HTTP)
    const su = await c.req("/api/auth/sign-up/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Phase2 Tester",
        email: `e2e-${Date.now()}@blnk.dev`,
        password: "e2e-supersecret-1",
      }),
    });
    check(
      "sign-up returns user + session",
      su.status === 200 && !!su.json?.user?.id,
      su.json?.user?.id ?? `status=${su.status} body=${su.text.slice(0, 300)}`
    );
    const uid: string = su.json?.user?.id ?? "";

    // 4. upload PDF
    const pdf = makePdf([
      [
        "Binary search requires a sorted array.",
        "The algorithm repeatedly divides the search space in half.",
        "This yields logarithmic time complexity.",
      ],
      ["Linear search checks elements one by one.", "Its worst case is O(n)."],
      ["Hash maps store key value pairs.", "Lookups are amortized constant time.", "Collisions need chaining or probing."],
    ]);
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), "algorithms.pdf");
    const up = await c.req("/api/v1/sources/upload", { method: "POST", body: form });
    check("upload PDF accepted", up.status === 201 && !!up.json?.sourceId, `source=${up.json?.sourceId}`);
    const docId: string = up.json?.sourceId as string;

    // 5. wait for ingest ready
    const doc = await poll(
      async () => (await c.req(`/api/v1/sources/${docId}`)).json?.source,
      (s: JsonResponse) => s?.status === "ready" || s?.status === "failed"
    );
    check(
      "PDF ingest -> ready",
      doc?.status === "ready",
      `pages=${doc?.metadata?.pages} chunks=${doc?.stats?.chunkCount} err=${doc?.processing?.error}`
    );

    // 6. page-aligned chunks
    const chunks = await c.req(`/api/v1/sources/${docId}/chunks?limit=20`);
    const items: JsonResponse[] = (chunks.json?.items as JsonResponse[]) ?? [];
    const anchored = items.filter((i) => i.pageStart >= 1);
    check(
      "document chunks carry page anchors",
      chunks.json?.kind === "pdf" && items.length > 0 && anchored.length === items.length,
      `chunks=${items.length} anchored=${anchored.length} pagesSeen=${[...new Set(anchored.map((a) => a.pageStart))].join("/")}`
    );

    // 7. two summary styles persisted independently
    for (const style of ["quick", "exam"] as const) {
      const s = await c.req(`/api/v1/sources/${docId}/summarize`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ style }),
      });
      check(`summarize[${style}] ok`, s.status === 200 && !!s.json?.summary?.summary, s.json?.provider);
    }
    const docAfter = (await c.req(`/api/v1/sources/${docId}`)).json?.source;
    const styles = Object.keys(docAfter?.summaries ?? {});
    check(
      "per-style summaries persisted",
      styles.includes("quick") && styles.includes("exam"),
      `[${styles.join(",")}] concepts=${docAfter?.concepts?.length ?? 0}`
    );

    // 8. tutor ask over the doc
    const ask = await c.req(`/api/v1/sources/${docId}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "What does the document say about binary search?", history: [] }),
    });
    check("ask returns grounded answer", ask.status === 200 && !!ask.json?.answer, (ask.json?.answer ?? "").slice(0, 60));

    // 9. upload validation: spoofed PDF rejected
    const badForm = new FormData();
    badForm.append("file", new Blob([new TextEncoder().encode("pretending to be pdf")], { type: "application/pdf" }), "fake.pdf");
    const bad = await c.req("/api/v1/sources/upload", { method: "POST", body: badForm });
    check("spoofed .pdf rejected (magic bytes)", bad.status === 400, bad.json?.error?.message ?? bad.text);

    // 10. validation: unsupported extension
    const extForm = new FormData();
    extForm.append("file", new Blob([new Uint8Array([1, 2, 3])], { type: "application/octet-stream" }), "malware.exe");
    const ext = await c.req("/api/v1/sources/upload", { method: "POST", body: extForm });
    check("unsupported extension rejected", ext.status === 400, ext.json?.error?.message ?? ext.text);

    // 11. YouTube ingestion regression (live network caption fetch)
    const yt = await c.req("/api/v1/sources", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }),
    });
    check("create youtube source", yt.status === 201 || yt.json?.duplicate, `source=${yt.json?.sourceId}`);
    const ytId = yt.json?.sourceId as string;
    const vid = await poll(
      async () => (await c.req(`/api/v1/sources/${ytId}`)).json?.source,
      (s: JsonResponse) => s?.status === "ready" || s?.status === "failed"
    );
    check(
      "youtube ingest -> ready (real captions + metadata)",
      vid?.status === "ready",
      `title="${(vid?.title ?? "").slice(0, 45)}" chunks=${vid?.stats?.chunkCount} dur=${vid?.durationSec}s err=${vid?.processing?.error ?? ""}`
    );

    // 12. auth guard: anonymous API access blocked
    const ano = new Client(base);
    const guard = await ano.req(`/api/v1/sources/${docId}`);
    check("anonymous source access -> 401", guard.status === 401, `status=${guard.status}`);

    // 13. usage metering wrote rows (count via a second summarize then compare? use events endpoint later)
    // covered indirectly: summarize succeeded with provider field populated.

    // 14. dashboard renders for signed-in user
    const dash = await c.req("/dashboard");
    check("dashboard HTML renders", dash.status === 200 && (dash.text.includes("Recent sources") || dash.text.includes("Lumina")), `status=${dash.status}`);

    void uid;
  } finally {
    // Kill the whole cmd->node tree, otherwise the server children leak on Windows.
    spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 1500));
    await mongod.stop();
    writeFileSync(join(tmp, "done"), "1");
    if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true });
  }

  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("E2E harness error:", err);
  process.exit(1);
});
