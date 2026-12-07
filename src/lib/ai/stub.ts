import type {
  AIProvider,
  WithUsage,
  SummarizeOutput,
  ConceptOutput,
  NoteOutput,
  NoteStyle,
  CourseOutput,
  CourseDifficulty,
  QuizOutput,
  FlashcardDeckOutput,
  DeckStyle,
  AiContextItem,
  SummaryStyle,
  LessonContentOutput,
  LessonFormat,
  AnswerWithCitationsOutput,
  ShortNoteOutput,
} from "@/lib/ai/types";

const NO_USAGE: WithUsage<never>["usage"] = { promptTokens: 0, completionTokens: 0 };

const STYLE_LABEL: Record<SummaryStyle, string> = {
  quick: "quick",
  standard: "standard",
  detailed: "detailed",
  exam: "exam-oriented",
};

function firstLines(chunks: AiContextItem[], n: number): string[] {
  const out: string[] = [];
  for (const c of chunks) {
    for (const line of c.text.split(/(?<=[.!?])\s+/)) {
      const t = line.trim();
      if (t.length > 30) out.push(t.replace(/^\[[^\]]+\]\s*/, ""));
      if (out.length >= n) return out;
    }
  }
  return out;
}

/**
 * Deterministic offline provider used when no API key is configured, so the
 * full pipeline is testable without external calls or spend.
 */
class StubProvider implements AIProvider {
  readonly id = "stub" as const;
  readonly model = "stub-1";

  async summarize({
    chunks,
    style,
  }: {
    chunks: AiContextItem[];
    style: SummaryStyle;
  }): Promise<WithUsage<SummarizeOutput>> {
    const points = firstLines(chunks, style === "exam" ? 8 : style === "quick" ? 2 : 5);
    const first = chunks[0]?.ref ?? "start";
    return {
      data: {
        summary:
          `[stub ${STYLE_LABEL[style]} summary — set GEMINI_API_KEY for real AI] ` +
          `Covers ${chunks.length} source chunk(s) starting at ${first}. ` +
          `Representative content: ${points.slice(0, 2).join(" ") || "(no material)"}`,
        keyPoints: points,
      },
      usage: NO_USAGE,
    };
  }

  async extractConcepts({
    chunks,
  }: {
    chunks: AiContextItem[];
  }): Promise<WithUsage<ConceptOutput[]>> {
    const concepts = firstLines(chunks, 6)
      .filter((s) => s.length < 90)
      .slice(0, 3)
      .map((s) => ({ name: s.split(/[^A-Za-z0-9]+/).slice(0, 3).join(" "), definition: s }));
    return { data: concepts, usage: NO_USAGE };
  }

