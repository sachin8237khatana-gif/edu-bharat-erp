import "@tanstack/react-start/server-only";
import { BlobNotFoundError, del, get, head } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { assignedClassList, chapterRanges, CLASSES, MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_READ_BYTES } from "./books";
import { canTouch, shelfActor, visibleBook } from "./catalog.server";

type Row = Record<string, unknown>;

/** Every PDF is written to and read from a private Blob store. The browser never gets a file address. */
const access = "private" as const;

export function pdfReady() {
  return Boolean(env("BLOB_READ_WRITE_TOKEN"));
}

function storeToken() {
  const token = env("BLOB_READ_WRITE_TOKEN");
  if (!token) throw new Error("Stopped. BLOB_READ_WRITE_TOKEN is not set on the server, so a book PDF cannot be saved or opened. Page photos still work.");
  return token;
}

async function readRange(pathname: string, begin: number, end: number) {
  const found = await get(pathname, { access, token: storeToken(), headers: { range: `bytes=${begin}-${end - 1}` } });
  if (!found || found.statusCode !== 200) throw new Error("This PDF is missing from the book store. Ask the office to upload it again.");
  const bytes = new Uint8Array(await new Response(found.stream).arrayBuffer());
  // A store that ignores the range sends the whole file.
  return found.headers.get("content-range") ? bytes : bytes.slice(begin, end);
}

/** Deletes replaced files and uploads that never finished. A file that will not delete stays listed for the next try. */
async function sweep(bookId: string) {
  const sql = await getSql();
  const rows = await sql<Row>`
    select id, pathname from catalog_files
    where book_id = ${bookId} and (status = ${"dropped"} or (status = ${"pending"} and created_at < now() - interval '1 day'))
  `;
  if (!rows.length) return;
  try {
    await del(rows.map((row) => String(row.pathname)), { token: storeToken() });
    await sql.query(`delete from catalog_files where id = any($1::text[])`, [rows.map((row) => String(row.id))]);
  } catch (error) {
    console.error("[books] could not delete an old PDF:", error instanceof Error ? error.message : error);
  }
}

/** Removes a book's PDFs before the book row goes, so no file is left without an owner. */
export async function dropBookFiles(bookId: string) {
  const sql = await getSql();
  const rows = await sql<Row>`select pathname from catalog_files where book_id = ${bookId}`;
  if (rows.length) await del(rows.map((row) => String(row.pathname)), { token: storeToken() });
}

/** Checks the class rule, then gives the browser a key that can write one PDF to one path. The file does not pass through this server. */
export async function startPdf(userId: string, input: { bookId: string; chapterId: string; size: number }) {
  const touch = await canTouch(userId, input.bookId);
  const token = storeToken();
  if (!Number.isInteger(input.size) || input.size < 100 || input.size > MAX_PDF_BYTES) throw new Error("Use a PDF of up to 100 MB.");
  const sql = await getSql();
  if (input.chapterId) {
    const chapter = await sql`select id from catalog_chapters where id = ${input.chapterId} and book_id = ${touch.bookId}`;
    if (!chapter[0]) throw new Error("Chapter not found.");
  }
  await sweep(touch.bookId);
  const id = crypto.randomUUID();
  const pathname = `books/${touch.schoolId ?? "shared"}/${touch.bookId}/${id}.pdf`;
  const uploadToken = await generateClientTokenFromReadWriteToken({
    token,
    pathname,
    allowedContentTypes: ["application/pdf"],
    maximumSizeInBytes: input.size,
    addRandomSuffix: false,
    allowOverwrite: false,
    validUntil: Date.now() + 2 * 60 * 60 * 1000,
  });
  await sql`
    insert into catalog_files (id, book_id, chapter_id, school_id, pathname, size_bytes, created_by)
    values (${id}, ${touch.bookId}, ${input.chapterId || null}, ${touch.schoolId}, ${pathname}, ${input.size}, ${userId})
  `;
  return { fileId: id, pathname, uploadToken };
}

