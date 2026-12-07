import { z } from "zod";
import { extractVideoId } from "@/lib/youtube/parse";
import { UPLOAD_LIMITS } from "@/lib/documents/extract";
import { FLASHCARD_COLORS } from "@/lib/flashcard-colors";

export const createSourceSchema = z.object({
  type: z.literal("youtube").default("youtube"),
  url: z
    .string()
    .min(10, "Enter a YouTube URL")
    .max(500)
    .refine((v) => extractVideoId(v) !== null, { message: "Not a recognizable YouTube video URL" }),
});

export const attachTranscriptSchema = z.object({
  transcript: z
    .string()
    .trim()
    .min(50, "Paste at least a few sentences of transcript")
    .max(200_000, "Transcript is too long (200k character limit)"),
});

export const tutorModeEnum = z.enum(["explain", "socratic", "exam", "concise"]);
export const tutorLanguageEnum = z.enum(["en", "hi"]);

export const createTutorSessionSchema = z.object({
  sourceId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  mode: tutorModeEnum.default("explain"),
  language: tutorLanguageEnum.default("en"),
});

export const updateTutorSessionSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
  mode: tutorModeEnum.optional(),
  language: tutorLanguageEnum.optional(),
  clearMessages: z.boolean().optional(),
});

export const tutorMessageSchema = z.object({
  question: z.string().trim().min(2, "Ask a question").max(4_000),
  mode: tutorModeEnum.optional(),
  language: tutorLanguageEnum.optional(),
});

export const createResearchSchema = z.object({
  title: z.string().trim().min(1).max(200).default("Untitled research"),
  sourceIds: z.array(z.string().min(1)).min(1, "Select at least one source").max(20),
});

export const researchAskSchema = z.object({
  question: z.string().trim().min(2, "Ask a question").max(4_000),
});

export const summarizeSchema = z.object({
  style: z.enum(["quick", "standard", "detailed", "exam"]).default("standard"),
});

export const askSchema = z.object({
  question: z.string().min(3, "Question is too short").max(2_000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4_000),
      })
    )
    .max(20, "Keep the conversation shorter")
    .default([]),
});

export const docLimits = UPLOAD_LIMITS;

export const listSourcesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
  status: z.enum(["queued", "processing", "ready", "failed"]).optional(),
});

export const chunksQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export const notesSchema = z.object({
  style: z.enum(["structured", "outline", "flashcard-friendly"]).default("structured"),
  language: z.enum(["en", "hi"]).default("en"),
});

export const createCourseSchema = z.object({
  sourceId: z.string().min(1),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  language: z.enum(["en", "hi"]).default("en"),
});

export const listCoursesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(10_000).default(0),
});

export const generateQuizSchema = z.object({
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("beginner"),
  questionCount: z.number().int().min(3).max(20).default(8),
  language: z.enum(["en", "hi"]).default("en"),
});

export const generateFlashcardsSchema = z.object({
  style: z.enum(["basic", "detailed", "cloze"]).default("basic"),
  cardCount: z.number().int().min(5).max(60).default(20),
  language: z.enum(["en", "hi"]).default("en"),
});

export const submitQuizSchema = z.object({
  answers: z.array(z.string().max(2_000)).min(1, "Provide at least one answer"),
});

export const listQuizzesQuerySchema = listCoursesQuerySchema;

export const updateDeckSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty").max(200).optional(),
  cardIndex: z.number().int().min(0).optional(),
  color: z.enum(FLASHCARD_COLORS).optional(),
  memoryCue: z.string().trim().max(300).optional(),
});

export const listDecksQuerySchema = listCoursesQuerySchema;

export const createShortNoteSchema = z.object({
  sourceId: z.string().min(1),
  topicCount: z.number().int().min(3).max(20).default(10),
  coverage: z.enum(["batch", "all"]).default("batch"),
  language: z.enum(["en", "hi"]).default("en"),
});

export const extendShortNoteSchema = z.object({
  topicCount: z.number().int().min(3).max(20).default(10),
});
