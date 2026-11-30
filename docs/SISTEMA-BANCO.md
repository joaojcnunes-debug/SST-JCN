# Apêndice — Banco de dados (Supabase / Postgres)

> Gerado automaticamente a partir do banco de produção do JCN (`public`). 
> Formato das colunas: `nome tipo` e `NN` = NOT NULL. Não contém dados, só a estrutura.

**221 tabelas.** Todas com RLS ligada; as permissões usam as funções `caller_*`, `is_admin_caller`, `rls_modulo_ok` (ver seção de funções).

## AEP

### `aep_relatorios`

id_relatorio uuid NN, id_empresa text NN, status text NN (CHECK RASCUNHO/EM_ANDAMENTO/CONCLUIDO, v266), setores jsonb NN, responsavel_elaboracao text NN, titulo_profissional text NN, registro_profissional text NN, data_elaboracao date, endereco_empresa text, conclusao text NN, usuario uuid, created_at timestamp with time zone, updated_at timestamp with time zone, data_validade date, id_inspecao text, enviado_modulo_em timestamp with time zone, concluido_em timestamp with time zone (v265: trigger `trg_aep_relatorios_concluido_em` grava ao passar para CONCLUIDO e limpa ao voltar), liberado_comercial_em timestamp with time zone, liberado_comercial_por text (v270), checklist_gestao jsonb NN default {} (v272: checklist de gestão G01–G26 da AEP)

### `aep_textos_padrao`

id_capitulo uuid NN, titulo text NN, conteudo text, tipo text NN, slug_fixo text, mostrar boolean NN, ordem integer NN, ordem_global integer NN, orientacao text, bg_imagem_url text, caixas_texto jsonb, created_at timestamp with time zone, updated_at timestamp with time zone

## AET

### `aet_13fatores_config`

codigo text NN, nome text NN, descricao text, perigos_tipicos text, possiveis_danos text, foco_plano text, acao_plano text, responsavel_plano text, prazo_plano text, ordem integer NN, updated_at timestamp with time zone

### `aet_13fatores_perguntas`

id uuid NN, codigo_fator text NN, texto text NN, logica text NN, ordem integer NN, updated_at timestamp with time zone

### `aet_13fatores_semaforo`

id text NN, label text NN, min_score numeric, max_score numeric, nivel_pgr text NN, prazo_texto text NN, cor_fundo text NN, cor_texto text NN, updated_at timestamp with time zone

### `aet_acoes`

id_acao text NN, id_relatorio uuid NN, id_setor uuid, ordem integer NN, what_acao text NN, why_justificativa text, where_local text, when_prazo text, who_responsavel text, how_metodo text, how_much_custo text, status text NN, prioridade text NN, data_conclusao date, observacoes text, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `aet_checklist_perguntas`

slug text NN, label text NN, secao text NN, oculta boolean NN

### `aet_laudo_fatores_psi`

id uuid NN, id_relatorio uuid NN, codigo_fator text NN, avaliado boolean NN, media numeric, pct_zona_risco numeric, pergunta_critica text, observacao text, zona text, updated_at timestamp with time zone, id_setor uuid NN

### `aet_laudo_fatores_psi_bkp`

id uuid, id_relatorio uuid, codigo_fator text, avaliado boolean, media numeric, pct_zona_risco numeric, pergunta_critica text, observacao text, zona text, updated_at timestamp with time zone

### `aet_laudo_qps_meta`

id_relatorio uuid NN, n_respondentes integer, total_elegivel integer, periodo_inicio date, periodo_fim date, modo_aplicacao text, observacao_geral text, updated_at timestamp with time zone, tecnico_aplicador text

### `aet_laudo_qps_respostas`

id_relatorio uuid NN, id_setor uuid NN, codigo_fator text NN, pergunta_ordem integer NN, resposta integer NN, updated_at timestamp with time zone

### `aet_owas_categorias`

id uuid NN, slug text NN, titulo text NN, imagem_url text, opcoes jsonb NN, ordem integer NN

### `aet_owas_select_campos`

slug text NN, label text NN, opcoes ARRAY NN

### `aet_perfis_owas`

id uuid NN, nome text NN, posturas_costas ARRAY NN, posturas_bracos ARRAY NN, posturas_pernas ARRAY NN, esforco ARRAY NN, created_at timestamp with time zone NN

### `aet_relatorios`

id_relatorio uuid NN, id_empresa text NN, data_elaboracao date, responsavel_elaboracao text NN, titulo_profissional text NN, registro_profissional text NN, status text NN, setores jsonb NN, consideracoes_finais text NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, usuario uuid, textos_secoes jsonb, endereco_empresa text, data_validade date, id_inspecao text, enviado_modulo_em timestamp with time zone

### `aet_textos_padrao`

id_capitulo uuid NN, titulo text NN, conteudo text, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, posicao_pdf text, bg_imagem_url text, caixas_texto jsonb, orientacao text, quebra_pagina text, tipo text NN, slug_fixo text, mostrar boolean NN, ordem_global integer

## Análise de químicos

### `analises_quimicos`

id_analise text NN, id_empresa text, titulo text NN, nome_quimico text, numero_cas text, formula_quimica text, forma_fisica text, concentracao text, modo text NN, fonte_arquivo text, texto_extraido text, condicoes_uso jsonb, resultado_texto text NN, conclusao_rapida jsonb, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, data_validade date

### `base_referencia_quimicos`

id text NN, agente text NN, cas text, lt_mg_m3 numeric, lt_ppm numeric, grau_nr15 text, teto boolean, pele boolean, esocial_tab24 text, iarc text, inflamavel boolean, cancerigeno_13a boolean, tlv_acgih text, decreto_3048 text, cod_gfip text, anexo text, observacoes text, is_alias boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

## Apreciação de máquinas NR-12

### `apreciacao_acoes`

id_acao text NN, id_apreciacao text NN, id_item text, ordem integer NN, what_acao text NN, why_justificativa text, where_local text, when_prazo date, who_responsavel text, how_metodo text, how_much_custo text, status text NN, prioridade text NN, data_conclusao date, observacoes text, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `apreciacao_fichas_maquina`

id_ficha text NN, id_apreciacao text NN, numero_ordem integer NN, id_maquina text, maquina_descricao text, equipamento text, tipo text, modelo text, fabricante text, serie text, ano text, capacidade text, setor text, componentes_maquina ARRAY, limite_uso text, limite_espaco text, limite_tempo text, limite_produtividade text, npe text, sistemas_atual ARRAY, sistemas_necessario ARRAY, constatacoes_inspecao text, parecer_tecnico text, prioridade_manual boolean NN, foto_urls ARRAY NN, foto_storage_paths ARRAY NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, operadores jsonb

### `apreciacao_perigos_catalogo`

id text NN, nome text NN, origem_consequencias text, itens_nr12 ARRAY NN, medidas_eng text, medidas_adm text, pod_default text, fep_default text, gpd_default text, pod_residual_default text, fep_residual_default text, gpd_residual_default text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN

### `apreciacao_riscos_hrn`

id_risco text NN, id_apreciacao text NN, tipo_perigo text NN, origem text, potenciais_consequencias text, pod text, fep text, gpd text, npe_item text, classificacao_risco text, nivel_acoes text, medidas_preventivas text, ordem integer, created_at timestamp with time zone, id_ficha text, pod_residual text, fep_residual text, gpd_residual text, classificacao_residual text, itens_nr12 ARRAY, categoria_seguranca text

### `inventario_maquinas`

id_maquina text NN, id_empresa text, nome text NN, marca text, modelo text, numero_serie text, ano_fabricacao integer, numero_patrimonio text, localizacao text, status text NN, observacoes text, foto_url text, foto_storage_path text, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, tipo text, categoria text, codigo_interno text, tag text, unidade text, setor text, linha_processo text, area text, responsavel_setor text, operacao_executada text, capacidade_operacional text, producao_estimada text, potencia text, tensao text, pressao text, capacidade_carga text, velocidade text, dimensoes text, finalidade text, descricao_tecnica text, protecao_fixa boolean, protecao_movel boolean, intertravamento boolean, botao_emergencia boolean, sistema_bloqueio boolean, possui_manual boolean, possui_diagrama_eletrico boolean, aterramento boolean, sinalizacao boolean, necessita_adequacao_nr12 boolean, grau_risco text, observacoes_tecnicas text, id_inspecao text, id_maquina_inspecao uuid, descricao_protecao_fixa text, descricao_protecao_movel text, dispositivos_seguranca text, categoria_inventario text, id_unidade text, foto_thumb_path text

## Cadastros e sistema

### `apreciacoes_maquinas`

id_apreciacao text NN, id_empresa text NN, id_maquina text, maquina_descricao text, titulo text, setor text, responsavel text, responsavel_empresa text, cidade text, data_apreciacao date, conclusao_tecnica text, recomendacoes text, risco_residual text, status text NN, finalizado_em timestamp with time zone, observacoes_gerais text, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, componentes_maquina ARRAY, data_validade date, id_inspecao text, limite_espaco text, limite_produtividade text, limite_tempo text, limite_uso text, npe text, sistemas_atual ARRAY, sistemas_necessario ARRAY, notificacao_sit text, incluir_checklist_pdf boolean NN

### `apreciacoes_maquinas_itens`

id_item text NN, id_apreciacao text NN, item_codigo text NN, item_categoria text NN, item_titulo text NN, item_descricao text, ordem integer NN, situacao text NN, observacao text, recomendacao text, foto_urls ARRAY NN, foto_storage_paths ARRAY NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, item_origem text, probabilidade text, severidade text, nivel_risco_calculado text, id_matriz text, id_ficha text, foto_legendas ARRAY NN

### `backup_v181_responsaveis_duplas`

id_responsavel text, id_inspecao text, id_empresa text, tecnico_responsavel text, recepcionado_por text, cargo text, data_hora timestamp with time zone

### `backup_v233_usuarios_cargo`

id_usuario text NN, cargo text, gravado_em timestamp with time zone NN

### `bkp_20260924_schema_migrations`

version text, statements ARRAY, name text, created_by text, idempotency_key text, rollback ARRAY

### `cargos_painel`

cargo text NN, ordem integer NN, registro text, criado_em timestamp with time zone NN

### `cnae_grau_risco`

cnae_classe text NN, grau_risco integer NN, denominacao text NN, versao_norma text NN, created_at timestamp with time zone NN

### `colaboradores_chabra`

id_colaborador text NN, id_unidade text NN, nome text NN, cpf text, matricula text, cargo text, setor text, email text, ativo boolean NN, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

### `configuracoes`

chave text NN, valor jsonb NN, updated_at timestamp with time zone, updated_by text

### `document_audit_logs`

id uuid NN, modulo text NN, id_referencia text, acao text NN, descricao text, empresa_id text, usuario_email text, metadata jsonb, created_at timestamp with time zone NN

### `empresas`

id_empresa text NN, nome_empresa text NN, razao_social text, cnpj text, grau_risco integer, status text, observacao text, created_at timestamp with time zone, updated_at timestamp with time zone, cpf text, cei text, caepf text, cno text, modulos_habilitados ARRAY NN, bairro text, cep text, cnae_descricao text, cnae_principal text, complemento text, email text, id_unidade text, logradouro text, municipio text, numero text, porte text, situacao_cadastral text, telefone text, uf text, grau_risco_origem text, grau_risco_norma integer, tipo_estabelecimento text NN, id_empresa_contratante text, nome_fantasia text, referencia text, locais_emergencia text, dados_adicionais text, sgg_base_sgg text, sgg_id text, sgg_resolvido_em timestamp with time zone, sgg_resolvido_por text

### `empresa_grupos` (v278)

id_grupo text NN (GRP-…), nome text NN (único sem diferenciar caixa), descricao text, created_at timestamptz NN, created_by text, updated_at timestamptz NN. RLS: SELECT autenticado; INSERT/UPDATE `caller_pode_editar()`; sem DELETE (só pela função `empresa_grupo_excluir`). Membros em `empresas.id_grupo` (FK RESTRICT) + `empresas.papel_grupo` ('MATRIZ'|'FILIAL', junto com id_grupo). v283: sem o índice de 1 matriz por grupo — várias matrizes permitidas; `empresa_grupo_definir_matriz` só promove. Funções: `empresa_grupos_membros()`, `empresa_grupo_definir_matriz(p_id_grupo, p_id_empresa)`, `empresa_grupo_excluir(p_id_grupo)`. Rollback: `scripts/sql/v278_empresa_grupos_rollback.sql`.

**v303 — consolidação por empresa:** `tipo` text NN default 'GRUPO' (check GRUPO|CONSOLIDACAO) e `empresas_consolidacao text[]` NN default '{}'. Uma linha CONSOLIDACAO (id PCE-…) é a seleção salva da página Consolidação › Por empresa: as empresas ficam no array, **não** em `empresas.id_grupo` (trigger `trg_empresa_grupo_nao_consolidacao` barra, 23514). Nome único por tipo (`ux_empresa_grupos_nome` = (tipo, lower(btrim(nome)))). `psico_consolidacao_membros(p_id_grupo)` (SECURITY DEFINER, só usuário interno) devolve as empresas no formato de `empresa_grupos_membros()`. Setores padronizados, de-para, fatores ignorados, registros e validações usam o `id_grupo` da linha, como num grupo; excluir pela mesma `empresa_grupo_excluir`. O app tira as CONSOLIDACAO das listas de grupos (`useGruposEmpresas`). Rollback: `scripts/sql/v303_consolidacao_por_empresa_rollback.sql`.

### `funcoes_painel`

funcao text NN, ordem integer NN, descricao text NN, nivel text NN, perfil_padrao text NN, pode_criar_padrao boolean, pode_editar_padrao boolean, pode_excluir_padrao boolean, modulos_padrao ARRAY NN, unidades_padrao text NN, criado_em timestamp with time zone NN, ve_presenca_auditoria boolean NN

### `itens_catalogo_tipo`

id_item text NN, id_tipo text NN, categoria text NN, texto text NN, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `itens_modelo_risco`

id_item text NN, id_modelo text NN, categoria text NN, texto text NN, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `matrizes_risco`

id_matriz text NN, nome text NN, descricao text, probabilidades jsonb NN, severidades jsonb NN, lookup jsonb NN, ativa boolean NN, created_at timestamp with time zone, updated_at timestamp with time zone, pesos_prob ARRAY, pesos_sev ARRAY, faixas jsonb

### `modelos_risco`

id_modelo text NN, id_tipo text NN, agente text NN, fonte_geradora text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `modulo_aberturas`

id_usuario text NN, modulo text NN, dia date NN, primeira_em timestamp with time zone NN, ultima_em timestamp with time zone NN, vezes integer NN

### `perguntas_modelo_risco`

id_pergunta text NN, id_modelo text NN, chave text NN, texto text NN, input_type text NN, opcoes ARRAY NN, ordem integer NN, obrigatoria boolean NN, ativo boolean NN, created_at timestamp with time zone NN

### `perguntas_tipo_risco`

id_pergunta text NN, id_tipo text NN, chave text NN, texto text NN, input_type text NN, opcoes jsonb, ordem integer NN, obrigatoria boolean NN, ativo boolean NN, created_at timestamp with time zone

### `registros_excluidos`

id uuid NN, tabela text NN, registro_id text NN, rotulo text, dados jsonb NN, modulo text, excluido_por text, excluido_em timestamp with time zone NN, restaurado boolean NN, restaurado_por text, restaurado_em timestamp with time zone, chave text, tipo_exclusao text NN

### `sgg_envios`

id_envio text NN, id_inspecao text NN, id_empresa text NN, id_setor text NN, base_sgg text NN, sgg_id_empresa text NN, sgg_id_setor text NN, sgg_ids_cargos text NN, data date NN, data_validade date NN, payload jsonb NN, status text NN, sgg_id_avaliacao text, sgg_codigo text, sgg_msg text, ator_email text NN, criado_em timestamp with time zone NN, respondido_em timestamp with time zone

### `tipos_risco`

id_tipo text NN, nome text NN, icone text, ordem integer NN, ativo boolean NN, sistema boolean NN, created_at timestamp with time zone, updated_at timestamp with time zone

### `transferencias`

id_transferencia text NN, id_maquina text, de_unidade text, de_localizacao text, de_responsavel text, para_unidade text, para_localizacao text, para_responsavel text, motivo text, observacoes text, maquina_nome text, maquina_tipo text, maquina_categoria text, maquina_codigo_interno text, maquina_tag text, maquina_marca text, maquina_modelo text, maquina_numero_serie text, maquina_numero_patrimonio text, maquina_foto_url text, responsavel_nome text, responsavel_email text, data_hora timestamp with time zone NN, created_at timestamp with time zone NN, status text NN, de_id_unidade text, para_id_unidade text, para_usuario_email text, para_usuario_nome text, transportado_por text, aceita_por_email text, aceita_em timestamp with time zone, recusada_por_email text, recusada_em timestamp with time zone, recusada_motivo text, cancelada_por_email text, cancelada_em timestamp with time zone, cancelada_motivo text, assinante_nome text, assinatura_png text, pdf_sha256 text, user_agent text, assinatura_ip text, consentimento_em timestamp with time zone, assinado_em timestamp with time zone, em_atendimento_por text, em_atendimento_em timestamp with time zone, id_equipamento text, id_catalogo text, quantidade numeric

v280 (SEC-EQP-01): RLS `transferencias_sel` (leitura) + `transferencias_ins` (INSERT só pendente, individual, do equipamento na base de origem, de quem registra). Sem UPDATE/DELETE direto (só pelas RPCs `transferencia_*`); grant de INSERT em 31 colunas para `authenticated`. Rollback: `scripts/sql/v280_sec_eqp_01_fecha_transferencia_estoque_rollback.sql`.

### `triagens_modelo`

id_triagem text NN, id_modelo text NN, ordem integer NN, created_at timestamp with time zone NN

### `triagens_opcao`

id_opcao text NN, id_triagem text NN, texto text NN, id_modelo text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN

### `triagens_tipo`

id_triagem text NN, id_tipo text NN, texto text NN, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `unidades`

id_unidade text NN, nome text NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `usuarios`

Escrita só Admin (v320); a própria conta troca nome e cargo pela RPC `usuario_atualizar_meu_perfil`.

id_usuario text NN, nome text NN, email text NN, cargo text, perfil text, ativo_sistema boolean, empresas_vinculadas ARRAY, senha_hash text, created_at timestamp with time zone, modulos_permitidos ARRAY NN, pode_criar boolean NN, pode_editar boolean NN, pode_excluir boolean NN, assinatura_url text, tipo_certificado text, certificado_pfx_path text, mostrar_assinatura_imagem boolean NN, crp character varying, crm character varying, registro_mte character varying, certificado_titular text, certificado_validade timestamp with time zone, unidades ARRAY NN, crea text, art text, pode_escrever_quimicos boolean NN, concedido_por text, concedido_em timestamp with time zone, funcao text, nivel text, pode_enviar_sgg boolean NN, pode_enviar_sgg_concedido_por text, pode_enviar_sgg_concedido_em timestamp with time zone, cpf text

## Certificados de treinamento

### `certificados_treinamento`

id_certificado uuid NN, id_empresa text NN, trabalhador_nome text NN, trabalhador_cpf text, setor text, cargo text, nr text, treinamento text NN, carga_horaria numeric, data_realizacao date, data_emissao date NN, validade date, numero text, instrutor text, emitido_por_id text, emitido_por_nome text NN, observacoes text, criado_por_email text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN

## Conformidade NR

### `relatorios_conformidade`

id_relatorio text NN, id_empresa text NN, nr_codigo text NN, nr_titulo text NN, setor text, responsavel text, data_inspecao date, observacoes_gerais text, status text NN, finalizado_em timestamp with time zone, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, responsavel_empresa text, cidade text, data_validade date

