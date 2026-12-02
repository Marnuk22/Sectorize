-- 20261202000000_monitoreo_fix.sql
-- Converge el esquema de monitoreo al que usa el cliente y restringe la
-- lectura global a usuarios con app_metadata.dev_panel = true.
--
-- Es idempotente: se puede ejecutar varias veces sin romper nada.
-- Aplicar en el SQL Editor de Supabase (o con `supabase db push`).

------------------------------------------------------------
-- 1) Tablas base (si no existen)
------------------------------------------------------------
create table if not exists public.sesiones_activas (
    user_id         uuid primary key references auth.users(id) on delete cascade,
    nombre_usuario  text not null,
    local_id        uuid references public.locales(id) on delete set null,
    nombre_local    text,
    negocio_id      uuid references public.negocios(id) on delete set null,
    ruta            text not null check (char_length(ruta) <= 500),
    ultimo_latido   timestamptz not null default now(),
    creado_at       timestamptz not null default now()
);

create table if not exists public.eventos_visita (
    id          uuid primary key default gen_random_uuid(),
    visitor_id  uuid not null,
    user_id     uuid references auth.users(id) on delete set null,
    local_id    uuid references public.locales(id) on delete set null,
    negocio_id  uuid references public.negocios(id) on delete set null,
    ruta        text not null check (char_length(ruta) <= 500),
    creado_at   timestamptz not null default now()
);

-- Si las tablas ya existían con una versión anterior, completar columnas.
alter table public.sesiones_activas
    add column if not exists nombre_usuario text,
    add column if not exists local_id uuid references public.locales(id) on delete set null,
    add column if not exists nombre_local text,
    add column if not exists negocio_id uuid references public.negocios(id) on delete set null,
    add column if not exists ruta text,
    add column if not exists ultimo_latido timestamptz not null default now(),
    add column if not exists creado_at timestamptz not null default now();

alter table public.eventos_visita
    add column if not exists visitor_id uuid,
    add column if not exists user_id uuid references auth.users(id) on delete set null,
    add column if not exists local_id uuid references public.locales(id) on delete set null,
    add column if not exists negocio_id uuid references public.negocios(id) on delete set null,
    add column if not exists ruta text,
    add column if not exists creado_at timestamptz not null default now();

------------------------------------------------------------
-- 2) Índices y unicidad de user_id (necesaria para el upsert)
------------------------------------------------------------
create index if not exists sesiones_activas_ultimo_latido_idx
    on public.sesiones_activas (ultimo_latido);

create index if not exists eventos_visita_creado_idx
    on public.eventos_visita (creado_at);

create index if not exists eventos_visita_visitor_idx
    on public.eventos_visita (visitor_id);

do $$
begin
    if not exists (
        select 1
        from pg_index i
        join pg_attribute a
          on a.attrelid = i.indrelid
         and a.attnum = any (i.indkey)
        where i.indrelid = 'public.sesiones_activas'::regclass
          and i.indisunique
          and a.attname = 'user_id'
          and array_length(i.indkey, 1) = 1
    ) then
        create unique index sesiones_activas_user_id_uidx
            on public.sesiones_activas (user_id);
    end if;
end $$;

------------------------------------------------------------
-- 3) RLS: cada usuario escribe su fila; solo devs leen todo
------------------------------------------------------------
alter table public.sesiones_activas enable row level security;
alter table public.eventos_visita enable row level security;

-- Políticas viejas (si existen)
drop policy if exists "sesiones_activas_propria" on public.sesiones_activas;
drop policy if exists "sesiones_activas_select_global" on public.sesiones_activas;
drop policy if exists "sesiones_activas_own" on public.sesiones_activas;
drop policy if exists "sesiones_activas_dev_select" on public.sesiones_activas;

-- Cada usuario puede insertar/actualizar/leer su propia sesión.
create policy "sesiones_activas_own"
on public.sesiones_activas
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Los usuarios marcados como dev pueden leer todas las sesiones.
create policy "sesiones_activas_dev_select"
on public.sesiones_activas
for select
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'dev_panel') = 'true');

-- Políticas viejas (si existen)
drop policy if exists "eventos_visita_insert_publico" on public.eventos_visita;
drop policy if exists "eventos_visita_select_global" on public.eventos_visita;
drop policy if exists "eventos_visita_insert_own" on public.eventos_visita;
drop policy if exists "eventos_visita_dev_select" on public.eventos_visita;

-- Cada usuario autenticado registra visitas a su nombre.
create policy "eventos_visita_insert_own"
on public.eventos_visita
for insert
to authenticated
with check (user_id is null or auth.uid() = user_id);

-- Los usuarios marcados como dev pueden leer todas las visitas.
create policy "eventos_visita_dev_select"
on public.eventos_visita
for select
to authenticated
using ((auth.jwt() -> 'app_metadata' ->> 'dev_panel') = 'true');

------------------------------------------------------------
-- 4) Habilitar el módulo Monitoreo en los locales existentes
------------------------------------------------------------
update public.locales
set modulos = coalesce(modulos, '{}'::text[]) || array['monitoreo']::text[]
where not (coalesce(modulos, '{}'::text[]) @> array['monitoreo']::text[]);
