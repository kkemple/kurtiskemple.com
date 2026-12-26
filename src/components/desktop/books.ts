/** The library's shelves and how a book is shown, shared by its components. */
import books from "../../data/library-books.json";

type Book = (typeof books)[number];

export const shelves = [
  ["all", "All", "shelf"],
  ["currently-reading", "Reading", "reading"],
  ["read", "Read", "check"],
  ["to-read", "To read", "bookmark"],
  ["did-not-finish", "Did not finish", "pause"],
] as const;
export const shelfStatus: Record<string, string> = {
  "currently-reading": "Currently reading",
  read: "Read",
  "to-read": "To read",
  "did-not-finish": "Did not finish",
};
export const credit = (b: Book) => b.author || (b.publisher ? "Published by " + b.publisher : "Author unlisted");
export const tones = [
  ["#193f57", "#f7eece"],
  ["#8f3d39", "#ffeaca"],
  ["#f4c15e", "#362528"],
  ["#385441", "#f5eed6"],
  ["#392e53", "#ffd788"],
  ["#e3d5b3", "#212841"],
];
export const fold = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’‘]/g, "'")
    .trim();
const titleKey = (b: Book) => fold(b.title).replace(/^(the|an|a) /, "");
/** Title order, ignoring a leading the/a/an. The library's default. */
export const byTitle = (a: Book, b: Book) => titleKey(a).localeCompare(titleKey(b));
/** Most recently added first, then by title. */
export const byAdded = (a: Book, b: Book) =>
  b.dateAdded.localeCompare(a.dateAdded) || byTitle(a, b);
