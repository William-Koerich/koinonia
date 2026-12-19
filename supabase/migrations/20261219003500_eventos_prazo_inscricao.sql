-- Data limite para se inscrever (e pagar): vale até o fim desse dia, em Brasília.
-- Depois dela, só o ADMIN e o responsável pelo evento incluem inscritos.
-- Vazio = inscrições abertas até o término do evento, como antes.
alter table public.koinonia_eventos
  add column inscricoes_ate date,
  add constraint koinonia_eventos_inscricoes_ate
    check (inscricoes_ate <= (fim at time zone 'America/Sao_Paulo')::date);

-- o site público mostra o prazo (os grants de anon são por coluna)
grant select (inscricoes_ate) on public.koinonia_eventos to anon;

CREATE OR REPLACE FUNCTION public.koinonia_evento_inscricoes_validar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_evento record;
  v_genero public.koinonia_genero;
  v_uid    uuid := (select auth.uid());
  v_pago   boolean;
begin
  -- trava o evento: inscrições simultâneas não passam do limite de vagas
  select valor, publico, fim, vagas, gratis_ate_idade, meia_ate_idade, inscricoes_ate, responsavel_id into v_evento
    from public.koinonia_eventos where id = new.evento_id for update;
  if not found then
    raise exception 'Evento não encontrado.' using errcode = 'P0001';
  end if;
  if v_evento.fim < now() then
    raise exception 'As inscrições para este evento estão encerradas.' using errcode = 'P0001';
  end if;
  -- passou da data limite: só o administrador e o responsável pelo evento incluem gente
  if v_uid is not null and v_evento.inscricoes_ate < public.koinonia_hoje_sp()
     and not public.koinonia_is_admin() and v_evento.responsavel_id is distinct from v_uid then
    raise exception 'O prazo de inscrição terminou em %. Agora só o responsável pelo evento ou um administrador pode incluir pessoas.',
      to_char(v_evento.inscricoes_ate, 'DD/MM/YYYY') using errcode = 'P0001';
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
$function$;
