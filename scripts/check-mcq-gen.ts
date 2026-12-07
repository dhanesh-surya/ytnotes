import { geminiProvider } from "../src/lib/ai/gemini";

async function main() {
  const res = await geminiProvider.generateLessonContent({
    topic: "Machine Learning Basics",
    overview: "What machine learning is and how models learn from data.",
    objectives: ["Define machine learning"],
    difficulty: "beginner",
    format: "mcq",
    wordLimit: 400,
    questionCount: 3,
    language: "en",
    chunks: [
      {
        ref: "video 00:00 – 01:00",
        text: "Machine learning is a subset of artificial intelligence where systems learn patterns from data instead of being explicitly programmed. Common types include supervised learning, unsupervised learning, and reinforcement learning.",
      },
    ],
  });
  console.log("format returned mcq, questions:", res.data.questions?.length);
  console.log(JSON.stringify(res.data.questions?.[0], null, 2));
}

main().catch((e) => {
  console.error("GEMINI TEST FAILED:", e.message);
  process.exit(1);
});
