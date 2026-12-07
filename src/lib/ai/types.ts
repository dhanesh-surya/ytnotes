/**
 * Media-agnostic slice of source material handed to the model.
 * `ref` is the human-readable anchor: "video 08:32 – 09:10" for transcripts,
 * "page 3" or "page 3–5" for documents.
 */
export interface AiContextItem {
  text: string;
  ref: string;
}

export type SummaryStyle = "quick" | "standard" | "detailed" | "exam";

export interface SummarizeOutput {
  summary: string;
  keyPoints: string[];
}

export interface ConceptOutput {
  name: string;
  definition: string;
}

export type NoteStyle = "structured" | "outline" | "flashcard-friendly";

export interface NoteSection {
  heading: string;
  content: string;
  keyPoints: string[];
}

export interface NoteOutput {
  title: string;
  sections: NoteSection[];
}

export type CourseDifficulty = "beginner" | "intermediate" | "advanced";

export interface CourseLesson {
  title: string;
  summary: string;
  objectives: string[];
  sourceRef?: string;
}

export interface CourseOutput {
  title: string;
  description: string;
  difficulty: CourseDifficulty;
  lessons: CourseLesson[];
  estimatedMinutes: number;
}

export type QuizQuestionType = "multiple_choice" | "true_false" | "short_answer";

export type LessonFormat = "points" | "paragraph" | "mcq";

export interface LessonSectionOutput {
  heading: string;
  body: string;
}

export interface LessonContentOutput {
  introduction: string;
  sections: LessonSectionOutput[];
  keyTakeaways: string[];
  questions?: QuizQuestionOutput[];
}

export interface QuizQuestionOutput {
  question: string;
  type: QuizQuestionType;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface QuizOutput {
  title: string;
  description: string;
  questions: QuizQuestionOutput[];
}

/** A source-grounded reference the tutor/research answer is citing. */
export interface Citation {
  ref: string;
  quote: string;
}

export interface AnswerWithCitationsOutput {
  answer: string;
  citations: Citation[];
}

export type DeckStyle = "basic" | "detailed" | "cloze";

export type ContentLanguage = "en" | "hi";

export type TutorMode = "explain" | "socratic" | "exam" | "concise";

import type { FlashcardColor } from "@/lib/flashcard-colors";

export type FlashcardColorType = FlashcardColor;

export interface FlashcardOutput {
  front: string;
  back: string;
  tags: string[];
  color?: FlashcardColor;
  memoryCue?: string;
}

export interface FlashcardDeckOutput {
  title: string;
  style: DeckStyle;
  cards: FlashcardOutput[];
}

export interface ShortNoteQuestionOutput {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface ShortNoteTopicOutput {
  title: string;
  summary: string;
  subtopics: string[];
  keyPoints: string[];
  questions: ShortNoteQuestionOutput[];
  sourceRef?: string;
}

export interface ShortNoteOutput {
  title: string;
  overview: string;
  topics: ShortNoteTopicOutput[];
  hasMore: boolean;
}

export interface AiUsage {
  promptTokens: number;
  completionTokens: number;
}

export interface WithUsage<T> {
  data: T;
  usage: AiUsage;
}

export interface AiCallContext {
  userId: string;
  sourceId?: string;
}

/**
 * Provider-agnostic AI surface (PRD §44/§47). Gemini today; adapters are
 * additive — openai.ts / anthropic.ts can implement the same interface.
 */
export interface AIProvider {
  id: "gemini" | "stub";
  model: string;
  summarize(input: {
    chunks: AiContextItem[];
    style: SummaryStyle;
  }): Promise<WithUsage<SummarizeOutput>>;
  extractConcepts(input: { chunks: AiContextItem[] }): Promise<WithUsage<ConceptOutput[]>>;
  answerQuestion(input: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
  }): Promise<WithUsage<string>>;
  answerWithCitations(input: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
    language?: ContentLanguage;
    mode?: TutorMode;
  }): Promise<WithUsage<AnswerWithCitationsOutput>>;
  generateNotes(input: {
    chunks: AiContextItem[];
    style: NoteStyle;
    language?: ContentLanguage;
  }): Promise<WithUsage<NoteOutput>>;
  generateCourse(input: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
    language?: ContentLanguage;
  }): Promise<WithUsage<CourseOutput>>;
  generateQuiz(input: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
    questionCount: number;
    language?: ContentLanguage;
  }): Promise<WithUsage<QuizOutput>>;
  generateFlashcards(input: {
    chunks: AiContextItem[];
    style: DeckStyle;
    cardCount: number;
    language?: ContentLanguage;
  }): Promise<WithUsage<FlashcardDeckOutput>>;
  generateLessonContent(input: {
    topic: string;
    overview: string;
    objectives: string[];
    difficulty: CourseDifficulty;
    format: LessonFormat;
    wordLimit: number;
    questionCount: number;
    chunks: AiContextItem[];
    language?: ContentLanguage;
  }): Promise<WithUsage<LessonContentOutput>>;
  generateShortNotes(input: {
    chunks: AiContextItem[];
    topicCount: number;
    existingTopics?: string[];
    language?: ContentLanguage;
  }): Promise<WithUsage<ShortNoteOutput>>;
}

