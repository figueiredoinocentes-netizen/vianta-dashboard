-- Marcação automática de ativo fixo do TVDE (2026-12-18). Idempotente.
-- Correr no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu).
-- Quando uma viatura da Vianta passa a "Vendido" e já esteve "Alugado" (histórico em carros_estados_log),
-- fica marcada como ativo fixo do TVDE: no P&L a venda vai para "Alienação de ativos fixos" (TVDE).
-- Viaturas de investidor (investidor_id ou proprietário que não é a Vianta) ficam de fora.
-- Só atua daqui para a frente (não mexe em viaturas já vendidas); a caixa na ficha continua a permitir corrigir.
-- O histórico de estados só existe desde 14/10/2026: alugueres anteriores não são detetados.
create or replace function public.marcar_ativo_fixo_tvde() returns trigger
language plpgsql as $$
begin
  if new.estado = 'Vendido' and old.estado is distinct from 'Vendido'
     and new.investidor_id is null
     and (coalesce(trim(new.proprietario), '') = '' or upper(trim(new.proprietario)) = 'VIANTA')
     and (old.estado = 'Alugado'
          or exists (select 1 from public.carros_estados_log l where l.carro_id = new.id and l.estado = 'Alugado'))
  then
    new.ativo_fixo_tvde := true;
  end if;
  return new;
end;
$$;

drop trigger if exists carros_ativo_fixo_tvde on public.carros;
create trigger carros_ativo_fixo_tvde
  before update of estado on public.carros
  for each row execute function public.marcar_ativo_fixo_tvde();
