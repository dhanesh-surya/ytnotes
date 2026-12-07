import Link from "next/link";
import { notFound } from "next/navigation";
import { connectMongo } from "@/lib/db";
import { FlashcardDeck } from "@/lib/db/models/flashcard-deck";
import { requireUser } from "@/lib/auth/server";
import { DeckReviewer } from "@/features/flashcards/deck-reviewer";
import { resolveCardColor } from "@/lib/flashcard-colors";

export const dynamic = "force-dynamic";

export default async function DeckDetailPage(ctx: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await ctx.params;

  await connectMongo();
  const deck = await FlashcardDeck.findOne({ _id: id, userId: user.id }).lean({ virtuals: false });
  if (!deck) notFound();

  return (
    <div className="mx-auto" style={{ maxWidth: "46rem" }}>
      <div className="mb-3">
        <Link href="/flashcards" className="btn btn-link btn-sm text-decoration-none p-0">
          <i className="fa-solid fa-arrow-left me-1"></i> Back to flashcards
        </Link>
      </div>

      <div className="mb-4">
        <h1 className="fw-semibold d-flex align-items-center gap-2">
          <i className="fa-solid fa-layer-group text-primary"></i> {deck.title}
        </h1>
        <div className="d-flex align-items-center gap-2 text-muted mt-1" style={{ fontSize: "0.875rem" }}>
          <span
            className="badge border text-body-secondary bg-body-tertiary text-uppercase"
            style={{ fontSize: "0.625rem" }}
          >
            {deck.style}
          </span>
          <span>{deck.cards?.length ?? 0} cards</span>
        </div>
      </div>

      <DeckReviewer
        deck={{
          id: String(deck._id),
          title: deck.title,
          cards: (deck.cards ?? []).map((c, i) => ({
            front: c.front,
            back: c.back,
            tags: c.tags ?? [],
            color: resolveCardColor(c, i),
            memoryCue: c.memoryCue ?? "",
          })),
        }}
      />
    </div>
  );
}
