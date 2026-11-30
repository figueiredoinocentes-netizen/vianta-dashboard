-- Vendas = fonte única do painel de Vendas (2026-11-30).
--  1. Colunas novas: tipo_cliente (TVDE / Investidor / Particular) e motivo_saida.
--  2. Uma oportunidade pode ter vários contratos (ex.: aluguer e depois compra): chave = oportunidade + tipo.
--  3. Importação única da sheet "Base de Dados Aquisição" (aba Base de Dados Drivers Fechados).
--     Regra decidida pelo Francisco: no histórico a sheet ganha; contratos 22, 25 e 26 ficam como estão.
--     Aluguer/slot → TVDE; oferta "Investidor" → Investidor; compras ficam por classificar (null).
--     Tickets a 0 ficam a 0 (valores por apurar).
-- Corrida no SQL Editor do Central Vianta (tuwcllpwvxzmrgrqviqu). Correr UMA vez.

begin;

alter table public.vendas add column if not exists tipo_cliente text;
alter table public.vendas drop constraint if exists vendas_tipo_cliente_check;
alter table public.vendas add constraint vendas_tipo_cliente_check
  check (tipo_cliente is null or tipo_cliente in ('TVDE', 'Investidor', 'Particular'));
alter table public.vendas add column if not exists motivo_saida text;
comment on column public.vendas.tipo_cliente is 'TVDE (motorista), Investidor ou Particular. Null = por classificar.';
comment on column public.vendas.motivo_saida is 'Motivo de saída/perda do cliente (quando data_saida preenchida).';

alter table public.vendas drop constraint if exists vendas_ghl_opportunity_id_key;
create unique index if not exists vendas_oportunidade_tipo_key on public.vendas (ghl_opportunity_id, tipo);

-- Trigger da venda no financeiro: procurar por oportunidade só entre contratos de compra.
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
    select id into vid from public.vendas
     where tipo = 'compra' and ghl_opportunity_id = new.ghl_lead_id limit 1;
  end if;

  if vid is null then
    insert into public.vendas (tipo, carro_id, cliente_nome, ghl_opportunity_id, data_entrada, data_saida,
                               valor_total, registado_por, fonte)
    values ('compra', new.carro_id, coalesce(nullif(new.contraparte, ''), '(sem nome)'), new.ghl_lead_id,
            public.vianta_to_date(new.data), null, new.valor, 'financeiro', null)
    returning id into vid;
  else
    update public.vendas v set
      carro_id           = coalesce(v.carro_id, new.carro_id),
      ghl_opportunity_id = coalesce(v.ghl_opportunity_id, new.ghl_lead_id),
      valor_total        = coalesce(v.valor_total, new.valor)
    where v.id = vid;
  end if;

  new.venda_id := vid;
  return new;
end $$;

