import type { ApiFlashcardDeck, DeckStyleDto } from "@/lib/dto";
import type { FlashcardColor } from "@/lib/flashcard-colors";

type ContentLanguage = "en" | "hi";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
    cache: "no-store",
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      (body as { error?: { message?: string } } | null)?.error?.message ??
      `Request failed (${res.status})`;
    throw new Error(message);
  }
  return body as T;
}

export const generateFlashcards = (sourceId: string, style: DeckStyleDto = "basic", cardCount = 20, language: ContentLanguage = "en") =>
  request<{ deck: ApiFlashcardDeck; provider: string }>(`/api/v1/sources/${sourceId}/flashcards`, {
    method: "POST",
    body: JSON.stringify({ style, cardCount, language }),
  });

export const getDeck = (id: string) => request<ApiFlashcardDeck>(`/api/v1/flashcards/${id}`);

export const updateDeck = (
  id: string,
  patch: { title?: string; cardIndex?: number; color?: FlashcardColor; memoryCue?: string }
) =>
  request<{ deck: ApiFlashcardDeck }>(`/api/v1/flashcards/${id}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });

export const deleteDeck = (id: string) =>
  request<{ deleted: boolean }>(`/api/v1/flashcards/${id}`, { method: "DELETE" });

export const listDecks = (limit = 20) =>
  request<{ items: ApiFlashcardDeck[]; total: number }>(`/api/v1/flashcards?limit=${limit}`);
