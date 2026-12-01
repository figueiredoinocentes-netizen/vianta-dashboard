-- Comissão do investidor registada no Financeiro (2026-12-01, pedido do Francisco).
-- A função `comissoes-investidores-sync` cria um movimento de custo com a natureza
-- "Comissão a investidores" por cada viatura de investidor vendida (provisório, corrigido no pagamento).
-- Esse movimento NÃO é custo da viatura: é a parte do investidor na margem. Por isso:
--   · fica de fora dos custos na margem da viatura e na margem por contrato;
--   · quando existe, a parte do investidor é o valor registado (e não a % da ficha).
-- Igual a resumoCarro (src/lib/operacoes/custos.ts). Corrida no SQL Editor do Central Vianta
-- (tuwcllpwvxzmrgrqviqu). Idempotente. Correr ANTES de ligar a função (deploy no master).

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
  -- Comissão registada no Financeiro: vale o valor registado.
  if n_comissao > 0 then return round(resultado - comissao, 2); end if;
  pct := c.pct_investidor;
  if pct is null or pct < 0 or pct > 100 then return null; end if;
  return round(resultado - round(resultado * pct) / 100, 2);
end $$;

-- Custos atribuídos a um contrato: sem a comissão do investidor (já sai pela % na vista vendas_margem).
create or replace function public.vianta_contrato_custos(v public.vendas) returns numeric
language sql stable as $$
  select coalesce(sum(-coalesce(f.valor_sem_iva, f.valor)), 0)
    from public.financeiro f
   where f.valor < 0
     and f.tipo is distinct from 'Compra'
     and f.categoria is distinct from 'Comissão a investidores'
     and (
       f.venda_id = v.id
       or (
         f.venda_id is null and v.carro_id is not null and f.carro_id = v.carro_id
         and (
           -- b) aluguer: custos dentro do período
           (v.tipo = 'aluguer'
             and public.vianta_to_date(f.data) >= v.data_entrada
             and public.vianta_to_date(f.data) <= coalesce(v.data_saida, current_date))
           or
           -- c) compra: custos que não caem em nenhum aluguer desse carro
           (v.tipo = 'compra'
             and not exists (
               select 1 from public.vendas a
                where a.tipo = 'aluguer' and a.carro_id = f.carro_id
                  and public.vianta_to_date(f.data) >= a.data_entrada
                  and public.vianta_to_date(f.data) <= coalesce(a.data_saida, current_date)))
         )
       )
     )
$$;

update public.carros c set margem_bruta = public.vianta_margem_bruta(c);
