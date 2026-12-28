-- ==============================================================================
-- DOCSAURIO MIGRATION: COMPARTIR ESQUEMAS CON PERSONAS ESPECÍFICAS
-- Fecha: 2026-12-28
-- Requiere 20261227000000_friendships.sql.
-- Un esquema compartido lo ven su autor, los amigos que eligió y los
-- administradores (moderación). Lo compartido antes de esta migración queda sin
-- destinatarios: solo lo ve su autor hasta que elija con quién compartirlo.
-- Se puede ejecutar más de una vez sin efectos adversos.
-- ==============================================================================

-- 1. TABLA
-- ------------------------------------------------------------------------------
create table if not exists public.shared_scheme_recipients (
  scheme_id uuid not null references public.shared_schemes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (scheme_id, user_id)
);
create index if not exists idx_scheme_recipients_user on public.shared_scheme_recipients (user_id);

-- 2. FUNCIONES DE APOYO (security definer evita recursión entre políticas)
-- ------------------------------------------------------------------------------
create or replace function public.owns_shared_scheme(target_scheme_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.shared_schemes s where s.id = target_scheme_id and s.user_id = auth.uid()
  );
$$;

create or replace function public.is_scheme_recipient(target_scheme_id uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.shared_scheme_recipients r
    where r.scheme_id = target_scheme_id and r.user_id = auth.uid()
  );
$$;

revoke execute on function public.owns_shared_scheme(uuid) from public, anon;
revoke execute on function public.is_scheme_recipient(uuid) from public, anon;
grant execute on function public.owns_shared_scheme(uuid) to authenticated;
grant execute on function public.is_scheme_recipient(uuid) to authenticated;

-- 3. PERMISOS
-- ------------------------------------------------------------------------------
alter table public.shared_scheme_recipients enable row level security;

revoke all on public.shared_scheme_recipients from anon, authenticated;
grant select, delete on public.shared_scheme_recipients to authenticated;
grant insert (scheme_id, user_id) on public.shared_scheme_recipients to authenticated;

drop policy if exists "Scheme recipients read" on public.shared_scheme_recipients;
create policy "Scheme recipients read" on public.shared_scheme_recipients
  for select to authenticated
  using (user_id = auth.uid() or public.owns_shared_scheme(scheme_id));

-- Solo el autor agrega destinatarios, y solo si son sus amigos
drop policy if exists "Scheme recipients insert" on public.shared_scheme_recipients;
create policy "Scheme recipients insert" on public.shared_scheme_recipients
  for insert to authenticated
  with check (public.owns_shared_scheme(scheme_id) and public.is_friend(user_id));

drop policy if exists "Scheme recipients delete" on public.shared_scheme_recipients;
create policy "Scheme recipients delete" on public.shared_scheme_recipients
  for delete to authenticated using (public.owns_shared_scheme(scheme_id));

drop policy if exists "Shared schemes read" on public.shared_schemes;
create policy "Shared schemes read" on public.shared_schemes
  for select to authenticated
  using (
    auth.uid() = user_id
    or (public.is_scheme_recipient(id) and public.is_friend(user_id))
    or public.is_admin()
  );

create or replace function public.increment_scheme_imports(scheme_id uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.shared_schemes s
  set import_count = s.import_count + 1
  where s.id = increment_scheme_imports.scheme_id
    and (s.user_id = auth.uid()
      or (public.is_scheme_recipient(s.id) and public.is_friend(s.user_id))
      or public.is_admin());
$$;

-- 4. AL TERMINAR UNA AMISTAD SE RETIRA LO COMPARTIDO ENTRE AMBOS
-- ------------------------------------------------------------------------------
create or replace function public.clear_recipients_on_unfriend()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.shared_scheme_recipients r
  using public.shared_schemes s
  where s.id = r.scheme_id
    and ((s.user_id = old.requester_id and r.user_id = old.addressee_id)
      or (s.user_id = old.addressee_id and r.user_id = old.requester_id));
  return old;
end;
$$;
revoke execute on function public.clear_recipients_on_unfriend() from public, anon, authenticated;

drop trigger if exists trg_clear_recipients_on_unfriend on public.friendships;
create trigger trg_clear_recipients_on_unfriend
  after delete on public.friendships
  for each row execute procedure public.clear_recipients_on_unfriend();

-- 5. COMPARTIR EN UN SOLO PASO: copia + destinatarios, o nada
-- ------------------------------------------------------------------------------
create or replace function public.share_schemes(schemes jsonb, recipient_ids uuid[])
returns void
language plpgsql set search_path = public
as $$
declare
  saved_ids uuid[];
begin
  if coalesce(cardinality(recipient_ids), 0) = 0 then
    raise exception 'Elige al menos una persona para compartir.';
  end if;

  with saved as (
    insert into public.shared_schemes as t (
      user_id, author_name, author_specialty, source_treatment_id,
      category_name, category_color, category_icon,
      disease_name, disease_code, disease_description, disease_severity,
      treatment_name, regimen, duration, clinical_notes, recommendations
    )
    select
      auth.uid(), x.author_name, x.author_specialty, x.source_treatment_id,
      x.category_name, x.category_color, x.category_icon,
      x.disease_name, x.disease_code, x.disease_description, x.disease_severity,
      x.treatment_name, x.regimen, x.duration, x.clinical_notes, x.recommendations
    from jsonb_to_recordset(schemes) as x(
      author_name text, author_specialty text, source_treatment_id text,
      category_name text, category_color text, category_icon text,
      disease_name text, disease_code text, disease_description text, disease_severity text,
      treatment_name text, regimen text, duration text, clinical_notes text, recommendations jsonb
    )
    on conflict (user_id, source_treatment_id) do update set
      author_name = excluded.author_name,
      author_specialty = excluded.author_specialty,
      category_name = excluded.category_name,
      category_color = excluded.category_color,
      category_icon = excluded.category_icon,
      disease_name = excluded.disease_name,
      disease_code = excluded.disease_code,
      disease_description = excluded.disease_description,
      disease_severity = excluded.disease_severity,
      treatment_name = excluded.treatment_name,
      regimen = excluded.regimen,
      duration = excluded.duration,
      clinical_notes = excluded.clinical_notes,
      recommendations = excluded.recommendations,
      updated_at = now()
    returning t.id
  )
  select array_agg(id) into strict saved_ids from saved;

  insert into public.shared_scheme_recipients (scheme_id, user_id)
  select s, u from unnest(saved_ids) as s cross join (select distinct unnest(recipient_ids) as u) q
  on conflict do nothing;
end;
$$;

revoke execute on function public.share_schemes(jsonb, uuid[]) from public, anon;
grant execute on function public.share_schemes(jsonb, uuid[]) to authenticated;

notify pgrst, 'reload schema';
