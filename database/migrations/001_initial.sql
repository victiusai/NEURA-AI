-- Initial NEURA AI data model for Supabase/PostgreSQL.
-- Apply through Supabase SQL Editor or CLI migrations.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.library_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('text', 'image', 'video', 'file')),
  title text not null,
  storage_path text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  model text,
  operation text not null,
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  provider_customer_id text,
  provider_subscription_id text,
  status text not null,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_subscription_id)
);

create or replace function public.neura_ai_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'neura_ai_profiles_set_updated_at'
      and tgrelid = 'public.profiles'::regclass
      and not tgisinternal
  ) then
    create trigger neura_ai_profiles_set_updated_at
    before update on public.profiles
    for each row execute function public.neura_ai_set_updated_at();
  end if;
  if not exists (
    select 1 from pg_trigger
    where tgname = 'neura_ai_subscriptions_set_updated_at'
      and tgrelid = 'public.subscriptions'::regclass
      and not tgisinternal
  ) then
    create trigger neura_ai_subscriptions_set_updated_at
    before update on public.subscriptions
    for each row execute function public.neura_ai_set_updated_at();
  end if;
end
$$;

alter table public.profiles enable row level security;
alter table public.library_items enable row level security;
alter table public.ai_usage enable row level security;
alter table public.subscriptions enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users read own profile') then
    create policy "Users read own profile" on public.profiles for select using ((select auth.uid()) = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles' and policyname = 'Users update own profile') then
    create policy "Users update own profile" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'library_items' and policyname = 'Users manage own library') then
    create policy "Users manage own library" on public.library_items for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'ai_usage' and policyname = 'Users read own AI usage') then
    create policy "Users read own AI usage" on public.ai_usage for select using ((select auth.uid()) = user_id);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'subscriptions' and policyname = 'Users read own subscriptions') then
    create policy "Users read own subscriptions" on public.subscriptions for select using ((select auth.uid()) = user_id);
  end if;
end
$$;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.library_items to authenticated;
grant select on public.ai_usage to authenticated;
grant select on public.subscriptions to authenticated;

create or replace function public.neura_ai_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'neura_ai_on_auth_user_created'
      and tgrelid = 'auth.users'::regclass
      and not tgisinternal
  ) then
    create trigger neura_ai_on_auth_user_created
    after insert on auth.users
    for each row execute function public.neura_ai_handle_new_user();
  end if;
end
$$;

revoke all on function public.neura_ai_handle_new_user() from public, anon, authenticated;