-- ── Importação da sheet: contratos que já existiam (a sheet ganha) ──
update public.vendas set tipo = 'slot', data_entrada = '2025-05-15', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-05-20', valor_semanal = 140.0 where id = 45;  -- António Oliveira
update public.vendas set tipo = 'slot', data_entrada = '2025-05-22', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-05-20', valor_semanal = 140.0 where id = 47;  -- Gustavo Lima
update public.vendas set tipo = 'slot', data_entrada = '2025-06-18', data_saida = '2025-07-12', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-05-20', valor_semanal = 140.0 where id = 46;  -- Michael Carlo
update public.vendas set tipo = 'slot', data_entrada = '2025-06-27', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-06-23', valor_semanal = 140.0 where id = 44;  -- Renato Figueiredo
update public.vendas set tipo = 'slot', data_entrada = '2025-08-11', data_saida = '2025-09-11', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-06-23', valor_semanal = 140.0 where id = 43;  -- Vanzeler Espiritosanto
update public.vendas set tipo = 'aluguer', data_entrada = '2025-09-11', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-08-20', valor_semanal = 235.0 where id = 21;  -- Serafim Fernandes
update public.vendas set tipo = 'aluguer', data_entrada = '2025-09-16', data_saida = '2025-12-10', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-08-22', valor_semanal = 250.0 where id = 20;  -- José Pedro Ferreira
update public.vendas set tipo = 'slot', data_entrada = '2025-09-29', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-09-01', valor_semanal = 140.0 where id = 41;  -- Yaneth DE Sousa
update public.vendas set tipo = 'aluguer', data_entrada = '2025-10-23', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-09-02', valor_semanal = 201.43 where id = 40;  -- Diogo Skala
update public.vendas set tipo = 'aluguer', data_entrada = '2025-10-29', data_saida = '2025-11-22', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-09-24', valor_semanal = 325.71 where id = 37;  -- José Mendes
update public.vendas set tipo = 'aluguer', data_entrada = '2025-11-05', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-08-18', valor_semanal = 235.0 where id = 42;  -- Jorge Santos
update public.vendas set tipo = 'aluguer', data_entrada = '2025-11-06', data_saida = '2025-12-06', fonte = 'Facebook', motivo_saida = 'Saiu porque a Bluwalk fez uma campanha em que tirava 100€ no valor do aluguer', tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-09-09', valor_semanal = 250.0 where id = 39;  -- António Vicente Farinha
update public.vendas set tipo = 'slot', data_entrada = '2025-11-12', data_saida = null, fonte = 'Referência', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-09-23', valor_semanal = 140.0 where id = 38;  -- Gean Santos
update public.vendas set tipo = 'aluguer', data_entrada = '2025-11-24', data_saida = '2026-03-12', fonte = 'Facebook', motivo_saida = 'Devido a problemas pessoais vai ter que se desclocar a Espanha e por isso vai entregar o carro', tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-11-17', valor_semanal = 380.0 where id = 36;  -- João Carapinha
update public.vendas set tipo = 'aluguer', data_entrada = '2025-11-29', data_saida = '2026-02-17', fonte = 'Facebook', motivo_saida = 'Não estava a faturar o suficiente e quis entregar o carro.', tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-11-21', valor_semanal = 250.0 where id = 35;  -- Rodolfo Puga
update public.vendas set tipo = 'aluguer', data_entrada = '2025-12-24', data_saida = '2026-01-09', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-11-26', valor_semanal = 235.0 where id = 34;  -- Rodrigo Mattos
update public.vendas set tipo = 'aluguer', data_entrada = '2026-01-02', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-12-17', valor_semanal = 235.0 where id = 18;  -- Fernando Manuel Fernandes Da Silva
update public.vendas set tipo = 'aluguer', data_entrada = '2026-02-05', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-01-28', valor_semanal = 240.0 where id = 16;  -- Zé Nildo Pires
update public.vendas set tipo = 'aluguer', data_entrada = '2026-02-09', data_saida = '2026-03-07', fonte = 'Facebook', motivo_saida = 'Problemas de saúde', tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2025-12-18', valor_semanal = 300.0 where id = 17;  -- José Mendes
update public.vendas set tipo = 'compra', data_entrada = '2026-02-12', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), data_lead = '2025-08-21', valor_total = 15000.0 where id = 32;  -- Jhimy Petit Noel
update public.vendas set tipo = 'aluguer', data_entrada = '2026-02-12', data_saida = null, fonte = 'Referência', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-02-02', valor_semanal = 235.0 where id = 15;  -- Carlos Moura
update public.vendas set tipo = 'aluguer', data_entrada = '2026-02-13', data_saida = null, fonte = 'Contacto Pessoal', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = 235.0 where id = 12;  -- Rui Martins
update public.vendas set tipo = 'slot', data_entrada = '2026-02-16', data_saida = null, fonte = 'Referência', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = 140.0 where id = 33;  -- Claudinho Freire
update public.vendas set tipo = 'compra', data_entrada = '2026-02-27', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), data_lead = '2026-01-25', valor_total = 23000.0 where id = 30;  -- Armando Martins
update public.vendas set tipo = 'aluguer', data_entrada = '2026-03-04', data_saida = '2026-04-06', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-02-14', valor_semanal = 350.0 where id = 13;  -- Lopes Dju Ndeabire
update public.vendas set tipo = 'aluguer', data_entrada = '2026-03-10', data_saida = '2026-03-12', fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-09-03', valor_semanal = 350.0 where id = 11;  -- Mauro Mayado
update public.vendas set tipo = 'aluguer', data_entrada = '2026-03-16', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-02-11', valor_semanal = 235.0 where id = 14;  -- José Rocha
update public.vendas set tipo = 'aluguer', data_entrada = '2026-03-25', data_saida = null, fonte = 'Referência', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = 350.0 where id = 10;  -- Andre
update public.vendas set tipo = 'aluguer', data_entrada = '2026-03-31', data_saida = null, fonte = 'Boca a Boca', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = coalesce(valor_semanal, 0) where id = 6;  -- Paulo Porfirio
update public.vendas set tipo = 'aluguer', data_entrada = '2026-04-08', data_saida = '2026-04-13', fonte = 'Facebook', motivo_saida = 'Não se ajeitou com o carro elétrico. Ficou sem bateria e disse que o carro estava estragado porque gastava muito', tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-03-17', valor_semanal = coalesce(valor_semanal, 0) where id = 8;  -- Ricardo Ngoma Francisco Francisco
update public.vendas set tipo = 'aluguer', data_entrada = '2026-04-16', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-03-17', valor_semanal = coalesce(valor_semanal, 0) where id = 9;  -- Ângela Gonçalves
update public.vendas set tipo = 'aluguer', data_entrada = '2026-04-29', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-03-27', valor_semanal = coalesce(valor_semanal, 0) where id = 7;  -- José Cá Júnior
update public.vendas set tipo = 'aluguer', data_entrada = '2026-04-29', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-04-17', valor_semanal = coalesce(valor_semanal, 0) where id = 4;  -- Abrao Francisco P Macaba
update public.vendas set tipo = 'aluguer', data_entrada = '2026-05-25', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), data_lead = '2026-04-09', valor_semanal = coalesce(valor_semanal, 0) where id = 5;  -- Aladje Muntaga Djalo
update public.vendas set tipo = 'aluguer', data_entrada = '2026-06-08', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = coalesce(valor_semanal, 0) where id = 19;  -- Silvia Gomez
update public.vendas set tipo = 'compra', data_entrada = '2026-06-11', data_saida = null, fonte = 'Referência', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = 14500.0 where id = 29;  -- Tomás
update public.vendas set tipo = 'compra', data_entrada = '2026-06-11', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = 23990.0 where id = 31;  -- Carlos Baltazar
update public.vendas set tipo = 'compra', data_entrada = '2026-06-17', data_saida = null, fonte = 'Form LP Compra Stock', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = 26750.0 where id = 28;  -- Marcos Pires
update public.vendas set tipo = 'compra', data_entrada = '2026-06-22', data_saida = null, fonte = null, motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = 33000.0 where id = 27;  -- Henrique Messias
update public.vendas set tipo = 'aluguer', data_entrada = '2026-07-21', data_saida = null, fonte = null, motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = coalesce(valor_semanal, 0) where id = 2;  -- Sergio Dias
update public.vendas set tipo = 'aluguer', data_entrada = '2026-08-03', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = coalesce(valor_semanal, 0) where id = 1;  -- Noe Mateus
update public.vendas set tipo = 'compra', data_entrada = '2026-09-04', data_saida = null, fonte = null, motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = coalesce(valor_total, 0) where id = 24;  -- Nivaldo Carreta
update public.vendas set tipo = 'aluguer', data_entrada = '2026-10-06', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, 'TVDE'), valor_semanal = coalesce(valor_semanal, 0) where id = 3;  -- Emanuel Coutinho
update public.vendas set tipo = 'compra', data_entrada = '2026-10-30', data_saida = null, fonte = 'Facebook', motivo_saida = null, tipo_cliente = coalesce(tipo_cliente, null), valor_total = coalesce(valor_total, 0) where id = 23;  -- Bruno José

