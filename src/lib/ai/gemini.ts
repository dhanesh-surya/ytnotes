import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { buildSourcePrompt, PROMPTS, OUTPUT_SCHEMAS, JSON_INSTRUCTION } from "@/lib/ai/prompts";
import type {
  AIProvider,
  WithUsage,
  SummarizeOutput,
  ConceptOutput,
  SummaryStyle,
  NoteOutput,
  NoteStyle,
  CourseOutput,
  CourseDifficulty,
  QuizOutput,
  FlashcardDeckOutput,
  DeckStyle,
  ContentLanguage,
  TutorMode,
  LessonContentOutput,
  LessonFormat,
  AnswerWithCitationsOutput,
  ShortNoteOutput,
} from "@/lib/ai/types";
import type { AiContextItem } from "@/lib/ai/types";

const summarizeSchema = z.object({
  summary: z.string().min(1),
  keyPoints: z.array(z.string()).default([]),
});

const conceptsSchema = z.object({ concepts: z.array(z.object({ name: z.string(), definition: z.string() })) });

const notesSchema = z.object({
  title: z.string().min(1),
  sections: z.array(
    z.object({
      heading: z.string().min(1),
      content: z.string().min(1),
      keyPoints: z.array(z.string()).default([]),
    })
  ),
});

const courseSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  lessons: z.array(
    z.object({
      title: z.string().min(1),
      summary: z.string().min(1),
      objectives: z.array(z.string()).default([]),
      sourceRef: z.string().optional(),
    })
  ),
  estimatedMinutes: z.number().min(1),
});

const quizSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  questions: z.array(
    z.object({
      question: z.string().min(1),
      type: z.enum(["multiple_choice", "true_false", "short_answer"]),
      options: z.array(z.string()).default([]),
      correctAnswer: z.string().min(1),
      explanation: z.string().default(""),
    })
  ),
});

const flashcardsSchema = z.object({
  title: z.string().min(1),
  style: z.enum(["basic", "detailed", "cloze"]),
  cards: z.array(
    z.object({
      front: z.string().min(1),
      back: z.string().min(1),
      tags: z.array(z.string()).default([]),
      color: z.enum(["blue", "emerald", "amber", "purple", "rose", "cyan"]).optional(),
      memoryCue: z.string().optional(),
    })
  ),
});

const shortNotesSchema = z.object({
  title: z.string().min(1),
  overview: z.string().default(""),
  hasMore: z.boolean().default(false),
  topics: z.array(
    z.object({
      title: z.string().min(1),
      summary: z.string().min(1),
      subtopics: z.array(z.string()).default([]),
      keyPoints: z.array(z.string()).default([]),
      sourceRef: z.string().optional(),
      questions: z
        .array(
          z.object({
            question: z.string().min(1),
            options: z.array(z.string()).default([]),
            correctAnswer: z.string().min(1),
            explanation: z.string().default(""),
          })
        )
        .default([]),
    })
  ),
});

const lessonContentSchema = z.object({
  introduction: z.string().default(""),
  sections: z.array(
    z.object({
      heading: z.string().min(1),
      body: z.string().min(1),
    })
  ),
  keyTakeaways: z.array(z.string()).default([]),
});

const lessonMcqSchema = z.object({
  title: z.string().default(""),
  questions: z.array(
    z.object({
      question: z.string().min(1),
      type: z.enum(["multiple_choice"]).default("multiple_choice"),
      options: z.array(z.string()).default([]),
      correctAnswer: z.string().min(1),
      explanation: z.string().default(""),
    })
  ),
});

const answerWithCitationsSchema = z.object({
  answer: z.string().min(1),
  citations: z
    .array(
      z.object({
        ref: z.string().min(1),
        quote: z.string().default(""),
      })
    )
    .default([]),
});

interface GenResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

function extractJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end <= start) throw new Error("No JSON object found in model output");
    return JSON.parse(raw.slice(start, end + 1));
  }
}