  async answerQuestion({
    chunks,
    question,
  }: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
  }): Promise<WithUsage<string>> {
    const sample = chunks[0];
    return {
      data:
        `I'm the offline stub tutor (set GEMINI_API_KEY for real answers). ` +
        `You asked: "${question}". The closest source chunk (${sample?.ref ?? "n/a"}) says: ` +
        `${sample?.text.slice(0, 280) ?? "(no material)"}...`,
      usage: NO_USAGE,
    };
  }

  async answerWithCitations({
    chunks,
    question,
    mode = "explain",
  }: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
    language?: "en" | "hi";
    mode?: "explain" | "socratic" | "exam" | "concise";
  }): Promise<WithUsage<AnswerWithCitationsOutput>> {
    const words = question
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const best =
      chunks.find((c) => words.some((w) => c.text.toLowerCase().includes(w))) ?? chunks[0];
    return {
      data: {
        answer:
          `Offline stub tutor (${mode} mode — set GEMINI_API_KEY for real answers). ` +
          `On "${question}", the closest material (${best?.ref ?? "n/a"}) says: ` +
          `${best?.text.slice(0, 280) ?? "(no material)"}...`,
        citations: best
          ? [{ ref: best.ref, quote: best.text.slice(0, 160) }]
          : [],
      },
      usage: NO_USAGE,
    };
  }

  async generateNotes({
    chunks,
    style,
  }: {
    chunks: AiContextItem[];
    style: NoteStyle;
  }): Promise<WithUsage<NoteOutput>> {
    const first = chunks[0]?.ref ?? "start";
    const points = firstLines(chunks, 6);
    return {
      data: {
        title: `[stub ${style} notes — set GEMINI_API_KEY for real AI]`,
        sections: [
          {
            heading: "Overview",
            content: `Covers ${chunks.length} chunk(s) starting at ${first}. Set GEMINI_API_KEY for real notes.`,
            keyPoints: points,
          },
        ],
      },
      usage: NO_USAGE,
    };
  }

  async generateCourse({
    chunks,
    difficulty,
  }: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
  }): Promise<WithUsage<CourseOutput>> {
    const first = chunks[0]?.ref ?? "start";
    return {
      data: {
        title: `[stub ${difficulty} course — set GEMINI_API_KEY for real AI]`,
        description: `Covers ${chunks.length} chunk(s) starting at ${first}. Set GEMINI_API_KEY for a real course outline.`,
        difficulty,
        lessons: [
          {
            title: "Lesson 1: Introduction",
            summary: `Stub lesson covering material from ${first}. Set GEMINI_API_KEY for real content.`,
            objectives: ["Understand the basics"],
          },
        ],
        estimatedMinutes: 15,
      },
      usage: NO_USAGE,
    };
  }

  async generateQuiz({
    chunks,
    difficulty,
    questionCount,
  }: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
    questionCount: number;
    language?: "en" | "hi";
  }): Promise<WithUsage<QuizOutput>> {
    const count = Math.min(Math.max(1, questionCount), 4);
    const first = chunks[0]?.ref ?? "start";
    return {
      data: {
        title: `[stub ${difficulty} quiz — set GEMINI_API_KEY for real AI]`,
        description: `Covers ${chunks.length} chunk(s) starting at ${first}. Set GEMINI_API_KEY for real questions.`,
        questions: Array.from({ length: count }, (_, i) => ({
          question: `Stub question ${i + 1}: what does the material say near chunk ${i + 1}?`,
          type: "multiple_choice" as const,
          options: ["Option A", "Option B", "Option C", "Option D"],
          correctAnswer: "Option A",
          explanation: `Offline stub — set GEMINI_API_KEY for real explanations.`,
        })),
      },
      usage: NO_USAGE,
    };
  }

  async generateFlashcards({
    chunks,
    style,
    cardCount,
  }: {
    chunks: AiContextItem[];
    style: DeckStyle;
    cardCount: number;
  }): Promise<WithUsage<FlashcardDeckOutput>> {
    const count = Math.min(Math.max(1, cardCount), 5);
    const lines = firstLines(chunks, count);
    const colors = ["blue", "emerald", "amber", "purple", "rose", "cyan"] as const;
    return {
      data: {
        title: `[stub ${style} deck — set GEMINI_API_KEY for real AI]`,
        style,
        cards: Array.from({ length: count }, (_, i) => ({
          front: lines[i] ? `Q: ${lines[i].slice(0, 80)}` : `Stub card ${i + 1} (front)`,
          back: lines[i] ?? "Set GEMINI_API_KEY for real answers.",
          tags: ["stub"],
          color: colors[i % colors.length],
          memoryCue: "Associate this card's color with its category to recall faster.",
        })),
      },
      usage: NO_USAGE,
    };
  }

  async generateLessonContent({
    topic,
    overview,
    format,
    wordLimit,
    questionCount,
    chunks,
  }: {
    topic: string;
    overview: string;
    objectives: string[];
    difficulty: CourseDifficulty;
    format: LessonFormat;
    wordLimit: number;
    questionCount: number;
    chunks: AiContextItem[];
    language?: "en" | "hi";
  }): Promise<WithUsage<LessonContentOutput>> {
    const points = firstLines(chunks, 4);

    if (format === "mcq") {
      const count = Math.min(Math.max(1, questionCount), 5);
      return {
        data: {
          introduction: `[stub MCQ set — set GEMINI_API_KEY for real AI] ${topic}`,
          sections: [],
          keyTakeaways: [],
          questions: Array.from({ length: count }, (_, i) => ({
            question: `Stub question ${i + 1} for "${topic}": what does the material say near chunk ${i + 1}?`,
            type: "multiple_choice" as const,
            options: ["Option A", "Option B", "Option C", "Option D"],
            correctAnswer: "Option A",
            explanation: "Offline stub — set GEMINI_API_KEY for real explanations.",
          })),
        },
        usage: NO_USAGE,
      };
    }

    const toBullets = (s: string) =>
      format === "points"
        ? s.split(/(?<=[.!?])\s+/).filter((t) => t.length > 3).map((t) => `- ${t.trim()}`).join("\n")
        : s;

    return {
      data: {
        introduction:
          `[stub ${format} content (~${wordLimit} words requested) — set GEMINI_API_KEY for real AI] ` +
          `This lesson covers "${topic}". ${overview}`,
        sections: [
          {
            heading: "Core ideas",
            body: toBullets(points.join(" ")) || "Set GEMINI_API_KEY for real content.",
          },
          {
            heading: "In depth",
            body: toBullets(
              `Covers ${chunks.length} source chunk(s). Set GEMINI_API_KEY for full generated teaching content.`
            ),
          },
        ],
        keyTakeaways: points.slice(0, 3),
      },
      usage: NO_USAGE,
    };
  }

  async generateShortNotes({
    chunks,
    topicCount,
    existingTopics = [],
  }: {
    chunks: AiContextItem[];
    topicCount: number;
    existingTopics?: string[];
  }): Promise<WithUsage<ShortNoteOutput>> {
    const startIdx = existingTopics.length;
    const count = Math.min(Math.max(topicCount, 1), 15);
    const topics = Array.from({ length: count }, (_, idx) => {
      const n = startIdx + idx + 1;
      const chunk = chunks[idx % Math.max(1, chunks.length)];
      return {
        title: `Topic ${n}: Key Concept ${n}`,
        summary: `[stub short notes — set GEMINI_API_KEY for real AI] Concise summary for topic ${n} based on ${chunk?.ref ?? "source"}.`,
        subtopics: [`Subtopic ${n}.1`, `Subtopic ${n}.2`],
        keyPoints: [
          `Important point 1 for topic ${n}`,
          `Important point 2 for topic ${n}`,
          `Important point 3 for topic ${n}`,
        ],
        sourceRef: chunk?.ref,
        questions: [
          {
            question: `Which statement best describes Topic ${n}?`,
            options: ["Key principle A", "Option B", "Option C", "Option D"],
            correctAnswer: "Key principle A",
            explanation: "Offline stub — set GEMINI_API_KEY for real explanations.",
          },
        ],
      };
    });
    return {
      data: {
        title: "Short Notes",
        overview: "Topic-by-topic short notes with key points and practice MCQs.",
        topics,
        hasMore: startIdx + count < 100,
      },
      usage: NO_USAGE,
    };
  }
}

export const stubProvider: AIProvider = new StubProvider();
