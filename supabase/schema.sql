create table if not exists public.games (
 slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 title text not null, genre text not null, status text not null check(status in ('Available','Coming soon')),
 price_cents integer not null check(price_cents>=0), cover text, description text not null,
 trailer_url text, requirements text, download_path text, demo boolean not null default false,
 published boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.news (id bigint generated always as identity primary key,title text not null,body text not null,date timestamptz not null default now());
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.wishlists (user_id uuid references auth.users(id) on delete cascade,slug text references public.games(slug) on delete cascade,primary key(user_id,slug));
create table if not exists public.orders (stripe_session text primary key,user_id uuid references auth.users(id),slug text references public.games(slug),amount integer not null,currency text not null,created_at timestamptz default now());
create table if not exists public.entitlements (user_id uuid references auth.users(id) on delete cascade,slug text references public.games(slug),primary key(user_id,slug));
alter table public.games enable row level security;
alter table public.news enable row level security;
alter table public.admins enable row level security;
alter table public.wishlists enable row level security;
alter table public.orders enable row level security;
alter table public.entitlements enable row level security;
-- All data access goes through server routes. No public RLS policies.
revoke all on public.games,public.news,public.admins,public.wishlists,public.orders,public.entitlements from anon,authenticated;
insert into storage.buckets(id,name,public) values('game-builds','game-builds',false) on conflict(id) do update set public=false;
create or replace function public.fulfill_purchase(p_session text,p_user uuid,p_slug text,p_amount integer,p_currency text)
returns void language plpgsql security definer set search_path='' as $$
begin
 insert into public.orders(stripe_session,user_id,slug,amount,currency) values(p_session,p_user,p_slug,p_amount,p_currency) on conflict do nothing;
 insert into public.entitlements(user_id,slug) values(p_user,p_slug) on conflict do nothing;
end; $$;
revoke all on function public.fulfill_purchase(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.fulfill_purchase(text,uuid,text,integer,text) to service_role;
-- Grant admin after the user signs up: insert into public.admins(user_id) values ('USER_UUID');

create table if not exists public.subscribers (
 email text primary key,
 created_at timestamptz default now()
);
alter table public.subscribers enable row level security;
revoke all on public.subscribers from anon, authenticated;
grant all on public.subscribers to service_role;
