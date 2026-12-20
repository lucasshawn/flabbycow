create table if not exists public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  save_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;

create policy "Players can read own profile"
  on public.player_profiles for select
  using (auth.uid() = user_id);

create policy "Players can upsert own profile"
  on public.player_profiles for insert
  with check (auth.uid() = user_id);

create policy "Players can update own profile"
  on public.player_profiles for update
  using (auth.uid() = user_id);
