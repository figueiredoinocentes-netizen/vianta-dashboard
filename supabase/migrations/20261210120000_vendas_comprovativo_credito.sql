-- Fecho da venda pela comercial (2026-12-10).
-- Comprovativo de emissão do crédito pelo intermediário, guardado no bucket privado `faturas`.
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.
alter table public.vendas add column if not exists comprovativo_credito text;
alter table public.vendas add column if not exists comprovativo_credito_nome text;
comment on column public.vendas.comprovativo_credito is
  'Caminho do comprovativo de emissão do crédito (intermediário) no bucket privado faturas. Preenchido no fecho da venda.';
