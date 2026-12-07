export type SourceStatus = "queued" | "processing" | "ready" | "failed";
export type SummaryStyle = "quick" | "standard" | "detailed" | "exam";

export interface SourceSummaryDto {
  text: string;
  keyPoints: string[];
  provider: string;
  model: string;
  generatedAt: string;
}

export interface ApiSource {
  id: string;
  userId: string;
  type: "youtube" | "pdf" | "docx" | "txt";
  title: string;
  url: string;
  videoId?: string;
  authorName?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  metadata?: { fileName?: string; sizeBytes?: number; pages?: number };
  transcriptSource?: "captions" | "manual" | "speech_to_text";
  status: SourceStatus;
  processing: {
    state: "queued" | "processing" | "completed" | "failed";
    stage?: string | null;
    progress: number;
    error?: string;
    jobId?: string;
    queuedAt?: string;
    startedAt?: string;
    finishedAt?: string;
  };
  stats?: { chunkCount?: number; transcriptChars?: number };
  summaries?: Partial<Record<SummaryStyle, SourceSummaryDto>>;
  concepts?: { name: string; definition: string }[];
  createdAt: string;
}

export interface ApiSourceListItem {
  id: string;
  type: ApiSource["type"];
  title: string;
  videoId?: string;
  authorName?: string;
  thumbnailUrl?: string;
  durationSec?: number;
  status: SourceStatus;
  processing: ApiSource["processing"];
  stats?: { chunkCount?: number };
  createdAt: string;
}

/** A chunk's location anchor is video-time OR page, depending on source type. */
export interface ApiChunk {
  id: string;
  chunkIndex: number;
  text: string;
  startTime?: number;
  endTime?: number;
  pageStart?: number;
  pageEnd?: number;
}

export interface ChunksResponse {
  kind: ApiSource["type"];
  items: ApiChunk[];
  total: number;
}

export interface SummarizeResponse {
  style: SummaryStyle;
  summary: { summary: string; keyPoints: string[] };
  concepts: { name: string; definition: string }[];
  provider: string;
}

export interface AskResponse {
  answer: string;
  provider: string;
  model: string;
}

export type NoteStyle = "structured" | "outline" | "flashcard-friendly";
export type CourseDifficulty = "beginner" | "intermediate" | "advanced";

export interface NoteSectionDto {
  heading: string;
  content: string;
  keyPoints: string[];
}

export interface ApiNote {
  id: string;
  userId: string;
  sourceId: string;
  style: NoteStyle;
  title: string;
  sections: NoteSectionDto[];
  generatedAt: string;
  createdAt: string;
}

export interface CourseLessonDto {
  title: string;
  summary: string;
  objectives: string[];
  sourceRef?: string;
  content?: LessonContentDto | null;
}

export interface LessonSectionDto {
  heading: string;
  body: string;
}

export interface LessonQuestionDto {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export type LessonFormatDto = "points" | "paragraph" | "mcq";

export interface LessonContentOptions {
  format: LessonFormatDto;
  words?: number;
  questionCount?: number;
  language?: "en" | "hi";
}

export interface LessonContentDto {
  introduction: string;
  sections: LessonSectionDto[];
  keyTakeaways: string[];
  questions: LessonQuestionDto[];
  format: LessonFormatDto;
  wordLimit: number;
  provider: string;
  language: string;
  generatedAt: string;
}

export interface ApiCourse {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  description: string;
  difficulty: CourseDifficulty;
  lessons: CourseLessonDto[];
  estimatedMinutes: number;
  generatedAt: string;
  createdAt: string;
}

export type QuizQuestionTypeDto = "multiple_choice" | "true_false" | "short_answer";
export type DeckStyleDto = "basic" | "detailed" | "cloze";

/** correctAnswer/explanation are hidden from GET responses until a quiz is scored. */
export interface QuizQuestionDto {
  question: string;
  type: QuizQuestionTypeDto;
  options: string[];
}

export interface QuizScoreDto {
  correct: number;
  total: number;
  percentage: number;
  submittedAt: string;
}

export interface ApiQuiz {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  description: string;
  questions: QuizQuestionDto[];
  score?: QuizScoreDto | null;
  createdAt: string;
}

export interface QuizResultItemDto {
  index: number;
  question: string;
  type: QuizQuestionTypeDto;
  givenAnswer: string;
  correctAnswer: string;
  explanation: string;
  correct: boolean;
}

export interface SubmitQuizResponseDto {
  score: QuizScoreDto;
  results: QuizResultItemDto[];
}

import type { FlashcardColor } from "@/lib/flashcard-colors";

export interface FlashcardDto {
  front: string;
  back: string;
  tags: string[];
  color?: FlashcardColor;
  memoryCue?: string;
}

export interface ApiFlashcardDeck {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  style: DeckStyleDto;
  cards: FlashcardDto[];
  generatedAt: string;
  createdAt: string;
}

export interface CitationDto {
  ref: string;
  quote: string;
}

export interface TutorMessageDto {
  role: "user" | "assistant";
  content: string;
  citations: CitationDto[];
  createdAt: string;
}

export type TutorModeDto = "explain" | "socratic" | "exam" | "concise";

export interface ApiTutorSession {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  mode: TutorModeDto;
  language: "en" | "hi";
  messages: TutorMessageDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ResearchFindingDto {
  question: string;
  answer: string;
  citations: CitationDto[];
  createdAt: string;
}

export interface ApiResearchProject {
  id: string;
  userId: string;
  title: string;
  sourceIds: string[];
  findings: ResearchFindingDto[];
  createdAt: string;
  updatedAt: string;
}

export interface ShortNoteQuestionDto {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface ShortNoteTopicDto {
  title: string;
  summary: string;
  subtopics: string[];
  keyPoints: string[];
  questions: ShortNoteQuestionDto[];
  sourceRef?: string;
}

export interface ApiShortNote {
  id: string;
  userId: string;
  sourceId: string;
  title: string;
  overview: string;
  language: "en" | "hi";
  topics: ShortNoteTopicDto[];
  coveredChunks: number;
  totalChunks: number;
  hasMore: boolean;
  provider: string;
  model: string;
  generatedAt: string;
  createdAt: string;
  sourceTitle?: string;
  sourceType?: ApiSource["type"];
}
