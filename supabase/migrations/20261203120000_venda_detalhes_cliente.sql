-- Detalhes da venda e dados do cliente (2026-12-03).
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.
--
-- 1. vendas (contrato de compra): valor faturado (pode ser só o financiado), entrada inicial / outro valor,
--    % da comissão do financiamento e o cliente (clientes.id).
-- 2. clientes: NIF, morada, CC, data de nascimento, contacto GHL e pasta de financiamento, mais o pedido
--    de leitura da pasta pelo Hermes (estado + proposta para o utilizador confirmar).
-- 3. Comissão do financiamento = movimento no financeiro (tipo 'Receita', categoria 'Comissão de financiamento'),
--    ligado ao carro e ao contrato. É receita da Vianta: entra na margem do carro e do contrato,
--    mas NÃO na base da comissão do investidor (venda − compra − despesas, s/ IVA).

-- ─────────────────────────────────────────────────────────────
-- 1. vendas
-- ─────────────────────────────────────────────────────────────
alter table public.vendas add column if not exists cliente_id integer references public.clientes(id) on delete set null;
alter table public.vendas add column if not exists valor_faturado numeric(10,2);
alter table public.vendas add column if not exists entrada_inicial numeric(10,2);
alter table public.vendas add column if not exists entrada_descricao text;
alter table public.vendas add column if not exists comissao_financiamento_pct numeric(5,2);

comment on column public.vendas.valor_faturado is
  'Valor da fatura de venda c/ IVA. Pode ser só o valor financiado, diferente do valor real (valor_total).';
comment on column public.vendas.entrada_inicial is
  'Entrada inicial / outro valor pago pelo cliente (c/ IVA). Só registo: não muda o valor da venda.';
comment on column public.vendas.comissao_financiamento_pct is
  '% da comissão do financiamento sobre o valor faturado c/ IVA. O valor fica no financeiro (categoria Comissão de financiamento).';

-- ─────────────────────────────────────────────────────────────
-- 2. clientes
-- ─────────────────────────────────────────────────────────────
alter table public.clientes add column if not exists nif text;
alter table public.clientes add column if not exists morada text;
alter table public.clientes add column if not exists cc_numero text;
alter table public.clientes add column if not exists data_nascimento date;
alter table public.clientes add column if not exists ghl_contact_id text;
alter table public.clientes add column if not exists pasta_financiamento text;
alter table public.clientes add column if not exists extracao_estado text;
alter table public.clientes add column if not exists extracao_pedida_em timestamptz;
alter table public.clientes add column if not exists extracao_concluida_em timestamptz;
alter table public.clientes add column if not exists extracao_resultado jsonb;
alter table public.clientes add column if not exists extracao_erro text;

do $$ begin
  alter table public.clientes add constraint clientes_extracao_estado_chk
    check (extracao_estado is null or extracao_estado in ('pedido', 'em_curso', 'concluido', 'erro'));
exception when duplicate_object then null; end $$;

create index if not exists clientes_extracao_pedido_idx on public.clientes (extracao_estado) where extracao_estado = 'pedido';

comment on column public.clientes.pasta_financiamento is
  'Pasta do cliente em AQUISIÇÃO/Vendas/Pedidos Financiamento (link ou ID do Drive). Vazio = o Hermes procura pelo nome.';
comment on column public.clientes.extracao_estado is
  'Leitura da pasta de financiamento pelo Hermes: pedido → em_curso → concluido | erro.';
comment on column public.clientes.extracao_resultado is
  'Proposta do Hermes: {"nif","morada","cc_numero","data_nascimento","email","telefone","nome","pasta_financiamento","fontes":{campo: ficheiro}}. '
  'O utilizador confirma no dashboard antes de passar para as colunas. A pasta de financiamento prevalece sobre o CRM.';

-- ─────────────────────────────────────────────────────────────
-- 3. Margem do carro: comissão do financiamento fora da base do investidor
-- ─────────────────────────────────────────────────────────────
create or replace function public.vianta_margem_bruta(c public.carros) returns numeric
language plpgsql stable as $$
declare
  n_compra int; n_venda int; n_comissao int; compra_fat numeric; custos numeric; receitas numeric;
  comissao numeric; com_fin numeric; compra numeric; venda numeric := 0; resultado numeric; pct numeric;
