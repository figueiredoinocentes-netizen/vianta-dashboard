-- P&L por área de negócio (2026-11-30): critérios de imputação gravados em configuracoes (chave 'pl_imputacao').
-- Cria a tabela configuracoes se ainda não existir (a migração 20261127100000 da Oferta editável ainda não foi para produção).
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Idempotente.
create table if not exists public.configuracoes (
  id bigserial primary key,
  chave text not null unique,
  valor text,
  updated_at timestamptz not null default now()
);
alter table public.configuracoes enable row level security;
notify pgrst, 'reload schema';
