-- =============================================================================
-- Koinonia — registro de acessos e downloads do acervo
--
-- Cada abertura de álbum (uma vez por sessão do navegador), cada foto baixada
-- e cada "Abrir no Google Drive" vira uma linha. Quem estava logado fica
-- registrado; visitante do site fica sem perfil. Nada de IP ou aparelho.
-- Gravação só pela função koinonia_acervo_registrar; leitura da liderança.
-- =============================================================================

create table public.koinonia_acervo_registros (
  id          bigint generated always as identity primary key,
  album_id    uuid not null references public.koinonia_acervo_albuns (id) on delete cascade,
  tipo        text not null check (tipo in ('acesso', 'download', 'drive')),
  foto_id     text check (foto_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  origem      text not null check (origem in ('site', 'app')),
  profile_id  uuid references public.koinonia_profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  check ((tipo = 'download') = (foto_id is not null))
);

create index koinonia_acervo_registros_album_idx on public.koinonia_acervo_registros (album_id, created_at desc);
create index koinonia_acervo_registros_data_idx on public.koinonia_acervo_registros (created_at desc);

revoke all on public.koinonia_acervo_registros from anon, authenticated;
grant select on public.koinonia_acervo_registros to authenticated;
alter table public.koinonia_acervo_registros enable row level security;

create policy "koinonia_acervo_registros_select" on public.koinonia_acervo_registros
  for select to authenticated
  using ((select public.koinonia_is_lideranca()));

/** Registra um acesso, download ou abertura no Drive (só de álbuns que quem chama pode ver) */
create or replace function public.koinonia_acervo_registrar(
  p_album_id uuid, p_tipo text, p_origem text, p_foto_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.koinonia_acervo_albuns a
     where a.id = p_album_id
       and (a.publico or public.koinonia_is_membro_ativo())
  ) then
    return; -- álbum inexistente ou fechado para quem chamou: ignora em silêncio
  end if;

  insert into public.koinonia_acervo_registros (album_id, tipo, foto_id, origem, profile_id)
  values (
    p_album_id, p_tipo, case when p_tipo = 'download' then p_foto_id end, p_origem,
    -- só perfis Koinonia (contas de outros apps contam como visitante)
    (select p.id from public.koinonia_profiles p where p.id = (select auth.uid()))
  );
end;
$$;

revoke execute on function public.koinonia_acervo_registrar(uuid, text, text, text) from public;
grant execute on function public.koinonia_acervo_registrar(uuid, text, text, text) to anon, authenticated;

/** Totais por álbum para a tela de relatório (só liderança) */
create or replace function public.koinonia_acervo_resumo()
returns table (
  album_id uuid, titulo text, data date, publico boolean,
  acessos bigint, acessos_30d bigint, downloads bigint, downloads_30d bigint, drive bigint, pessoas bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.titulo, a.data, a.publico,
         count(*) filter (where r.tipo = 'acesso'),
         count(*) filter (where r.tipo = 'acesso' and r.created_at >= now() - interval '30 days'),
         count(*) filter (where r.tipo = 'download'),
         count(*) filter (where r.tipo = 'download' and r.created_at >= now() - interval '30 days'),
         count(*) filter (where r.tipo = 'drive'),
         count(distinct r.profile_id)
    from public.koinonia_acervo_albuns a
    left join public.koinonia_acervo_registros r on r.album_id = a.id
   where public.koinonia_is_lideranca()
   group by a.id
   order by a.data desc, a.titulo;
$$;

revoke execute on function public.koinonia_acervo_resumo() from public, anon;
grant execute on function public.koinonia_acervo_resumo() to authenticated;
