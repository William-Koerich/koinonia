-- =============================================================================
-- Koinonia — acervo de fotos (álbuns ligados a pastas do Google Drive)
--
-- As fotos ficam no Drive (pasta compartilhada como "qualquer pessoa com o
-- link"); aqui só o ID da pasta. O site lista as fotos pela API do Drive.
--   - publico = true  → aparece também no site (anon)
--   - publico = false → só para membros logados
-- ADMIN/PASTOR cadastram.
-- =============================================================================

create table public.koinonia_acervo_albuns (
  id             uuid primary key default gen_random_uuid(),
  titulo         text not null check (char_length(titulo) between 1 and 150),
  data           date not null,
  descricao      text check (char_length(descricao) <= 1000),
  drive_pasta_id text not null check (drive_pasta_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  publico        boolean not null default false,
  created_by     uuid references public.koinonia_profiles (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index koinonia_acervo_albuns_data_idx on public.koinonia_acervo_albuns (data desc);

create trigger koinonia_acervo_albuns_set_updated_at before update on public.koinonia_acervo_albuns
  for each row execute function public.koinonia_set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS
--   anon (e contas de outros apps): álbuns públicos
--   membros ativos: todos
--   ADMIN/PASTOR: gerenciam
-- -----------------------------------------------------------------------------
revoke all on public.koinonia_acervo_albuns from anon;
grant select on public.koinonia_acervo_albuns to anon;
grant select, insert, update, delete on public.koinonia_acervo_albuns to authenticated;
alter table public.koinonia_acervo_albuns enable row level security;

create policy "koinonia_acervo_albuns_select_anon" on public.koinonia_acervo_albuns
  for select to anon
  using (publico);

create policy "koinonia_acervo_albuns_select" on public.koinonia_acervo_albuns
  for select to authenticated
  using (publico or (select public.koinonia_is_membro_ativo()));

create policy "koinonia_acervo_albuns_gerenciar" on public.koinonia_acervo_albuns
  for all to authenticated
  using ((select public.koinonia_is_admin_or_pastor()))
  with check ((select public.koinonia_is_admin_or_pastor()));