/** Approximate max characters of source material sent in one prompt. */
export const AI_CONTEXT_CHAR_BUDGET = 48_000;

export function selectContextChunks(
  chunks: AiContextItem[],
  budget = AI_CONTEXT_CHAR_BUDGET
): { selected: AiContextItem[]; truncated: boolean } {
  const selected: AiContextItem[] = [];
  let cost = 0;
  for (const c of chunks) {
    cost += c.text.length;
    if (cost > budget) return { selected, truncated: true };
    selected.push(c);
  }
  return { selected, truncated: false };
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "what", "when", "where",
  "which", "who", "whom", "whose", "why", "how", "are", "was", "were", "been",
  "have", "has", "had", "does", "did", "can", "could", "should", "would",
  "will", "about", "into", "than", "then", "them", "they", "their", "there",
  "here", "just", "like", "more", "some", "such", "only", "also", "very",
  "your", "you", "our", "explain", "tell", "give", "make", "please",
]);

function tokenizeQuery(query: string): string[] {
  const tokens = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return Array.from(new Set(tokens));
}

/**
 * Selects the most relevant chunks for a user query while preserving original
 * chronological/page order and fitting within `budget` characters.
 */
export function selectRelevantChunks(
  chunks: AiContextItem[],
  query: string,
  budget = AI_CONTEXT_CHAR_BUDGET
): AiContextItem[] {
  const totalChars = chunks.reduce((acc, c) => acc + c.text.length, 0);
  if (totalChars <= budget || chunks.length <= 2) return chunks;

  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return selectContextChunks(chunks, budget).selected;
  }

  const normalizedQuery = query.trim().toLowerCase();
  const scored = chunks.map((chunk, index) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    if (normalizedQuery.length >= 4 && lower.includes(normalizedQuery)) {
      score += 10;
    }
    for (const tok of tokens) {
      let pos = 0;
      let hits = 0;
      while ((pos = lower.indexOf(tok, pos)) !== -1) {
        hits += 1;
        pos += tok.length;
        if (hits >= 5) break;
      }
      if (hits > 0) score += 2 + hits;
    }
    // Slight boost for the first chunk so the tutor retains intro context.
    if (index === 0) score += 1.5;
    return { chunk, index, score };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);

  const chosenIndices = new Set<number>();
  let used = 0;
  for (const item of scored) {
    const len = item.chunk.text.length;
    if (used + len > budget) {
      if (chosenIndices.size === 0) {
        chosenIndices.add(item.index);
      }
      continue;
    }
    chosenIndices.add(item.index);
    used += len;
  }

  return chunks.filter((_, idx) => chosenIndices.has(idx));
}
