-- ==============================================================================
-- NOVAMED MIGRATION: ESQUEMAS COMPARTIDOS ENTRE COLEGAS
-- Fecha: 2026-12-02
-- Cada esquema compartido es una copia (snapshot) de patología + tratamiento +
-- recomendaciones. Los colegas la importan a su propia cuenta; los datos
-- originales de cada médico siguen aislados.
-- ==============================================================================

create table if not exists public.shared_schemes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null,
  author_specialty text,
  source_treatment_id text,
  category_name text not null default 'General',
  category_color text not null default '#0d9488',
  category_icon text not null default 'fa-folder',
  disease_name text not null,
  disease_code text not null default '',
  disease_description text not null default '',
  disease_severity text not null default 'moderate',
  treatment_name text not null,
  regimen text not null default '',
  duration text not null default '',
  clinical_notes text,
  recommendations jsonb not null default '[]'::jsonb,
  import_count integer not null default 0,
  created_at timestamptz not null default timezone('utc'::text, now()),
  updated_at timestamptz not null default timezone('utc'::text, now())
);

create unique index if not exists shared_schemes_user_source_uidx
  on public.shared_schemes (user_id, source_treatment_id);

alter table public.shared_schemes enable row level security;

drop policy if exists "Shared schemes read" on public.shared_schemes;
create policy "Shared schemes read" on public.shared_schemes
  for select to authenticated using (true);

drop policy if exists "Shared schemes insert own" on public.shared_schemes;
create policy "Shared schemes insert own" on public.shared_schemes
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Shared schemes update own" on public.shared_schemes;
create policy "Shared schemes update own" on public.shared_schemes
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Shared schemes delete own or admin" on public.shared_schemes;
create policy "Shared schemes delete own or admin" on public.shared_schemes
  for delete to authenticated using (auth.uid() = user_id or public.is_admin());

-- Contador de importaciones: cualquier usuario autenticado puede sumar 1
create or replace function public.increment_scheme_imports(scheme_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.shared_schemes set import_count = import_count + 1 where id = scheme_id;
$$;

grant execute on function public.increment_scheme_imports(uuid) to authenticated;
