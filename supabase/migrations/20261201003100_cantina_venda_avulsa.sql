-- =============================================================================
-- Koinonia — venda avulsa na cantina
--
-- Bebidas, promoções e o que não está no cardápio: a venda leva uma
-- descrição livre em vez de um item. Não mexe no estoque e entra no
-- financeiro como as outras (mesma entrada consolidada por forma).
-- Uma venda tem item OU descrição, nunca os dois.
-- =============================================================================

alter table public.koinonia_cantina_vendas
  alter column item_id drop not null,
  add column descricao text check (char_length(descricao) between 1 and 100),
  add constraint koinonia_cantina_vendas_item_ou_descricao check ((item_id is null) <> (descricao is null)),
  add constraint koinonia_cantina_vendas_avulsa_sem_reserva check (descricao is null or reserva_id is null);

create or replace function public.koinonia_cantina_vendas_validar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item       record;
  v_reserva    record;
  v_ocupado    integer;
begin
  if tg_op = 'UPDATE' then
    raise exception 'Vendas não podem ser alteradas: desfaça e registre de novo.' using errcode = 'P0001';
  end if;

  -- venda avulsa: descrição e valor informados, sem estoque
  if new.item_id is null and new.reserva_id is null then
    new.descricao := nullif(btrim(new.descricao), '');
    if new.descricao is null then
      raise exception 'Escolha um item do cardápio ou descreva a venda.' using errcode = 'P0001';
    end if;
    if new.valor is null or new.valor <= 0 then
      raise exception 'Informe o valor recebido.' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.koinonia_cantina_escalas where id = new.cantina_id) then
      raise exception 'Cantina não encontrada.' using errcode = 'P0001';
    end if;
    new.registrado_por := (select auth.uid());
    new.created_at := now();
    return new;
  end if;

  new.descricao := null;

  if new.reserva_id is not null then
    select item_id, quantidade into v_reserva from public.koinonia_cantina_reservas where id = new.reserva_id;
    if not found then
      raise exception 'Reserva não encontrada.' using errcode = 'P0001';
    end if;
    new.item_id := v_reserva.item_id;
    new.quantidade := v_reserva.quantidade;
  end if;

  -- trava o item para vendas e reservas simultâneas não estourarem o estoque
  select i.cantina_id, i.nome, i.preco, i.quantidade_disponivel into v_item
  from public.koinonia_cantina_itens i
  where i.id = new.item_id
  for update;
  if not found then
    raise exception 'Item não encontrado.' using errcode = 'P0001';
  end if;
  new.cantina_id := v_item.cantina_id;

  new.valor := coalesce(new.valor, v_item.preco * new.quantidade);
  if new.valor is null or new.valor <= 0 then
    raise exception '"%" não tem preço: informe o valor recebido.', v_item.nome using errcode = 'P0001';
  end if;

  -- venda no balcão consome estoque; a reserva já tinha consumido
  if new.reserva_id is null and v_item.quantidade_disponivel is not null then
    select coalesce((select sum(quantidade) from public.koinonia_cantina_reservas where item_id = new.item_id), 0)
         + coalesce((select sum(quantidade) from public.koinonia_cantina_vendas where item_id = new.item_id and reserva_id is null), 0)
      into v_ocupado;
    if v_ocupado + new.quantidade > v_item.quantidade_disponivel then
      raise exception 'Restam só % unidade(s) de "%".', greatest(v_item.quantidade_disponivel - v_ocupado, 0), v_item.nome
        using errcode = 'P0001';
    end if;
  end if;

  new.registrado_por := (select auth.uid());
  new.created_at := now();
  return new;
end;
$$;
