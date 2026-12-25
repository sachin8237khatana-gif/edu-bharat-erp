-- A book can belong to one board and one school. Pages are photos of the chapter, not a giant PDF.

alter table catalog_books add column if not exists board_id text not null default 'both';
alter table catalog_books add column if not exists school_id text references schools (id) on delete cascade;
alter table catalog_books add column if not exists created_by text not null default '';

create table if not exists catalog_chapters (
  id text primary key,
  book_id text not null references catalog_books (id) on delete cascade,
  title text not null,
  sort_order integer not null default 0
);
create index if not exists catalog_chapters_book_idx on catalog_chapters (book_id, sort_order);

create table if not exists catalog_pages (
  id text primary key,
  chapter_id text not null references catalog_chapters (id) on delete cascade,
  page_no integer not null,
  image_data text not null
);
create index if not exists catalog_pages_chapter_idx on catalog_pages (chapter_id, page_no);
