create table if not exists gmail_accounts (
  viewer_sub text primary key,
  email text not null default '',
  token_enc text not null,
  updated_at timestamptz not null default now()
);

create table if not exists jobs (
  id text primary key,
  viewer_sub text not null,
  source_message_id text not null,
  title text not null,
  company text not null default '',
  location text not null default '',
  url text not null default '',
  remote boolean not null default false,
  relocation boolean not null default false,
  skills_json text not null default '[]',
  title_signals_json text not null default '[]',
  score integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists jobs_viewer_dedupe
  on jobs (viewer_sub, source_message_id, title, company);

create index if not exists jobs_viewer_score
  on jobs (viewer_sub, score desc);