insert into public.vendas (tipo, ghl_opportunity_id, ghl_contact_id, cliente_nome, data_entrada, data_lead, data_saida, valor_total, valor_semanal, fonte, motivo_saida, tipo_cliente, registado_por) values
('aluguer', null, 'k74ImYBlB5TrtYCeDcAT', 'Eugénio Miranda', '2025-09-16', '2025-06-24', null, null, 330.0, 'Facebook', null, 'TVDE', 'import-sheet'),
('aluguer', null, 'V9bvlbDNG9l73dtbwbNR', 'Domingos Pascote Pascote', '2025-12-02', '2025-05-20', null, null, 300.0, 'Facebook', null, 'TVDE', 'import-sheet'),
('aluguer', null, 'fyvYs3M1J96lxTC46wsy', 'Jhimy Petit Noel', '2026-01-12', '2025-08-21', null, null, 235.0, 'Facebook', null, 'TVDE', 'import-sheet'),
('slot', null, 'BfZoI8UYuhmmvU89FG4l', 'Robson Costa', '2026-01-20', '2025-09-27', null, null, 140.0, 'Facebook', null, 'TVDE', 'import-sheet'),
('aluguer', null, null, 'Lucas Silva', '2026-01-27', null, null, null, 235.0, 'Referência', null, 'TVDE', 'import-sheet'),
('slot', null, null, 'Daniel Pereira', '2026-01-21', null, null, null, 120.0, 'Contacto Pessoal', null, 'TVDE', 'import-sheet'),
('compra', null, 'xuIMOIAhMc7Vq1udXtns', 'Carlos Baltazar', '2026-02-17', '2025-11-23', '2026-05-15', 23990.0, null, 'Facebook', 'Foi para a frota de um amigo que não lhe deve estar a cobrar nada', null, 'import-sheet'),
('compra', null, null, 'Diogo Beja', '2026-02-16', '2026-01-15', null, 15434.0, null, 'Referência', null, 'Investidor', 'import-sheet'),
('compra', null, null, 'Andreia', '2026-02-17', null, null, 26500.0, null, 'Referência', null, null, 'import-sheet'),
('slot', null, null, 'Igor Capela', '2026-03-05', null, null, null, 140.0, 'Referência', null, 'TVDE', 'import-sheet'),
('aluguer', 'YxBpdTBSBThe5MX9A4UE', 'HFOZ6Sdex6thLMkUXtFp', 'Tiago Marques', '2026-08-03', null, null, null, 0.0, 'Form LP Compra Stock', null, 'TVDE', 'import-sheet'),
('compra', 'nrg4zQxM9VeiVPq9Wbw0', 'ne9nqopoohtfVPjrjZqI', 'Julio Azevedo', '2026-11-06', null, null, 0.0, null, 'Facebook', null, null, 'import-sheet'),
('slot', '57lreMDIF10iZDfSoQSf', 'fvYBMPmvED2Cms0Z75wT', 'Mário Antunes', '2026-11-11', null, null, null, 0.0, null, null, 'TVDE', 'import-sheet'),
('aluguer', '27dZJySvar29cB0aItGB', 'ZqdtZwS6SHiWrpVcfS5p', 'Custasousa Sousa', '2026-11-16', null, null, null, 0.0, 'Facebook', null, 'TVDE', 'import-sheet');

-- Na compra, data_saida = cliente saiu (churn), não a data da venda. Limpar as que foram postas iguais à venda.
update public.vendas set data_saida = null where tipo = 'compra' and data_saida = data_entrada;
comment on column public.vendas.data_saida is 'Fim do contrato / saída do cliente (conta como churn). Null = ativo.';

commit;

-- Verificar
select tipo, tipo_cliente, count(*) from public.vendas group by 1, 2 order by 1, 2;
