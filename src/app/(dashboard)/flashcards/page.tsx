import { connectMongo } from "@/lib/db";
import { FlashcardDeck } from "@/lib/db/models/flashcard-deck";
import { requireUser } from "@/lib/auth/server";
import { SourceGenerator } from "@/features/generate/source-generator";
import { FlashcardsBrowser, type DeckSummaryItem } from "@/features/flashcards/flashcards-browser";
import { FLASHCARD_COLORS, resolveCardColor, type FlashcardColor } from "@/lib/flashcard-colors";

export const dynamic = "force-dynamic";

export default async function FlashcardsPage() {
  const user = await requireUser();

  let decks: DeckSummaryItem[] = [];

  try {
    await connectMongo();
    const raw = await FlashcardDeck.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("title style cards createdAt")
      .lean();

    decks = raw.map((d) => {
      const colorCounts = Object.fromEntries(
        FLASHCARD_COLORS.map((c) => [c, 0])
      ) as Record<FlashcardColor, number>;

      (d.cards ?? []).forEach((card, i) => {
        const c = resolveCardColor(card, i);
        colorCounts[c] += 1;
      });

      return {
        id: String(d._id),
        title: d.title,
        style: d.style,
        cardCount: d.cards?.length ?? 0,
        colorCounts,
        createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : String(d.createdAt),
      };
    });
  } catch {
    // DB not connected yet
  }

  return (
    <div className="content-section">
      <div className="page-header mb-4">
        <h1>
          <i className="fa-solid fa-layer-group me-2"></i>Flashcards
        </h1>
        <p className="text-muted mb-0">
          AI-generated decks with semantic color coding — review, filter by memory color, and self-grade.
        </p>
      </div>

      <SourceGenerator module="flashcards" />

      <FlashcardsBrowser initialDecks={decks} />
    </div>
  );
}
