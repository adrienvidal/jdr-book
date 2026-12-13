import { afterAll, beforeAll, expect, test, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", async () => (await import("@/test/viewer-session")).sessionMocks().headers);
vi.mock("@/lib/better-auth", async () => (await import("@/test/viewer-session")).sessionMocks().betterAuth);

import { prisma } from "@/lib/prisma";
import { cleanUsers, makeUser, signIn } from "@/test/viewer-session";
import { createNote, deleteNote, listNotes, updateNote } from "@/app/actions/notes";

beforeAll(async () => signIn(await makeUser("mj-notes", "mj")));

test("cycle de vie d'une note", async () => {
  const before = (await listNotes()).length;
  await createNote();
  const notes = await listNotes();
  expect(notes.length).toBe(before + 1);
  const n = notes[0];
  await updateNote(n.id, { title: "Complot", content: "Le baron ment." });
  await deleteNote(n.id);
  expect((await listNotes()).length).toBe(before);
});

afterAll(async () => {
  await cleanUsers();
  await prisma.$disconnect();
});
