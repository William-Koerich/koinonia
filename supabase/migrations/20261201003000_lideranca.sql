-- =============================================================================
-- Koinonia — líderes de ministério gerenciam como os pastores
--
-- LIDER_MINISTERIO passa a fazer tudo o que ADMIN/PASTOR fazem (escalas,
-- eventos, avisos, cantina, GCs, ministérios, visitantes, notificações,
-- acervo e conteúdo do site), MENOS:
--   - financeiro (continua em koinonia_pode_financeiro)
--   - usuários: ver dados completos de perfis, editar, ativar/desativar
--     (koinonia_profiles_* e koinonia_profiles_guard)
--   - marcar líder de ministério (muda o papel da pessoa)
--   - dados de contribuição do site (PIX e conta da igreja)
-- Quem recebe os avisos da liderança (recusas de escala, resumo de
-- visitantes) continua sendo ADMIN/PASTOR.
-- =============================================================================

create or replace function public.koinonia_is_lideranca()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.koinonia_current_user_role() in ('ADMIN', 'PASTOR', 'LIDER_MINISTERIO'), false);
$$;

revoke execute on function public.koinonia_is_lideranca() from public, anon;
grant execute on function public.koinonia_is_lideranca() to authenticated, service_role;

-- Policies que eram só ADMIN/PASTOR passam a aceitar a liderança.
do $$
declare
  p record;
  v_using text;
  v_check text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
      from pg_policies
     where (schemaname, tablename, policyname) in (
       ('public', 'koinonia_acervo_albuns', 'koinonia_acervo_albuns_gerenciar'),
       ('public', 'koinonia_avisos', 'koinonia_avisos_select'),
       ('public', 'koinonia_avisos', 'koinonia_avisos_gerenciar'),
       ('public', 'koinonia_cantina_escalas', 'koinonia_cantina_escalas_gerenciar'),
       ('public', 'koinonia_escala_atribuicoes', 'koinonia_escala_atribuicoes_gerenciar'),
       ('public', 'koinonia_escala_funcoes', 'koinonia_escala_funcoes_gerenciar'),
       ('public', 'koinonia_escala_indisponibilidades', 'koinonia_escala_indisponibilidades_select'),
       ('public', 'koinonia_escala_trocas', 'koinonia_escala_trocas_select'),
       ('public', 'koinonia_escalas', 'koinonia_escalas_gerenciar'),
       ('public', 'koinonia_evento_inscricoes', 'koinonia_evento_inscricoes_insert'),
       ('public', 'koinonia_evento_inscricoes', 'koinonia_evento_inscricoes_delete'),
       ('public', 'koinonia_evento_inscricoes', 'koinonia_evento_inscricoes_update'),
       ('public', 'koinonia_evento_inscricoes', 'koinonia_evento_inscricoes_select'),
       ('public', 'koinonia_eventos', 'koinonia_eventos_gerenciar'),
       ('public', 'koinonia_gcs', 'koinonia_gcs_gerenciar'),
       ('public', 'koinonia_ministerio_membros', 'koinonia_ministerio_membros_select'),
       ('public', 'koinonia_ministerio_solicitacoes', 'koinonia_ministerio_solicitacoes_select'),
       ('public', 'koinonia_ministerio_solicitacoes', 'koinonia_ministerio_solicitacoes_delete'),
       ('public', 'koinonia_ministerios', 'koinonia_ministerios_gerenciar'),
       ('public', 'koinonia_notificacao_config', 'koinonia_notificacao_config_gerenciar'),
       ('public', 'koinonia_notificacoes', 'koinonia_notificacoes_gerenciar'),
       ('public', 'koinonia_pastores', 'koinonia_pastores_gerenciar'),
       ('public', 'koinonia_pastores', 'koinonia_pastores_select'),
       ('public', 'koinonia_projeto_imagens', 'koinonia_projeto_imagens_gerenciar'),
       ('public', 'koinonia_projeto_imagens', 'koinonia_projeto_imagens_select'),
       ('public', 'koinonia_projetos', 'koinonia_projetos_gerenciar'),
       ('public', 'koinonia_projetos', 'koinonia_projetos_select'),
       ('public', 'koinonia_push_inscricoes', 'koinonia_push_inscricoes_select'),
       ('storage', 'objects', 'koinonia_site_select_admin_pastor'),
       ('storage', 'objects', 'koinonia_site_insert_admin_pastor'),
       ('storage', 'objects', 'koinonia_site_update_admin_pastor'),
       ('storage', 'objects', 'koinonia_site_delete_admin_pastor')
     )
  loop
    v_using := replace(p.qual, 'koinonia_is_admin_or_pastor()', 'public.koinonia_is_lideranca()');
    v_check := replace(p.with_check, 'koinonia_is_admin_or_pastor()', 'public.koinonia_is_lideranca()');
    execute format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename)
      || coalesce(' using (' || v_using || ')', '')
      || coalesce(' with check (' || v_check || ')', '');
  end loop;
end $$;

-- Ministérios: a liderança inclui e remove membros comuns de qualquer
-- ministério; marcar ou remover líder continua só com ADMIN/PASTOR.
alter policy "koinonia_ministerio_membros_insert" on public.koinonia_ministerio_membros
  with check (
    (select public.koinonia_is_admin_or_pastor())
    or (((select public.koinonia_is_lideranca()) or public.koinonia_is_lider_of(ministerio_id)) and not is_lider)
  );

alter policy "koinonia_ministerio_membros_delete" on public.koinonia_ministerio_membros
  using (
    (select public.koinonia_is_admin_or_pastor())
    or (((select public.koinonia_is_lideranca()) or public.koinonia_is_lider_of(ministerio_id)) and not is_lider)
  );

-- Funções que liberavam ADMIN/PASTOR: trocas de escala, check-in de evento,
-- equipe da cantina e visitantes.
do $$
declare
  f text;
  v_def text;
begin
  foreach f in array array[
    'koinonia_escala_troca_candidatos',
    'koinonia_escala_troca_decidir',
    'koinonia_evento_checkin',
    'koinonia_is_equipe_cantina',
    'koinonia_pode_visitantes'
  ] loop
    select pg_get_functiondef(p.oid) into strict v_def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = f;
    execute replace(v_def, 'koinonia_is_admin_or_pastor()', 'koinonia_is_lideranca()');
  end loop;
end $$;