/** Confirms the stored file is the promised PDF, then opens it to readers in one statement. */
export async function finishPdf(userId: string, input: { fileId: string; pageCount: number; starts: number[] }) {
  const sql = await getSql();
  const file = (await sql<Row>`
    select id, book_id, chapter_id, pathname, size_bytes from catalog_files
    where id = ${input.fileId} and status = ${"pending"} and created_by = ${userId}
  `)[0];
  if (!file) throw new Error("That upload was not found. Start it again.");
  const { bookId } = await canTouch(userId, String(file.book_id));
  const chapterId = file.chapter_id ? String(file.chapter_id) : "";
  const ranges = chapterRanges(chapterId ? [] : input.starts, input.pageCount);
  const pathname = String(file.pathname);
  try {
    const stored = await head(pathname, { token: storeToken() });
    if (stored.size !== Number(file.size_bytes)) throw new Error("The upload is not complete. Start it again.");
  } catch (error) {
    if (error instanceof BlobNotFoundError) throw new Error("The upload is not complete. Start it again.");
    throw error;
  }
  const start = new TextDecoder("latin1").decode(await readRange(pathname, 0, Math.min(1024, Number(file.size_bytes))));
  if (!start.includes("%PDF-")) {
    await sql`update catalog_files set status = ${"dropped"} where id = ${String(file.id)}`;
    await sweep(bookId);
    throw new Error("That file is not a PDF.");
  }
  if (chapterId) {
    await sql.query(
      `with old as (
         update catalog_files set status = 'dropped' where chapter_id = $1 and status = 'ready' and id <> $2 returning id
       ), ready as (
         update catalog_files set status = 'ready', page_count = $3 where id = $2 returning id
       )
       update catalog_chapters set file_id = $2, page_from = 1, page_to = $3 where id = $1`,
      [chapterId, String(file.id), input.pageCount],
    );
  } else {
    // The new book PDF replaces the chapters of the old one, and any empty chapter.
    // A chapter with page photos, or with a PDF of its own, stays.
    await sql.query(
      `with old as (
         update catalog_files set status = 'dropped'
         where book_id = $1 and chapter_id is null and status = 'ready' and id <> $2 returning id
       ), ready as (
         update catalog_files set status = 'ready', page_count = $3 where id = $2 returning id
       ), gone as (
         delete from catalog_chapters c
         where c.book_id = $1 and (
           c.file_id in (select id from old)
           or (c.file_id is null and not exists (select 1 from catalog_pages p where p.chapter_id = c.id))
         ) returning c.id
       ), base as (
         select coalesce(max(sort_order), 0) as last from catalog_chapters where book_id = $1 and id not in (select id from gone)
       )
       insert into catalog_chapters (id, book_id, title, sort_order, file_id, page_from, page_to)
       select t.id, $1, t.title, base.last + t.n, $2, t.first, t.final
       from base, unnest($4::text[], $5::text[], $6::int[], $7::int[]) with ordinality as t (id, title, first, final, n)`,
      [
        bookId, String(file.id), input.pageCount, ranges.map(() => crypto.randomUUID()),
        ranges.map((range) => range.title), ranges.map((range) => range.from), ranges.map((range) => range.to),
      ],
    );
  }
  await sql`update catalog_books set parts = greatest(1, (select count(*)::int from catalog_chapters where book_id = ${bookId})) where id = ${bookId}`;
  await sweep(bookId);
  return { chapters: ranges.length };
}

async function chapterFile(userId: string, chapterId: string) {
  const sql = await getSql();
  const chapter = (await sql<Row>`
    select c.title, c.book_id, c.page_from, c.page_to, f.id as file_id, f.pathname, f.size_bytes
    from catalog_chapters c left join catalog_files f on f.id = c.file_id and f.status = ${"ready"}
    where c.id = ${chapterId}
  `)[0];
  if (!chapter) throw new Error("Chapter not found.");
  await visibleBook(userId, String(chapter.book_id));
  return chapter;
}

export async function openChapter(userId: string, chapterId: string) {
  const chapter = await chapterFile(userId, chapterId);
  if (chapter.file_id) storeToken();
  return {
    title: String(chapter.title),
    pdf: chapter.file_id
      ? { fileId: String(chapter.file_id), size: Number(chapter.size_bytes), from: Number(chapter.page_from), to: Number(chapter.page_to) }
      : null,
  };
}

