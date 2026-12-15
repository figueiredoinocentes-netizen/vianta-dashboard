-- Liga automaticamente cada contrato novo e cada motorista novo (Frota360) à pessoa em `clientes`.

-- Contrato novo: pessoa pelo contacto do CRM; se não existir, cria-a. Motorista = ficha Frota360 dessa pessoa.
create or replace function public.vendas_ligar_pessoa() returns trigger language plpgsql as $$
begin
  if new.cliente_id is null then
    if new.ghl_contact_id is not null then
      select id into new.cliente_id from public.clientes where ghl_contact_id = new.ghl_contact_id limit 1;
    end if;
    if new.cliente_id is null then
      insert into public.clientes (nome, ghl_contact_id)
      values (coalesce(nullif(trim(new.cliente_nome), ''), '(sem nome)'), new.ghl_contact_id)
      returning id into new.cliente_id;
    end if;
  end if;
  if new.motorista_id is null then
    select id into new.motorista_id from public.motoristas where cliente_id = new.cliente_id order by id limit 1;
  end if;
  return new;
end $$;

drop trigger if exists vendas_ligar_pessoa on public.vendas;
create trigger vendas_ligar_pessoa before insert on public.vendas
  for each row execute function public.vendas_ligar_pessoa();

-- Motorista novo (ou sem pessoa): liga pelo email; se não houver, cria a pessoa.
create or replace function public.motoristas_ligar_pessoa() returns trigger language plpgsql as $$
begin
  if new.cliente_id is null then
    if nullif(trim(new.email), '') is not null then
      select id into new.cliente_id from public.clientes
        where lower(trim(email)) = lower(trim(new.email)) order by id limit 1;
    end if;
    if new.cliente_id is null then
      insert into public.clientes (nome, email, telefone)
      values (new.nome, nullif(trim(new.email), ''), new.telefone)
      returning id into new.cliente_id;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists motoristas_ligar_pessoa on public.motoristas;
create trigger motoristas_ligar_pessoa before insert or update on public.motoristas
  for each row execute function public.motoristas_ligar_pessoa();

-- Quando um motorista fica ligado a uma pessoa, os contratos dela sem motorista passam a apontar para ele.
create or replace function public.motoristas_ligar_contratos() returns trigger language plpgsql as $$
begin
  if new.cliente_id is not null then
    update public.vendas set motorista_id = new.id where cliente_id = new.cliente_id and motorista_id is null;
  end if;
  return null;
end $$;

drop trigger if exists motoristas_ligar_contratos on public.motoristas;
create trigger motoristas_ligar_contratos after insert or update of cliente_id on public.motoristas
  for each row execute function public.motoristas_ligar_contratos();
