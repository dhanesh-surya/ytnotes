import { aiProviderId } from "@/lib/env";
import { createLogger } from "@/lib/logger";
import { AiUsageEvent } from "@/lib/db/models/ai-usage-event";
import { connectMongo } from "@/lib/db";
import type { AiContextItem } from "@/lib/ai/types";
import { geminiProvider } from "@/lib/ai/gemini";
import { stubProvider } from "@/lib/ai/stub";
import type {
  AIProvider,
  ConceptOutput,
  SummarizeOutput,
  SummaryStyle,
  NoteOutput,
  NoteStyle,
  CourseOutput,
  CourseDifficulty,
  QuizOutput,
  FlashcardDeckOutput,
  DeckStyle,
  AiUsage,
  ContentLanguage,
  TutorMode,
  LessonContentOutput,
  LessonFormat,
  AnswerWithCitationsOutput,
  ShortNoteOutput,
} from "@/lib/ai/types";

const log = createLogger("ai");

export function getAIProvider(): AIProvider {
  return aiProviderId() === "gemini" ? geminiProvider : stubProvider;
}

interface UsageRecord {
  userId: string;
  sourceId?: string;
  purpose:
    | "summarize"
    | "extract_concepts"
    | "answer_question"
    | "tutor"
    | "research"
    | "generate_notes"
    | "generate_course"
    | "generate_lesson_content"
    | "generate_quiz"
    | "generate_flashcards"
    | "generate_short_notes"
    | "other";
  provider: AIProvider;
  startedAt: number;
  usage?: AiUsage;
  error?: string;
}

async function recordUsage(rec: UsageRecord): Promise<void> {
  const latencyMs = Date.now() - rec.startedAt;
  const info = {
    purpose: rec.purpose,
    provider: rec.provider.id,
    model: rec.provider.model,
    latencyMs,
    inputTokens: rec.usage?.promptTokens ?? 0,
    outputTokens: rec.usage?.completionTokens ?? 0,
    success: !rec.error,
  };
  log.info(info, "ai call completed");
  try {
    await connectMongo();
    await AiUsageEvent.create({
      userId: rec.userId,
      sourceId: rec.sourceId,
      provider: rec.provider.id,
      model: rec.provider.model,
      purpose: rec.purpose,
      inputTokens: rec.usage?.promptTokens ?? 0,
      outputTokens: rec.usage?.completionTokens ?? 0,
      latencyMs,
      success: !rec.error,
      error: rec.error,
    });
  } catch (err) {
    log.warn({ err: err instanceof Error ? err.message : String(err) }, "failed to record AI usage");
  }
}

export async function summarize(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[],
  style: SummaryStyle = "standard"
): Promise<SummarizeOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.summarize({ chunks, style });
    await recordUsage({ ...ctx, purpose: "summarize", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "summarize",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function extractConcepts(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[]
): Promise<ConceptOutput[]> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.extractConcepts({ chunks });
    await recordUsage({ ...ctx, purpose: "extract_concepts", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "extract_concepts",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function answerQuestion(
  ctx: { userId: string; sourceId?: string },
  question: string,
  chunks: AiContextItem[],
  history?: { role: "user" | "assistant"; content: string }[]
): Promise<string> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.answerQuestion({ question, chunks, history });
    await recordUsage({ ...ctx, purpose: "answer_question", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "answer_question",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function answerWithCitations(
  ctx: { userId: string; sourceId?: string },
  params: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
    language?: ContentLanguage;
    mode?: TutorMode;
    purpose?: "tutor" | "research";
  }
): Promise<AnswerWithCitationsOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  const purpose = params.purpose ?? "tutor";
  try {
    const res = await provider.answerWithCitations({
      question: params.question,
      chunks: params.chunks,
      history: params.history,
      language: params.language,
      mode: params.mode,
    });
    await recordUsage({ ...ctx, purpose, provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose,
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateNotes(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[],
  style: NoteStyle = "structured",
  language: ContentLanguage = "en"
): Promise<NoteOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateNotes({ chunks, style, language });
    await recordUsage({ ...ctx, purpose: "generate_notes", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_notes",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateCourse(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[],
  difficulty: CourseDifficulty = "beginner",
  language: ContentLanguage = "en"
): Promise<CourseOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateCourse({ chunks, difficulty, language });
    await recordUsage({ ...ctx, purpose: "generate_course", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_course",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateQuiz(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[],
  difficulty: CourseDifficulty = "beginner",
  questionCount = 8,
  language: ContentLanguage = "en"
): Promise<QuizOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateQuiz({ chunks, difficulty, questionCount, language });
    await recordUsage({ ...ctx, purpose: "generate_quiz", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_quiz",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateFlashcards(
  ctx: { userId: string; sourceId?: string },
  chunks: AiContextItem[],
  style: DeckStyle = "basic",
  cardCount = 20,
  language: ContentLanguage = "en"
): Promise<FlashcardDeckOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateFlashcards({ chunks, style, cardCount, language });
    await recordUsage({ ...ctx, purpose: "generate_flashcards", provider, startedAt, usage: res.usage });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_flashcards",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateLessonContent(
  ctx: { userId: string; sourceId?: string },
  params: {
    topic: string;
    overview: string;
    objectives: string[];
    difficulty: CourseDifficulty;
    format: LessonFormat;
    wordLimit?: number;
    questionCount?: number;
    chunks: AiContextItem[];
    language?: ContentLanguage;
  }
): Promise<LessonContentOutput> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateLessonContent({
      topic: params.topic,
      overview: params.overview,
      objectives: params.objectives,
      difficulty: params.difficulty,
      format: params.format,
      wordLimit: params.wordLimit ?? 400,
      questionCount: params.questionCount ?? 8,
      chunks: params.chunks,
      language: params.language,
    });
    await recordUsage({
      ...ctx,
      purpose: "generate_lesson_content",
      provider,
      startedAt,
      usage: res.usage,
    });
    return res.data;
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_lesson_content",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function generateShortNotes(
  ctx: { userId: string; sourceId?: string },
  params: {
    chunks: AiContextItem[];
    topicCount?: number;
    existingTopics?: string[];
    language?: ContentLanguage;
  }
): Promise<{ data: ShortNoteOutput; provider: string; model: string }> {
  const provider = getAIProvider();
  const startedAt = Date.now();
  try {
    const res = await provider.generateShortNotes({
      chunks: params.chunks,
      topicCount: params.topicCount ?? 10,
      existingTopics: params.existingTopics ?? [],
      language: params.language ?? "en",
    });
    await recordUsage({
      ...ctx,
      purpose: "generate_short_notes",
      provider,
      startedAt,
      usage: res.usage,
    });
    return { data: res.data, provider: provider.id, model: provider.model };
  } catch (err) {
    await recordUsage({
      ...ctx,
      purpose: "generate_short_notes",
      provider,
      startedAt,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
