import mongoose, { Schema, model, models, type Model } from "mongoose";
import { applyJsonTransform } from "@/lib/db";
import { FLASHCARD_COLORS, type FlashcardColor } from "@/lib/flashcard-colors";

export const DECK_STYLES = ["basic", "detailed", "cloze"] as const;
export type DeckStyle = (typeof DECK_STYLES)[number];

export interface Flashcard {
  front: string;
  back: string;
  tags: string[];
  color?: FlashcardColor;
  memoryCue?: string;
}

export interface IFlashcardDeck {
  _id: mongoose.Types.ObjectId;
  userId: string;
  sourceId: mongoose.Types.ObjectId;
  title: string;
  style: DeckStyle;
  cards: Flashcard[];
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FlashcardSchema = new Schema(
  {
    front: { type: String, required: true },
    back: { type: String, required: true },
    tags: { type: [String], default: [] },
    color: { type: String, enum: FLASHCARD_COLORS, required: false },
    memoryCue: { type: String, required: false },
  },
  { _id: false }
);

const FlashcardDeckSchema = new Schema<IFlashcardDeck>(
  {
    userId: { type: String, required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "Source", required: true },
    title: { type: String, required: true },
    style: { type: String, enum: DECK_STYLES, required: true, default: "basic" },
    cards: { type: [FlashcardSchema], required: true },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

FlashcardDeckSchema.index({ userId: 1, sourceId: 1 });
FlashcardDeckSchema.index({ userId: 1, createdAt: -1 });
applyJsonTransform(FlashcardDeckSchema);

export const FlashcardDeck: Model<IFlashcardDeck> =
  models.FlashcardDeck || model<IFlashcardDeck>("FlashcardDeck", FlashcardDeckSchema);
