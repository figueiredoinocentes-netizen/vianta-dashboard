-- Comissão do investidor na venda: % da margem OU valor fixo (2026-12-01, pedido do Francisco).
-- carros.comissao_investidor_venda = valor fixo (€ s/ IVA) que o investidor recebe na venda.
-- Quando preenchido vale em vez da % (pct_investidor) na margem da venda. O aluguer continua por %.
-- Ordem de prioridade na margem da venda (igual a resumoCarro, src/lib/operacoes/custos.ts):
--   1) comissão registada no Financeiro (natureza "Comissão a investidores");
--   2) valor fixo da ficha;
--   3) % da ficha.
-- Corrida no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.
-- Correr ANTES do deploy no master (a ficha e a função de comissões já leem a coluna nova).

alter table public.carros
  add column if not exists comissao_investidor_venda numeric;

alter table public.carros drop constraint if exists carros_comissao_investidor_venda_check;
alter table public.carros
  add constraint carros_comissao_investidor_venda_check
  check (comissao_investidor_venda is null or comissao_investidor_venda >= 0);

comment on column public.carros.comissao_investidor_venda is
  'Comissão do investidor na venda em valor fixo (€ s/ IVA). Preenchido = vale em vez de pct_investidor na venda.';

create or replace function public.vianta_margem_bruta(c public.carros) returns numeric
language plpgsql stable as $$
declare
  n_compra int; n_venda int; n_comissao int; compra_fat numeric; custos numeric; receitas numeric;
  comissao numeric; compra numeric; venda numeric := 0; resultado numeric; pct numeric;
begin
  select count(*) filter (where tipo = 'Compra'),
         count(*) filter (where tipo = 'Venda'),
         count(*) filter (where categoria = 'Comissão a investidores'),
         coalesce(sum(abs(coalesce(valor_sem_iva, valor))) filter (where tipo = 'Compra'), 0),
         coalesce(sum(-coalesce(valor_sem_iva, valor)) filter (
           where valor < 0 and tipo is distinct from 'Compra'
             and categoria is distinct from 'Comissão a investidores'), 0),
         coalesce(sum(coalesce(valor_sem_iva, valor)) filter (where valor > 0), 0),
         coalesce(sum(-coalesce(valor_sem_iva, valor)) filter (where categoria = 'Comissão a investidores'), 0)
    into n_compra, n_venda, n_comissao, compra_fat, custos, receitas, comissao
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

  if c.investidor_id is null and coalesce(c.proprietario, '') in ('', 'VIANTA') then
    return round(resultado, 2);
  end if;
  if n_comissao > 0 then return round(resultado - comissao, 2); end if;
  if c.tipo_gestao = 'Venda' and c.comissao_investidor_venda is not null then
    return round(resultado - c.comissao_investidor_venda, 2);
  end if;
  pct := c.pct_investidor;
  if pct is null or pct < 0 or pct > 100 then return null; end if;
  return round(resultado - round(resultado * pct) / 100, 2);
end $$;

update public.carros c set margem_bruta = public.vianta_margem_bruta(c);

-- Margem por contrato: na venda (tipo 'compra') usa a comissão registada, depois o valor fixo, depois a %.
-- Mesmas colunas e ordem da versão anterior (20261130150000_margem_sem_dados.sql).
create or replace view public.vendas_margem as
with base as (
  select v.*,
         (select coalesce(sum(coalesce(f.valor_sem_iva, f.valor)), 0)
            from public.financeiro f where f.venda_id = v.id and f.valor > 0) as receita_sem_iva,
         public.vianta_contrato_compra_viatura(v) as compra,
         public.vianta_contrato_custos(v) + public.vianta_contrato_compra_viatura(v) as custos
    from public.vendas v
), res as (
  select b.*, b.receita_sem_iva - b.custos as resultado,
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
           then round(r.resultado, 2)
         when r.comissao_registada is not null then round(r.resultado - r.comissao_registada, 2)
         when r.comissao_fixa is not null then round(r.resultado - r.comissao_fixa, 2)
         when r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100 then null
         else round(r.resultado - round(r.resultado * r.pct_investidor) / 100, 2)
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
  'Comissão do investidor na venda: registada no Financeiro, senão valor fixo da ficha, senão %. '
  'margem_bruta null quando falta o preço de compra ou a comissão do investidor (motivo em margem_falta).';