function isTransientAiError(err: unknown): { transient: boolean; status?: number } {
  const msg = err instanceof Error ? err.message : String(err);
  const statusMatch = msg.match(/"code"\s*:\s*(\d{3})/) ?? msg.match(/\b(429|500|502|503|504)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : undefined;
  const transient =
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timed out|ECONNRESET|ETIMEDOUT/i.test(msg);
  return { transient, status };
}

function toFriendlyAiError(err: unknown): AppError | null {
  const { transient, status } = isTransientAiError(err);
  if (!transient) return null;
  if (status === 429) {
    return AppError.tooMany("AI rate limit reached. Please wait a moment and try again.");
  }
  return AppError.unavailable(
    "The AI model is temporarily experiencing high demand. Please try again in a few seconds."
  );
}

const FALLBACK_MODELS = ["gemini-3.5-flash-lite"] as const;

class GeminiProvider implements AIProvider {
  readonly id = "gemini" as const;
  readonly model = env.GEMINI_MODEL;
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not set — AI_PROVIDER=gemini requires it");
    }
    this.client ??= new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    return this.client;
  }

  private async callModel(
    model: string,
    args: { system: string; user: string; jsonSchema?: unknown }
  ): Promise<GenResult> {
    let timer: ReturnType<typeof setTimeout>;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("AI request timed out (60s)")), 60_000);
    });
    try {
      const res = await Promise.race([
        this.getClient().models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: args.user }] }],
          config: {
            systemInstruction: args.system,
            temperature: 0.2,
            ...(args.jsonSchema
              ? { responseMimeType: "application/json", responseJsonSchema: args.jsonSchema }
              : {}),
          },
        }),
        timeoutPromise,
      ]);
      const text = res.text ?? "";
      return {
        text,
        promptTokens: res.usageMetadata?.promptTokenCount ?? 0,
        completionTokens: res.usageMetadata?.candidatesTokenCount ?? 0,
      };
    } finally {
      clearTimeout(timer!);
    }
  }

  private async generate(args: {
    system: string;
    user: string;
    jsonSchema?: unknown;
  }): Promise<GenResult> {
    const modelsToTry = [
      env.GEMINI_MODEL,
      ...FALLBACK_MODELS.filter((m) => m !== env.GEMINI_MODEL),
    ];

    let lastErr: unknown;
    for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
      const model = modelsToTry[mIdx];
      const maxAttempts = mIdx === 0 ? 2 : 1;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
          return await this.callModel(model, args);
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const isModelNotFound = /NOT_FOUND|404/i.test(msg);
          const { transient } = isTransientAiError(err);
          if (!transient && !isModelNotFound) throw err;
          if (transient && attempt + 1 < maxAttempts) {
            await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          }
          if (isModelNotFound) break;
        }
      }
    }

    throw toFriendlyAiError(lastErr) ?? lastErr;
  }

  async summarize({
    chunks,
    style,
  }: {
    chunks: AiContextItem[];
    style: SummaryStyle;
  }): Promise<WithUsage<SummarizeOutput>> {
    const { context, truncated } = buildSourcePrompt(chunks);
    const user =
      `Summarize the following educational material (style: ${style}).\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.summarize) +
      `\n\n${context}`;
    try {
      const gen = await this.generate({ system: PROMPTS.summarize(style).system, user });
      const data = summarizeSchema.parse(extractJson(gen.text));
      return {
        data,
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    } catch (err) {
      if (truncated) throw err;
      // Retry once without schema constraints before giving up.
      const plain = await this.generate({
        system: PROMPTS.summarize(style).system,
        user: `Summarize in clear prose, then a "Key points:" bullet list.\n\n${context}`,
      });
      if (!plain.text.trim()) throw err;
      return {
        data: { summary: plain.text.trim(), keyPoints: [] },
        usage: {
          promptTokens: plain.promptTokens,
          completionTokens: plain.completionTokens,
        },
      };
    }
  }

  async extractConcepts({
    chunks,
  }: {
    chunks: AiContextItem[];
  }): Promise<WithUsage<ConceptOutput[]>> {
    const { context } = buildSourcePrompt(chunks);
    const user =
      "Extract the most important concepts a learner must know from this material (max 15).\n" +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.concepts) +
      `\n\n${context}`;
    const gen = await this.generate({ system: PROMPTS.concepts.system, user });
    const data = conceptsSchema.parse(extractJson(gen.text));
    return {
      data: data.concepts,
      usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
    };
  }

  async answerQuestion({
    question,
    chunks,
    history = [],
  }: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
  }): Promise<WithUsage<string>> {
    const { context } = buildSourcePrompt(chunks);
    const convo = history
      .map((h) => `${h.role === "user" ? "Learner" : "Tutor"}: ${h.content}`)
      .join("\n");
    const user =
      `${convo ? `Conversation so far:\n${convo}\n\n` : ""}` +
      `Learner question: ${question}\n\nAnswer using only the material.\n${context}`;
    const gen = await this.generate({ system: PROMPTS.tutor.system, user });
    return {
      data: gen.text.trim(),
      usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
    };
  }

  async answerWithCitations({
    question,
    chunks,
    history = [],
    language = "en",
    mode = "explain",
  }: {
    question: string;
    chunks: AiContextItem[];
    history?: { role: "user" | "assistant"; content: string }[];
    language?: ContentLanguage;
    mode?: TutorMode;
  }): Promise<WithUsage<AnswerWithCitationsOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const convo = history
      .map((h) => `${h.role === "user" ? "Learner" : "Tutor"}: ${h.content}`)
      .join("\n");
    const user =
      `${convo ? `Conversation so far:\n${convo}\n\n` : ""}` +
      `Learner question: ${question}\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.answerWithCitations) +
      `\n${context}`;
    try {
      const gen = await this.generate({ system: PROMPTS.tutorCitations(language, mode).system, user });
      const data = answerWithCitationsSchema.parse(extractJson(gen.text));
      return {
        data,
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    } catch (err) {
      if (err instanceof AppError || isTransientAiError(err).transient) throw err;
      const plain = await this.generate({
        system: PROMPTS.tutor.system,
        user: `Answer using only the material.\n\nLearner question: ${question}\n\n${context}`,
      });
      if (!plain.text.trim()) throw err;
      return {
        data: { answer: plain.text.trim(), citations: [] },
        usage: { promptTokens: plain.promptTokens, completionTokens: plain.completionTokens },
      };
    }
  }

  async generateNotes({
    chunks,
    style,
    language = "en",
  }: {
    chunks: AiContextItem[];
    style: NoteStyle;
    language?: ContentLanguage;
  }): Promise<WithUsage<NoteOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const user =
      `Generate structured study notes (${style} style) from the following material.\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.notes) +
      `\n\n${context}`;
    try {
      const gen = await this.generate({ system: PROMPTS.notes(style, language).system, user });
      const data = notesSchema.parse(extractJson(gen.text));
      return {
        data,
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    } catch (err) {
      // Retry once without strict schema
      const plain = await this.generate({
        system: PROMPTS.notes(style, language).system,
        user: `Generate study notes in clear prose with section headings.\n\n${context}`,
      });
      if (!plain.text.trim()) throw err;
      return {
        data: {
          title: "Study Notes",
          sections: [{ heading: "Overview", content: plain.text.trim(), keyPoints: [] }],
        },
        usage: {
          promptTokens: plain.promptTokens,
          completionTokens: plain.completionTokens,
        },
      };
    }
  }

  async generateCourse({
    chunks,
    difficulty,
    language = "en",
  }: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
    language?: ContentLanguage;
  }): Promise<WithUsage<CourseOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const user =
      `Generate a structured course outline (${difficulty} level) from the following material.\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.course) +
      `\n\n${context}`;
    try {
      const gen = await this.generate({ system: PROMPTS.course(difficulty, language).system, user });
      const data = courseSchema.parse(extractJson(gen.text));
      return {
        data,
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    } catch (err) {
      const plain = await this.generate({
        system: PROMPTS.course(difficulty, language).system,
        user: `Generate a course outline with lesson titles and descriptions.\n\n${context}`,
      });
      if (!plain.text.trim()) throw err;
      return {
        data: {
          title: "Course Outline",
          description: plain.text.trim(),
          difficulty,
          lessons: [{ title: "Lesson 1", summary: plain.text.trim(), objectives: [] }],
          estimatedMinutes: 30,
        },
        usage: {
          promptTokens: plain.promptTokens,
          completionTokens: plain.completionTokens,
        },
      };
    }
  }

  async generateQuiz({
    chunks,
    difficulty,
    questionCount,
    language = "en",
  }: {
    chunks: AiContextItem[];
    difficulty: CourseDifficulty;
    questionCount: number;
    language?: ContentLanguage;
  }): Promise<WithUsage<QuizOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const user =
      `Generate ${questionCount} quiz questions (${difficulty} level) from the following material.\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.quiz) +
      `\n\n${context}`;
    const gen = await this.generate({ system: PROMPTS.quiz(difficulty, language).system, user });
    const data = quizSchema.parse(extractJson(gen.text));
    return {
      data,
      usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
    };
  }

  async generateFlashcards({
    chunks,
    style,
    cardCount,
    language = "en",
  }: {
    chunks: AiContextItem[];
    style: DeckStyle;
    cardCount: number;
    language?: ContentLanguage;
  }): Promise<WithUsage<FlashcardDeckOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const user =
      `Generate ${cardCount} flashcards (${style} style) from the following material.\n` +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.flashcards) +
      `\n\n${context}`;
    const gen = await this.generate({ system: PROMPTS.flashcards(style, language).system, user });
    const data = flashcardsSchema.parse(extractJson(gen.text));
    return {
      data,
      usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
    };
  }

  async generateLessonContent({
    topic,
    overview,
    objectives,
    difficulty,
    format,
    wordLimit,
    questionCount,
    chunks,
    language = "en",
  }: {
    topic: string;
    overview: string;
    objectives: string[];
    difficulty: CourseDifficulty;
    format: LessonFormat;
    wordLimit: number;
    questionCount: number;
    chunks: AiContextItem[];
    language?: ContentLanguage;
  }): Promise<WithUsage<LessonContentOutput>> {
    const { context } = buildSourcePrompt(chunks);
    const lessonBrief =
      `Write the complete lesson for "${topic}".\n` +
      (overview ? `Lesson overview: ${overview}\n` : "") +
      (objectives.length ? `Learning objectives:\n${objectives.map((o) => `- ${o}`).join("\n")}\n` : "");

    if (format === "mcq") {
      const user =
        `Create a practice MCQ quiz for the lesson "${topic}".\n` +
        (overview ? `Lesson overview: ${overview}\n` : "") +
        JSON_INSTRUCTION +
        JSON.stringify(OUTPUT_SCHEMAS.lessonMcq) +
        `\n${context}`;
      const gen = await this.generate({
        system: PROMPTS.lessonQuiz(topic, difficulty, language, questionCount).system,
        user,
      });
      const data = lessonMcqSchema.parse(extractJson(gen.text));
      return {
        data: {
          introduction: data.title,
          sections: [],
          keyTakeaways: [],
          questions: data.questions.map((q) => ({ ...q, type: "multiple_choice" as const })),
        },
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    }

    const user =
      lessonBrief +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.lessonContent) +
      `\n${context}`;
    try {
      const gen = await this.generate({
        system: PROMPTS.lessonContent(topic, difficulty, language, format, wordLimit).system,
        user,
      });
      const data = lessonContentSchema.parse(extractJson(gen.text));
      return {
        data,
        usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
      };
    } catch (err) {
      const plain = await this.generate({
        system: PROMPTS.lessonContent(topic, difficulty, language, format, wordLimit).system,
        user: `Write the lesson for "${topic}" (~${wordLimit} words).\n\n${context}`,
      });
      if (!plain.text.trim()) throw err;
      return {
        data: {
          introduction: "",
          sections: [{ heading: topic, body: plain.text.trim() }],
          keyTakeaways: [],
        },
        usage: { promptTokens: plain.promptTokens, completionTokens: plain.completionTokens },
      };
    }
  }

  async generateShortNotes({
    chunks,
    topicCount,
    existingTopics = [],
    language = "en",
  }: {
    chunks: AiContextItem[];
    topicCount: number;
    existingTopics?: string[];
    language?: ContentLanguage;
  }): Promise<WithUsage<ShortNoteOutput>> {
    const { context, truncated } = buildSourcePrompt(chunks);
    const skipLine =
      existingTopics.length > 0
        ? `Already covered topics (do NOT repeat): ${existingTopics.join(" | ")}\n`
        : "";
    const user =
      `Extract up to ${topicCount} distinct main topics with subtopics, key points, concise summaries, and 2-3 MCQs per topic.\n` +
      skipLine +
      JSON_INSTRUCTION +
      JSON.stringify(OUTPUT_SCHEMAS.shortNotes) +
      `\n${context}`;
    const gen = await this.generate({
      system: PROMPTS.shortNotes(topicCount, existingTopics, language).system,
      user,
    });
    const parsed = shortNotesSchema.parse(extractJson(gen.text));
    return {
      data: {
        ...parsed,
        hasMore: parsed.hasMore || truncated,
      },
      usage: { promptTokens: gen.promptTokens, completionTokens: gen.completionTokens },
    };
  }
}

export const geminiProvider: AIProvider = new GeminiProvider();