begin
  select count(*) filter (where tipo = 'Compra'),
         count(*) filter (where tipo = 'Venda'),
         count(*) filter (where categoria = 'Comissão a investidores'),
         coalesce(sum(abs(coalesce(valor_sem_iva, valor))) filter (where tipo = 'Compra'), 0),
         coalesce(sum(-coalesce(valor_sem_iva, valor)) filter (
           where valor < 0 and tipo is distinct from 'Compra'
             and categoria is distinct from 'Comissão a investidores'), 0),
         coalesce(sum(coalesce(valor_sem_iva, valor)) filter (
           where valor > 0 and categoria is distinct from 'Comissão de financiamento'), 0),
         coalesce(sum(-coalesce(valor_sem_iva, valor)) filter (where categoria = 'Comissão a investidores'), 0),
         coalesce(sum(coalesce(valor_sem_iva, valor)) filter (
           where valor > 0 and categoria = 'Comissão de financiamento'), 0)
    into n_compra, n_venda, n_comissao, compra_fat, custos, receitas, comissao, com_fin
    from public.financeiro where carro_id = c.id;

  compra := case when n_compra > 0 then compra_fat else public.vianta_to_num(c.preco_compra) end;

  if c.tipo_gestao = 'Venda' then
    if coalesce(compra, 0) <= 0 then return null; end if;
    if n_venda > 0 then
      resultado := receitas - compra - custos;
    else
      if c.iva_venda in (0, 23) then
        venda := round(public.vianta_to_num(c.preco_venda) / (1 + c.iva_venda / 100.0), 2);
      else
        venda := public.vianta_to_num(c.preco_venda);
      end if;
      resultado := (case when venda <> 0 then greatest(venda, receitas) else receitas end) - compra - custos;
    end if;
  else
    resultado := receitas - custos;
  end if;

  -- resultado = base da comissão do investidor (sem a comissão do financiamento, que é só da Vianta).
  if c.investidor_id is null and coalesce(c.proprietario, '') in ('', 'VIANTA') then
    return round(resultado + com_fin, 2);
  end if;
  if n_comissao > 0 then return round(resultado - comissao + com_fin, 2); end if;
  if c.tipo_gestao = 'Venda' and c.comissao_investidor_venda is not null then
    return round(resultado - c.comissao_investidor_venda + com_fin, 2);
  end if;
  pct := c.pct_investidor;
  if pct is null or pct < 0 or pct > 100 then return null; end if;
  return round(resultado - round(resultado * pct) / 100 + com_fin, 2);
end $$;

update public.carros c set margem_bruta = public.vianta_margem_bruta(c);

-- Margem por contrato: igual à versão 20261201150000, com a comissão do financiamento fora da base da %.
create or replace view public.vendas_margem as
with base as (
  select v.*,
         (select coalesce(sum(coalesce(f.valor_sem_iva, f.valor)), 0)
            from public.financeiro f where f.venda_id = v.id and f.valor > 0) as receita_sem_iva,
         (select coalesce(sum(coalesce(f.valor_sem_iva, f.valor)), 0)
            from public.financeiro f where f.venda_id = v.id and f.valor > 0
             and f.categoria = 'Comissão de financiamento') as comissao_fin,
         public.vianta_contrato_compra_viatura(v) as compra,
         public.vianta_contrato_custos(v) + public.vianta_contrato_compra_viatura(v) as custos
    from public.vendas v
), res as (
  select b.*, b.receita_sem_iva - b.comissao_fin - b.custos as resultado,
         c.investidor_id, c.proprietario, c.pct_investidor,
         case when b.tipo = 'compra' then c.comissao_investidor_venda end as comissao_fixa,
         case when b.tipo = 'compra' and b.carro_id is not null then
           (select sum(-coalesce(f.valor_sem_iva, f.valor)) from public.financeiro f
             where f.carro_id = b.carro_id and f.categoria = 'Comissão a investidores')
         end as comissao_registada
    from base b left join public.carros c on c.id = b.carro_id
)
select r.id, r.tipo, r.carro_id, r.motorista_id, r.ghl_contact_id, r.ghl_opportunity_id, r.cliente_nome,
       r.data_entrada, r.data_saida, r.valor_total, r.valor_semanal,
       case when exists (select 1 from public.financeiro f
                          where f.venda_id = r.id and f.valor > 0 and f.estado_validacao = 'provisorio')
            then 'provisorio' else 'validado' end as estado,
       round(r.receita_sem_iva, 2) as receita_sem_iva,
       round(r.custos, 2)          as custos,
       case
         when r.tipo = 'compra' and r.carro_id is not null and coalesce(r.compra, 0) <= 0 then null
         when r.tipo = 'slot' or r.carro_id is null
           or (r.investidor_id is null and coalesce(r.proprietario, '') in ('', 'VIANTA'))
           then round(r.resultado + r.comissao_fin, 2)
         when r.comissao_registada is not null then round(r.resultado - r.comissao_registada + r.comissao_fin, 2)
         when r.comissao_fixa is not null then round(r.resultado - r.comissao_fixa + r.comissao_fin, 2)
         when r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100 then null
         else round(r.resultado - round(r.resultado * r.pct_investidor) / 100 + r.comissao_fin, 2)
       end as margem_bruta,
       case
         when r.tipo = 'compra' and r.carro_id is not null and coalesce(r.compra, 0) <= 0 then 'falta preço de compra'
         when r.tipo <> 'slot' and r.carro_id is not null
           and not (r.investidor_id is null and coalesce(r.proprietario, '') in ('', 'VIANTA'))
           and r.comissao_registada is null and r.comissao_fixa is null
           and (r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100) then 'falta % do investidor'
       end as margem_falta
  from res r;

comment on view public.vendas_margem is
  'Receita s/ IVA, custos atribuídos e margem bruta (parte da Vianta) por contrato. '
  'Comissão do investidor na venda: registada no Financeiro, senão valor fixo da ficha, senão % de (venda − compra − custos), '
  'sem a comissão do financiamento, que fica toda para a Vianta. '
  'margem_bruta null quando falta o preço de compra ou a comissão do investidor (motivo em margem_falta).';

-- ─────────────────────────────────────────────────────────────
-- 4. financeiro.tipo: aceitar 'Receita' (comissão do financiamento e outras receitas avulsas)
-- ─────────────────────────────────────────────────────────────
alter table public.financeiro drop constraint if exists financeiro_tipo_check;
alter table public.financeiro add constraint financeiro_tipo_check
  check (tipo in ('Compra', 'Venda', 'Receita_Aluguer', 'Receita_Slot', 'Despesa', 'Custo', 'Repasse', 'Caucao', 'Receita'));