### `relatorios_conformidade_itens`

id_item text NN, id_relatorio text NN, item_codigo text NN, item_titulo text NN, item_descricao text, ordem integer NN, situacao text NN, observacao text, created_at timestamp with time zone NN, updated_at timestamp with time zone, foto_url text, foto_storage_path text, foto_urls ARRAY NN, foto_storage_paths ARRAY NN, item_nr_origem text, oculto boolean NN default false (v284)

## DRPS (psicossocial)

### `drps_acao_como`

id text NN, id_oque text NN, titulo text NN, ativo boolean NN, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `drps_acao_oque`

id text NN, titulo text NN, ativo boolean NN, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `drps_agravos`

id text NN, titulo text NN, ativo boolean NN, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `drps_empresa_config`

id_empresa text NN, responsavel_tecnico text, crp text, data_elaboracao date, funcoes text, qtd_trabalhadores integer, qtd_homens integer, qtd_mulheres integer, agravos_saude_mental text, medidas_existentes text, updated_at timestamp with time zone NN

### `drps_medidas_recomendadas`

id text NN, titulo text NN, ativo boolean NN, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `drps_monitoramento`

id_empresa text NN, setor text NN, topico_idx smallint NN, data_intervencao date, responsavel text, status text NN, proxima_avaliacao date, observacoes text, updated_at timestamp with time zone NN, id_relatorio text NN

### `drps_monitoramento_unidade`

id_relatorio text NN, id_empresa text NN, unidade text NN, setor text NN, topico_idx smallint NN, data_intervencao date, responsavel text, status text NN, proxima_avaliacao date, observacoes text, updated_at timestamp with time zone NN

### `drps_plano_acao_5w2h`

id uuid NN, id_relatorio text NN, id_empresa text, ordem integer NN, acao text, justificativa text, onde text, prazo text, responsavel text, como text, quanto_custa text, status text NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `drps_plano_medidas`

id_empresa text NN, ano smallint NN, plano jsonb NN, updated_at timestamp with time zone NN, id_relatorio text NN

### `drps_probabilidades`

id_empresa text NN, setor text NN, topico_idx smallint NN, probabilidade smallint NN, updated_at timestamp with time zone NN, id_relatorio text NN

### `drps_probabilidades_unidade`

id_relatorio text NN, id_empresa text NN, unidade text NN, setor text NN, topico_idx smallint NN, probabilidade smallint NN, updated_at timestamp with time zone NN

### `drps_relatorios`

id_relatorio text NN, id_empresa text NN, revisao smallint NN, status text NN, data_elaboracao date, responsavel_tecnico text, crp text, funcoes text, qtd_trabalhadores integer, qtd_homens integer, qtd_mulheres integer, agravos_saude_mental text, medidas_existentes text, usuario_email text, created_at timestamp with time zone NN, updated_at timestamp with time zone, conclusoes_por_setor jsonb, agravos_por_setor jsonb, medidas_por_setor jsonb, conclusao_geral text, data_conclusao timestamp with time zone, data_validade date, data_envio_cliente timestamp with time zone, conclusoes_por_unidade_setor jsonb, agravos_por_unidade_setor jsonb, medidas_por_unidade_setor jsonb, exibir_sem_analise boolean NN, fontes_por_setor jsonb NN

v286: `alinhamentos_por_setor` jsonb e `alinhamentos_por_unidade_setor` jsonb ({setor: {agravos, medidas}} = left|center|right|justify; ausente = justify).

### `drps_respondentes`

id_respondente uuid NN, id_empresa text NN, setor text NN, cargo text, respostas ARRAY NN, data_carimbo timestamp with time zone, importado_em timestamp with time zone NN, lote_importacao uuid NN, id_relatorio text NN, unidade_trabalho text

### `drps_revisao`

id_empresa text NN, checklist jsonb NN, equipe jsonb NN, anotacoes text, updated_at timestamp with time zone NN, id_relatorio text NN

### `drps_texto_padrao`

id_capitulo text NN, ordem integer NN, titulo text NN, conteudo text, ativo boolean, created_at timestamp with time zone, updated_at timestamp with time zone, caixas_texto jsonb, bg_imagem_url text, posicao_pdf text NN, orientacao text NN, quebra_pagina text NN, tipo text NN, slug_fixo text

## Dimensionamento

### `dim_clientes_porte`

codigo text NN, nome text NN, porte text NN, cnpj text, condicao text, updated_at timestamp with time zone NN

### `dim_colaborador_unidades`

colaborador_id uuid NN, unidade_id uuid NN, percentual numeric NN, created_at timestamp with time zone NN

### `dim_colaboradores`

id uuid NN, nome text NN, funcao_id uuid NN, empresas_dia numeric NN, inspecoes_dia numeric NN, relatorios_dia numeric NN, data_admissao date, data_desligamento date, custo_mensal numeric, created_at timestamp with time zone NN, updated_at timestamp with time zone NN, sem_producao_diaria boolean NN, gestao boolean NN

### `dim_demanda_mensal`

unidade_id uuid NN, ano smallint NN, mes smallint NN, condicao text NN, porte text NN, quantidade integer NN, updated_at timestamp with time zone NN

### `dim_documentos`

id uuid NN, nome text NN, horas numeric NN, periodicidade_meses integer NN, responsavel text NN, created_at timestamp with time zone NN, updated_at timestamp with time zone NN

### `dim_funcoes`

id uuid NN, nome text NN, tipo_producao text NN, ordem integer NN, chefia boolean NN, coordena text NN, responde_para uuid, custo_mensal numeric NN, created_at timestamp with time zone NN, updated_at timestamp with time zone NN

### `dim_historico`

id bigint NN, quando timestamp with time zone NN, usuario_id uuid, usuario_email text, usuario_nome text, tabela text NN, operacao text NN, registro_id text, antes jsonb, depois jsonb

### `dim_parametros`

id smallint NN, dias_uteis ARRAY NN, ocupacao_alvo numeric NN, prazo_dias integer NN, rampup ARRAY NN, updated_at timestamp with time zone NN

### `dim_portes`

codigo text NN, nome text NN, peso numeric NN, ordem smallint NN

### `dim_sincronizacao_sst`

id bigint NN, executado_em timestamp with time zone NN, ano integer NN, unidade_id uuid, codigo_api text, cobertura text, ultima_varredura_em timestamp with time zone, documentos integer NN, demanda_gravada integer NN, atendidas_gravadas integer NN, aplicada boolean NN, mensagem text

### `dim_unidade_mes`

unidade_id uuid NN, ano smallint NN, mes smallint NN, clientes_ativos integer NN, atendidas integer NN, atendidas_porte jsonb NN, updated_at timestamp with time zone NN

### `dim_unidades`

id uuid NN, nome text NN, codigo_api text, created_at timestamp with time zone NN, updated_at timestamp with time zone NN

## EPI

### `epi_catalogo`

id text NN, empresa_id text NN, nome text NN, tipo text NN, ca_numero text, ca_validade date, fabricante text, descricao text, unidade text NN, estoque_minimo numeric NN, foto_url text, foto_path text, ativo boolean NN, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

### `epi_colaboradores`

id text NN, empresa_id text NN, nome text NN, cpf text, matricula text, cargo text, setor text, ativo boolean NN, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone, biometria_template text, biometria_cadastrada_em timestamp with time zone, biometria_consentimento_em timestamp with time zone, biometria_expurgada_em timestamp with time zone

### `epi_entrega_assinaturas`

id text NN, id_entrega text NN, empresa_id text NN, id_colaborador text, assinante_nome text, assinatura_png text, pdf_sha256 text, user_agent text, ip text, assinado_em timestamp with time zone NN, criado_por text, criado_em timestamp with time zone NN, metodo text NN, finger_hash text, device_info text, qualidade text, consentimento_em timestamp with time zone, verificado boolean NN, match_score integer

### `epi_entregas`

id text NN, empresa_id text NN, id_colaborador text NN, data_entrega date NN, responsavel_entrega text, observacao text, total_itens integer NN, status text NN, assinatura_recebedor text, criado_por text, criado_em timestamp with time zone NN

### `epi_entregas_itens`

id text NN, id_entrega text NN, empresa_id text NN, id_catalogo text NN, nome_epi text, ca_numero text, quantidade numeric NN, criado_em timestamp with time zone NN

### `epi_importacoes_nfe`

id text NN, empresa_id text NN, chnfe text NN, fornecedor_cnpj text, fornecedor_nome text, numero_nf text, data_emissao date, xml_nome text, total_itens integer NN, itens_lancados integer NN, status text NN, criado_por text, criado_em timestamp with time zone NN

### `epi_importacoes_nfe_itens`

id text NN, id_importacao text NN, empresa_id text NN, cprod text, xprod text, ncm text, unidade text, quantidade numeric NN, valor_unitario numeric, id_catalogo text, status_map text NN, criado_em timestamp with time zone NN

### `epi_movimentacoes`

id text NN, empresa_id text NN, id_catalogo text NN, tipo text NN, quantidade numeric NN, origem text NN, ref_id text, motivo text, responsavel text, criado_por text, criado_em timestamp with time zone NN

### `epi_transferencias`

id text NN, empresa_origem text NN, empresa_destino text NN, observacao text, total_itens integer NN, criado_por text, criado_em timestamp with time zone NN

### `epi_transferencias_itens`

id text NN, id_transferencia text NN, empresa_origem text NN, empresa_destino text NN, id_catalogo_origem text NN, id_catalogo_destino text NN, nome_epi text, quantidade numeric NN, criado_em timestamp with time zone NN

## Equipamentos

### `equipamentos`

id_equipamento text NN, id_unidade text NN, nome text NN, tipo text, fabricante text, modelo text, numero_serie text, numero_patrimonio text, codigo_interno text, tag text, status text NN, fornecedor text, nota_fiscal text, data_aquisicao date, valor_aquisicao numeric, garantia_ate date, termo_garantia_path text, setor text, localizacao text, responsavel text, foto_url text, foto_path text, foto_thumb_path text, observacoes text, id_inventario_origem text, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone, id_catalogo text, id_colaborador text, entregue_em timestamp with time zone

### `equipamentos_catalogo`

id_catalogo text NN, nome text NN, tipo text, fabricante text, modelo text, unidade_medida text NN, estoque_minimo numeric NN, controla_individual boolean NN, foto_url text, foto_path text, foto_thumb_path text, ativo boolean NN, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

### `equipamentos_devolucao_assinaturas`

id_assinatura text NN, id_devolucao text NN, id_unidade text NN, assinante_nome text, assinante_email text, metodo text NN, assinatura_png text, user_agent text, ip text, assinado_em timestamp with time zone NN, criado_por text, criado_em timestamp with time zone NN

### `equipamentos_devolucoes`

id_devolucao text NN, id_unidade text NN, id_colaborador text NN, id_entrega text, data_devolucao date NN, recebido_por text, observacao text, total_itens integer NN, criado_por text, criado_em timestamp with time zone NN

### `equipamentos_devolucoes_itens`

id_item text NN, id_devolucao text NN, id_unidade text NN, id_catalogo text, id_equipamento text, nome_equipamento text, numero_serie text, numero_patrimonio text, quantidade numeric NN, estado_retorno text NN, observacao_estado text, criado_em timestamp with time zone NN

v279: no item por quantidade, `numero_serie` recebe as séries enviadas em `seriais`, separadas por vírgula.

### `equipamentos_entrega_assinaturas`

id_assinatura text NN, id_entrega text NN, id_unidade text NN, id_colaborador text, assinante_nome text, metodo text NN, assinatura_png text, pdf_sha256 text, user_agent text, ip text, consentimento_em timestamp with time zone, assinado_em timestamp with time zone NN, criado_por text, criado_em timestamp with time zone NN

### `equipamentos_entregas`

id_entrega text NN, id_unidade text NN, id_colaborador text NN, data_entrega date NN, responsavel_entrega text, observacao text, total_itens integer NN, status text NN, criado_por text, criado_em timestamp with time zone NN, emitido_em timestamp with time zone, emitido_por text, cancelado_em timestamp with time zone, cancelado_por text, cancelado_motivo text

### `equipamentos_entregas_historico`

id_historico text NN, id_entrega text NN, id_unidade text NN, acao text NN, campo text, valor_antes text, valor_depois text, motivo text, usuario_email text, criado_em timestamp with time zone NN

### `equipamentos_entregas_itens`

id_item text NN, id_entrega text NN, id_unidade text NN, id_catalogo text, id_equipamento text, nome_equipamento text, numero_serie text, numero_patrimonio text, quantidade numeric NN, devolvido_em timestamp with time zone, criado_em timestamp with time zone NN

### `equipamentos_importacoes_nfe`

id_importacao text NN, id_unidade text NN, chnfe text NN, fornecedor_cnpj text, fornecedor_nome text, numero_nf text, data_emissao date, valor_total numeric, xml_nome text, total_itens integer NN, itens_lancados integer NN, status text NN, criado_por text, criado_em timestamp with time zone NN

### `equipamentos_importacoes_nfe_itens`

id_item text NN, id_importacao text NN, id_unidade text NN, cprod text, xprod text, ncm text, unidade_medida text, quantidade numeric, valor_unitario numeric, id_catalogo text, status_map text NN, criado_em timestamp with time zone NN

### `equipamentos_movimentacoes`

id_movimentacao text NN, id_catalogo text NN, id_unidade text NN, tipo text NN, quantidade numeric NN, origem text NN, ref_id text, motivo text, responsavel text, criado_por text, criado_em timestamp with time zone NN

v280: só leitura direta (`equipamentos_movimentacoes_sel`); gravação só pelas RPCs `equipamento_*`/`transferencia_*`.

### `equipamentos_status_historico`

id_historico text NN, id_equipamento text NN, id_unidade text NN, status_anterior text, status_novo text NN, motivo text NN, motivo_codigo text, id_equipamento_substituto text, usuario_email text, criado_em timestamp with time zone NN

## Escala de supervisores

### `escala_dias`

id_dia text NN, id_supervisor text NN, data date NN, unidade_ids ARRAY NN, situacao text, origem text NN, observacao text, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `escala_feriados`

id_feriado text NN, data date NN, descricao text NN, abrangencia text NN, municipio text, tipo text NN, created_at timestamp with time zone NN

### `escala_log`

id_log text NN, id_dia text, id_supervisor text, data date, ator_email text NN, valor_anterior jsonb, valor_novo jsonb, criado_em timestamp with time zone NN

### `escala_padrao_semanal`

id_padrao text NN, id_supervisor text NN, dia_semana integer NN, unidade_ids ARRAY NN, situacao text, vigencia_inicio date NN, vigencia_fim date, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `escala_regras`

id_regra text NN, codigo text NN, descricao text NN, parametros jsonb NN, ativa boolean NN, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `escala_supervisores`

id_supervisor text NN, nome text NN, nome_resumido text, funcao text, usuario_email text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `escala_unidade_config`

id_unidade text NN, cor_hex text NN, ordem integer NN, municipio text, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

## Frota

### `frota_abastecimento_anexos`

id_anexo text NN, id_abastecimento text NN, arquivo_path text NN, mime text NN, nome_arquivo text NN, bytes integer NN, thumb_path text, criado_por text, criado_em timestamp with time zone NN

### `frota_abastecimentos`

id_abastecimento text NN, id_veiculo text NN, data_hora timestamp with time zone NN, condutor_nome text NN, km_odometro integer, tipo_combustivel text NN, litros numeric, valor_litro numeric, valor_total numeric, posto text, cidade_uf text, forma_pagamento text, numero_cupom text, tanque_cheio boolean NN, id_checklist_origem text, criado_por text, criado_em timestamp with time zone NN

### `frota_checklist_fotos`

id_foto text NN, id_checklist text NN, angulo text NN, thumb_path text NN, vista_path text NN, original_path text, legenda text, ordem integer NN, criado_em timestamp with time zone NN

### `frota_checklists`

id_checklist text NN, id_veiculo text NN, id_unidade text NN, condutor_nome text NN, data_saida timestamp with time zone NN, km_saida integer NN, avarias_constatadas text, observacoes text, endereco_cep text, endereco_logradouro text NN, endereco_numero text, endereco_complemento text, endereco_bairro text, endereco_cidade text NN, endereco_uf character NN, endereco_ponto_referencia text, latitude numeric, longitude numeric, maps_url text, status text NN, finalizado_em timestamp with time zone, finalizado_por text, data_retorno timestamp with time zone, km_retorno integer, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone, retorno_por text, retorno_em timestamp with time zone, avarias_retorno text, retorno_observacao text

### `frota_lotacoes`

id_lotacao text NN, id_veiculo text NN, id_unidade_origem text, id_unidade_destino text NN, data_movimentacao timestamp with time zone NN, motivo text, responsavel_nome text, observacao text, km_percorrido integer, km_odometro integer, criado_por text, criado_em timestamp with time zone NN

### `frota_manutencoes`

id_manutencao text NN, id_veiculo text NN, tipo text NN, status text NN, data_entrada date NN, data_saida date, km_odometro integer, descricao text NN, oficina text, nota_fiscal text, valor numeric, proxima_revisao_data date, proxima_revisao_km integer, id_sinistro_origem text, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

### `frota_rotas`

id_rota text NN, id_checklist text NN, ordem integer NN, origem text NN, destino text NN, km_percorrido integer, data date, finalidade text, observacao text, criado_em timestamp with time zone NN

### `frota_sinistro_fotos`

id_foto text NN, id_sinistro text NN, thumb_path text NN, vista_path text NN, original_path text, legenda text, ordem integer NN, criado_em timestamp with time zone NN

### `frota_sinistros`

id_sinistro text NN, id_veiculo text NN, data_ocorrencia date NN, hora_ocorrencia time without time zone, tipo text NN, gravidade text, com_vitima boolean NN, descricao text NN, condutor_nome text, local_ocorrencia text, latitude numeric, longitude numeric, boletim_ocorrencia text, seguradora text, numero_aviso_sinistro text, valor_franquia numeric, valor_prejuizo numeric, status text NN, id_checklist_origem text, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

### `frota_veiculo_fotos`

id_foto text NN, id_veiculo text NN, thumb_path text NN, vista_path text NN, original_path text, legenda text, ordem integer NN, largura integer, altura integer, bytes integer, criado_por text, criado_em timestamp with time zone NN

### `frota_veiculos`

id_veiculo text NN, id_unidade text NN, placa text NN, modelo text NN, marca text, ano_fabricacao integer, ano_modelo integer, cor text, renavam text, chassi text, tipo text, avarias_padrao text, observacoes text, km_cadastro integer NN, km_atual integer, km_atual_em timestamp with time zone, km_atual_origem text, status text NN, foto_capa_path text, foto_capa_thumb_path text, criado_por text, criado_em timestamp with time zone NN, updated_at timestamp with time zone

## Gestão (kanban)

### Mudanças de 23/10/2026 (v288–v292, replicadas do painel v292–v302)

