-- =============================================================================
-- Koinonia — ingressos por inscrição (família) e meia entrada / não pagante
--
-- Cada inscrição passa a levar a quantidade de ingressos (o membro inscreve a
-- família toda): inteira, meia e não pagante. O evento pago define até que
-- idade não se paga e até que idade se paga meia. O valor da inscrição fica
-- gravado nela (valor_total) e é o que vai para o PIX e para o financeiro.
-- Vagas e fila de espera contam ingressos, não inscrições.
-- =============================================================================

alter table public.koinonia_eventos
  add column gratis_ate_idade smallint check (gratis_ate_idade between 0 and 17),
  add column meia_ate_idade   smallint check (meia_ate_idade between 0 and 17),
  add constraint koinonia_eventos_faixas_idade check (meia_ate_idade is null or gratis_ate_idade is null or meia_ate_idade > gratis_ate_idade);

grant select (gratis_ate_idade, meia_ate_idade) on public.koinonia_eventos to anon;

alter table public.koinonia_evento_inscricoes
  add column qtd_inteira smallint not null default 1 check (qtd_inteira >= 0),
  add column qtd_meia    smallint not null default 0 check (qtd_meia >= 0),
  add column qtd_gratis  smallint not null default 0 check (qtd_gratis >= 0),
  add column qtd_total   smallint generated always as (qtd_inteira + qtd_meia + qtd_gratis) stored,
  -- null = evento gratuito; 0 = só ingressos não pagantes
  add column valor_total numeric(10,2) check (valor_total >= 0),
  add constraint koinonia_evento_inscricoes_qtd check (qtd_inteira + qtd_meia + qtd_gratis between 1 and 20);

-- inscrições já feitas: um ingresso inteiro, pelo valor do evento
update public.koinonia_evento_inscricoes i
   set valor_total = e.valor
  from public.koinonia_eventos e
 where e.id = i.evento_id;

/** Valor da inscrição: inteira + meia (metade, arredondada); null = evento gratuito */
create or replace function public.koinonia_evento_valor_inscricao(p_valor numeric, p_inteira integer, p_meia integer)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select case when p_valor is null then null else p_valor * p_inteira + round(p_valor / 2, 2) * p_meia end;
$$;

/** Ingressos ocupando vaga (inscrições pendentes e confirmadas) */
create or replace function public.koinonia_evento_ocupadas(p_evento_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(qtd_total), 0)::integer from public.koinonia_evento_inscricoes
   where evento_id = p_evento_id and status in ('pendente', 'confirmada');
$$;

create or replace function public.koinonia_evento_inscricoes_validar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evento record;
  v_genero public.koinonia_genero;
  v_uid    uuid := (select auth.uid());
  v_pago   boolean;
