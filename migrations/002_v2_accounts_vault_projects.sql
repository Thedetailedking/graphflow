-- GraphFlow v2 Schema: User Profiles, Upgraded Leads Sync, Encrypted API Key Vault, and Saved Projects/Specs

-- 1. User Profiles (1-to-1 with auth.users)
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text not null default '',
  builder_profile text not null default 'first-time'
    check (builder_profile in ('first-time', 'intermediate', 'experienced')),
  default_agent_targets text[] not null default array['t3-code', 'codex']::text[],
  preferred_provider text not null default 'google'
    check (preferred_provider in ('google', 'openai', 'anthropic')),
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "user_profiles_select_own" on public.user_profiles;
create policy "user_profiles_select_own"
  on public.user_profiles for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "user_profiles_insert_own" on public.user_profiles;
create policy "user_profiles_insert_own"
  on public.user_profiles for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "user_profiles_update_own" on public.user_profiles;
create policy "user_profiles_update_own"
  on public.user_profiles for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 2. Upgrade public.leads so registered accounts sync cleanly without duplicate rows
alter table public.leads
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create unique index if not exists leads_user_id_uidx
  on public.leads (user_id)
  where user_id is not null;

create unique index if not exists leads_email_lower_uidx
  on public.leads (lower(email));

-- 3. Encrypted User API Keys Vault (AES-256-GCM ciphertext stored server-side only)
create table if not exists public.user_api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google', 'openai', 'anthropic')),
  encrypted_key text not null,
  iv text not null,
  auth_tag text not null,
  key_hint text not null,
  preferred_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create index if not exists user_api_keys_user_idx on public.user_api_keys (user_id);

alter table public.user_api_keys enable row level security;

drop policy if exists "user_api_keys_own_all" on public.user_api_keys;
create policy "user_api_keys_own_all"
  on public.user_api_keys for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. Saved Projects, Past Specs & Uploaded Document References
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  stack_summary text not null default '',
  raw_spec_text text not null,
  source_file_name text,
  source_file_key text,
  source_file_size integer,
  blueprint_json jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_user_updated_idx
  on public.projects (user_id, updated_at desc);

alter table public.projects enable row level security;

drop policy if exists "projects_own_all" on public.projects;
create policy "projects_own_all"
  on public.projects for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