/** One slice of the PDF. The class, board, and school are checked again on every slice. */
export async function chapterBytes(userId: string, input: { chapterId: string; fileId: string; begin: number; end: number }) {
  const chapter = await chapterFile(userId, input.chapterId);
  if (!chapter.file_id || String(chapter.file_id) !== input.fileId) throw new Error("This book was updated. Open the chapter again.");
  const { begin, end } = input;
  if (!Number.isInteger(begin) || !Number.isInteger(end) || begin < 0 || end <= begin || end - begin > MAX_READ_BYTES || end > Number(chapter.size_bytes)) {
    throw new Error("That part of the book could not be read.");
  }
  const bytes = await readRange(String(chapter.pathname), begin, end);
  return new Response(bytes, {
    headers: {
      "content-type": "application/octet-stream",
      // A replaced PDF gets a new fileId, so a saved slice is never stale. It saves phone data on a second read.
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function editBook(userId: string, input: { bookId: string; title: string; subject: string }) {
  const touch = await canTouch(userId, input.bookId);
  if (input.title.length < 2 || input.subject.length < 2) throw new Error("Write the book title and subject.");
  const sql = await getSql();
  await sql`update catalog_books set title = ${input.title}, subject = ${input.subject} where id = ${touch.bookId}`;
  return { ok: true as const };
}

/** Renames a chapter. A chapter of a PDF can also move its first and last page. */
export async function editChapter(userId: string, input: { chapterId: string; title: string; from: number; to: number }) {
  const sql = await getSql();
  const chapter = (await sql<Row>`
    select c.id, c.book_id, c.file_id, f.page_count from catalog_chapters c
    left join catalog_files f on f.id = c.file_id where c.id = ${input.chapterId}
  `)[0];
  if (!chapter) throw new Error("Chapter not found.");
  await canTouch(userId, String(chapter.book_id));
  if (input.title.length < 2) throw new Error("Name the chapter.");
  if (!chapter.file_id) {
    await sql`update catalog_chapters set title = ${input.title} where id = ${String(chapter.id)}`;
    return { ok: true as const };
  }
  const last = Math.min(MAX_PDF_PAGES, Number(chapter.page_count));
  if (!Number.isInteger(input.from) || !Number.isInteger(input.to) || input.from < 1 || input.to < input.from || input.to > last) {
    throw new Error(`Pages must be from 1 to ${last}.`);
  }
  await sql`update catalog_chapters set title = ${input.title}, page_from = ${input.from}, page_to = ${input.to} where id = ${String(chapter.id)}`;
  return { ok: true as const };
}

export async function removeChapter(userId: string, chapterId: string) {
  const sql = await getSql();
  const chapter = (await sql<Row>`select id, book_id from catalog_chapters where id = ${chapterId}`)[0];
  if (!chapter) throw new Error("Chapter not found.");
  const { bookId } = await canTouch(userId, String(chapter.book_id));
  // Unhook the chapter's own PDF first. Deleting the chapter would also delete the row that names the stored file.
  await sql`update catalog_files set status = ${"dropped"}, chapter_id = null where chapter_id = ${String(chapter.id)}`;
  await sql`delete from catalog_chapters where id = ${String(chapter.id)}`;
  await sweep(bookId);
  return { ok: true as const };
}

/** The office picks the classes a teacher may add books for. */
export async function teacherClasses(userId: string) {
  const actor = await shelfActor(userId);
  if (!actor.office) throw new Error("Only the school office can assign a class.");
  const sql = await getSql();
  const rows = await sql<Row>`
    select s.id, s.name, s.assigned_classes from staff s
    where s.school_id = ${actor.schoolId}
      and exists (select 1 from memberships m where m.user_id = s.user_id and m.school_id = s.school_id and m.role = ${"teacher"})
    order by s.name
  `;
  return rows.map((row) => ({ id: String(row.id), name: String(row.name), classes: assignedClassList(String(row.assigned_classes ?? "")) }));
}

export async function saveTeacherClasses(userId: string, staffId: string, picked: string[]) {
  const actor = await shelfActor(userId);
  if (!actor.office) throw new Error("Only the school office can assign a class.");
  const value = CLASSES.filter((label) => picked.includes(label)).join(",");
  const sql = await getSql();
  const saved = await sql`update staff set assigned_classes = ${value} where id = ${staffId} and school_id = ${actor.schoolId} returning id`;
  if (!saved[0]) throw new Error("That teacher is not in this school.");
  return { ok: true as const };
}
