-- Contratos e proveitos por cliente (2026-11-30).
-- Modelo: carros (ativo) → vendas (contrato: compra / aluguer / slot, com cliente GHL) → financeiro (movimentos).
--   · Cada receita do financeiro liga-se ao seu contrato (financeiro.venda_id).
--   · Cada custo liga-se ao carro (carro_id) e é atribuído ao contrato pela regra abaixo.
--   · Margem do contrato = receitas − custos atribuídos − parte do investidor.
--   · LTV do cliente = soma das margens dos contratos do mesmo ghl_contact_id.
-- A margem do carro (carros.margem_bruta) não muda: continua a ser a margem de toda a vida do carro.
-- Corrida no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.

-- financeiro.data é text (formato AAAA-MM-DD). Conversão segura para date.
create or replace function public.vianta_to_date(t text) returns date
language sql immutable as $$
  select case when t ~ '^\d{4}-\d{2}-\d{2}' then left(t, 10)::date end
$$;

-- ─────────────────────────────────────────────────────────────
-- 1. vendas = contratos
-- ─────────────────────────────────────────────────────────────
-- ghl_opportunity_id = coluna "ID" da aba RAW_LEADS (confirmado 2026-11-30: é o ID da oportunidade).
-- ghl_contact_id = cliente. A RAW_LEADS ainda não traz o ID do contacto, por isso pode ficar vazio
-- até a sheet o trazer; deixa de ser obrigatório.
alter table public.vendas alter column ghl_contact_id drop not null;

comment on table public.vendas is
  'Contratos (compra / aluguer / slot). Cliente = ghl_contact_id; lead/anúncio = ghl_opportunity_id (coluna ID da RAW_LEADS). '
  'Receitas no financeiro com venda_id; margem por contrato na vista vendas_margem.';
comment on column public.vendas.data_entrada is 'Início do contrato. Na compra é a data da venda.';
comment on column public.vendas.data_saida is 'Fim do contrato. Na compra é igual à data da venda. Null = em curso.';

-- ─────────────────────────────────────────────────────────────
-- 2. financeiro.venda_id — liga cada receita ao contrato
-- ─────────────────────────────────────────────────────────────
alter table public.financeiro
  add column if not exists venda_id integer references public.vendas(id) on delete set null;
create index if not exists financeiro_venda_idx on public.financeiro (venda_id);

comment on column public.financeiro.venda_id is
  'Contrato a que este movimento pertence. Obrigatório nas receitas (Venda, Receita_Aluguer, Receita_Slot). '
  'Num custo é opcional: se preenchido, o custo vai para esse contrato em vez da regra por datas.';
comment on column public.financeiro.ghl_lead_id is
  'OBSOLETA: o ID da oportunidade passa a viver no contrato (vendas.ghl_opportunity_id). Mantida para histórico.';

-- ─────────────────────────────────────────────────────────────
-- 3. Ao registar uma venda de viatura, criar/ligar o contrato de compra
-- ─────────────────────────────────────────────────────────────
-- O dashboard grava a venda no financeiro (tipo 'Venda', carro_id, contraparte, ghl_lead_id).
-- Este trigger encontra o contrato de compra desse carro (ou da mesma oportunidade) e liga-o;
-- se não houver, cria-o. Assim o frontend não precisa de escrever na tabela vendas.
create or replace function public.trg_financeiro_venda_contrato() returns trigger
language plpgsql as $$
declare
  vid integer;
begin
  if new.tipo <> 'Venda' or new.venda_id is not null or new.carro_id is null then
    return new;
  end if;

  select id into vid from public.vendas
   where tipo = 'compra' and carro_id = new.carro_id
   order by id desc limit 1;

  if vid is null and new.ghl_lead_id is not null then
    select id into vid from public.vendas where ghl_opportunity_id = new.ghl_lead_id limit 1;
  end if;

  if vid is null then
    insert into public.vendas (tipo, carro_id, cliente_nome, ghl_opportunity_id, data_entrada, data_saida,
                               valor_total, registado_por, fonte)
    values ('compra', new.carro_id, coalesce(nullif(new.contraparte, ''), '(sem nome)'), new.ghl_lead_id,
            public.vianta_to_date(new.data), public.vianta_to_date(new.data), new.valor, 'financeiro', null)
    returning id into vid;
  else
    -- Completa o contrato existente sem apagar o que já lá estava.
    update public.vendas v set
      carro_id           = coalesce(v.carro_id, new.carro_id),
      ghl_opportunity_id = coalesce(v.ghl_opportunity_id, new.ghl_lead_id),
      data_saida         = coalesce(v.data_saida, public.vianta_to_date(new.data)),
      valor_total        = coalesce(v.valor_total, new.valor)
    where v.id = vid;
  end if;

  new.venda_id := vid;
  return new;
