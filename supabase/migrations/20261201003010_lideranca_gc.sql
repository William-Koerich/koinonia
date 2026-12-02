-- =============================================================================
-- Koinonia — liderança coloca e tira pessoas dos GCs
--
-- O GC de alguém fica em koinonia_profiles.gc_id, e a liderança não edita
-- perfis (é gerenciamento de usuários). Esta função muda só o GC.
-- =============================================================================

create or replace function public.koinonia_gc_definir(p_profile_id uuid, p_gc_id uuid, p_gc_atual uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.koinonia_is_lideranca() then
    raise exception 'Só a liderança coloca pessoas nos GCs.' using errcode = '42501';
  end if;

  -- p_gc_atual: ao remover, só tira se a pessoa ainda estiver naquele GC
  update public.koinonia_profiles
     set gc_id = p_gc_id
   where id = p_profile_id
     and (p_gc_atual is null or gc_id = p_gc_atual);
  if not found then
    raise exception 'Pessoa não encontrada neste GC.' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.koinonia_gc_definir(uuid, uuid, uuid) from public, anon;
grant execute on function public.koinonia_gc_definir(uuid, uuid, uuid) to authenticated;
