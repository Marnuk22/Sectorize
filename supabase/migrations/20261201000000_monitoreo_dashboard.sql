-- 20261201000000_monitoreo_dashboard.sql
-- Dashboard de monitoreo global (dev). Registra visitas y heartbeats de TODOS
-- los usuarios de Vallis para poder ver cuánta gente y durante cuánto tiempo
-- está usando la app, desde cualquier local.
-- Aplicar en el SQL Editor de Supabase.
--
-- NOTA: el esquema y las políticas definitivas están en
-- 20261202000000_monitoreo_fix.sql (idempotente).

------------------------------------------------------------
-- 1) Sesiones activas (heartbeat cada ~30 s desde cada cliente)
------------------------------------------------------------
create table if not exists public.sesiones_activas (
    id uuid default gen_random_uuid() not null,
    user_id uuid not null references auth.users(id) on delete cascade,
    nombre_usuario text not null,
    local_id uuid references locales(id),          -- nullable: puede ser global
    nombre_local text,
    negocio_id uuid references negocios(id),       -- nullable: puede ser global
    ruta text not null,
    ultimo_latido timestamptz not null default now(),
    creado_at timestamptz not null default now(),
    actualizado_at timestamptz not null default now(),
    constraint sesiones_activas_user_unique unique (user_id)
);

create index if not exists sesiones_activas_ultimo_latido_idx on public.sesiones_activas(ultimo_latido);
create index if not exists sesiones_activas_negocio_idx on public.sesiones_activas(negocio_id);
create index if not exists sesiones_activas_user_idx on public.sesiones_activas(user_id);

alter table public.sesiones_activas enable row level security;

-- cada usuario escribe/lee su propia sesión
create policy "sesiones_activas_propria"
on public.sesiones_activas
for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- lectura global de sesiones activas (para dashboard de dev de cualquier local autorizado)
create policy "sesiones_activas_select_global"
on public.sesiones_activas
for select
using (auth.role() = 'authenticated');

------------------------------------------------------------
-- 2) Eventos de visita (métricas: cuánta gente y cuántas veces)
------------------------------------------------------------
create table if not exists public.eventos_visita (
    id uuid default gen_random_uuid() not null,
    visitor_id uuid not null,           -- dispositivo anónimo (guardado en localStorage)
    user_id uuid,                        -- null si el visitante no está logueado
    local_id uuid references locales(id), -- nullable
    nombre_local text,
    negocio_id uuid references negocios(id), -- nullable
    ruta text not null,
    creado_at timestamptz not null default now()
);

create index if not exists eventos_visita_creado_idx on public.eventos_visita(creado_at);
create index if not exists eventos_visita_visitor_idx on public.eventos_visita(visitor_id);

alter table public.eventos_visita enable row level security;

-- cualquier visitante (incluido anon) puede registrar su propia visita
create policy "eventos_visita_insert_publico"
on public.eventos_visita
for insert
with check (true);

-- lectura global de eventos de visita (para dashboard de dev)
create policy "eventos_visita_select_global"
on public.eventos_visita
for select
using (auth.role() = 'authenticated');

------------------------------------------------------------
-- 3) Habilitar el módulo Monitoreo en los locales existentes
------------------------------------------------------------
update public.locales
set modulos = modulos || array['monitoreo']::text[]
where not modulos @> array['monitoreo']::text[];
