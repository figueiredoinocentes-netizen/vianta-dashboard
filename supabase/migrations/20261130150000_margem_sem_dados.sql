-- Margem só aparece com os dados completos (2026-11-30, pedido do Francisco):
--   · viatura de venda sem preço de compra (sem fatura 'Compra' e sem preco_compra) → margem null;
--   · viatura de investidor sem % de comissão → margem null (já era assim).
-- Aplica-se à margem do carro (carros.margem_bruta) e à margem por contrato (vista vendas_margem).
-- Corrida no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.

create or replace function public.vianta_margem_bruta(c public.carros) returns numeric
language plpgsql stable as $$
declare
  n_compra int; n_venda int; compra_fat numeric; custos numeric; receitas numeric;
  compra numeric; venda numeric := 0; resultado numeric; pct numeric;
begin
  select count(*) filter (where tipo = 'Compra'),
         count(*) filter (where tipo = 'Venda'),
         coalesce(sum(abs(coalesce(valor_sem_iva, valor))) filter (where tipo = 'Compra'), 0),
         coalesce(sum(-coalesce(valor_sem_iva, valor)) filter (where valor < 0 and tipo is distinct from 'Compra'), 0),
         coalesce(sum(coalesce(valor_sem_iva, valor)) filter (where valor > 0), 0)
    into n_compra, n_venda, compra_fat, custos, receitas
    from public.financeiro where carro_id = c.id;

  compra := case when n_compra > 0 then compra_fat else public.vianta_to_num(c.preco_compra) end;

  if c.tipo_gestao = 'Venda' then
    -- Sem preço de compra não há margem.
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
  pct := c.pct_investidor;
  if pct is null or pct < 0 or pct > 100 then return null; end if;
  return round(resultado - round(resultado * pct) / 100, 2);
end $$;

update public.carros c set margem_bruta = public.vianta_margem_bruta(c);

-- Vista por contrato: mesma regra. Colunas novas no fim (create or replace view só acrescenta no fim).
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
         c.investidor_id, c.proprietario, c.pct_investidor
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
         when r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100 then null
         else round(r.resultado - round(r.resultado * r.pct_investidor) / 100, 2)
       end as margem_bruta,
       case
         when r.tipo = 'compra' and r.carro_id is not null and coalesce(r.compra, 0) <= 0 then 'falta preço de compra'
         when r.tipo <> 'slot' and r.carro_id is not null
           and not (r.investidor_id is null and coalesce(r.proprietario, '') in ('', 'VIANTA'))
           and (r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100) then 'falta % do investidor'
       end as margem_falta
  from res r;

comment on view public.vendas_margem is
  'Receita s/ IVA, custos atribuídos e margem bruta (parte da Vianta) por contrato. '
  'margem_bruta null quando falta o preço de compra ou a % do investidor (motivo em margem_falta).';

-- As vendas ligadas a contratos antigos do GHL: o dashboard mostra a lead pelo financeiro.ghl_lead_id.
update public.financeiro f set ghl_lead_id = v.ghl_opportunity_id
  from public.vendas v
 where f.venda_id = v.id and f.tipo = 'Venda' and f.ghl_lead_id is null and v.ghl_opportunity_id is not null;
