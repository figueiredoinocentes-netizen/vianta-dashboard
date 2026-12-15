-- Fecho do registo do Slot pela comercial (2026-12-15). Idempotente.
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu).
alter table public.vendas add column if not exists notas_comerciais text;
alter table public.vendas add column if not exists registo_fechado_em timestamptz;
comment on column public.vendas.notas_comerciais is 'Notas da comercial: exceções de negociação, condições especiais.';
comment on column public.vendas.registo_fechado_em is 'Quando a comercial fechou o registo (campos bloqueados até Editar).';