- **v288 — Google Agenda:** `gestao_tarefas.hora_inicio`/`hora_fim time`; `gestao_google_contas.importar_desde`; `gestao_google_eventos.origem` (`painel`|`google`); tabela `gestao_usuario_fotos` (usuario_email PK, foto_url https, origem, atualizado_em; membros leem, só RPC grava). RPCs só `service_role`: `gestao_google_remover_conta`, `gestao_google_enfileirar_usuario`, `gestao_google_aplicar_inbound` (7 args, com horas), `gestao_google_tarefa_do_evento`, `gestao_google_sincronizar_convidados`, `gestao_google_soltar_eventos`, `gestao_salvar_foto`. Vínculo com `origem = 'google-convidado'` = convidado do evento.
- **v289 — acesso por unidade:** tabela `gestao_unidades` (id_unidade PK → `unidades`, nome, apelidos normalizados, ordem), semeada com TODAS as unidades do JCN e mantida pelo gatilho `trg_gestao_unidade_nova` em `unidades`; `gestao_quadros.id_unidade`, `gestao_tarefas.id_unidade` (gatilho `trg_gestao_tarefa_unidade`), `gestao_membros.unidades text[]` (null = sem restrição). `gestao_unidade_ok()` entra no ramo "nível total" de `gestao_ve_tarefa`. RPC `gestao_definir_unidades` (gestor, motivo, log `alterou_unidades`).
- **v290 — avisos:** espelho `responsavel` com todos os responsáveis; `gestao_avisar()` + gatilhos `trg_gestao_aviso_vinculo`/`_status`/`_comentario`; `gestao_notificacoes.email_tentativas`/`email_reservado_em`/`email_erro`; RPCs `gestao_aviso_email_reservar`/`_concluir` (service_role) usadas pelo `/api/gestao/google/sync` (Resend).
- **v291 — rotina e automações:** `gestao_automacao_completa()` + gatilho que desliga automação incompleta; `definir_responsavel` sem valor não apaga mais; aviso "Nova tarefa em <quadro>" (`trg_gestao_aviso_quadro_ins/_upd`, adiados); `gestao_cron_diario` gera todas as recorrências atrasadas e copia vínculos; `gestao_rotina_diaria()` (1x/dia a partir das 7h de Brasília). **pg_cron:** um job só, `gestao-diario` às 10:05 UTC (07:05 de Brasília) chamando a rotina; `gestao-automacao-prazos` saiu (a rotina chama o tick).
- **v298 — automações, Pacote A (levantamento Jira/Trello/ClickUp/Notion):** `gestao_automacoes.acoes jsonb` (várias ações em ordem; cada ação pode ter `condicao` E/OU — o se/senão; `acao` vira espelho de `acoes[0]`), `gestao_notificacoes.mensagem` (corpo do e-mail). Motor: `gestao_automacao_acao` (uma ação → {res, det}), `gestao_automacao_aplicar(…, ctx)` (lista + log agregado), `gestao_automacao_ctx` (contexto: responsável, título, origem, dia da semana, situação do prazo), `gestao_automacao_texto` (variáveis `{titulo}` `{responsavel}` `{prazo}` `{status}` `{prioridade}` `{quadro}` `{data}` + as do gatilho), `gestao_somar_dias` (dias úteis), `gestao_automacao_completa_lista`. Gatilhos novos: `prioridade_muda`, `campo_muda`, `etiqueta_adicionada` (em `trg_gestao_automacao_upd`), `responsavel_adicionado` (`trg_gestao_automacao_vinculo`), `comentario_adicionado` (`trg_gestao_automacao_comentario`; comentário da própria automação não dispara). Ações novas: comentar, enviar_email, definir_prazo, adicionar/remover_etiqueta, concluir, duplicar_tarefa. Condições novas e ops `vazio`/`nao_vazio`/`nao_contem` (contém ignora caixa). `gestao_automacao_historico(quadro)` para a aba Histórico; o log passa a ser legível só por quem vê o quadro; `gestao_automacao_run`/`prazos` deixam de ser chamáveis pela API. `gestao_aviso_email_reservar` devolve `mensagem`. Formulário grava `origem = {tipo:'formulario'}`. Rollback: `scripts/sql/v298_gestao_automacoes_pacote_a_rollback.sql`.
- **v299 — automações, Pacote B (tempo e cobrança):** `gestao_automacao_relogio()` — a cada 10 min (pg_cron `gestao-automacao-relogio`; o worker `/api/gestao/google/sync` também chama; o banco limita a 1 execução a cada 5 min): (1) esperas vencidas (`gestao_automacao_esperas`, ação `aguardar` {quantidade, unidade horas|dias} — o resto da lista roda depois, com a condição de cada ação avaliada na hora); (2) gatilho `agendado` (`condicao.agenda` {freq diaria|dias_uteis|semanal|mensal, hora, dias_semana, dia_mes}, `modo` cada_tarefa|criar_tarefa, `modelo_tarefa` {titulo, descricao, prioridade, prazo_dias, prazo_uteis, etiquetas, responsaveis} via `gestao_automacao_criar_tarefa`); (3) `tarefa_parada` (`condicao.parada` {quantidade, unidade, base atualizacao|status}; última atividade = `gestao_tarefa_ultima_atividade`, que ignora comentário da automação; uma vez por entrada); (4) `data_inicio_chega` (`dias_antes`). Gatilho `dependencia_liberada` no `gestao_automacao_trg` (última bloqueadora concluída). `gestao_automacao_executar` (lista de ações + espera + `chave`), `gestao_automacao_log.chave` (não repetir), `gestao_automacao_regra_completa` (completude por gatilho). Rollback: `scripts/sql/v299_gestao_automacoes_pacote_b_rollback.sql`.
- **v300 — automações, Pacote C (produtividade):** ação `atribuir_rodizio` {emails[], modo rodizio|menor_carga, substituir} (`gestao_automacao_escolher` + `gestao_automacao_acao_rodizio`; o `gestao_automacao_executar` despacha; memória do rodízio em `gestao_automacao_estado` (id_automacao, chave, valor), sem acesso pela API); menor carga = menos tarefas abertas como responsável em todos os quadros, empate pela ordem da lista. Gatilho `manual` + `gestao_automacao_executar_manual(id, tarefas[])` (só automação manual ativa; cada tarefa precisa ser do mesmo quadro, visível e com nível ≥ 2; até 200; variável `{executado_por}`). Rollback: `scripts/sql/v300_gestao_automacoes_pacote_c_rollback.sql`.
- **v301 — automações, Pacote D (integração com o SST):** gatilhos `sst_inspecao_concluida` / `sst_documento_concluido` (`trg_inspecoes_automacao_sst` AFTER UPDATE com WHEN na mudança de `primeira_conclusao_em`/`primeira_elaboracao_em` — não `UPDATE OF`, porque quem preenche é o BEFORE `inspecoes_primeira_conclusao` — e `_ins` no INSERT) e `sst_vencimento` (`condicao.fonte` documento|extintor + `dias_antes`; `gestao_automacao_vencimentos()` chamada pelo relógio a partir das 7h; documento = o mais recente da empresa). `gestao_automacao_evento_sst(evento, ctx, chave)`: cria a tarefa do `modelo_tarefa` no quadro da regra (`origem` {tipo:'sst', id_inspecao, id_empresa, fonte, id_item}) e roda as ações; 1x por regra e chave (`insp:`, `doc:`, `venc:fonte:id:validade`), erro não bloqueia nova tentativa nem a gravação da inspeção. `gestao_sst_ctx_inspecao` (empresa, unidade, técnico da 1ª conclusão, data da visita, responsável da elaboração). Condições `empresa`, `unidade`, `tecnico`, `fonte`. Treinamento NR fica de fora (a tabela não tem validade). Rollback: `scripts/sql/v301_gestao_automacoes_pacote_d_rollback.sql`.
- **v306 — prioridade, espera e atribuídas (28/10/2026):** `inspecoes.prioridade` (BAIXA|MEDIA|ALTA|URGENTE), `prazo`, `prioridade_definida_por/_em`; gatilho `trg_inspecoes_prioridade` (só supervisor — `dashboard_caller_supervisor` — muda prioridade/prazo; carimba quem/quando). Colunas calculadas: `situacao_documento` (ENTREGUE|EM_ELABORACAO|PENDENTE|null, régua de `lib/inspecoes/documento.ts`), `espera_desde`, `dias_espera`, `prioridade_auto`, `prioridade_efetiva` (maior entre manual e automática), `prioridade_ord`; `prioridade_peso(text)`. RPC `inspecoes_atribuidas(p_id_usuario, p_papel tecnico|associado|todos)` → `setof inspecoes` (técnico: `responsaveis.id_usuario`/nome, sem ninguém na aba quem abriu; associado: `inspecao_associados.id_usuario`/nome ou `elaboracao_responsavel`); outra pessoa só supervisor (42501). Rollback: `scripts/sql/v306_inspecoes_prioridade_atribuidas_rollback.sql`.
- **v307 — prioridade na escala do painel (28/10/2026):** o CHECK de `inspecoes.prioridade` passa a BAIXA|MEDIA|GRAVE|CRITICA (a mesma do painel v308; GRAVE aparece como "Urgente"); índice `inspecoes_prioridade_idx`; `trg_inspecoes_prioridade` só carimba quem/quando (sem restrição de supervisor — quem edita a inspeção marca, como no painel); `prioridade_auto` devolve CRITICA (prazo vencido, validade vencida ou espera > 45 d), GRAVE (prazo ≤ 3 d, validade ≤ 30 d ou espera > 30 d), MEDIA (prazo ≤ 7 d ou espera > 15 d) ou BAIXA; `prioridade_peso` CRITICA 4 · GRAVE 3 · MEDIA 2 · BAIXA 1. Rollback: `scripts/sql/v307_inspecoes_prioridade_escala_painel_rollback.sql`.
- **v308 — complexidade da inspeção (28/10/2026):** `inspecoes.complexidade` text, nula = não definida; CHECK `inspecoes_complexidade_check` BAIXA|MEDIA|ALTA|MUITO_ALTA (na tela Baixa/Média/Alta/Muito alta); índice parcial `inspecoes_complexidade_idx`. Manual, marcada na lista por quem já grava na inspeção (mesmas policies). Rollback: `scripts/sql/v308_inspecoes_complexidade_rollback.sql`.
- **v309 — documento: "Atribuído" separado de "Em elaboração" (28/10/2026):** `inspecoes.elaboracao_iniciada_em` timestamptz, `elaboracao_iniciada_por` text (e-mail) e `elaboracao_inicio_origem` text (CHECK `inspecoes_elaboracao_inicio_origem_check`: BOTAO | AUTOMATICO). Gatilho `trg_inspecoes_elaboracao_inicio` (BEFORE UPDATE OF elaboracao_status): ao sair de PENDENTE carimba o início (origem BOTAO, a menos que já venha preenchida); "Liberar" (volta a PENDENTE) limpa. Gatilho `trg_documento_inicio_automatico` (AFTER INSERT em `auditoria_eventos`, função `documento_inicio_automatico_trg`, security definer): a 1ª edição de um ASSOCIADO (id_usuario ou nome sem acento) numa tabela auditada da inspeção — fora `inspecao_associados`, `responsaveis` e, na própria inspeção, os campos de classificação/fluxo — com a inspeção CONCLUIDA e o documento sem início leva a EM_ELABORACAO (numa EDIÇÃO de item filho o antes/depois não traz `id_inspecao`: a função busca a linha atual pela chave de `auditoria_tabelas.pk_colunas` — correção v309b, mesma data) (origem AUTOMATICO, data do evento, responsável = o associado se vazio); erro vira warning. `situacao_documento` ganha ATRIBUIDO (tem associado, sem início); EM_ELABORACAO só com `elaboracao_status = EM_ELABORACAO`. Coluna calculada `atribuido_em(inspecoes)` = a primeira associação. Nenhum dado mudou. Rollback: `scripts/sql/v309_documento_inicio_elaboracao_rollback.sql`.
- **v310 — Conciliação DRPS/QPS × AEP: parecer, fechamento e ligação de setores (29/10/2026):** `psico_conciliacao_setor_depara` (id_depara PCS-, id_empresa FK cascade, chave_de/nome_de → chave_para/nome_para, único por empresa+chave_de, CHECK de ≠ para); `psico_conciliacao_pareceres` (id_parecer PCP-, id_empresa FK cascade, setor_chave, setor_nome, id_fator, questionario DRPS|QPS (v326: também AEP), decisao CONFIRMAR|AET|DESCARTAR, justificativa obrigatória no DESCARTAR, classe e documentos do momento, id_acao FK `acoes_5w2h` set null; único por empresa+setor+fator+questionário; gatilho `trg_psico_conciliacao_parecer_carimbo` grava atualizado_por/em e preserva criado_*); `psico_conciliacao_fechamentos` (id_fechamento PCF-, id_empresa sem FK, documentos/regua/resumo/itens jsonb, observacao; append-only com `psico_somente_insercao`; `trg_psico_conciliacao_fechamento_carimbo` grava fechado_por/em). RLS: SELECT `psico_caller_interno() AND caller_pode_ver_empresa(id_empresa)`; escrita `caller_pode_editar() AND caller_pode_ver_empresa(id_empresa)` (fechamentos só INSERT). Auditoria ligada sozinha (v255). Nenhum dado mudou. Rollback: `scripts/sql/v310_psico_conciliacao_parecer_rollback.sql`.
- **v311 — documento: apontamento de tempo por sessão (30/10/2026):**
  - **Tabela `documento_sessoes`:**
    - id_sessao `DSE-` (default no banco), id_inspecao FK `inspecoes` cascade, id_usuario, nome, email, inicio, ultima_atividade, fim;
    - motivo_fim: PAUSA | AGUARDANDO_CLIENTE | AGUARDANDO_TECNICO | OUTRA_PRIORIDADE | FIM_EXPEDIENTE | TROCA | INATIVIDADE | CONCLUIDO | LIBERADO, obrigatório com fim;
    - fechada_auto;
    - índice único parcial: **uma sessão aberta por pessoa**.
  - **RLS:** SELECT `psico_caller_interno() AND caller_pode_ver_empresa` da inspeção; sem escrita direta (INSERT/UPDATE/DELETE revogados), só pelas funções. Auditoria desligada (`auditoria_desativar`), porque a atividade atualiza a linha a cada 2 min.
  - **Funções (SECURITY DEFINER):**
    - `documento_sessao_iniciar(id)`: só associado (id ou nome sem acento), recusa documento CONCLUIDO; fecha a sessão aberta da pessoa em outro documento (TROCA) e devolve a mesma se já aberta ali; com o documento PENDENTE, passa a EM_ELABORACAO (o gatilho da v309 carimba o início BOTAO);
    - `documento_sessao_pausar(id, motivo)`;
    - `documento_sessao_atividade(id)`: atualiza ultima_atividade e devolve false sem sessão;
    - `documento_sessoes_fechar_inativas()`: fecha as paradas há 30 min com fim = ultima_atividade, INATIVIDADE, fechada_auto. Roda no pg_cron `documento-sessoes-inativas` a cada 5 min e antes de iniciar/atividade;
    - `documento_sessao_quem(id)` (interna): usuário ativo não Cliente que enxerga a empresa.
  - **Gatilho `trg_documento_sessoes_fechar_por_status`** (AFTER UPDATE OF elaboracao_status em `inspecoes`): concluir fecha as sessões abertas como CONCLUIDO; liberar, como LIBERADO.
  - Nenhum dado mudou. Rollback: `scripts/sql/v311_documento_sessoes_tempo_rollback.sql`.
- **v312 — documento: correção de sessão pelo supervisor (30/10/2026):**
  - **Coluna nova:** `documento_sessoes.corrigida` boolean.
  - **Tabela `documento_sessoes_correcoes`:**
    - id_correcao `DSC-`, id_sessao (sem FK), id_inspecao FK `inspecoes` cascade;
    - antes/depois jsonb (inicio, fim, motivo_fim), justificativa (CHECK 5+ letras), corrigido_por (e-mail), corrigido_em;
    - sem trava append-only, para não travar a exclusão definitiva da inspeção;
    - sem escrita direta; RLS de leitura igual à das sessões; auditoria desligada (a tabela já é a trilha).
  - **Função `documento_sessao_corrigir(id_sessao, inicio, fim, justificativa)`** (SECURITY DEFINER):
    - só perfil Admin ou nível Aprovação/Admin que enxerga a empresa;
    - fim ≥ início e não no futuro; sem sobrepor outra sessão da mesma pessoa;
    - sessão aberta fecha como PAUSA; fim = início zera a sessão;
    - grava o antes/depois e marca `corrigida`.
  - Rollback: `scripts/sql/v312_documento_sessoes_correcao_rollback.sql`.
- **v313 — documento: pausar e concluir fecham antes as sessões paradas (30/10/2026):** `documento_sessao_pausar` e o gatilho `documento_sessoes_fechar_por_status_trg` chamam `documento_sessoes_fechar_inativas()` antes de fechar. Sem isso, pausar uma sessão já parada há 30 min ou mais (antes da rodada do pg_cron), ou concluir o documento com uma delas aberta, gravava o fim como "agora" e inflava o tempo. A sessão parada fecha como INATIVIDADE na última atividade, e o pausar devolve false. Nenhum dado mudou.
- **v314 — documento: desfazer a conclusão por engano (30/10/2026):**
  - **Coluna nova:** `inspecoes.elaboracao_concluida_por` (e-mail de quem concluiu). O gatilho `trg_inspecoes_elaboracao_concluida_por` (BEFORE UPDATE OF elaboracao_status) grava ao entrar em CONCLUIDO e limpa ao sair.
  - **Função `documento_desfazer_conclusao(id)`** (SECURITY DEFINER):
    - só quem concluiu, até 10 min depois;
    - volta a EM_ELABORACAO com o mesmo responsável e limpa `elaboracao_concluida_em`;
    - se esta conclusão foi a primeira, limpa `primeira_elaboracao_em/_por`, para o documento não contar como emitido no mês;
    - reabre a sessão de tempo da pessoa fechada pela conclusão, se ela não abriu outra.
  - **`inspecoes_primeira_conclusao_trg`:** aceita limpar a primeira elaboração só com a flag de transação `jcn.desfazer_conclusao = on`, que só essa função liga.
  - A automação da Gestão "documento concluído" não repete (chave `doc:<id>`).
  - Rollback: `scripts/sql/v314_documento_desfazer_conclusao_rollback.sql`.
- **v327 — Catálogo de intervenções com listas abertas (06/11/2026).** `comercial_intervencoes.modalidades` e `comercial_atendimento_intervencoes.modalidade` deixam de ter a regra que limitava a EAD, Presencial e Ao vivo. `comercial_intervencoes` ganha `responsaveis text[]`, preenchida com o `responsavel` de cada item; o primeiro é o padrão. A coluna antiga `responsavel` continua, acompanhando o primeiro da lista, só para a versão anterior da tela seguir funcionando durante o deploy: pode sair numa próxima migração.
  - Rollback: `scripts/sql/v327_intervencoes_listas_abertas_rollback.sql` (recusa se já houver modalidade fora das 3).
- **v328 — Tópicos por coluna na página Intervenções (09/11/2026).** Tabela nova `comercial_intervencao_topicos` (`id_topico`, `coluna` MODALIDADE ou RESPONSAVEL, `valor`, `criado_em`, `criado_por`), com índice único em (`coluna`, `lower(btrim(valor))`). Guarda a modalidade ou o responsável inserido pelo título da coluna antes de entrar em alguma intervenção. RLS igual à de `comercial_intervencoes`: lê e grava quem pode liberar (`comercial_pode_liberar()`); `authenticated` tem select, insert e delete.
  - Rollback: `scripts/sql/v328_intervencoes_topicos_por_coluna_rollback.sql` (perde só os tópicos que não estão em nenhuma intervenção).
- **v329 — Venda por intervenção psicossocial (09/11/2026).** Aplicada em 09/11/2026, antes do merge da 0.3.247. `comercial_vendas` ganha `id_item text not null default ''` (a linha de `comercial_atendimento_intervencoes`; vazio = o serviço inteiro), e a chave passa a ser (`id_empresa`, `produto`, `id_item`). `comercial_venda_registrar` ganha `p_id_item` (só para "Intervenção psicossocial", e a intervenção tem de ser da empresa) e `comercial_venda_desfazer` também. `comercial_dados()` devolve o `id_item` nas vendas; o resto é o da v324. As chamadas antigas, sem `p_id_item`, continuam funcionando.
  - Rollback: `scripts/sql/v329_comercial_venda_por_intervencao_rollback.sql` (apaga as vendas feitas por intervenção).