end $$;

drop trigger if exists financeiro_venda_contrato on public.financeiro;
create trigger financeiro_venda_contrato
  before insert or update of tipo, carro_id, ghl_lead_id, venda_id on public.financeiro
  for each row execute function public.trg_financeiro_venda_contrato();

-- ─────────────────────────────────────────────────────────────
-- 4. Margem por contrato
-- ─────────────────────────────────────────────────────────────
-- Regra dos custos do carro (decidida 2026-11-30, opção 1):
--   a) custo com venda_id → esse contrato;
--   b) senão, custo com data dentro de um aluguer desse carro → esse aluguer;
--   c) os restantes custos do carro (compra, preparação, entre contratos) → a compra (venda) do carro;
--      enquanto o carro não for vendido ficam "em stock" e não entram em contrato nenhum.
-- A compra da viatura (fatura tipo 'Compra', ou preco_compra sem fatura) conta sempre na venda.
-- Investidor: a parte do investidor (carros.pct_investidor) sai da margem da venda E do aluguer.
-- Slot: não há carro da Vianta; só contam custos com venda_id.
create or replace function public.vianta_contrato_custos(v public.vendas) returns numeric
language sql stable as $$
  select coalesce(sum(-coalesce(f.valor_sem_iva, f.valor)), 0)
    from public.financeiro f
   where f.valor < 0
     and f.tipo is distinct from 'Compra'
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

create or replace function public.vianta_contrato_compra_viatura(v public.vendas) returns numeric
language plpgsql stable as $$
declare n int; fat numeric; pc text;
begin
  if v.tipo <> 'compra' or v.carro_id is null then return 0; end if;
  select count(*), coalesce(sum(abs(coalesce(valor_sem_iva, valor))), 0)
    into n, fat from public.financeiro where carro_id = v.carro_id and tipo = 'Compra';
  if n > 0 then return fat; end if;
  select preco_compra into pc from public.carros where id = v.carro_id;
  return coalesce(public.vianta_to_num(pc), 0);
end $$;

create or replace view public.vendas_margem as
with base as (
  select v.*,
         (select coalesce(sum(coalesce(f.valor_sem_iva, f.valor)), 0)
            from public.financeiro f where f.venda_id = v.id and f.valor > 0) as receita_sem_iva,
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
         when r.tipo = 'slot' or r.carro_id is null
           or (r.investidor_id is null and coalesce(r.proprietario, '') in ('', 'VIANTA'))
           then round(r.resultado, 2)
         when r.pct_investidor is null or r.pct_investidor < 0 or r.pct_investidor > 100 then null
         else round(r.resultado - round(r.resultado * r.pct_investidor) / 100, 2)
       end as margem_bruta
  from res r;

comment on view public.vendas_margem is
  'Receita s/ IVA, custos atribuídos e margem bruta (parte da Vianta) por contrato. margem_bruta null = % do investidor por definir.';

-- ─────────────────────────────────────────────────────────────
-- 5. Backfill: ligar as vendas já registadas no financeiro ao seu contrato
-- ─────────────────────────────────────────────────────────────
-- Dispara o trigger (update de venda_id para null em linhas que ainda não têm contrato).
update public.financeiro set venda_id = null where tipo = 'Venda' and venda_id is null and carro_id is not null;

-- Verificação (deve devolver 0 linhas):
--   select id, data, descricao from financeiro where tipo = 'Venda' and carro_id is not null and venda_id is null;
-- Ver o resultado:
--   select * from vendas_margem where tipo = 'compra' order by data_entrada desc;
