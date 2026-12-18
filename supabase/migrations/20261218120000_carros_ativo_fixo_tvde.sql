-- Viaturas que foram ativo fixo do TVDE (estiveram em aluguer e depois foram vendidas) (2026-12-18). Idempotente.
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu).
-- No P&L, a venda destas viaturas não é receita do Stand: entra na linha "Alienação de ativos fixos" do TVDE
-- (venda s/ IVA − custo de compra + amortização acumulada: 5 anos, por duodécimos da aquisição à venda).
alter table public.carros add column if not exists ativo_fixo_tvde boolean not null default false;
comment on column public.carros.ativo_fixo_tvde is 'Ativo fixo do TVDE: a venda conta como alienação de ativo (mais/menos-valia) no TVDE, não como venda do Stand.';