- **v330 — Setor de cada serviço na inspeção (09/11/2026).** Aplicada em 09/11/2026, antes do merge da 0.3.248. `comercial_dados()` passa a devolver, em cada inspeção, `setor` em `maquinas` (de `inspecao_maquinas.id_setor` → `setores.setor_ghe`) e os campos novos `quimicos_setores` e `psicossociais_setores` (setores distintos dos riscos químicos e psicossociais). Só acrescenta campos; o resto é o da v329.
  - Rollback: `scripts/sql/v330_comercial_setor_por_servico_rollback.sql` (volta a função da v329).
- **v331 — Setores da máquina pela ligação da v160 (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.252. `comercial_dados()` devolve `setores` (array de `setores.setor_ghe` via `inspecao_maquinas_setores`) em cada máquina, no lugar de `setor` (que vinha de `inspecao_maquinas.id_setor`, congelado desde a v160). O resto é o da v330. Mesma correção do Painel (v0.3.900).
  - Rollback: `scripts/sql/v331_comercial_setores_maquina_rollback.sql` (volta a função da v330; voltar antes o código para a 0.3.251).
- **v332 — O responsável também aponta tempo (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.252. `documento_sessao_iniciar` aceita quem é associado **ou** o `elaboracao_responsavel` (comparação sem acento e sem maiúsculas), a mesma regra da fila Minhas inspeções. Nenhum dado muda. Mesma correção do Painel (v339, 0.3.883).
  - Rollback: `scripts/sql/v332_responsavel_aponta_tempo_rollback.sql` (volta a função da v311).
- **v333 — Permissões por módulo e Visualizar por tela (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.253. `usuarios.permissoes_modulos jsonb` (com check de objeto; `{"<modulo>": {criar, editar, excluir}, "geral": {...}}`, NULL = valem as chaves gerais) e `usuarios.telas_bloqueadas text[]` (telas que a pessoa não vê; NULL = todas). Só mudam a tela; escrita só por Admin (policy "admin write usuarios"). Do Painel: v345 e a v347 do MD 0.3.906. A v346 do Painel (gatilho em 116 tabelas) não foi trazida.
  - Rollback: `scripts/sql/v333_usuarios_permissoes_modulos_telas_rollback.sql` (apaga as duas colunas; voltar antes o código).
- **v334 — Marca "Ver relatório na lista" (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.255. `usuarios.ve_relatorio_lista boolean not null default false`: quem só consulta vê o Ver relatório na lista de Inspeções, sem Assumir nem Associar-me. Só muda a tela. Do Painel: v332 (0.3.862).
  - Rollback: `scripts/sql/v334_usuarios_ve_relatorio_lista_rollback.sql` (apaga a coluna; voltar antes o código).
- **v335 — Notificações por coluna do quadro (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.257 (ensaiada antes com rollback). Tabela `gestao_etapa_avisos` (quadro, coluna, e-mail; RLS sem acesso direto), RPCs `gestao_etapa_aviso_alternar(p_id_quadro, p_slug)` e `gestao_etapas_avisadas(p_id_quadro)`, e `gestao_aviso_status_trg`/`gestao_aviso_quadro_trg` passam a avisar (tipo `etapa`) quem segue a coluna. Os dois gatilhos estavam iguais ao "antes" do Painel. Do Painel: v334 (0.3.869).
  - Rollback: `scripts/sql/v335_gestao_etapa_avisos_rollback.sql` (devolve os gatilhos e apaga tabela e RPCs).
- **v336 — Preferências de aviso no sino e por e-mail (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.257 (ensaiada: sino desligado grava canal `email`; os dois desligados não grava). Tabela `gestao_aviso_preferencias`, RPCs `gestao_minhas_preferencias_aviso()`/`gestao_salvar_preferencias_aviso(p_painel, p_email)` e gatilho BEFORE INSERT `gestao_notificacao_preferencia_trg` em `gestao_notificacoes` (que não tinha gatilho). Do Painel: v335 (0.3.870).
  - Rollback: `scripts/sql/v336_gestao_aviso_preferencias_rollback.sql`.
- **v337 — `pdfs_assinados.tipo_assinatura` (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.259. O código lia e gravava a coluna, que não existia no banco do JCN: abrir o relatório dava erro 400 e assinar com a imagem falhava (a tabela estava vazia). `NULL` = certificado digital; `'imagem'` = assinatura com a imagem do técnico (check).
  - Rollback: `scripts/sql/v337_pdfs_assinados_tipo_assinatura_rollback.sql`.
- **v338 — Gestão: empresa na tarefa (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.264 (ensaiada antes numa transação desfeita). Trazida da v354 do Painel, só o item 11 (os modelos de tarefa não vieram).
  - `gestao_tarefas.id_empresa` (FK `empresas`, ON DELETE SET NULL; índice parcial).
  - Gatilho `gestao_tarefa_empresa` (BEFORE INSERT/UPDATE OF id_empresa): tarefa nascida com `origem.id_empresa` já vem ligada; quem liga à mão precisa de `caller_pode_ver_empresa`.
  - `gestao_norm_nome(text, boolean)`, a view materializada `gestao_empresa_nomes` (sem acesso pela API) e `gestao_empresa_nomes_atualizar()` (só service_role; refeita no máximo a cada 15 min, chamada pelo `/api/gestao/google/sync`).
  - `gestao_empresa_sugerida(tarefa)`: até 3 empresas pelo CNPJ ou pelo nome no título (nada é gravado). `gestao_tarefas_da_empresa(empresa)` (SECURITY INVOKER): aba Tarefas da ficha da empresa.
  - O JCN não tem `schema_migrations`. Rollback: `scripts/sql/v338_gestao_empresa_na_tarefa_rollback.sql`.
- **v339 — Gestão: checklist da tarefa (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.267 (ensaiada antes numa transação desfeita). Trazida da v351 do Painel. Tabela `gestao_checklist_itens` (id, id_tarefa → gestao_tarefas on delete cascade, texto, feito, ordem, feito_por, feito_em, created_by, created_at) com as MESMAS policies das subtarefas do JCN (`gestao_checklist_itens_sel` / `_wr`, espelho de `gestao_subtarefas_sel` / `_wr`). Gatilho `gestao_checklist_item_trg` grava created_by e feito_por/feito_em pelo JWT (`gestao_email`). Sem as partes do Painel que o JCN não tem (tarefas restritas v306, OS da T.I v340, `backup_operator`).
  - Rollback: `scripts/sql/v339_gestao_checklist_rollback.sql`.
- **v340 — Gestão: um aviso por subtarefa atribuída (10/11/2026).** Aplicada em 10/11/2026. Trazida da v352 do Painel, sobre a `gestao_avisar` atual do JCN: na atribuição, o filtro de repetição (mesmo tipo e tarefa em 1 minuto) também compara o texto, então cada subtarefa atribuída avisa.
  - Rollback: `scripts/sql/v340_gestao_aviso_por_subtarefa_rollback.sql`.
- **v341 — Gestão: requisitos da etapa, tempo estimado, prazo de atendimento e comentário atribuído (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.268 (ensaiada antes numa transação desfeita; a trava dos requisitos conferida com usuário logado, também desfeita). Trazida da v353 do Painel.
  - `gestao_email_ou_nulo()`; o gatilho do checklist (v339) passa a usá-la (não quebra com claims vazio).
  - **Requisitos:** `gestao_status.requer_checklist` / `requer_anexo`; `gestao_requisitos_faltando(tarefa, quadro, status)`; gatilho `gestao_requisitos_etapa` (BEFORE UPDATE OF status) barra só quem está logado e move à mão (livres: gatilhos aninhados, sem login, automações via `gestao.autom_depth`, o Forçar); `gestao_mover_forcando_requisito` (só Admin; grava `gestao_atividades` 'requisito_forcado').
  - **Tempo estimado:** `gestao_tarefas.tempo_estimado_min` (≥ 0).
  - **Prazo de atendimento:** `gestao_sla_quadros` (metas por prioridade em minutos úteis, expediente, dias, `vigente_desde`; RLS: vê quem vê o quadro, grava quem edita) e `gestao_sla_avisos` (só uso interno); `gestao_sla_somar`, `gestao_sla_calcular`, `gestao_sla_tarefas` (tela; respeita `gestao_pode_ver` e `gestao_ve_tarefa`) e `gestao_sla_avisar` (service_role, chamada pelo `/api/gestao/google/sync`). No JCN nenhum quadro vem ligado; sem responsável, o aviso não vai a ninguém (no Painel ia à equipe T.I).
  - **Comentário atribuído:** `gestao_comentarios.atribuido_a`, `resolvido_em`, `resolvido_por`; gatilho de aviso `gestao_aviso_comentario_atribuido`; RPC `gestao_comentario_resolver` (quem recebeu ou quem edita o quadro).
  - Rollback: `scripts/sql/v341_gestao_requisitos_estimativa_prazo_comentario_rollback.sql`.
- **v342 — Gestão: catálogo de Produtos (10/11/2026).** Aplicada em 10/11/2026, antes do merge da 0.3.269 (ensaiada antes numa transação desfeita). Trazida da v348 do Painel. Cria na lista Comercial (QDR-70A13B38) o campo multi **Produtos** com o mesmo id do Painel (`eb5d9daf-9b81-4903-bfd5-4fea654225e7`) e 24 opções iniciais (PGR, PCMSO, LTCAT, LI, LP, PPP, Envio do eSocial, AET, AEP, APR, DRPS, QPS, Psicossocial, Intervenção psicossocial, PAE, Mapa de Risco, Apreciação NR-12, Análise de Químicos, Avaliação de Quantitativo / Agentes Químicos / Ruído / Vibração, Primeiros Socorros, Treinamentos NR), editáveis em Campos da lista. `gestao_produtos_catalogo()` (SECURITY DEFINER) entrega só os nomes a quem é da Gestão.
  - Rollback: `scripts/sql/v342_gestao_produtos_catalogo_rollback.sql`.
- **v343 — Gestão: modelos de tarefa (11/11/2026).** Aplicada em 11/11/2026, antes do merge da 0.3.272 (ensaiada antes numa transação desfeita). Trazida da v354 do Painel, item 13 (o item 11, empresa na tarefa, já era a v338). `gestao_subtarefa_modelos` ganha `descricao`, `checklist` (jsonb, lista de textos), `prioridade` (Urgente/Alta/Media/Baixa), `etiquetas`, `prazo_dias` (0–365), `prazo_uteis` e `na_criacao` (aparece em "Usar modelo" na Nova tarefa; os modelos que já existiam ficam fora até alguém marcar). A automação `criar_subtarefas_modelo` continua só com as subtarefas.
  - Rollback: `scripts/sql/v343_gestao_modelos_de_tarefa_rollback.sql`.
- **v344 — Gestão: colunas do Runrun nas subtarefas (11/11/2026).** Aplicada em 11/11/2026, antes do merge da 0.3.273 (ensaiada antes numa transação desfeita). Junta as v357 e v358 do Painel. `gestao_subtarefas` ganha `etapa_nome`, `tipo_cor` (#RRGGBB), `alocados` (jsonb `[{email, nome, feito}]`), `tempo_trabalhado_seg`, `progresso` (numeric, % que passa de 100), `inicio_desejado` e `entrega_desejada`; `tipo` (já existia, vazio) passa a ser o nome do tipo. No Painel quem preenche é a sincronização com o Runrun (`modelo/subcampos.mjs` no servidor llm-box); o JCN não tem essa sincronização, então ficam vazias e a tela usa o feito e o responsável. Sem gatilho e sem mudança de acesso.
  - Rollback: `scripts/sql/v344_gestao_subtarefa_campos_runrun_rollback.sql`.
- **v345 — Usuários: supervisores gerenciam usuários (11/11/2026).** Aplicada em 11/11/2026, antes do merge da 0.3.274 (ensaiada antes numa transação desfeita, simulando o supervisor: conta comum editável; Admin, a própria, SGG, promoção e excluir barrados). Trazida da v355 do Painel. `caller_gere_usuarios()` (Admin ativo ou nível Aprovação/Admin), `usuario_conta_protegida(perfil, nivel)`, política nova **"supervisor update usuarios"** (FOR UPDATE, só em conta comum e sem promover; a "admin write usuarios" continua) e gatilho `usuarios_trava_supervisor` (o supervisor não muda SGG, assinatura, certificado, e-mail direto nem id). INSERT/DELETE seguem só Admin; a criação pelo supervisor passa pela rota com service role.
  - Rollback: `scripts/sql/v345_usuarios_supervisor_gerencia_rollback.sql`.
- **v346 — Gestão: responsável sugerido (11/11/2026).** Aplicada em 11/11/2026, antes do merge da 0.3.275 (ensaiada antes: sugestão para o Admin, anônimo barrado). Trazida da v356 do Painel. `gestao_tarefas_parecidas(quadro, texto)` (SECURITY DEFINER: confere o quadro com `gestao_pode_ver`, pega as 80 de título mais parecido nos últimos 18 meses e só nelas aplica `gestao_ve_tarefa`) e `gestao_sugerir_responsaveis(quadro, texto)` (INVOKER: até 3 pessoas ativas). Conta no banco com `extensions.similarity`/`extensions.unaccent` (no JCN as extensões ficam no esquema `extensions`); nada vai para IA externa.
  - Rollback: `scripts/sql/v346_gestao_responsavel_sugerido_rollback.sql`.
- **v347 — Gestão: automações por região e produto (11/11/2026).** Só configuração, sem tabela nova. Aplicada em 11/11/2026 depois de ensaio com um cartão de teste (Teresópolis + PGR, LTCAT, Psicossocial, Avaliação de Ruído, Treinamento e CIPA/Designado → 5 cartões certos; o de Empresas Novas com as 3 subtarefas fixas mais PGR e LTCAT). Liga Teresópolis, Petrópolis e Guapimirim à unidade (`id_unidade`); cria nelas as colunas `EMPRESAS_NOVAS` e `AVAL_QUANTITATIVOS` (slugs do Painel); cria as listas **Treinamento** (`QDR-TREINAME`) e **CIPA/DESIGNADO** (`QDR-CIPADESI`); acrescenta os produtos Treinamento, CIPA/Designado e Avaliação de Calor; cria as 5 automações `[Roteamento] …` no Comercial (status para Concluído + Produtos "está em") e, em cada unidade, os modelos e as automações `[SST] Checklist <produto>` e `[SST] Entrada de empresa nova` (só no cartão que nasce em Empresas Novas).
  - Rollback: `scripts/sql/v347_gestao_automacoes_regiao_produto_rollback.sql` (não apaga cartões; para se as listas/colunas novas tiverem cartões).
- **v348 — Gestão: etiquetas na ação "Criar tarefa em outro quadro" e limite de cartões por coluna (11/11/2026).** Aplicada em 11/11/2026 depois de ensaio (cartão novo em Entrada com as etiquetas pedidas, sem repetir nem etiqueta vazia). `gestao_automacao_acao`: a ação `criar_tarefa_quadro` aceita `etiquetas` (lista) e soma às copiadas; só esse trecho mudou (corpo anterior conferido por md5 `990c1f06…`, novo `d6f7bf3d…`). `gestao_status.limite_wip` (int > 0) e `limite_por_pessoa` (bool): limite de cartões abertos na coluna (WIP), no total ou por responsável — aviso na tela, não trava. Mudança no motor: levar igual ao Painel quando o modelo for aprovado lá.
  - Rollback: `scripts/sql/v348_gestao_etiquetas_na_acao_e_wip_rollback.sql` (volta o corpo anterior do motor).
- **v349 — Gestão: Lixeira de cartões e listas, 180 dias (11/11/2026).** Aplicada em 11/11/2026 depois de ensaios (cartão com subtarefas/checklist e a lista de teste inteira — 18 tarefas, 13 automações — excluídos e restaurados idênticos, como usuário logado). Trazida da v361 do Painel. Tabela `gestao_lixeira` (RLS sem política: só pelas funções); gatilhos `zz_gestao_lixeira` (BEFORE DELETE em `gestao_tarefas` e `gestao_quadros`) guardam o retrato quando uma pessoa logada exclui direto; `gestao_lixeira_listar()` e `gestao_lixeira_restaurar(id)` para a tela; `gestao_lixeira_limpar()` no pg_cron `gestao-lixeira-limpar` (03:17 UTC). Diferenças do Painel: sem tarefa sigilosa/Financeiro/conta oculta ("restrita" = lista com `restrito`); a restauração desliga os gatilhos de usuário das tabelas que recebe (`gestao_lixeira_gatilhos`, ALTER TABLE … DISABLE TRIGGER USER) em vez de `session_replication_role` (o Supabase não deixa a função ligar esse parâmetro para usuário comum) e limpa antes as referências que sumiram (`gestao_lixeira_sem_ref`/`_com_ref`).
  - Rollback: `scripts/sql/v349_gestao_lixeira_rollback.sql` (a tabela e o conteúdo ficam).
- **v350 — Gestão: tela Produtos (11/11/2026).** Aplicada em 11/11/2026 depois de ensaio (criar, renomear "Avaliação de Ruído" — as 2 regras de roteamento da v347 acompanharam — e excluir). Trazida da v363 do Painel. Tabela `gestao_produtos_apelidos` (nome antigo → atual) e gatilho `gestao_produtos_apelido` em `gestao_tarefas`; funções `gestao_produtos_listar`, `gestao_produto_criar`, `_renomear`, `_excluir` (só gestores). Renomear troca em tudo (lista, formulários, cartões, automações, responsáveis por produto, filtros salvos); excluir tira da lista e dos formulários, e os cartões mantêm. Diferenças do Painel: `extensions.unaccent`; os cartões são trocados com os gatilhos de usuário de `gestao_tarefas` desligados na transação (em vez de `session_replication_role`); a troca nas automações também cobre "está em" gravado como texto com vírgulas (no Painel esse caso fica de fora).
  - Rollback: `scripts/sql/v350_gestao_produtos_rollback.sql` (nomes já trocados ficam).
- **v351 — Google Agenda: texto do cartão no evento (12/11/2026).** Aplicada em 12/11/2026 (ensaiada antes). Trazida da v365 do Painel; o corpo anterior de `gestao_google_enfileirar_trg` era igual ao do Painel antes dela. Mudar a descrição reenvia o evento (e o das subtarefas com data da tarefa); `gestao_google_ve_tarefa(email, tarefa)` (só service_role) diz se a pessoa pode ver o cartão original; reenvia uma vez os eventos de ontem em diante.
  - Rollback: `scripts/sql/v351_gestao_google_descricao_rollback.sql`.
- **v352 — Gestão: nível de acesso por funcionário na equipe (12/11/2026).** Aplicada em 12/11/2026 (ensaiada antes). Trazida da v366 do Painel; os corpos anteriores de `gestao_resolver_nivel` e `gestao_acessos_efetivos` eram iguais aos do Painel. `gestao_equipe_membros.nivel` (padrão "full"); para acesso de equipe vale o menor entre a concessão e o nível do membro (`gestao_nivel_menor`); `gestao_equipe_definir_nivel` com motivo e histórico.
  - Rollback: `scripts/sql/v352_gestao_nivel_por_membro_rollback.sql` (a coluna fica).
- **v353 — Gestão: gatilhos de subtarefa nas automações (12/11/2026).** Aplicada em 12/11/2026. Trazida da v367 do Painel; os corpos anteriores de `gestao_automacao_prazos`, `gestao_automacao_relogio` e `gestao_subtarefa_autom_trg` eram iguais aos do Painel. `gestao_subtarefa_ctx`, gatilho `gestao_subtarefa_eventos_trg` (criada, reaberta, etapa muda, renomeada, responsável adicionado/removido) e, no relógio e nos prazos, entrega próxima/vencida e início chega. Sem regra ativa com esses gatilhos, nada muda.
  - Rollback: `scripts/sql/v353_gestao_gatilhos_subtarefa_rollback.sql`.
- **v362 — Gestão: a recorrência passa para a tarefa mais nova (18/11/2026).** Aplicada em 18/11/2026 (ensaiada antes com tarefa recorrente temporária e com uma série antiga simulada). `gestao_cron_diario()` igual à anterior, mas ao gerar as cópias de uma série a `recorrencia` vai para a última cópia criada (com `proxima_geracao` adiante) e sai da tarefa de origem. Ajuste das séries existentes: a regra de cada tarefa com recorrência que já gerou cópias foi para a cópia mais nova que ainda existe (registro `recorrencia_gerada` em `gestao_atividades`). No JCN não havia séries (0 tarefas com recorrência).
  - Rollback: `scripts/sql/v362_gestao_recorrencia_passa_adiante_rollback.sql` (só a função; as regras movidas ficam).
- **v363 — Riscos trazidos da AEP/AET (19/11/2026, 0.3.308).** Aplicada em 19/11/2026 (ensaiada antes). `riscos.origem` (`AEP`/`AET`, check; null = risco lançado à mão) e `riscos.origem_chave` (item do laudo: `<tipo>:<id do setor no laudo>:<id do risco>` ou `<tipo>:<setor>:org:<fator>`), com índice único parcial `riscos_origem_chave_uk (id_inspecao, origem_chave) where origem_chave is not null`. A chave não leva o id do laudo: a cópia de inspeção copia o laudo com os mesmos ids internos. Copiar risco/setor grava a cópia sem origem. Nenhuma linha existente mudou.
  - Rollback: `scripts/sql/v363_riscos_origem_laudo_rollback.sql` (os riscos ficam, viram riscos comuns).
- **v364 — Inspeção: tempo de campo por sessão (19/11/2026, 0.3.314).** Aplicada em 19/11/2026 (ensaiada antes). Tabela `campo_sessoes` (como `comercial_sessoes`, v321): uma linha por período de trabalho de um técnico numa inspeção (`inicio`, `ultima_atividade`, `fim`, `motivo_fim` PAUSA/DESLOCAMENTO/AGUARDANDO_CLIENTE/OUTRA_PRIORIDADE/FIM_EXPEDIENTE/TROCA/INATIVIDADE/CONCLUIDO, `fechada_auto`, `origem` BOTAO/AUTOMATICO), uma aberta por pessoa (índice único parcial). Funções: `campo_sessao_pode` (responsável pelo nome, quem lançou pelo e-mail ou aba Responsáveis), `campo_sessao_iniciar(id, origem)` (AUTOMATICO só se a pessoa nunca teve sessão de campo na inspeção; devolve null — a tela usa só BOTAO desde a trava da edição), `campo_sessao_pausar`, `campo_sessao_atividade`, `campo_sessoes_fechar_inativas` (30 min, sem pg_cron — roda em cada chamada). Gatilho em `inspecoes`: status CONCLUIDA fecha as sessões abertas (CONCLUIDO). RLS: lê a equipe interna que enxerga a empresa; escrita só pelas funções. Sem trilha na auditoria.
  - Rollback: `scripts/sql/v364_campo_sessoes_tempo_rollback.sql` (apaga as sessões de campo).
- **v365 — Tempo de campo: sem sinal e correção pelo supervisor (19/11/2026, 0.3.315).** Aplicada em 19/11/2026 (ensaiada antes). Coluna `campo_sessoes.corrigida`. Tabela `campo_sessoes_correcoes` (`CPC-…`: sessão, inspeção, `antes`/`depois` em jsonb, justificativa, quem corrigiu; RLS de leitura como a das sessões, escrita só pela função). `campo_sessao_corrigir(id_sessao, inicio, fim, justificativa)`: só perfil Admin ou nível Aprovação/Admin, com acesso à empresa; justificativa ≥ 5, fim não no futuro, sem sobrepor outra sessão da pessoa. `campo_quando(p_quando, id_usuario)`: horário do aparelho limitado a [agora − 24 h, agora] e depois do fim da última sessão fechada. `campo_sessao_iniciar` e `campo_sessao_pausar` ganham `p_quando` (opcional; as versões de 2 argumentos foram trocadas).
  - Rollback: `scripts/sql/v365_campo_sessoes_correcao_offline_rollback.sql` (apaga as correções e volta as funções da v364).
- **v366 — Automação: "quadro da unidade" escolhe a lista da unidade, não a Agenda (23/11/2026, 0.3.318).** Aplicada em 23/11/2026 (ensaiada antes: com uma "Agenda · Teresópolis" falsa à frente na ordem, a tarefa ia para ela; depois da v366, para Teresópolis › Empresas Novas; reaplicar não muda; o rollback devolve a função idêntica — mesmo md5). Troca só a ordenação da busca do `@unidade` em `gestao_automacao_acao` (lida com `pg_get_functiondef` e reexecutada com o trecho trocado): 1º o quadro que tem a coluna de destino da ação, 2º o que não se chama "Agenda…", 3º `ordem`, 4º `id_quadro`. Para com erro se o trecho não existir.
  - Rollback: `scripts/sql/v366_gestao_quadro_da_unidade_sem_agenda_rollback.sql`.
- **v367 — Automações: ações nas subtarefas e "Criar subtarefas a partir dos Produtos" (23/11/2026, 0.3.319).** Aplicada em 23/11/2026 (ensaiada antes, numa transação desfeita: produtos com filtro e título `{produto} — {titulo}`, todos sem filtro, de novo sem repetir; ações com `alvo: "subtarefas"` — etiqueta só nas que contêm PGR, concluir nas que contêm PCMSO (o `feito` acompanhou), comentário em todas e nenhum no cartão; reaplicar não muda; o rollback devolve as três funções idênticas — mesmo md5). Novas: `gestao_subtarefa_abrir_automacao(id)` (abre a tarefa filha sem conferir login; `created_by` 'automacao') e `gestao_automacao_nas_subtarefas(autom, acao, tarefa, gatilho, ctx)` (roda uma ação em cada subtarefa; o "só se…" é testado por subtarefa com `subtarefa_texto/tipo/etapa` e `{subtarefa}`; recusa aguardar, criar subtarefas e mover para outro quadro). Trocas por trecho (`pg_get_functiondef` + troca, para com erro se não achar): `gestao_automacao_executar` (alvo "subtarefas"), `gestao_automacao_acao` (ação `criar_subtarefas_produtos` — usa os itens do modelo com o nome do produto, quando o quadro tem; no ensaio, o modelo de 3 itens criou os 3 e o produto sem modelo virou 1 subtarefa —, entre marcadores "v367 início/fim") e `gestao_automacao_completa` (a ação nova é completa).
  - Rollback: `scripts/sql/v367_gestao_automacao_subtarefas_produtos_rollback.sql` (as subtarefas/janelas já criadas ficam).
- **v368 — Responsável de subtarefa segue o cartão (26/11/2026, 0.3.320).** Trazida da v375 do Painel. Aplicada em 26/11/2026 (ensaiada antes: pôr o responsável criou o seguidor `subtarefa-mae` sem aviso; tirar removeu; o rollback tira o gatilho). Gatilho `gestao_subtarefa_segue_mae` (AFTER INSERT/DELETE/UPDATE OF responsavel_email em `gestao_subtarefas`) com `gestao_subtarefa_segue_mae_trg()`: entra responsável → seguidor do cartão-mãe se não tinha vínculo; sai → tira só o seguidor que o gatilho pôs, se não for mais responsável de outra subtarefa do cartão. Carga inicial: 1 par.
  - Rollback: `scripts/sql/v368_gestao_subtarefa_segue_cartao_rollback.sql` (tira o gatilho e os seguidores `subtarefa-mae`).
- **v369 — `comercial_dados` devolve os riscos convergentes (26/11/2026, 0.3.321).** Aplicada em 26/11/2026 (ensaiada: troca 2 filtros, reaplicar não muda, rollback devolve a função idêntica — mesmo md5). Nas listas de itens da empresa e do grupo, entram também os itens sem decisão da classe Convergente, e cada item leva a `classe`. Troca por trecho (`pg_get_functiondef` + replace).
  - Rollback: `scripts/sql/v369_comercial_riscos_convergentes_rollback.sql`.
- **v370 — Plano de intervenções (26/11/2026, 0.3.321).** Aplicada em 26/11/2026 (ensaiada: 3 métodos, 4 políticas; rollback tira as tabelas). `comercial_metodos(modalidade pk, forma, duracao, avaliacao, certificado, ordem)` com EAD, Ao vivo e Presencial; `comercial_planos(id_alvo pk, tipo_alvo, planejamento tema_por_mes|ead_continuo, inicio, meses 1..36, temas jsonb, metodos jsonb)`. RLS: leitura e escrita com `comercial_pode_liberar()`.
  - Rollback: `scripts/sql/v370_comercial_plano_intervencoes_rollback.sql` (apaga as duas tabelas).
- **v371 — Subtarefa da automação com várias responsáveis (26/11/2026, 0.3.323; = v394 do Painel).** Aplicada em 26/11/2026 (ensaiada: modelo com 2 → 2 vínculos na janela; Produtos com 3 → 6 vínculos em 2 subtarefas; com 1 → sem janela; reaplicar não muda; rollback devolve a função idêntica — mesmo md5). Funções novas `gestao_automacao_resp_lista(jsonb)` e `gestao_automacao_sub_varias(text, jsonb, gestao_tarefas, text)`; `gestao_automacao_acao` trocada por trecho (5 trechos: modelo e Produtos). Chave nova na ação: `responsaveis_emails`.
  - Rollback: `scripts/sql/v371_gestao_subtarefa_varias_responsaveis_rollback.sql` (recria o corpo anterior e apaga as 2 funções).
- **v372 — `comercial_dados` leva os planos e os métodos ao vendedor (26/11/2026, 0.3.328).** Aplicada em 26/11/2026 (ensaiada: reaplicar não muda; rollback devolve a função idêntica — mesmo md5; como Admin vieram 3 métodos e 1 plano). Chaves novas `metodos` (comercial_metodos) e `planos` (comercial_planos; o vendedor só recebe os de empresa/grupo com atendimento CONCLUIDO). Troca por trecho, antes de `'grupos'`.
  - Rollback: `scripts/sql/v372_comercial_dados_planos_rollback.sql` (recria o corpo anterior).
- **v373 — Método por intervenção no catálogo (27/11/2026, 0.3.330).** Aplicada em 27/11/2026 (ensaiada: a função mudou, reaplicar não muda, o vendedor recebeu a intervenção com texto; o rollback devolveu a função idêntica e tirou a coluna). Coluna `comercial_intervencoes.metodos jsonb` (objeto; por modalidade, os campos próprios) e chave `metodos_intervencao` na `comercial_dados` (id → métodos, só as que têm texto), antes de `'planos'`.
  - Rollback: `scripts/sql/v373_catalogo_metodo_intervencao_rollback.sql`.
- **v374 — Comercial: aviso quando entra uma oportunidade (27/11/2026, 0.3.338).** Aplicada em 27/11/2026 (ensaiada antes numa transação desfeita: a inspeção liberada gerou 5 avisos, um por vendedor; liberar de novo uma já liberada não avisou; a conciliação concluída gerou 5). `comercial_avisar(titulo, mensagem)` (SECURITY DEFINER, sem execução para os perfis): um aviso `tipo 'comercial'` em `gestao_notificacoes` para cada usuário com 'comercial' em `modulos_permitidos`, ativo e com e-mail, menos quem fez a ação (e-mail do JWT). `comercial_nome_empresa(id)`. Gatilhos: `trg_comercial_aviso_inspecao` (inspecoes) e `trg_comercial_aviso_aep` (aep_relatorios), AFTER UPDATE OF liberado_comercial_em, quando passa de vazio a data (`comercial_aviso_liberacao_trg`); `trg_comercial_aviso_atendimento` (comercial_atendimentos) e `trg_comercial_aviso_atendimento_grupo` (comercial_atendimentos_grupo), AFTER INSERT OR UPDATE OF status, quando passa a CONCLUIDO (`comercial_aviso_atendimento_trg`, conta as intervenções indicadas). Os avisos seguem a fila da Gestão (sino e e-mail, com a preferência de cada um).
  - Rollback: `scripts/sql/v374_comercial_avisos_rollback.sql` (os avisos já criados ficam).
- **v375 — Comercial › Orçamentos: catálogo de preços e orçamentos com versões (27/11/2026, 0.3.339).** Aplicada em 27/11/2026 (ensaiada antes numa transação desfeita: aplicar duas vezes, número 1 com versão 2 no mesmo número, marca inválida recusada, sem login `comercial_pode_usar()` = falso; o rollback apagou as tabelas). `comercial_pode_usar()` (SECURITY DEFINER; Admin, módulos livres ou 'comercial', como a comercial_dados). `comercial_catalogo_precos` (id PRC-, tipo servico/treinamento/exame, nome único por tipo, descricao, unidade, valor ≥ 0, ativo, ordem). `comercial_orcamentos` (id ORC-, numero pela sequência `comercial_orcamento_numero_seq`, versao, id_orcamento_origem, id_empresa → empresas on delete set null, cliente_nome/cnpj, cidade, marca chabra/holos/jcn, modelo essencial/treinamentos/avulso, situacao rascunho/enviado/aprovado/recusado, dados jsonb, total, criado_por, datas de envio e decisão; único (numero, versao)). RLS: ler e gravar = comercial_pode_usar(); apagar orçamento só em rascunho. Gatilho de atualizado_em nas duas.
  - Rollback: `scripts/sql/v375_comercial_orcamentos_rollback.sql` (APAGA os orçamentos e o catálogo).
- **v376 — Comercial › Orçamentos, Fase 2: modelos grupo, vida, cipa e exames (27/11/2026, 0.3.340).** Aplicada em 27/11/2026. Antes, foi ensaiada numa transação desfeita: aplicar duas vezes deu certo, os 4 modelos novos foram aceitos, um modelo inválido foi recusado, o rollback recusou com orçamentos da Fase 2 e, sem eles, voltou aos 3 modelos. Só troca a constraint `comercial_orcamentos_modelo_check` para aceitar essencial, grupo, vida, cipa, treinamentos, avulso e exames. Nenhuma coluna nova; o conteúdo continua em `dados`.
  - Rollback: `scripts/sql/v376_comercial_orcamentos_fase2_rollback.sql` (recusa se houver orçamento de um modelo da Fase 2).
- **v377 — Comercial › Orçamentos: catálogo de modelos prontos (30/11/2026, 0.3.342).** Aplicada em 30/11/2026. Antes, foi ensaiada numa transação desfeita: aplicar duas vezes deu certo, um nome repetido (com outras maiúsculas e espaços) foi recusado, um modelo inválido foi recusado, o gatilho de atualizado_em funcionou, sem login não se lê nada e o rollback apagou a tabela. Tabela `comercial_modelos_orcamento`: id MOD-, nome (único por `lower(btrim(nome))`), descricao, marca chabra/holos/jcn, modelo (os 7 da v376), dados jsonb, ativo, ordem, criado_por, datas e atualizado_por. RLS: ler e gravar = `comercial_pode_usar()`. Gatilho de atualizado_em: `comercial_orcamentos_atualizado_trg()` (v375).
  - Rollback: `scripts/sql/v377_comercial_modelos_orcamento_rollback.sql` (APAGA os modelos).
- **v378 — AEP e AET como a inspeção: tempo de trabalho, conclusão com desfazer e revisão (30/11/2026, 0.3.346).** Aplicada em 30/11/2026. Antes, foi ensaiada numa transação desfeita: aplicar duas vezes deu certo; nenhuma AEP ficou sem revisão; iniciar duas vezes devolveu a mesma sessão; atividade e pausa (DESLOCAMENTO) funcionaram; concluir carimbou `concluido_por` e fechou a sessão; iniciar num laudo concluído foi recusado; desfazer voltou a Em andamento e reabriu a sessão; desfazer depois de 10 min foi recusado; a correção do supervisor ficou registrada; motivo inválido foi recusado; a AEP nova recebeu o próximo número; sem login não se lê nenhuma sessão; o rollback apagou tudo. Colunas: `aep_relatorios.revisao` e `concluido_por`; `aet_relatorios.revisao`, `concluido_em` e `concluido_por` (as antigas numeradas pela ordem de criação na empresa; a AET concluída recebeu `concluido_em` = atualização). Gatilhos: `laudo_revisao_trg()` (BEFORE INSERT nas duas tabelas: revisão = maior da empresa + 1 quando vem vazia); `aep_relatorios_concluido_em()` (v265) passa a carimbar também `concluido_por` (e-mail do JWT) e vale para a AET (`trg_aet_relatorios_concluido_em`). Tabelas `laudo_sessoes` (`LDS-…`: `modulo` aep/aet, `id_relatorio`, pessoa, `inicio`, `ultima_atividade`, `fim`, `motivo_fim` como as de campo, `fechada_auto`, `corrigida`; uma aberta por pessoa) e `laudo_sessoes_correcoes` (`LDC-…`). Funções: `laudo_empresa(modulo, id)`, `laudo_status`, `laudo_sessao_quem` (interno, ativo, enxerga a empresa), `laudo_sessao_pode` (responsável pela elaboração pelo nome ou quem criou, `usuario` = auth.uid()), `laudo_sessao_iniciar(modulo, id)`, `laudo_sessao_pausar(modulo, id, motivo)`, `laudo_sessao_atividade`, `laudo_sessoes_fechar_inativas` (30 min, sem pg_cron), `laudo_sessao_corrigir(id_sessao, inicio, fim, justificativa)` (supervisor/admin) e `laudo_desfazer_conclusao(modulo, id)` (quem concluiu, em até 10 min: AEP volta a EM_ANDAMENTO, AET a RASCUNHO, e reabre a sessão). Gatilho `laudo_sessoes_fechar_por_status_trg` (AFTER UPDATE OF status nas duas tabelas): concluir fecha as sessões (CONCLUIDO). RLS: lê a equipe interna que enxerga a empresa do laudo; escrita só pelas funções; sem trilha na auditoria.
  - Rollback: `scripts/sql/v378_laudo_sessoes_conclusao_revisao_rollback.sql` (APAGA as sessões e as correções; tira as colunas novas e volta a função da v265).
- **v361 — Grupos de empresas: empresas e documentos escolhidos (17/11/2026).** Aplicada em 17/11/2026 (ensaiada antes). `empresa_grupos.psico_empresas_fora text[] not null default '{}'` (empresas fora da consolidação, do relatório e da conciliação do grupo) e `empresa_grupos.psico_documentos jsonb not null default '{}'` ({id_empresa: [ids dos documentos marcados]}; empresa ausente usa o padrão). Gravadas pela política de UPDATE de `empresa_grupos`, como `psico_fatores_ignorados`. `comercial_dados()`: a chave `grupos.empresas` traz só as empresas da foto do último fechamento da conciliação do grupo (`psico_conciliacao_grupo_fechamentos.empresas`), não todas as do grupo.
  - Rollback: `scripts/sql/v361_grupo_selecao_empresas_documentos_rollback.sql` (apaga as escolhas gravadas).
- **v360 — Gestão: a sincronização do Runrun não desfaz a janela da subtarefa (17/11/2026).** Aplicada em 17/11/2026 (ensaiada antes simulando a sincronização). Gatilho `gestao_subtarefa_resp_janela_vale` (BEFORE UPDATE OF responsavel_email em `gestao_subtarefas`, função `gestao_subtarefa_resp_janela_vale_trg`): numa linha do Runrun (id SRR-) que já tem janela, mudança do responsável da linha que não vem da própria janela (`gestao.sync_sub` desligado) é ignorada — sem isso, `gestao_subtarefa_sync_filha_trg` apagava os responsáveis da janela a cada sincronização. Linhas SUB- e SRR- sem janela não mudam.
  - Rollback: `scripts/sql/v360_gestao_subtarefa_runrun_janela_vale_rollback.sql`.
- **v359 — Gestão: janela da subtarefa do Runrun nasce com todos os alocados (17/11/2026).** Aplicada em 17/11/2026 (ensaiada antes com subtarefa temporária). `gestao_subtarefa_abrir(p_id_subtarefa)` igual à v292, mais o insert em `gestao_tarefa_vinculados` (tipo responsavel, origem subtarefa) de cada e-mail de `gestao_subtarefas.alocados` que tem usuário, sem repetir. Base da regra "a janela vale" da 0.3.296. Nenhuma tabela muda; janelas já abertas não mudam.
  - Rollback: `scripts/sql/v359_gestao_subtarefa_abrir_alocados_rollback.sql`.
- **v358 — Gestão › Colaboradores pelo supervisor (17/11/2026).** Aplicada em 17/11/2026 (ensaiada antes, simulando dono, Admin, técnico e um supervisor de equipe temporária). `gestao_ve_todos_colaboradores(email)` = papel `owner` da Gestão OU `usuarios.perfil = 'Admin'`; `gestao_colaboradores_visiveis()` igual à v235 trocando `gestao_eh_gestor` por ela — o supervisor (`gestao_equipe_membros.papel = 'supervisor'`) continua vendo só os membros das equipes dele (`gestao_supervisiona`). Admin da Gestão sem perfil Admin deixa de ver todos aqui; os outros poderes dele não mudam. Nenhuma tabela muda.
  - Rollback: `scripts/sql/v358_gestao_colaboradores_supervisor_rollback.sql`.
- **v357 — Gestão: a equipe da lista (17/11/2026).** Aplicada em 17/11/2026 (ensaiada antes). Função `gestao_equipe_da_lista(p_id_quadro)` → (email, nome): quem foi colocado na lista em Membros e acessos — concessão direta (`gestao_acessos.usuario_email`) ou por equipe ativa (`gestao_equipe_membros`), na lista, na pasta ou no espaço dela, **inclusive owner/admin** (a `gestao_pessoas_do_quadro` deixa admin de fora). Meu Quadro: o dono. Só usuários ativos e não Cliente; só responde a quem vê a lista (`gestao_pode_ver`). SECURITY DEFINER, só leitura; `authenticated`. Usada no seletor de Responsável/Alocado da tarefa (0.3.292).
  - Rollback: `scripts/sql/v357_gestao_equipe_da_lista_rollback.sql`.
- **v356 — Conciliação por grupo › Comercial (16/11/2026).** Aplicada em 16/11/2026, antes do merge da 0.3.290 (ensaiada antes). O desenho da v321/v322/v324 com `id_grupo`:
  - `comercial_atendimentos_grupo` (um por grupo; status EM_ANDAMENTO|CONCLUIDO, parecer, concluído em/por) e `comercial_atendimento_grupo_eventos` (CONCLUIDO|REABERTO);
  - `comercial_sessoes_grupo` (tempo do grupo; uma sessão aberta por pessoa; iniciar no grupo fecha a sessão aberta da pessoa numa empresa, como TROCA);
  - `comercial_grupo_intervencoes` (CGI-…; por risco setor × fator do grupo; `empresas text[]` = as empresas do setor, onde o vendedor vê);
  - funções `comercial_grupo_sessao_iniciar/_pausar/_atividade`, `comercial_grupo_intervencao_salvar/_retirar`, `comercial_grupo_salvar_parecer`, `comercial_grupo_concluir` (exige a conciliação do grupo fechada, `comercial_conciliacao_grupo_fechada`), `comercial_grupo_reabrir` e `comercial_reabrir_conciliacao_grupo` (reabre a conciliação e, se liberada, o atendimento junto); todas exigem `comercial_pode_liberar()` e `psico_caller_ve_grupo`;
  - `comercial_venda_registrar` aceita a intervenção do grupo para a empresa que está em `empresas` (o resto igual à v329);
  - `comercial_dados()` ganha a chave `grupos` (atendimento, `fechada`, empresas, intervenções e os itens Confirmar/AET do último fechamento do grupo com `id_empresas`); o vendedor só recebe o concluído com a conciliação fechada (o resto igual à v331).
  - RLS: leitura por `comercial_pode_liberar()`; sem escrita direta.
  - Rollback: `scripts/sql/v356_comercial_grupo_rollback.sql` (volta as duas funções e apaga os registros dos grupos).
- **v355 — Gestão: "@" nos comentários (12/11/2026).** Aplicada em 12/11/2026, antes do merge da 0.3.287 (ensaiada antes). Trazida da v368 do Painel; o corpo anterior de `gestao_aviso_comentario_trg` era igual ao do Painel. `gestao_mencionados(texto)`: e-mails de quem foi marcado com "@Nome Completo" ou "@Primeiro" (só se o primeiro nome for único), sem acento e maiúscula, sem casar dentro de palavra nem o "@" de e-mail; usa `extensions.unaccent`. O gatilho avisa "Fulano mencionou você em …", e quem foi mencionado não recebe também o "Novo comentário".
  - Rollback: `scripts/sql/v355_gestao_mencao_comentario_rollback.sql`.
- **v354 — Conciliação DRPS/QPS × AEP por grupo de empresas (12/11/2026).** Aplicada em 12/11/2026, antes do merge da 0.3.285 (ensaiada antes numa transação desfeita). O mesmo desenho da v310/v324/v326, com `id_grupo` no lugar de `id_empresa`. Só cria objetos; nenhum dado existente mudou.
  - `psico_caller_ve_grupo(id_grupo)` (SECURITY DEFINER): usuário interno que enxerga **todas** as empresas do grupo (e o grupo tem ao menos uma em `empresas.id_grupo`; seleções CONSOLIDACAO não passam).
  - `psico_conciliacao_grupo_setor_depara` (PGS-, FK `empresa_grupos` em cascata, único por grupo + `chave_de`).
  - `psico_conciliacao_grupo_pareceres` (PGP-, FK em cascata, questionário DRPS|QPS|AEP, justificativa obrigatória no DESCARTAR, `documentos` = lista dos ids usados, `id_acoes text[]` = uma ação 5W2H por empresa que tem o setor; carimbo pelo gatilho da v310).
  - `psico_conciliacao_grupo_fechamentos` (PGF-, sem FK, só inserção): `nome_grupo`, `empresas` (do momento), `documentos` = `[{origem, id, titulo, data, id_empresa}]`, régua, resumo e itens (com as empresas de cada setor e `id_acoes`).
  - `psico_conciliacao_grupo_reaberturas` (PGR-, uma por fechamento, só inserção): o gatilho `psico_conc_grupo_reabertura_valida` só aceita a última conciliação do grupo e carimba quem/quando.
  - RLS: SELECT `psico_caller_ve_grupo`; escrita `caller_pode_editar() AND psico_caller_ve_grupo` (fechamentos e reaberturas só INSERT).
  - Rollback: `scripts/sql/v354_conciliacao_grupo_rollback.sql` (apaga os registros dos grupos; as ações criadas ficam no Plano de Ação).
- **v326 — Parecer da Conciliação na própria AEP (06/11/2026).** `psico_conciliacao_pareceres.questionario` passa a aceitar `AEP`, para a empresa que só tem a AEP (0.3.239). Nenhum dado mudou. A foto do fechamento (`itens`, `resumo`) é jsonb e ganha `resumo.fonte_unica`, sem mudança de estrutura. Corrige também a v324: `psico_conciliacao_reaberturas.id_empresa` perde a chave em cascata, que com o gatilho de só inserção impedia apagar a empresa com reabertura; fica como `psico_conciliacao_fechamentos`, sem chave.
  - Rollback: `scripts/sql/v326_conciliacao_parecer_aep_rollback.sql` (recusa se já houver parecer com `AEP`).
- **v325 — Reabrir pela função (06/11/2026).** Aplicada em 06/11/2026, antes do merge da 0.3.238.
  - `comercial_reabrir_conciliacao(id_empresa, id_fechamento, motivo)`: só a última, e reabre o atendimento liberado junto, com evento. A escrita direta em `psico_conciliacao_reaberturas` saiu.
  - `comercial_concluir` recusa conciliação que não está fechada.
  - Rollback: `scripts/sql/v325_conciliacao_reabrir_rpc_rollback.sql`.
- **v324 — Reabrir a conciliação; filtro do vendedor (05/11/2026).** Aplicada em 05/11/2026, antes do merge da 0.3.237.
  - `psico_conciliacao_reaberturas`: uma por fechamento, só inserção (`psico_somente_insercao`), com motivo, quem e quando. RLS igual à do fechamento.
  - `comercial_conciliacao_fechada(id_empresa)`: a última conciliação existe e não foi reaberta.
  - `comercial_dados()`: quem não passa em `comercial_pode_liberar()` só recebe atendimentos, intervenções e conciliações de atendimento concluído com conciliação fechada. `conciliacoes.itens` vai só com riscos Confirmar/AET e os campos usados.
  - Rollback: `scripts/sql/v324_conciliacao_reabrir_comercial_filtro_rollback.sql` (reabre a exposição).
- **v323 — `comercial_vendas` (05/11/2026).** Aplicada em 05/11/2026, antes do merge da 0.3.236.
  - Um registro por empresa × serviço, com observação, quem e quando. Sem leitura nem escrita direta: lê pelo `comercial_dados()`, chave `vendas`; grava por `comercial_venda_registrar` (Admin ou módulo comercial) e `comercial_venda_desfazer` (quem registrou ou Admin).
  - Rollback: `scripts/sql/v323_comercial_vendas_rollback.sql`.
- **v322 — Intervenções por risco (05/11/2026).** Aplicada em 05/11/2026 pelo MCP, com o ok do João, antes do merge da 0.3.235.
  - Sai a fila por serviço da v321: `comercial_liberacoes`, `comercial_decidir`, `comercial_desfazer_decisao`, `comercial_corte_fila`, `comercial_intervencao_indicar`. As linhas apagadas eram só do teste na empresa Teste.
  - `comercial_atendimento_intervencoes` refeita: várias por risco (`setor_chave` + `id_fator`), com `nome`, `modalidade`, `responsavel` e `prazo_dias`. Grava por `comercial_intervencao_salvar` e `comercial_intervencao_retirar`, que exigem a sessão ativa.
  - `comercial_dados()`: sai `liberacoes` e `corte`; entra `conciliacoes` (a última fechada de cada empresa).
  - Rollback: `scripts/sql/v322_comercial_intervencoes_por_risco_rollback.sql`, seguido da v321.
- **v321 — Liberar para o Comercial (05/11/2026).** Aplicada em 05/11/2026 pelo MCP, com o ok do João, antes do merge da 0.3.233.
  - `comercial_pode_liberar()`: Admin, ou Técnico ativo com `consolidacao_psicossocial`. É a regra de leitura de todas as tabelas abaixo.
  - `comercial_atendimentos` (um por empresa: status, parecer, conclusão) e `comercial_atendimento_eventos` (conclusões e reaberturas, com motivo e parecer).
  - `comercial_sessoes`: mesmo desenho de `documento_sessoes`, por empresa; uma sessão aberta por pessoa; sem pg_cron.
  - `comercial_liberacoes`: decisão por empresa × produto (`LIBERADO` com `modalidades`/`orientacao`, `SEGURADO` com `motivo` obrigatório).
  - `comercial_intervencoes`: catálogo, semeado com as 16 da planilha só se estiver vazio; escrita direta por RLS. `comercial_atendimento_intervencoes`: as indicadas, com o nome gravado.
  - RPCs: `comercial_sessao_iniciar/_pausar/_atividade`, `comercial_decidir`, `comercial_desfazer_decisao`, `comercial_intervencao_indicar/_retirar`, `comercial_salvar_parecer`, `comercial_concluir`, `comercial_reabrir`. As que alteram exigem atendimento em andamento e a sessão de quem chama ativa (`comercial_exige_sessao`).
  - `comercial_corte_fila()`: guarda o instante em que a migração rodou. Reaplicar o script não muda o corte.
  - `comercial_dados()`: também aceita quem tem `consolidacao_psicossocial`; ganha as chaves `liberacoes`, `atendimentos`, `intervencoes` e `corte`; o resto não muda.
  - Edge function nova: `gerar-parecer-comercial-ia` (usa o secret `GROQ_API_KEY` já configurado).
  - Rollback: `scripts/sql/v321_comercial_liberacoes_rollback.sql` (apaga atendimentos, sessões, decisões, pareceres e o catálogo).
- **v320 — `usuarios`: escrita só para Admin (04/11/2026).** Aplicada pelo João no SQL Editor em 04/11/2026, antes do merge da 0.3.228.
  - **Brecha:** a policy `auth write usuarios` (ALL, authenticated, `true`/`true`) deixava qualquer conta logada alterar ou apagar qualquer usuário, inclusive se dar perfil Admin. A v320 apaga essa policy; fica a `admin write usuarios` (`caller_eh_admin()`) e a leitura `auth read usuarios`.
  - **`usuario_atualizar_meu_perfil(p_nome, p_cargo)`** (security definer): a própria conta ativa troca só nome e cargo. É o que o Portal do cliente › Meu perfil usa.
  - As rotas do servidor (criar, credenciais, certificado) usam service_role e não mudam. A `funcoes_painel` já estava certa (escrita só `caller_eh_admin()`).
  - Rollback: `scripts/sql/v320_usuarios_fecha_escrita_rollback.sql` (reabre a brecha).
- **v319 — Gestão: quem edita a lista atribui outros membros (04/11/2026).** Aplicada pelo João em 04/11/2026, depois de conferir que as duas funções tinham o corpo da v195 (0.3.227).
  - **`gestao_vincular`:** depois do piso `gestao_pode_editar_q`, quem não é gestor vincula a si mesmo ou qualquer membro da Gestão (`gestao_papel_de(alvo)` não nulo). O gestor continua vinculando qualquer e-mail.
  - **`gestao_desvincular`:** basta o piso `gestao_pode_editar_q`.
  - **Antes de aplicar:** conferir que o corpo atual no banco é o da v195.
  - Rollback: `scripts/sql/v319_gestao_editor_atribui_outros_rollback.sql`, com os corpos da v195.
- **v318 — Apreciação de Máquinas: título padrão nos laudos sem título (03/11/2026).**
  - **O que fez:** os 5 laudos existentes ficaram com `titulo` = 'Apreciação de Máquinas NR-12'.
  - **O que não fez:** a cidade não foi preenchida. Quatro laudos são de empresas sem município no cadastro, e o quinto já tinha cidade.
  - **Daqui em diante:** a tela Nova grava o título e a cidade.
  - Rollback: `scripts/sql/v318_apreciacao_titulo_padrao_rollback.sql`.
- **v317 — DRPS: data de conclusão por qualquer caminho (03/11/2026).**
  - **Gatilho:** `drps_stamp_data_conclusao()` (BEFORE UPDATE em `drps_relatorios`) grava `data_conclusao = now()` na 1ª transição para CONCLUIDO, se ainda estiver vazia. É o mesmo de `supabase/fila/v122_drps_data_conclusao_fix.sql`, nunca aplicado no JCN.
  - **Acerto dos antigos:** os 2 concluídos sem data ganharam data. DRPS-225D2095 ficou com 25/09/2026 12:00 -03, a do histórico. DRPS-A45EFF4D ficou com 09/06/2026 12:00 -03, a da elaboração.
  - **O que não foi aplicado:** o acerto em lote da v122 da fila era de empresas do Painel.
  - Rollback: `scripts/sql/v317_drps_data_conclusao_rollback.sql`.
- **v316 — auditoria: Histórico por documento (02/11/2026).** É a v259 do Painel SST, aplicada igual. Antes de aplicar, conferimos aqui: as 80 regras apontam para colunas que existem, `auditoria_registrar()` tinha o mesmo corpo do "antes" do Painel e a policy era a mesma.
  - **`auditoria_eventos.doc_tabela/doc_id`:** guardam o documento dono, com índice parcial.
  - **`auditoria_doc_regras`:** diz de que documento é cada tabela (filho direto, neto via tabela intermediária ou `anexos` pelo `modulo`).
  - **`auditoria_doc_de(tabela, linha)`:** aplica as regras e nunca lança erro.
  - **`auditoria_registrar()`:** passa a gravar o documento dono.
  - **Eventos antigos:** foram ligados ao documento (229 de 948 na aplicação).
  - **Leitura:** a policy `auditoria_eventos_sel` = `caller_ve_presenca()` OU `auditoria_doc_visivel()`, que é SECURITY INVOKER e pergunta ao próprio documento se a pessoa o enxerga.
  - Rollback: `scripts/sql/v316_auditoria_historico_documento_rollback.sql`.
- **v315 — Gestão: lote do Painel SST (02/11/2026).** São as v312 (partes 2 a 4), v319, v322, v323, v324, v325, v326 e v327 do Painel.
  - **Adaptações ao JCN:** pg_cron no lugar do worker; sem a "tarefa restrita" (Painel v306) e sem o usuário oculto (v303).
  - **Conferência antes de aplicar:** as funções trocadas (`gestao_automacao_acao`, `gestao_automacao_completa_trg`, `gestao_automacao_vencimentos`) tinham o mesmo corpo do "antes" do Painel. `gestao_decidir_aprovacao` ganhou também o `coalesce` da v287 de lá.
  - **Tabela `gestao_produto_responsaveis`:** id_quadro (FK, cascade), usuario_email, produtos text[] e ordem.
    - Leitura: `gestao_pode_ver`. Escrita: `gestao_pode_editar_q`.
    - A ação `criar_subtarefas_modelo` usa `responsavel_email` da própria ação. Sem ele, usa o funcionário ligado ao produto que a condição da automação procura ("Produtos contém X").
  - **`gestao_automacoes.pausada_em/_por/_avisada`:** o gatilho pausa, com carimbo, a regra ATIVA que fica incompleta e a religa quando ela completa de novo.
    - `gestao_automacoes_pausadas_avisar()` roda no pg_cron `gestao-automacoes-pausadas` (5 min) e avisa quem pausou depois de 15 min.
  - **`gestao_automacao_vencimentos`:** no empate de validade na mesma empresa, vale a maior revisão e depois a criada por último.
  - **`gestao_campos_de_origem(id_tarefa)`:** devolve os campos de outro quadro gravados na tarefa. Só leitura.
  - **`gestao_pessoas_do_quadro(id_quadro)`:** devolve quem tem acesso ao quadro (sem administradores) e a equipe cujo nome bate com o do quadro.
  - **Subtarefas:**
    - recusar a aprovação cria a subtarefa "Corrigir a recusa (dd/mm): motivo" para quem pediu;
    - o gatilho `gestao_aviso_subtarefa` avisa o novo responsável de subtarefa aberta;
    - `gestao_minhas_tarefas()` devolve vinculado mais responsável de subtarefa aberta, com o mesmo filtro de acesso;
    - índice novo: `idx_gestao_subtarefas_resp`.
  - Rollback: `scripts/sql/v315_gestao_lote_painel_rollback.sql`.
- **v305 — acesso efetivo (28/10/2026):** `gestao_acessos_efetivos(p_email, p_id_quadro)` (SECURITY DEFINER, só gestor — 42501): para cada pessoa da Gestão × lista não pessoal, o nível de `gestao_resolver_nivel` e as `origens` (jsonb: tipo direto/equipe/gestor, equipe, recurso list/folder/space, nome do recurso, nível, restritivo), mais `gestao_membros.unidades`. Base das abas Por pessoa e Por lista de Membros e acessos. Só leitura. Rollback: `scripts/sql/v305_gestao_acessos_efetivos_rollback.sql`.
- **v304 — níveis de acesso claros (28/10/2026):** `gestao_nivel` ganha `view_all` (vê todas as tarefas, só lê) e `comment_all` (vê todas e comenta). O nível tem dois eixos: o que faz (`gestao_nivel_ord`: ver 1 · comentar 2 · editar 3 · full 4) e o que vê (`gestao_nivel_ve_todas`: full, view_all, comment_all). `gestao_resolver_nivel`: na especificidade mais alta, os grants da pessoa e das equipes somam (maior capacidade; vê todas se algum vê); o restritivo é teto nos dois eixos. Com os 4 níveis antigos o resultado é o mesmo. `gestao_ve_tarefa` e `gestao_aviso_quadro_trg` usam "vê todas" em vez de `= 'full'`; `gestao_alterar_acesso` impede o membro comum de conceder qualquer nível "vê todas". Rollback: `scripts/sql/v304_gestao_niveis_claros_rollback.sql` (converte view_all→view e comment_all→comment).
- **v303 — consolidação por empresa salva (27/10/2026):** `empresa_grupos.tipo` (GRUPO|CONSOLIDACAO) e `empresas_consolidacao text[]`; trigger que impede empresa de entrar numa CONSOLIDACAO pelo `id_grupo`; nome único por tipo; função `psico_consolidacao_membros(id)`. Ver `empresa_grupos`.
- **v302 — paridade com o painel (v313 de lá):** ação `criar_tarefa_quadro` escolhe a etapa (`status_destino`), os responsáveis da tarefa nova (`emails`) e aceita `id_quadro_destino = '@unidade'` (quadro da unidade da tarefa: `id_unidade` ou etiqueta da cidade via `gestao_unidade_de_etiquetas`); `copiar_campos` leva a descrição. Só esse ramo de `gestao_automacao_acao` muda.
- **v292 — subtarefa em janela:** `gestao_tarefas.id_tarefa_pai`, `gestao_subtarefas.id_tarefa_filha`; RPC `gestao_subtarefa_abrir`; gatilhos de sincronia lista ↔ filha.

- **v293 — segurança:** `gestao_google_ler_token`, `gestao_google_salvar_conta` e `gestao_google_status` passam a ser só `service_role` (estavam abertas a anon/authenticated desde a portação da v209).

- **v294 — Meu Quadro:** gatilho `trg_gestao_meu_quadro_dono` (AFTER INSERT em `gestao_tarefas`): tarefa nova num quadro com `dono_email` e sem responsável recebe o dono como responsável (`origem = 'meu-quadro'`); fora: filha de subtarefa e escrita do sync do Google.

Rollbacks: `scripts/sql/v288…v294_*_rollback.sql` (desfazer de trás para a frente: v294 → v288).

### `gestao_acesso_log`

id uuid NN, ator_email text NN, alvo_email text NN, acao USER-DEFINED NN, recurso_tipo USER-DEFINED, recurso_id text, nivel_anterior USER-DEFINED, nivel_novo USER-DEFINED, motivo text NN, created_at timestamp with time zone NN

### `gestao_acessos`

id uuid NN, id_quadro text, usuario_email text, papel text NN, created_at timestamp with time zone NN, recurso_tipo USER-DEFINED, recurso_id text, nivel USER-DEFINED, restritivo boolean NN, concedido_por text, id_equipe uuid

### `gestao_anexos`

id uuid NN, id_tarefa text NN, nome text NN, storage_path text NN, mime text, tamanho_bytes integer, created_by text, created_at timestamp with time zone NN

### `gestao_aprovacoes`

id uuid NN, id_tarefa text NN, solicitado_por text, aprovador_email text, status text NN, motivo text, decidido_em timestamp with time zone, created_at timestamp with time zone

### `gestao_atividades`

id uuid NN, ator text, acao text NN, id_tarefa text, payload jsonb NN, created_at timestamp with time zone NN

### `gestao_automacao_log`

id uuid NN, id_automacao uuid, id_tarefa text, gatilho text NN, resultado text NN, detalhe text, created_at timestamp with time zone NN, profundidade integer NN

### `gestao_automacoes`

id uuid NN, id_quadro text NN, nome text NN, ativo boolean NN, gatilho text NN, condicao jsonb NN, acao jsonb NN, ordem integer NN, created_at timestamp with time zone NN

### `gestao_campos`

id uuid NN, id_quadro text NN, nome text NN, tipo text NN, opcoes ARRAY NN, ordem integer NN, visivel_cliente boolean NN, created_at timestamp with time zone NN

### `gestao_comentarios`

id_comentario text NN, id_tarefa text NN, autor text, texto text NN, created_at timestamp with time zone NN

### `gestao_dependencias`

id uuid NN, id_tarefa text NN, depende_de text NN, created_at timestamp with time zone NN

### `gestao_equipe_membros`

id uuid NN, id_equipe uuid NN, usuario_email text NN, papel text NN, created_by text, created_at timestamp with time zone NN

### `gestao_equipes`

id uuid NN, nome text NN, descricao text, ativo boolean NN, created_by text, created_at timestamp with time zone NN

### `gestao_espacos`

id uuid NN, nome text NN, cor text NN, ordem integer NN, created_at timestamp with time zone NN

### `gestao_etiquetas`

id uuid NN, id_quadro text NN, nome text NN, cor text NN, ordem integer NN

### `gestao_filtros_salvos`

id uuid NN, usuario_email text NN, id_quadro text NN, nome text NN, criterios jsonb NN, created_at timestamp with time zone NN

### `gestao_formularios`

id uuid NN, id_quadro text NN, titulo text NN, descricao text, token text NN, ativo boolean NN, mostra_descricao boolean NN, mostra_prazo boolean NN, mostra_prioridade boolean NN, prioridade_padrao text NN, status_inicial text, responsavel_padrao text, etiquetas_padrao ARRAY NN, perguntas jsonb NN, created_by text, created_at timestamp with time zone NN, responsavel_email text, titulo_composicao jsonb, runrun_form_id bigint, origem jsonb

### `gestao_google_contas`

usuario_email text NN, refresh_token bytea NN, calendar_id text NN, sync_token text, channel_id text, channel_token text, channel_expira timestamp with time zone, ativo boolean NN, created_at timestamp with time zone NN

### `gestao_google_eventos`

id_tarefa text NN, usuario_email text NN, event_id text NN, etag text, updated_at timestamp with time zone

### `gestao_google_fila`

id bigint NN, id_tarefa text, operacao text NN, tentativas integer NN, processado_em timestamp with time zone, created_at timestamp with time zone NN

### `gestao_import_log`

id bigint NN, runrun_id bigint, id_tarefa text, board_runrun text, resultado text, detalhe text, created_at timestamp with time zone NN

### `gestao_membros`

id uuid NN, usuario_email text NN, papel USER-DEFINED NN, ativo boolean NN, adicionado_por text, created_at timestamp with time zone NN

### `gestao_notificacoes`

id uuid NN, destinatario text NN, tipo text NN, titulo text NN, id_tarefa text, id_quadro text, lida boolean NN, canal text NN, email_enviado boolean NN, created_at timestamp with time zone NN

### `gestao_pastas`

id uuid NN, id_espaco uuid NN, nome text NN, ordem integer NN, created_at timestamp with time zone NN

### `gestao_preferencias_visao`

id uuid NN, usuario_email text NN, id_quadro text NN, vista text NN, agrupar_por text, config jsonb NN, updated_at timestamp with time zone NN

### `gestao_quadros`

id_quadro text NN, nome text NN, descricao text, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone, id_espaco uuid, id_pasta uuid, ordem integer NN, ics_token text, restrito boolean NN, dono_email text

### `gestao_status`

id uuid NN, id_quadro text NN, slug text NN, nome text NN, cor text NN, ordem integer NN, tipo text NN

### `gestao_subtarefa_modelos`

id uuid NN, id_quadro text NN, slug text NN, titulo text NN, itens jsonb NN, created_at timestamp with time zone

### `gestao_subtarefas`

id text NN, id_tarefa text NN, texto text NN, feito boolean NN, ordem integer NN, etapa text, tipo text, created_at timestamp with time zone NN, responsavel_email text

### `gestao_tarefa_historico`

id bigint NN, id_tarefa text NN, ator text, tipo text NN, campo text, de text, para text, created_at timestamp with time zone NN

### `gestao_tarefa_vinculados`

id uuid NN, id_tarefa text NN, usuario_email text NN, tipo text NN, origem text NN, created_at timestamp with time zone NN

### `gestao_tarefas`

id_tarefa text NN, id_quadro text NN, titulo text NN, descricao text, status text NN, prioridade text NN, responsavel text, prazo date, ordem integer NN, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone, etiquetas ARRAY NN, subtarefas jsonb NN, data_inicio date, campos jsonb NN, recorrencia jsonb, pontos integer, runrun_id bigint, origem jsonb

### `gestao_tempo`

id uuid NN, id_tarefa text NN, usuario_email text NN, inicio timestamp with time zone NN, fim timestamp with time zone, segundos integer, manual boolean NN, descricao text, created_at timestamp with time zone NN

### `gestao_vinculo_log`

id uuid NN, ator_email text NN, alvo_email text NN, acao text NN, tipo text NN, id_tarefa text NN, created_at timestamp with time zone NN

## Inspeções

### `inspecao_associados`

id text NN, id_inspecao text NN, id_usuario text NN, nome text NN, created_by text, created_at timestamp with time zone NN

### `inspecao_maquinas`

id_maquina_inspecao uuid NN, id_inspecao text NN, id_empresa text, id_setor text, nome text NN, tipo text, marca text, modelo text, numero_serie text, tag text, ano_fabricacao integer, potencia text, tensao text, protecao_fixa boolean, protecao_movel boolean, intertravamento boolean, botao_emergencia boolean, sistema_bloqueio boolean, possui_manual boolean, aterramento boolean, sinalizacao boolean, necessita_adequacao_nr12 boolean, grau_risco text, observacoes text, parecer_ia text, foto_urls ARRAY, foto_storage_paths ARRAY, ordem integer NN, ativo boolean NN, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, operadores jsonb

### `inspecao_maquinas_setores`

id_maquina_inspecao uuid NN, id_setor text NN

## Inspeções (Painel SST)

### `acoes_5w2h`

id_acao text NN, id_empresa text NN, id_setor text, id_risco text, id_inspecao text, what_acao text NN, why_justificativa text, where_local text, when_prazo date, who_responsavel text, how_metodo text, how_much_custo text, status text NN, prioridade text NN, data_conclusao date, observacoes text, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone, id_apreciacao_item text, id_apreciacao_acao text, id_risco_origem text, id_aet_acao text

### `anexos`

id_anexo uuid NN, modulo text NN, id_referencia text NN, nome text NN, descricao text, storage_path text NN, url text NN, mime text, tamanho_bytes bigint, tipo text NN, ordem integer NN, incluir_no_pdf boolean NN, criado_por text, created_at timestamp with time zone NN, empresa_id text, vinculo_tipo text, vinculo_id text, validade date, obrigatorio boolean NN, capitulo_destino text, mostrar_no_corpo boolean NN

### `cargos`

id_cargo text NN, id_inspecao text, id_empresa text, id_setor text, cargo text NN, descricao text, created_at timestamp with time zone

### `complementos`

id_complemento text NN, id_inspecao text, id_empresa text, id_setor text, tipo text, titulo text, descricao text, dados text, created_at timestamp with time zone

### `epi_epc`

id_protecao text NN, id_risco text, id_inspecao text, id_empresa text, id_setor text, tipo text, descricao text NN, ca text, recomendado text, fotos_urls ARRAY NN, fotos_storage_paths ARRAY NN

### `extintores`

id_extintor text NN, id_inspecao text NN, id_empresa text NN, id_setor text, tipo_agente text NN, capacidade text, numero_identificacao text, localizacao text, data_validade date, status text, observacoes text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone, updated_at timestamp with time zone, fotos_urls ARRAY NN, fotos_storage_paths ARRAY NN, situacao text, nao_conformidades ARRAY NN

### `fotos`

id_foto text NN, id_inspecao text, id_empresa text, id_setor text, categoria text, legenda text, arquivo_foto text, storage_path text, data_upload timestamp with time zone, usuario text

### `inspecoes`

**v295 (26/10/2026):** `primeira_conclusao_em`/`_por` (1ª vez CONCLUIDA e quem clicou) e `primeira_elaboracao_em`/`_por` (1ª conclusão do documento e o responsável), preenchidas pelo gatilho `inspecoes_primeira_conclusao` e travadas (não mudam depois). RPCs (equipe interna, `dashboard_caller_interno()`): `dashboard_reaberturas(p_tipo 'inspecao'|'documento')` — reaberturas depois da 1ª conclusão com os campos alterados da auditoria; `dashboard_assuncoes()` — quando o documento ganhou responsável de elaboração. Rollback: `scripts/sql/v295_dashboard_primeira_conclusao_rollback.sql`.

**v296/v297 (26/10/2026, revisão):** `primeira_conclusao_tecnicos jsonb` — `[{digitado, idUsuario}]` da aba Responsáveis na 1ª conclusão (vazio = sem registro). O gatilho só age na TRANSIÇÃO para CONCLUIDA/CONCLUIDO, ignora o que o cliente mandar nessas colunas e nunca grava data futura (`least(..., now())`). Backfill refeito: a data mais antiga entre a auditoria (transição e `antes.concluida_em`) e a atual; técnicos = aba sem os incluídos depois da 1ª conclusão + os excluídos depois dela; documento com o responsável daquele momento (`dashboard_resp_elaboracao_em`). `dashboard_reaberturas`: janela pela sequência da auditoria (`id`), itens das abas ligados pela chave do registro, Lixeira fora, devolve `titulo` e `registro` (inclusão/exclusão). `dashboard_assuncoes()` ganha `origem` ('assuncao' | 'associacao_removida'). `dashboard_caller_supervisor()` e `dashboard_definir_tecnico(p_id_inspecao, p_id_usuario)` (supervisor; não duplica; `data_hora` vazia). Índices `auditoria_eventos_tab_reg_id_idx (tabela, registro_id, id)` e `auditoria_eventos_insp_id_idx`. Rollbacks: `scripts/sql/v296_*_rollback.sql`, `scripts/sql/v297_dashboard_revisao_regua_rollback.sql`.

id_inspecao text NN, id_empresa text, data_inspecao date, status text, revisao integer, responsavel text, observacoes text, tipo_criacao text, id_inspecao_base text, usuario text, created_at timestamp with time zone, updated_at timestamp with time zone, data_validade date, elaboracao_concluida_em timestamp with time zone, elaboracao_responsavel text, elaboracao_status text, concluida_em timestamp with time zone, concluida_por_email text

v281 (painel v283): `concluida_por_email` carimbado pelo gatilho `inspecoes_concluida_por` (e-mail do JWT; pelo token de serviço, o cabeçalho `x-painel-ator`); limpo ao reabrir; passado preenchido pela auditoria (desde 02/10/2026). v282 (painel v284): colunas calculadas `tecnicos_campo(inspecoes)` (quem foi a campo) e `tecnicos_busca(inspecoes)` (minúsculo, sem acento; sem ninguém, quem lançou). Rollbacks em `scripts/sql/v281_*` e `v282_*`.

### `pae_contatos`

id_contato text NN, id_inspecao text NN, id_empresa text NN, id_parent text, nome text NN, cargo text, telefone text, ordem integer NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `responsaveis`

id_responsavel text NN, id_inspecao text, id_empresa text, tecnico_responsavel text, recepcionado_por text, cargo text, data_hora timestamp with time zone, id_usuario text

### `riscos`

id_risco text NN, id_inspecao text, id_empresa text, id_setor text, id_cargo text, tipo_risco text, agente text, fonte_geradora text, probabilidade text, severidade text, nivel_risco text, situacao text, tempo_exposicao text, tecnica_utilizada text, concentracao_exposicao text, limite_tolerancia text, insalubridade text, periculosidade text, numero_cas text, via_absorcao text, tipo_agente_biologico text, fator_ergonomico text, fator_psicossocial text, pontuacao_iapat text, medidas_adotadas text, medidas_recomendadas text, observacoes_risco text, meio_propagacao ARRAY, fisico_necessita_medicao text, fisico_qual_medicao text, fisico_motivo_medicao text, quim_q1 text, quim_q2 text, quim_q3 text, quim_q4 text, quim_q5 text, quim_q6 text, uso_processo text, foto_quim_url text, created_at timestamp with time zone, updated_at timestamp with time zone, respostas_custom jsonb, id_matriz text, id_modelo text

### `setores`

id_setor text NN, id_inspecao text, id_empresa text, setor_ghe text NN, descricao text, conformidade text, nao_conformidade text, created_at timestamp with time zone

## Inspeções — treinamentos

### `treinamentos_cargo`

id_treinamento text NN, id_cargo text NN

### `treinamentos_nr`

id_treinamento text NN, id_inspecao text NN, id_empresa text NN, nr text NN, titulo text NN, descricao text, carga_horaria text, periodicidade text, observacoes text, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `treinamentos_risco`

id_treinamento text NN, id_risco text NN

### `treinamentos_setor`

id_treinamento text NN, id_setor text NN

## Investigação de acidente

### `investigacao_acoes`

id_acao text NN, id_investigacao text NN, ordem integer NN, what_acao text NN, why_justificativa text, where_local text, when_prazo text, who_responsavel text, how_metodo text, how_much_custo text, status text NN, prioridade text NN, data_conclusao date, observacoes text, created_by text, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `investigacoes_acidente`

id_investigacao text NN, id_empresa text NN, data_acidente date, hora_acidente text, local_acidente text, setor text, data_investigacao date, responsavel_tecnico text, numero_cat text, data_cat date, acidentado_nome text, acidentado_cargo text, acidentado_admissao date, tipo_acidente text, houve_afastamento boolean NN, dias_afastamento integer, gravidade text, descricao text, agente_causador text, parte_corpo text, natureza_lesao text, cid text, testemunhas jsonb NN, causas_imediatas text, causas_basicas text, cinco_porques jsonb NN, medidas text, conclusao text, foto_urls ARRAY NN, foto_legendas ARRAY NN, status text NN, data_validade date, created_at timestamp with time zone NN, updated_at timestamp with time zone, setores ARRAY NN, acidentado_funcoes ARRAY NN, partes_corpo ARRAY NN, ishikawa jsonb NN, qtd_acidentados integer, consequencias ARRAY NN, fatores_morbi ARRAY NN, acidentado_cpf text, acidentado_pis text, acidentado_estado_civil text, acidentado_nascimento date, acidentado_escolaridade text, acidentado_telefone text, acidentado_endereco text, acidentado_cbo text, acidentado_tempo_funcao text, acidentado_tempo_empresa text, acidentado_jornada text, acidentado_tempo_apos_inicio text, pessoas_envolvidas jsonb NN, organizacao_trabalho jsonb NN, atividade_momento text, relatos_envolvidos jsonb NN, croqui jsonb NN, mapa_riscos jsonb NN, fotos_anteriores jsonb NN, fotos_momento jsonb NN, fotos_atuais jsonb NN, videos jsonb NN, fatores_contribuintes jsonb NN, laudos_externos jsonb NN, analise_equipe text, consultores jsonb NN, analise_links jsonb NN, medidas_adotadas text, cronogramas jsonb NN, fotos_pos jsonb NN, responsavel_legal_nome text, responsavel_legal_cargo text, responsavel_legal_data date

## Não conformidade (RNC)

### `relatorios_nao_conformidade`

id_relatorio text NN, id_empresa text NN, titulo text NN, setor text, responsavel text, responsavel_empresa text, cidade text, data_inspecao date, observacoes_gerais text, status text NN, finalizado_em timestamp with time zone, usuario_email text, usuario_nome text, created_at timestamp with time zone NN, updated_at timestamp with time zone, nr_codigo text, nr_titulo text, data_validade date

### `relatorios_nao_conformidade_itens`

id_item text NN, id_relatorio text NN, ordem integer NN, descricao text NN, norma_violada text, criticidade text NN, causa_raiz text, acao_corretiva text, prazo date, responsavel_tratativa text, status_tratativa text NN, foto_urls ARRAY NN, foto_storage_paths ARRAY NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, item_codigo_origem text

## PDFs

### `pdfs_assinados`

id uuid NN, tabela text NN, doc_id text NN, pdf_path text NN, assinado_em timestamp with time zone NN, assinado_por text NN

### `pdfs_gerados`

id uuid NN, modulo text NN, tipo_documento text, id_relatorio text, empresa_id text, empresa_nome text, empresa_cnpj text, setor text, responsavel_tecnico text, usuario_email text, data_geracao timestamp with time zone NN, status text NN, versao integer NN, pdf_storage_path text, pdf_url text, pdf_assinado_url text, assinado boolean NN, data_assinatura timestamp with time zone, observacoes text, hash_sha256 text, created_at timestamp with time zone NN

## Portal do cliente

### `portal_anexos`

id text NN, empresa_id text NN, referencia_tipo text NN, referencia_id text NN, nome_arquivo text NN, storage_path text NN, tamanho_bytes integer, mime_type text, criado_por text, criado_em timestamp with time zone NN

### `portal_comentarios`

id text NN, empresa_id text NN, referencia_tipo text NN, referencia_id text NN, texto text NN, criado_por text, criado_em timestamp with time zone NN

### `portal_documentos_cliente`

id text NN, empresa_id text NN, titulo text NN, tipo_documento text NN, modulo_origem text NN, arquivo_pdf_url text, status text NN, versao integer NN, data_emissao date, data_validade date, criado_por text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN, referencia_tipo text, referencia_id text

### `portal_pendencias_cliente`

id text NN, empresa_id text NN, titulo text NN, descricao text, status text NN, prioridade text NN, prazo date, criado_por text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN

### `portal_solicitacoes_cliente`

id text NN, empresa_id text NN, tipo_solicitacao text NN, descricao text NN, prioridade text NN, status text NN, criado_por text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN

## Produtividade (legado)

### `prod_colaborador_unidade`

id uuid NN, id_colaborador uuid NN, id_unidade uuid NN, percentual smallint NN, criado_em timestamp with time zone NN

### `prod_colaboradores`

id uuid NN, id_unidade uuid NN, nome text NN, tipo text NN, capacidade_docs_mes integer NN, capacidade_visitas_mes integer NN, ativo boolean NN, criado_em timestamp with time zone NN

### `prod_documentos_sst`

id uuid NN, id_empresa text NN, nome_empresa text, id_unidade uuid NN, tipo_documento text NN, status text NN, data_emissao date, data_vencimento date, responsavel_nome text, observacoes text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN

### `prod_projecoes_salvas`

id uuid NN, titulo text NN, tipo text NN, id_unidade uuid, nome_unidade text, dias_uteis integer NN, adms_atuais integer NN, tecnicos_atuais integer NN, docs_por_adm_dia numeric NN, insp_por_tec_dia numeric NN, dados_unidades jsonb NN, observacao text, comentarios text, total_clientes integer, pend_inspecao integer, pend_docs integer, adms_necessarios integer, tecs_necessarios integer, adms_adicionais integer, tecs_adicionais integer, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN, mes smallint, ano smallint

### `prod_registros_mensais`

id uuid NN, id_unidade uuid NN, id_colaborador uuid NN, mes integer NN, ano integer NN, docs_gerados integer NN, visitas_realizadas integer NN, levantamentos_enviados integer NN, docs_ssg integer NN, criado_em timestamp with time zone NN

### `prod_snapshot_mensal`

id uuid NN, id_unidade uuid NN, mes smallint NN, ano smallint NN, clientes_pagantes integer NN, clientes_cortesia integer NN, vencidos integer NN, vencendo integer NN, inspecao_pendente integer NN, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone NN

### `prod_unidades`

id uuid NN, nome text NN, cidade text, responsavel text, ativo boolean NN, criado_em timestamp with time zone NN

## Psicossocial — compartilhado

### `psi_fontes_geradoras`

id uuid NN, modulo text NN, chave text NN, texto text NN, criado_por text, criado_em timestamp with time zone NN

## Psicossocial — consolidação de grupo (v287)

Replicado do painel (v295 + glossário da v299). `empresas.papel_economico` (SPE|EXECUTORA|INCORPORADORA|OUTRA) e `empresa_grupos.psico_fatores_ignorados text[]`.

### `psico_fatores`
id_fator text PK (= chave da AEP), nome, nome_curto, ordem, ativo, updated_at. Seed dos 13 fatores. RLS: todos leem; Admin escreve.

### `psico_fator_depara`
origem (AEP|DRPS|QPS) + valor_origem (PK) → id_fator. Seed AEP (chave) e DRPS (nome do tópico).

### `psico_setor_canonico`
id_setor_canonico (SCN-…), id_grupo, nome (único por grupo, sem caixa), transita, created_at/by. RLS: equipe interna lê; `caller_pode_editar()` escreve.

### `psico_setor_depara`
id_depara (SDP-…), id_grupo, id_empresa, origem, setor_original (único por grupo/empresa/origem), id_setor_canonico, confirmado_por/em.

### `psico_consolidacao_execucoes` · `psico_consolidacao_itens` · `psico_consolidacao_validacoes`
Append-only (RLS só SELECT/INSERT + gatilho `psico_somente_insercao`). Execução (PCX-…): grupo, fontes, parametros, resultado jsonb (foto do motor). Itens: empresa × setor × fator × origem com nível. Validações (PCV-…): decisão VALIDADO|COM_RESSALVA, quem validou, data, comentário.

### `psico_glossario`
sigla PK, significado, explicacao, ordem. Admin edita.

Rollback: `scripts/sql/v287_psico_consolidacao_grupo_rollback.sql` (apaga execuções e validações).

## Questionários psicossociais (QPS)

### `qps_aplicacoes`

id_aplicacao uuid NN, id_tipo uuid NN, id_empresa text NN, titulo text NN, status text NN, responsavel text, periodo_inicio date, periodo_fim date, usuario_email text, usuario_nome text, criado_em timestamp with time zone NN, atualizado_em timestamp with time zone, observacoes_dimensoes jsonb, trabalhadores_previstos integer, unidade_cliente text, agravos_por_setor jsonb, medidas_por_setor jsonb, conclusoes_por_setor jsonb, crp text, data_elaboracao date, fontes_por_setor jsonb NN

v285: `data_conclusao` date, carimbada pelo gatilho `trg_qps_carimbar_data_conclusao` na 1ª conclusão.

### `qps_categorias`

id_categoria uuid NN, id_tipo uuid NN, nome text NN, descricao text, ordem integer NN, fonte_geradora text

### `qps_monitoramento`

id_aplicacao uuid NN, setor text NN, id_categoria uuid NN, data_intervencao date, responsavel text, status text NN, proxima_avaliacao date, observacoes text, updated_at timestamp with time zone NN

### `qps_perguntas`

id_pergunta uuid NN, id_categoria uuid NN, texto text NN, logica text NN, ordem integer NN, ativo boolean NN, opcoes jsonb

### `qps_plano_acao_5w2h`

id uuid NN, id_aplicacao uuid NN, ordem integer NN, acao text, justificativa text, onde text, prazo text, responsavel text, como text, quanto_custa text, status text NN, created_at timestamp with time zone NN, updated_at timestamp with time zone

### `qps_plano_medidas`

id_aplicacao uuid NN, ano smallint NN, plano jsonb NN, updated_at timestamp with time zone NN

### `qps_probabilidades`

id_aplicacao uuid NN, setor text NN, id_categoria uuid NN, probabilidade integer NN, atualizado_em timestamp with time zone NN

### `qps_respondentes`

id_respondente uuid NN, id_aplicacao uuid NN, setor text NN, cargo text, respostas jsonb NN, lote text, importado_em timestamp with time zone NN

v285: `data_carimbo` timestamptz (Carimbo de data/hora do Forms).

### `qps_revisao`

id_aplicacao uuid NN, checklist jsonb NN, equipe jsonb NN, anotacoes text, updated_at timestamp with time zone NN

### `qps_tipos`

id_tipo uuid NN, nome text NN, descricao text, instrucoes text, escala_min integer NN, escala_max integer NN, ativo boolean NN, criado_em timestamp with time zone NN

## SGG / Gestão gerencial

### `gg_ausencias`

id text NN, id_profissional text NN, tipo text NN, data_inicio date NN, data_fim date NN, obs text, created_at timestamp with time zone NN

### `gg_categorias`

id text NN, nome text NN, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, id_unidade text NN

### `gg_escala_padrao`

id text NN, id_profissional text NN, id_unidade text NN, dia_semana integer NN, id_turno text NN, created_at timestamp with time zone NN, tipo text NN

### `gg_profissionais`

id text NN, nome text NN, ativo boolean NN, created_at timestamp with time zone NN

### `gg_profissional_unidades`

id text NN, id_profissional text NN, id_unidade text NN, created_at timestamp with time zone NN, id_categoria text

### `gg_substituicoes`

id text NN, id_unidade text NN, data date NN, id_turno text NN, id_ausente text NN, id_substituto text NN, created_at timestamp with time zone NN

### `gg_turnos`

id text NN, nome text NN, ordem integer NN, ativo boolean NN, created_at timestamp with time zone NN, id_unidade text NN

## Sistema — auditoria

### `auditoria_eventos`

id bigint NN, ocorrido_em timestamp with time zone NN, tabela text NN, registro_id text, acao text NN, modulo text NN, id_empresa text, titulo text, usuario_email text, usuario_role text, campos_alterados ARRAY NN, antes jsonb, depois jsonb, busca tsvector, usuario_origem text

### `auditoria_tabelas`

tabela text NN, modulo text NN, pk_colunas ARRAY NN, coluna_titulo text, ativo boolean NN, criado_em timestamp with time zone NN

## Sistema — novidades

### `novidades_avisos`

id_aviso text NN, data date NN, tipo text NN, titulo text NN, texto text NN, onde text, impacto text, destaque boolean NN, ativo boolean NN, criado_por text, created_at timestamp with time zone NN, updated_at timestamp with time zone NN

### `novidades_vistas`

usuario_email text NN, ids_vistos ARRAY NN, visto_ate timestamp with time zone NN, updated_at timestamp with time zone NN

## Sistema — presença

### `presenca_encerramentos`

id bigint NN, usuario_email text NN, pedido_em timestamp with time zone NN, pedido_por text, atendido_em timestamp with time zone, sessoes_apagadas integer NN

### `presenca_pings`

usuario_email text NN, bloco timestamp with time zone NN, primeiro_em timestamp with time zone NN, ultimo_em timestamp with time zone NN, pings integer NN, origem text

## Sistema — trava por módulo

### `rls_modulo_config`

chave text NN, modo text NN, desde timestamp with time zone NN, revisar_em date NN, alterado_em timestamp with time zone, alterado_por text

### `rls_modulo_log`

email text NN, id_usuario text, modulo text NN, tabela text NN, dia date NN, vezes integer NN, primeira_em timestamp with time zone NN, ultima_em timestamp with time zone NN, ultimo_metodo text, ultimo_path text, bloqueado boolean NN, ultima_tela text

### `rls_modulo_tabelas`

tabela text NN, modulo text NN

## Textos padrão

### `textos_padrao`

id_capitulo text NN, modulo text NN, ordem integer NN, titulo text NN, conteudo text, bg_imagem_url text, caixas_texto jsonb, ativo boolean NN, created_at timestamp with time zone NN, updated_at timestamp with time zone, orientacao text NN, quebra_pagina text NN, posicao_pdf text NN, tipo text NN, slug_fixo text

### `textos_padrao_versoes`

id_versao uuid NN, id_capitulo text NN, versao integer NN, modulo text NN, titulo text NN, conteudo text, bg_imagem_url text, caixas_texto jsonb, orientacao text, quebra_pagina text, posicao_pdf text, tipo text, slug_fixo text, ordem integer, ativo boolean, editado_por text, editado_em timestamp with time zone NN

## Storage (buckets)

| Bucket | Acesso | Uso |
|---|---|---|
| `fotos` | público | fotos de inspeções, setores AET, OWAS personalizados, equipamentos |
| `anexos` | público | anexos gerais |
| `atualizacoes`, `updates` | público | pacotes de atualização (legado do app desktop) |
| `certificados` | privado (só Admin) | certificados digitais A1 (.pfx) dos técnicos |
| `pdfs-gerados` | privado | PDFs gerados dos laudos |
| `pdfs-assinados` | privado | PDFs assinados (PAdES) |
| `portal-anexos` | privado | anexos do portal do cliente |

## Funções do banco (public) — por família

- **Permissão do chamador:** `caller_eh_admin`, `caller_pode_editar`, `caller_pode_ver_empresa(id_empresa)`, `caller_unidades`, `caller_pode_equipamentos`, `caller_pode_frota`, `caller_pode_transferir`, `caller_ve_presenca`, `caller_memo`, `caller_eh_servico`, `is_admin_caller`, `get_meu_perfil`, `get_minhas_empresas`, `pode_enviar_sgg`, `pode_escrever_quimicos`.
- **Trava por módulo:** `rls_modulo_ok(modulo, tabela)` (modo `log` ou `trava` em `rls_modulo_config`), `rls_modulo_tela`, `rls_modulo_por_tela`, `rls_modulo_resumo`, `modulo_abrir`.
- **Usuários (admin, SECURITY DEFINER):** `criar_usuario_admin`, `excluir_usuario_admin`, `redefinir_senha_admin`, `atualizar_email_admin` — usadas quando o servidor não tem `SUPABASE_SERVICE_ROLE_KEY`.
- **Auditoria:** `auditoria_registrar`, `auditoria_ativar/desativar`, `auditoria_ligar_tabela_nova` (liga sozinha em tabela nova), `auditoria_elegivel`, `auditoria_modulo_de`.
- **Presença:** `presenca_ping`, `presenca_resumo`, `presenca_trilha`, `presenca_uso_mensal`, `presenca_encerrar_sessao`, `presenca_limpar`.
- **Gestão (kanban):** `gestao_*` — acessos/níveis (`gestao_resolver_nivel`, `gestao_alterar_acesso`, `gestao_meu_nivel`), membros/equipes, automações (`gestao_automacao_run/tick/aplicar/prazos`, `gestao_cron_diario`), aprovações, vínculos, histórico, sincronização com Google Agenda (`gestao_google_*`).
- **SGG/Escala:** `gg_projecao_mensal`, `gg_sugerir_substitutos`, `escala_pascoa`, `escala_semear_feriados`, `set_elaboracao_documento`.
- **Biblioteca como base de opções (v276):** `psi_biblioteca_itens` (id_item `BIB-XXXXXXXX` PK, fator text null = comum, topico CHECK perigo/fonte/evidencia/descricao/danos/medida/sugestao/acao/meio/situacao/tempo, texto, codigo, ordem, padrao bool, status CHECK ativo/pendente/recusado, sugerido_por/em, revisado_por/em, criado_em; único por (coalesce(fator,'*'), topico, lower(trim(texto)))); RLS: SELECT autenticado; INSERT Admin qualquer status ou demais só `pendente` sem padrão; UPDATE/DELETE só Admin (`caller_eh_admin()`). Seed a partir de `psi_biblioteca_fatores` (cujas colunas de texto/lista viram legado; meio/situação/tempo continuam sendo o padrão por fator). Rollback: `scripts/sql/v276_rollback_biblioteca_psi_itens.sql`. **v277:** tópico `medida_recomendada` no CHECK + seed (cópia das `medida` ativas, sem padrão). Rollback: `scripts/sql/v277_rollback_biblioteca_medida_recomendada.sql`.
- **v273–v275 (2026-10-06):** a Fase 3 (questionário anônimo por QR Code no QPS) foi criada (v273/v274) e **removida** a pedido do usuário (v275); o QPS ficou como antes.
- **Biblioteca psicossocial (v272):** `psi_biblioteca_fatores` (fator text PK = chave do sistema, ordem, descricao_risco, danos_saude, meio_propagacao, situacao_padrao, tempo_exposicao_padrao, medidas_controle_verificar, fontes_geradoras jsonb `[{codigo,texto}]`, sugestoes_iniciais jsonb, acoes jsonb, atualizado_em, atualizado_por); RLS: SELECT autenticado, ALL só `caller_eh_admin()`; seed dos 13 fatores (`on conflict do nothing`). Rollback: `scripts/sql/v272_rollback_biblioteca_psi_checklist_gestao.sql`.
- **AEP — policies de Admin (v271):** `admin pode excluir aep_relatorios` (DELETE) e `admin pode gerir aep_textos_padrao` (ALL) usam `caller_eh_admin()`; antes comparavam `usuarios.id_usuario` com `auth.uid()` e nunca permitiam (excluir AEP não apagava).
- **Comercial:** liberação v270 — `inspecoes.liberado_comercial_em/_por` e `aep_relatorios.liberado_comercial_em/_por`; trigger `fn_retira_do_comercial` limpa ao reabrir; `comercial_dados()` (v267, SECURITY DEFINER, só leitura; exige Admin ou módulo `comercial`) — AEPs entregues ao cliente, a última inspeção concluída de cada empresa com máquinas NR-12, medições, químicos, ergonômicos, psicossociais e treinamentos (v268), o status e a data (v269) de AET/DRPS/QPS/AEP/Apreciação/Químicos e os certificados emitidos.
- **Dimensionamento:** `dim_definir_alocacoes`, `dim_substituir_demanda_ano`, `dim_aplicar_sincronizacao_sst`, `dim_checar_soma_alocacoes`, `dim_registrar_historico`.
- **EPI:** `epi_registrar_entrega`, `epi_assinar_entrega` (assinatura + biometria), `epi_importar_nfe`, `epi_transferir`, `epi_expurgar_biometria_inativo`.
- **Equipamentos:** `equipamento_lancar_entrada`, `equipamento_importar_nfe`, `equipamento_registrar_entrega/devolucao`, `equipamento_assinar_entrega`, `equipamento_transferir_estoque`, `equipamento_estornar_transferencia`, `equipamento_ajustar_saldo`, `equipamento_mudar_status`, `equip_entrega_*` (emitir, editar, cancelar, excluir, itens, histórico, hash do conteúdo).
- **Transferências (inventário entre bases):** `transferencia_abrir/aceitar/recusar/cancelar`.
- **Frota:** `frota_pode_veiculo`, `frota_pode_checklist`, triggers `frota_exige_4_fotos`, `frota_valida_retorno`, `frota_lotacao_*`.
- **Utilitários:** `grau_risco_por_cnae(cnae)`, `sem_acento(texto)`, `fn_drps_carimbo_envio` (carimba `data_envio_cliente`), `fn_textos_padrao_snapshot` (versões dos textos padrão), triggers de `updated_at`.
