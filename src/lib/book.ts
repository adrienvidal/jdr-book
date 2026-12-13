export const BOOK_CATEGORIES = ["potion", "sort", "objet", "creature"] as const;
export type BookCategory = (typeof BOOK_CATEGORIES)[number];

export const CATEGORY_LABEL: Record<BookCategory, string> = {
  potion: "Potions",
  sort: "Sorts",
  objet: "Objets",
  creature: "Créatures",
};
