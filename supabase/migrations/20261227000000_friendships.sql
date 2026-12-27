-- ==============================================================================
-- DOCSAURIO MIGRATION: SOLICITUDES DE AMISTAD
-- Fecha: 2026-12-27
-- Los esquemas compartidos dejan de ser visibles para todos: solo los ven su
-- autor, sus amigos (solicitud aceptada) y los administradores (moderación).
-- Se puede ejecutar más de una vez sin efectos adversos.
-- ==============================================================================

-- 1. TABLA
-- ------------------------------------------------------------------------------
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint friendships_not_self check (requester_id <> addressee_id)
);

-- Una sola relación por pareja, sin importar quién la envió
create unique index if not exists friendships_pair_uidx
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists idx_friendships_requester on public.friendships (requester_id);
create index if not exists idx_friendships_addressee on public.friendships (addressee_id);

-- 2. PERMISOS: nadie puede crear una amistad ya aceptada ni cambiar sus participantes
-- ------------------------------------------------------------------------------
alter table public.friendships enable row level security;

revoke all on public.friendships from anon, authenticated;
grant select, delete on public.friendships to authenticated;
grant insert (requester_id, addressee_id) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;

drop policy if exists "Friendships read own" on public.friendships;
create policy "Friendships read own" on public.friendships
  for select to authenticated using (auth.uid() in (requester_id, addressee_id));

drop policy if exists "Friendships send request" on public.friendships;
create policy "Friendships send request" on public.friendships
  for insert to authenticated with check (
    auth.uid() = requester_id
    and status = 'pending'
    and exists (select 1 from public.profiles p where p.id = addressee_id and p.is_active)
  );

-- Solo quien recibe la solicitud puede aceptarla
drop policy if exists "Friendships accept request" on public.friendships;
create policy "Friendships accept request" on public.friendships
  for update to authenticated
  using (auth.uid() = addressee_id and status = 'pending')
  with check (auth.uid() = addressee_id and status = 'accepted');

-- Rechazar, cancelar o eliminar amistad = borrar la fila (cualquiera de los dos)
drop policy if exists "Friendships delete own" on public.friendships;
create policy "Friendships delete own" on public.friendships
  for delete to authenticated using (auth.uid() in (requester_id, addressee_id));

create or replace function public.set_friendship_responded_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    new.responded_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_friendship_responded_at on public.friendships;
create trigger trg_friendship_responded_at
  before update on public.friendships
  for each row execute procedure public.set_friendship_responded_at();

-- 3. FUNCIONES
-- ------------------------------------------------------------------------------
create or replace function public.is_friend(other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.addressee_id = other_user_id)
        or (f.addressee_id = auth.uid() and f.requester_id = other_user_id))
  );
$$;

-- Busca colegas por nombre o por correo exacto; no devuelve correo ni teléfono
create or replace function public.search_colleagues(search_text text)
returns table (
  id uuid, name text, specialty text, avatar_url text,
  gender text, use_alias boolean, alias text
)
language sql
stable
set search_path = public
as $$
  select p.id, p.name, p.specialty, p.avatar_url, p.gender, p.use_alias, p.alias
  from public.profiles p
  where length(trim(search_text)) >= 3
    and p.is_active
    and p.id <> auth.uid()
    and (strpos(lower(p.name), lower(trim(search_text))) > 0
      or lower(p.email) = lower(trim(search_text)))
  order by p.name
  limit 20;
$$;

revoke execute on function public.is_friend(uuid) from public, anon;
revoke execute on function public.search_colleagues(text) from public, anon;
grant execute on function public.is_friend(uuid) to authenticated;
grant execute on function public.search_colleagues(text) to authenticated;

-- 4. ESQUEMAS COMPARTIDOS: SOLO ENTRE AMIGOS
-- ------------------------------------------------------------------------------
drop policy if exists "Shared schemes read" on public.shared_schemes;
create policy "Shared schemes read" on public.shared_schemes
  for select to authenticated
  using (auth.uid() = user_id or public.is_friend(user_id) or public.is_admin());

-- El contador solo sube para esquemas que el usuario puede ver
create or replace function public.increment_scheme_imports(scheme_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.shared_schemes s
  set import_count = s.import_count + 1
  where s.id = scheme_id
    and (s.user_id = auth.uid() or public.is_friend(s.user_id) or public.is_admin());
$$;

-- Que la API reconozca la tabla nueva de inmediato
notify pgrst, 'reload schema';