begin
  -- trava o evento: inscrições simultâneas não passam do limite de vagas
  select valor, publico, fim, vagas, gratis_ate_idade, meia_ate_idade into v_evento
    from public.koinonia_eventos where id = new.evento_id for update;
  if not found then
    raise exception 'Evento não encontrado.' using errcode = 'P0001';
  end if;
  if v_evento.fim < now() then
    raise exception 'As inscrições para este evento estão encerradas.' using errcode = 'P0001';
  end if;

  -- ingressos: evento gratuito não tem meia nem não pagante (conta só pessoas)
  if v_evento.valor is null then
    new.qtd_inteira := new.qtd_inteira + new.qtd_meia + new.qtd_gratis;
    new.qtd_meia := 0;
    new.qtd_gratis := 0;
  else
    if new.qtd_meia > 0 and v_evento.meia_ate_idade is null then
      raise exception 'Este evento não tem meia entrada.' using errcode = 'P0001';
    end if;
    if new.qtd_gratis > 0 and v_evento.gratis_ate_idade is null then
      raise exception 'Este evento não tem ingresso não pagante.' using errcode = 'P0001';
    end if;
  end if;
  new.valor_total := public.koinonia_evento_valor_inscricao(v_evento.valor, new.qtd_inteira, new.qtd_meia);
  v_pago := coalesce(new.valor_total, 0) > 0;

  -- público do evento (convidado não tem gênero cadastrado: o responsável decide)
  if new.profile_id is not null then
    select genero into v_genero from public.koinonia_profiles where id = new.profile_id;
    if v_evento.publico = 'homens' and v_genero is distinct from 'masculino' then
      raise exception 'Este evento é exclusivo para homens.' using errcode = 'P0001';
    end if;
    if v_evento.publico = 'mulheres' and v_genero is distinct from 'feminino' then
      raise exception 'Este evento é exclusivo para mulheres.' using errcode = 'P0001';
    end if;
  end if;

  if v_uid is not null then
    new.pagamento_informado_em := null;
    new.checkin_em := null;
    new.checkin_por := null;
    if new.profile_id = v_uid then
      -- o próprio membro se inscrevendo
      new.status := case when v_pago then 'pendente' else 'confirmada' end;
      new.adicionado_por := null;
    else
      -- responsável/liderança inscrevendo outra pessoa (a RLS garante quem)
      if new.status = 'recusada' then new.status := 'pendente'; end if;
      if not v_pago and new.status <> 'espera' then new.status := 'confirmada'; end if;
      -- pagamento já recebido só pode ser registrado por quem cuida do financeiro
      if v_pago and new.status = 'confirmada' and not public.koinonia_pode_financeiro() then
        new.status := 'pendente';
      end if;
      new.adicionado_por := v_uid;
    end if;

    -- sem ingressos suficientes: vai para a fila de espera
    -- (qtd_total é coluna gerada: num trigger BEFORE ainda não foi calculada)
    if v_evento.vagas is not null and new.status in ('pendente', 'confirmada')
       and public.koinonia_evento_ocupadas(new.evento_id) + new.qtd_inteira + new.qtd_meia + new.qtd_gratis > v_evento.vagas then
      new.status := 'espera';
    end if;

    new.decidido_por := case when new.status = 'confirmada' and new.profile_id is distinct from v_uid then v_uid end;
    new.decidido_em := case when new.status = 'confirmada' then now() end;
  end if;
  return new;
end;
$$;

create or replace function public.koinonia_evento_inscricoes_decisao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if new.evento_id is distinct from old.evento_id or new.profile_id is distinct from old.profile_id then
    raise exception 'Não é possível mover a inscrição para outro evento ou pessoa.' using errcode = 'P0001';
  end if;
  if new.codigo is distinct from old.codigo then
    raise exception 'O código da inscrição não pode ser alterado.' using errcode = 'P0001';
  end if;
  if (new.qtd_inteira, new.qtd_meia, new.qtd_gratis, new.valor_total)
     is distinct from (old.qtd_inteira, old.qtd_meia, old.qtd_gratis, old.valor_total) then
    raise exception 'Os ingressos não podem ser alterados: cancele e faça a inscrição de novo.' using errcode = 'P0001';
  end if;

  if new.status is distinct from old.status then
    -- confirmar ou desfazer um pagamento mexe no financeiro: só a tesouraria
    if coalesce(new.valor_total, 0) > 0 and 'confirmada' in (new.status, old.status) and v_uid is not null
       and not public.koinonia_pode_financeiro() then
      raise exception 'Em evento pago, quem confirma o pagamento é a tesouraria.' using errcode = '42501';
    end if;
    new.decidido_em := now();
    -- promoção automática da fila não tem "quem decidiu"
    new.decidido_por := case when coalesce(current_setting('koinonia.promovendo_fila', true), '') = 'on' then null else v_uid end;
  end if;

  if new.checkin_em is not null and old.checkin_em is null then
    if new.status <> 'confirmada' then
      raise exception 'Só inscrições confirmadas fazem check-in.' using errcode = 'P0001';
    end if;
    new.checkin_por := v_uid;
  elsif new.checkin_em is null then
    new.checkin_por := null;
  end if;
  return new;
