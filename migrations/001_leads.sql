-- Run this once in your InsForge SQL Editor to create the lead-capture table.
-- Public SELECT is intentionally blocked via RLS so visitors can never read your lead list.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text not null,
  source text not null default 'web-register',
  created_at timestamptz not null default now()
);

create index if not exists leads_email_idx on public.leads (lower(email));
create index if not exists leads_created_at_idx on public.leads (created_at desc);

alter table public.leads enable row level security;

-- Allow server/client insert of new leads; deny public reads/updates/deletes
drop policy if exists "allow_lead_insert" on public.leads;
create policy "allow_lead_insert"
  on public.leads
  for insert
  to anon, authenticated
  with check (
    length(trim(full_name)) >= 2
    and length(trim(email)) >= 5
    and length(trim(phone)) >= 7
  );
