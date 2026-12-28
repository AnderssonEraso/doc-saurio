-- ==============================================================================
-- DOCSAURIO MIGRATION: LO COMPARTIDO SOLO LO VEN EL AUTOR Y QUIENES ÉL ELIGIÓ
-- Fecha: 2026-12-29
-- Requiere 20261228000000_shared_scheme_recipients.sql.
-- Quita la excepción que dejaba a los administradores ver todos los esquemas.
-- Se puede ejecutar más de una vez sin efectos adversos.
-- ==============================================================================

-- Las políticas se suman entre sí: se borran todas las de lectura para que no
-- quede ninguna anterior más permisiva.
do $$
declare
  p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'shared_schemes' and cmd in ('SELECT', 'ALL')
  loop
    execute format('drop policy %I on public.shared_schemes', p.policyname);
  end loop;
end;
$$;

create policy "Shared schemes read" on public.shared_schemes
  for select to authenticated
  using (
    auth.uid() = user_id
    or (public.is_scheme_recipient(id) and public.is_friend(user_id))
  );

create or replace function public.increment_scheme_imports(scheme_id uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.shared_schemes s
  set import_count = s.import_count + 1
  where s.id = increment_scheme_imports.scheme_id
    and (s.user_id = auth.uid()
      or (public.is_scheme_recipient(s.id) and public.is_friend(s.user_id)));
$$;

notify pgrst, 'reload schema';