end;
$$;

create or replace function public.koinonia_evento_inscricoes_lancar_entrada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_titulo   text;
  v_forma    public.koinonia_forma_pagamento :=
               coalesce(nullif(current_setting('koinonia.forma_pagamento', true), ''), 'pix')::public.koinonia_forma_pagamento;
  v_carteira uuid;
begin
  -- só inscrições com algo a pagar viram entrada
  if coalesce(new.valor_total, 0) <= 0 then return new; end if;
  select titulo into v_titulo from public.koinonia_eventos where id = new.evento_id;

  if new.status = 'confirmada' and (tg_op = 'INSERT' or old.status <> 'confirmada') then
    select id into v_carteira
      from public.koinonia_financeiro_carteiras
     where ativa and (padrao or (v_forma = 'dinheiro' and tipo = 'caixa'))
     order by (v_forma = 'dinheiro' and tipo = 'caixa') desc, padrao desc, created_at
     limit 1;

    insert into public.koinonia_financeiro_entradas
      (data, categoria, valor, forma_pagamento, profile_id, contribuinte_nome, descricao, inscricao_id, carteira_id)
    values (
      (now() at time zone 'America/Sao_Paulo')::date,
      'evento',
      new.valor_total,
      v_forma,
      new.profile_id,
      new.convidado_nome,
      left(format('Inscrição: %s (%s %s)', v_titulo, new.qtd_total,
                  case when new.qtd_total = 1 then 'ingresso' else 'ingressos' end), 500),
      new.id,
      v_carteira
    )
    on conflict (inscricao_id) do nothing;

    if new.profile_id is not null and new.profile_id is distinct from (select auth.uid()) then
      perform public.koinonia_notificar_perfil(
        new.profile_id,
        'Pagamento confirmado',
        v_titulo || ' · Sua inscrição está confirmada.',
        '/app/eventos/' || new.evento_id,
        'evento'
      );
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'confirmada' and new.status <> 'confirmada' then
    delete from public.koinonia_financeiro_entradas where inscricao_id = new.id;
  end if;
  return new;
end;
$$;

/** Chama a fila por ordem de chegada enquanto couberem os ingressos da próxima inscrição */
create or replace function public.koinonia_evento_promover_espera(p_evento_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_evento    record;
  v_inscricao record;
  v_total     integer := 0;
  v_pago      boolean;
begin
  select id, titulo, vagas, fim into v_evento from public.koinonia_eventos where id = p_evento_id for update;
  if not found or v_evento.fim < now() then return 0; end if;

  perform set_config('koinonia.promovendo_fila', 'on', true);
  loop
    select id, profile_id, qtd_total, valor_total into v_inscricao
      from public.koinonia_evento_inscricoes
     where evento_id = p_evento_id and status = 'espera'
     order by created_at
     limit 1
     for update skip locked;
    exit when not found;
    -- a fila anda na ordem: se a família da vez não cabe, ninguém passa na frente
    exit when v_evento.vagas is not null
          and public.koinonia_evento_ocupadas(p_evento_id) + v_inscricao.qtd_total > v_evento.vagas;

    v_pago := coalesce(v_inscricao.valor_total, 0) > 0;
    update public.koinonia_evento_inscricoes
       set status = case when v_pago then 'pendente' else 'confirmada' end::public.koinonia_inscricao_status
     where id = v_inscricao.id;
    v_total := v_total + 1;

    if v_inscricao.profile_id is not null then
      perform public.koinonia_notificar_perfil(
        v_inscricao.profile_id,
        'Abriu uma vaga para você!',
        v_evento.titulo || case when v_pago
          then ' · Faça o pagamento para garantir a vaga.'
          else ' · Sua inscrição está confirmada.' end,
        '/app/eventos/' || p_evento_id,
        'evento'
      );
    end if;
  end loop;
  perform set_config('koinonia.promovendo_fila', '', true);
  return v_total;
end;
$$;
