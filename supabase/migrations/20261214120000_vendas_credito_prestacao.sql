-- Fecho da venda (2026-12-14): se a venda é com crédito, prestação final e prazo.
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.
alter table public.vendas add column if not exists com_credito boolean;
alter table public.vendas add column if not exists prestacao_mensal numeric(10,2);
alter table public.vendas add column if not exists prazo_credito_meses integer;
comment on column public.vendas.com_credito is 'Venda com crédito (financiamento). Preenchido no fecho da venda.';
comment on column public.vendas.prestacao_mensal is 'Prestação mensal final do crédito (€). Só vendas com crédito.';
comment on column public.vendas.prazo_credito_meses is 'Prazo do crédito em meses. Só vendas com crédito.';
