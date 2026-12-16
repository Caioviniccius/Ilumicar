-- =====================================================================
-- IlumiCar — banco do site e do painel de administração
-- Rode uma vez num projeto Supabase novo (SQL Editor → New query → Run).
-- =====================================================================

-- ---------- Tabelas ----------

create table public.categories (
  key   text primary key check (key ~ '^[a-z0-9-]{1,40}$'),
  label text not null check (char_length(label) between 1 and 40),
  sort  int  not null default 0
);

create table public.products (
  id           text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  description  text not null default '' check (char_length(description) <= 600),
  price        numeric(10,2) not null check (price > 0 and price < 1000000),
  unit         text not null default 'unidade' check (char_length(btrim(unit)) between 1 and 40),
  categories   text[] not null default '{}',
  features     text[] not null default '{}',
  image        text,
  thumb        text,
  active       boolean not null default true,
  in_stock     boolean not null default true,
  featured     boolean not null default false,
  sort         int not null default 0,
  sale_price   numeric(10,2),
  sale_ends_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint products_sale_price_valid
    check (sale_price is null or (sale_price > 0 and sale_price < price))
);
create index products_sort_idx on public.products (sort, id);

create table public.services (
  id         text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  price      numeric(10,2) check (price is null or (price > 0 and price < 1000000)),
  unit       text check (unit is null or char_length(unit) <= 40),
  active     boolean not null default true,
  sort       int not null default 0,
  updated_at timestamptz not null default now()
);

-- Uma linha só (id = 1) com os dados da loja.
create table public.settings (
  id               int primary key default 1 check (id = 1),
  whatsapp         text not null check (whatsapp ~ '^55[0-9]{10,11}$'),
  phone_display    text not null check (char_length(phone_display) between 8 and 30),
  email            text not null default '' check (char_length(email) <= 120),
  address          text not null default '' check (char_length(address) <= 200),
  hours            text not null default '' check (char_length(hours) <= 200),
  notice_text      text not null default '' check (char_length(notice_text) <= 140),
  notice_active    boolean not null default false,
  headlight_before text,
  headlight_after  text,
  wash_before      text,
  wash_after       text,
  wash_items       jsonb not null default '[]' check (jsonb_typeof(wash_items) = 'array'),
  updated_at       timestamptz not null default now()
);

-- Quem pode entrar no painel (e-mails de contas já criadas no Auth).
create table public.admin_emails (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);

-- "Pessoa fantasma": um acesso automático por dia impede que o projeto
-- do plano free seja pausado por 7 dias sem atividade.
create table public.heartbeat (
  id      int primary key default 1 check (id = 1),
  beat_at timestamptz not null default now(),
  beats   bigint not null default 0,
  source  text
);

-- ---------- Funções ----------

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger services_touch before update on public.services
  for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

-- Administrador = conta com e-mail confirmado que está em admin_emails.
-- Fica no schema "private", que não aparece na API: só as regras de acesso usam.
-- O painel descobre se a pessoa é administradora lendo admin_emails.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    join public.admin_emails a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- Tudo o que o site público precisa, numa requisição só.
create or replace function public.get_store()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'now', now(),
    'products', coalesce((
      select jsonb_agg(to_jsonb(p) - 'active' - 'updated_at' order by p.sort, p.id)
      from public.products p where p.active), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.sort, c.key) from public.categories c), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(to_jsonb(s) - 'updated_at' order by s.sort, s.id)
      from public.services s where s.active), '[]'::jsonb),
    'settings', (select to_jsonb(st) - 'id' - 'updated_at' from public.settings st where st.id = 1)
  );
$$;

-- Chamada pela "pessoa fantasma" (Vercel Cron). Grava, para contar como atividade real.
-- É pública de propósito (o cron usa a chave pública) e só mexe na linha do heartbeat.
create or replace function public.keepalive(p_source text default 'cron')
returns timestamptz language sql volatile security definer set search_path = '' as $$
  update public.heartbeat
     set beat_at = now(), beats = beats + 1, source = left(coalesce(p_source, 'cron'), 20)
   where id = 1
  returning beat_at;
$$;

