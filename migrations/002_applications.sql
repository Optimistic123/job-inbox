create table if not exists applications (
  id text primary key,
  viewer_sub text not null,
  job_id text not null,
  job_url text not null default '',
  title text not null default '',
  company text not null default '',
  applied_at timestamptz not null default now(),
  unique (viewer_sub, job_id)
);

create index if not exists applications_viewer
  on applications (viewer_sub, applied_at desc);
