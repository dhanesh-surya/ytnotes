import { connectMongo } from "../src/lib/db";
import { Course } from "../src/lib/db/models/course";

async function main() {
  await connectMongo();
  const c = await Course.findById("6a997ae7b1570ba4bd823034").lean();
  if (!c) {
    console.log("COURSE NOT FOUND");
    return;
  }
  console.log("course:", c.title, "| lessons:", c.lessons.length);
  c.lessons.forEach((l, i) => {
    const content = (l as { content?: Record<string, unknown> | null }).content;
    console.log(
      `#${i} "${l.title.slice(0, 40)}"`,
      content
        ? {
            format: content.format,
            questions: Array.isArray(content.questions) ? content.questions.length : typeof content.questions,
            sections: Array.isArray(content.sections) ? content.sections.length : typeof content.sections,
            provider: content.provider,
          }
        : "no content"
    );
  });
  const firstWithContent = c.lessons.find((l) => (l as { content?: unknown }).content);
  if (firstWithContent) {
    console.log(
      "\nfirst content sample:",
      JSON.stringify((firstWithContent as { content: unknown }).content, null, 2).slice(0, 1200)
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("FAILED:", err.message);
    process.exit(1);
  });
