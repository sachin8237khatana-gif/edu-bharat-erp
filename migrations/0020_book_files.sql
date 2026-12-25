-- A textbook PDF lives in Vercel Blob. This table keeps only its path, size, and page count, never the file.
-- chapter_id is null when the PDF is the whole book. status: pending, ready, dropped.

create table if not exists catalog_files (
  id text primary key,
  book_id text not null references catalog_books (id) on delete cascade,
  chapter_id text references catalog_chapters (id) on delete cascade,
  school_id text references schools (id) on delete cascade,
  pathname text not null unique,
  size_bytes integer not null,
  page_count integer not null default 0,
  status text not null default 'pending',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists catalog_files_book_idx on catalog_files (book_id, status);

-- A chapter is either a page range of one PDF, or the older page photos in catalog_pages.
alter table catalog_chapters add column if not exists file_id text references catalog_files (id) on delete set null;
alter table catalog_chapters add column if not exists page_from integer not null default 0;
alter table catalog_chapters add column if not exists page_to integer not null default 0;
