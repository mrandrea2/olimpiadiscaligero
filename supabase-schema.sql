create table if not exists public.olimpiadi_participants (
  id text primary key,
  name text not null,
  birth_year integer not null,
  gender text not null check (gender in ('F', 'M')),
  results jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.olimpiadi_participants enable row level security;