-- Promoção em lote: percentual sobre o preço de cada produto ou um preço fixo.
create or replace function public.set_sale(
  p_ids text[], p_percent numeric default null, p_price numeric default null, p_ends_at timestamptz default null)
returns int language plpgsql volatile security invoker set search_path = '' as $$
declare
  affected int;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if (p_percent is null) = (p_price is null) then
    raise exception 'Informe o percentual ou o preço da promoção.' using errcode = '22023';
  end if;
  if p_percent is not null and (p_percent <= 0 or p_percent >= 100) then
    raise exception 'O desconto precisa ficar entre 1%% e 99%%.' using errcode = '22023';
  end if;
  if p_ends_at is not null and p_ends_at <= now() then
    raise exception 'A data de término já passou.' using errcode = '22023';
  end if;

  update public.products
     set sale_price = case when p_percent is not null
                           then round(price * (100 - p_percent) / 100, 2)
                           else p_price end,
         sale_ends_at = p_ends_at
   where id = any (p_ids);
  get diagnostics affected = row_count;
  return affected;
end $$;

create or replace function public.clear_sale(p_ids text[])
returns int language plpgsql volatile security invoker set search_path = '' as $$
declare
  affected int;
begin
  if not private.is_admin() then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  update public.products set sale_price = null, sale_ends_at = null where id = any (p_ids);
  get diagnostics affected = row_count;
  return affected;
end $$;

-- ---------- Permissões ----------

revoke all on function private.is_admin() from public;
revoke all on function public.get_store() from public;
revoke all on function public.keepalive(text) from public;
revoke all on function public.set_sale(text[], numeric, numeric, timestamptz) from public;
revoke all on function public.clear_sale(text[]) from public;
revoke all on function public.touch_updated_at() from public;
grant execute on function private.is_admin() to anon, authenticated;
grant execute on function public.get_store() to anon, authenticated;
grant execute on function public.keepalive(text) to anon, authenticated;
grant execute on function public.set_sale(text[], numeric, numeric, timestamptz) to authenticated;
grant execute on function public.clear_sale(text[]) to authenticated;

grant select on public.categories, public.products, public.services, public.settings to anon, authenticated;
grant insert, update, delete on public.categories, public.products, public.services to authenticated;
grant update on public.settings to authenticated;
grant select, insert, delete on public.admin_emails to authenticated;
grant select on public.heartbeat to authenticated;

alter table public.categories   enable row level security;
alter table public.products     enable row level security;
alter table public.services     enable row level security;
alter table public.settings     enable row level security;
alter table public.admin_emails enable row level security;
alter table public.heartbeat    enable row level security;

-- Leitura pública só do que está visível; o painel vê tudo.
create policy categories_read on public.categories for select to anon, authenticated using (true);
create policy categories_insert on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy categories_update on public.categories for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy categories_delete on public.categories for delete to authenticated using ((select private.is_admin()));

create policy products_read on public.products for select to anon, authenticated using (active or (select private.is_admin()));
create policy products_insert on public.products for insert to authenticated with check ((select private.is_admin()));
create policy products_update on public.products for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy products_delete on public.products for delete to authenticated using ((select private.is_admin()));

create policy services_read on public.services for select to anon, authenticated using (active or (select private.is_admin()));
create policy services_insert on public.services for insert to authenticated with check ((select private.is_admin()));
create policy services_update on public.services for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy services_delete on public.services for delete to authenticated using ((select private.is_admin()));

create policy settings_read on public.settings for select to anon, authenticated using (true);
create policy settings_update on public.settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));

create policy admin_emails_read on public.admin_emails for select to authenticated using ((select private.is_admin()));
create policy admin_emails_insert on public.admin_emails for insert to authenticated with check ((select private.is_admin()));
create policy admin_emails_delete on public.admin_emails for delete to authenticated
  using ((select private.is_admin()) and email <> lower((select auth.jwt()) ->> 'email'));

create policy heartbeat_read on public.heartbeat for select to authenticated using ((select private.is_admin()));

-- ---------- Fotos (Storage) ----------
-- Bucket público para leitura pelo link; só administradores enviam, trocam e apagam.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy media_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
create policy media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select private.is_admin()));
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select private.is_admin()))
  with check (bucket_id = 'media' and (select private.is_admin()));
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
