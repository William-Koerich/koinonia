-- =============================================================================
-- Koinonia — acesso ao financeiro por pessoa
--
-- Nem todo pastor cuida do dinheiro: o papel PASTOR deixa de abrir o
-- financeiro. Acessam: ADMIN, o papel TESOUREIRO (só financeiro) e quem tiver
-- acesso_financeiro marcado (ex.: um pastor que é o tesoureiro). Só ADMIN
-- marca, e nunca para si mesmo.
-- =============================================================================

alter table public.koinonia_profiles
  add column acesso_financeiro boolean not null default false;

create or replace function public.koinonia_pode_financeiro()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.role in ('ADMIN', 'TESOUREIRO') or p.acesso_financeiro
    from public.koinonia_profiles p
    where p.id = (select auth.uid()) and p.ativo
  ), false);
$$;

create or replace function public.koinonia_notificar_financeiro(p_titulo text, p_mensagem text, p_url text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.koinonia_notificacoes (titulo, mensagem, url, origem, publico, publico_id)
  select left(p_titulo, 100), left(p_mensagem, 300), p_url, 'evento', 'perfil', p.id
    from public.koinonia_profiles p
   where p.ativo and (p.role in ('ADMIN', 'TESOUREIRO') or p.acesso_financeiro);
$$;

-- só ADMIN libera o financeiro, e não para si mesmo
create or replace function public.koinonia_profiles_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if new.id is distinct from old.id then
    raise exception 'Não é permitido alterar o identificador do perfil.' using errcode = '42501';
  end if;

  if new.email is distinct from old.email and v_uid is not null then
    raise exception 'O e-mail deve ser alterado pela tela de conta.' using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     and coalesce(current_setting('app.koinonia_sincronizando_papel', true), '') <> 'on' then
    if v_uid is not null then
      if not public.koinonia_is_admin() then
        raise exception 'Apenas administradores podem alterar papéis.' using errcode = '42501';
      end if;
      if v_uid = new.id then
        raise exception 'Você não pode alterar o seu próprio papel.' using errcode = '42501';
      end if;
    end if;

    if new.role in ('MEMBRO', 'LIDER_MINISTERIO') then
      new.role := case
        when exists (select 1 from public.koinonia_ministerio_membros where profile_id = new.id and is_lider)
          then 'LIDER_MINISTERIO'::public.koinonia_user_role
        else 'MEMBRO'::public.koinonia_user_role
      end;
    end if;
  end if;

  if new.acesso_financeiro is distinct from old.acesso_financeiro and v_uid is not null then
    if not public.koinonia_is_admin() then
      raise exception 'Apenas administradores liberam o acesso ao financeiro.' using errcode = '42501';
    end if;
    if v_uid = new.id then
      raise exception 'Você não pode alterar o seu próprio acesso ao financeiro.' using errcode = '42501';
    end if;
  end if;

  if new.ativo is distinct from old.ativo and v_uid is not null then
    if not public.koinonia_is_admin_or_pastor() then
      raise exception 'Apenas administradores e pastores podem ativar ou desativar usuários.' using errcode = '42501';
    end if;
    if v_uid = new.id then
      raise exception 'Você não pode desativar o seu próprio usuário.' using errcode = '42501';
    end if;
    if old.role = 'ADMIN' and not public.koinonia_is_admin() then
      raise exception 'Apenas administradores podem desativar outro administrador.' using errcode = '42501';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- perfil criado pelo próprio usuário nunca nasce com acesso ao financeiro
create or replace function public.koinonia_profiles_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- auth.uid() nulo = chave secreta (ADMIN/PASTOR criando usuário pelo app,
  -- seed ou SQL Editor): mantém o papel informado
  if (select auth.uid()) is not null then
    new.role := 'MEMBRO';
    new.ativo := true;
    new.gc_id := null;
    new.acesso_financeiro := false;
    select email into new.email from auth.users where id = new.id;
  end if;
  return new;
end;
$$;
