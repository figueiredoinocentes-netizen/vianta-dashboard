// PROTÓTIPO — gestor de Turismo sem base de dados.
// Responde no browser a todos os pedidos que o gestor faz à função supabase-transfers, com dados
// fictícios e o mesmo contrato da função real (repo interface-tranfers). Nada sai do browser.
// As alterações ficam só neste separador (sessionStorage). Para ligar aos dados reais é preciso
// primeiro uma função com login: a atual não pede autenticação.
(function () {
  const CHAVE = 'vianta.prototipo.turismo';
  const dia = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  function iniciais() {
    const s = (id, partner_id, name, d, time, extra) => ({
      id: 'demo-' + id, partner_id, name, date: dia(d), time, hotel: '', dir: 'h2a', adults: '2', children: '0', luggage: '2',
      child_seat: false, child_ages: '', payment: 'hotel', flight: '', arrival: '', notes: '', status: 'pendente', driver: '',
      vehicle: '', car_type: 'sedan', phone: '+351 900 000 000', price: '25', driver_payout: '20', origin: '', destination: '',
      service_type: 'transfer', tour_arrival: '', dropoff: '', created_via: 'partner_portal', created_at: new Date().toISOString(), ...extra,
    });
    const f = (driver, vehicle, status) => ({ driver, vehicle, status });
    return {
      transfers: [
        s(1, '1', 'Cliente Exemplo A', 1, '09:30', { flight: 'XX100' }),
        s(2, '2', 'Cliente Exemplo B', 1, '14:15', { dir: 'a2h', flight: 'XX200', arrival: '13:40', payment: 'driver' }),
        s(3, '3', 'Grupo Exemplo C', 3, '10:00', { car_type: 'van', adults: '6', price: '60', driver_payout: '45' }),
        s(4, '1', 'Cliente Exemplo D', 0, '16:00', { ...f('1', '1', 'confirmado') }),
        s(5, '2', 'Família Exemplo E', 2, '09:00', { ...f('2', '2', 'confirmado'), service_type: 'tour', car_type: 'van', origin: 'Hotel Demonstração Baixa', destination: 'Sintra', dropoff: 'Hotel Demonstração Baixa', tour_arrival: '17:00', price: '280', driver_payout: '120', children: '1', child_seat: true, child_ages: '4' }),
        s(6, '1', 'Cliente Exemplo F', -1, '07:45', f('1', '1', 'por-faturar')),
        s(7, '3', 'Cliente Exemplo G', -2, '18:20', { ...f('3', '3', 'por-faturar'), dir: 'custom', origin: 'Lisboa', destination: 'Cascais', price: '45', driver_payout: '30' }),
        s(8, '2', 'Cliente Exemplo H', -6, '11:10', { ...f('2', '2', 'concluido'), dir: 'a2h' }),
        s(9, '1', 'Cliente Exemplo I', -9, '12:00', { ...f('1', '1', 'concluido'), price: '30' }),
        s(10, '3', 'Cliente Exemplo J', -4, '20:30', { status: 'cancelado' }),
      ],
      drivers: [
        { id: 1, name: 'Motorista Exemplo 1', phone: '900000001', active: true, category: 'Vianta', residence: 'Lisboa', car: 'Sedan Exemplo', plate: 'ZZ-11-AA', color: 'Preto', vehicle_type: '', notes: '' },
        { id: 2, name: 'Motorista Exemplo 2', phone: '900000002', active: true, category: 'Fixo', residence: 'Oeiras', car: 'Van Exemplo', plate: 'ZZ-22-BB', color: 'Preto', vehicle_type: '', notes: '' },
        { id: 3, name: 'Motorista Exemplo 3', phone: '900000003', active: true, category: 'Ocasional', residence: 'Cascais', car: '', plate: '', color: '', vehicle_type: '', notes: '' },
      ],
      vehicles: [
        { id: 1, name: 'Sedan Exemplo · ZZ-11-AA', active: true },
        { id: 2, name: 'Van Exemplo · ZZ-22-BB', active: true },
        { id: 3, name: 'Sedan Exemplo · ZZ-33-CC', active: true },
      ],
      partners: [
        { id: '1', slug: 'hotel-demonstracao-centro', name: 'Hotel Demonstração Centro', premium: '1' },
        { id: '2', slug: 'hotel-demonstracao-baixa', name: 'Hotel Demonstração Baixa', premium: '0' },
        { id: '3', slug: 'agencia-ficticia', name: 'Agência Fictícia', premium: '0' },
      ],
      pricing: ['1', '2', '3'].map((id) => ({ id, price_h2a_sedan: '25', price_h2a_van: '40', price_a2h_sedan: '25', price_a2h_van: '40', commission_percent: '10' })),
      driver_schedules: [{ id: 1, driver_id: 1, days: 'seg,ter,qua,qui,sex', start_time: '08:00', end_time: '18:00', max_shift_h: 10 }],
      subscriptions: [],
    };
  }

  let db;
  try { db = JSON.parse(sessionStorage.getItem(CHAVE)); } catch { /* recomeça */ }
  if (!db) db = iniciais();
  const gravar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify(db)); } catch { /* só em memória */ } };
  window.reporSimulacao = () => { sessionStorage.removeItem(CHAVE); location.reload(); };

  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

  function responder(url, init) {
    const tipo = url.searchParams.get('type');
    const linhas = db[tipo];
    if (!linhas) return json({ error: 'Invalid type' }, 400);
    const metodo = (init?.method || 'GET').toUpperCase();
    const b = init?.body ? JSON.parse(init.body) : {};
    const mesmo = (id) => (x) => String(x.id) === String(id);

    if (metodo === 'GET') {
      const motorista = url.searchParams.get('driver_id');
      return json(tipo === 'driver_schedules' && motorista ? linhas.filter((x) => String(x.driver_id) === motorista) : linhas);
    }
    if (metodo === 'POST') {
      if (tipo === 'transfers') {
        const lote = Array.isArray(b.transfers);
        const novas = lote ? b.transfers : [b];
        for (const t of novas) {
          const p = db.partners.find(mesmo(t.partner_id));
          if (!p) return json({ error: 'The specified partner_id does not exist' }, 400);
          t.hotel = p.name;
          t.created_via = lote ? 'batch_import' : t.created_via || 'api';
          t.id = String(t.id || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
          t.status ||= 'pendente';
          t.created_at ||= new Date().toISOString();
          if (!linhas.some(mesmo(t.id))) linhas.push(t);
        }
        gravar();
        return json(lote ? { ok: true, imported: novas.length } : { ok: true, id: b.id });
      }
      const id = b.id ?? Math.max(0, ...linhas.map((x) => Number(x.id) || 0)) + 1;
      const row = { active: true, ...b, id };
      linhas.push(row);
      gravar();
      return json({ ok: true, id, row });
    }
    if (metodo === 'PUT') {
      const l = linhas.find(mesmo(b.id));
      if (l) Object.assign(l, b, { id: l.id });
      gravar();
      return json({ ok: true });
    }
    if (metodo === 'DELETE') {
      if (tipo === 'transfers' && !b.hard && !b.ids) {
        const l = linhas.find(mesmo(b.id));
        if (l) l.status = 'cancelado';
      } else {
        const ids = (b.ids || [b.id]).map(String);
        db[tipo] = linhas.filter((x) => !ids.includes(String(x.id)));
      }
      gravar();
      return json({ ok: true });
    }
    return json({ error: 'Method not allowed' }, 405);
  }

  // Tudo o que o gestor pede passa por aqui; não há caminho para a rede.
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url || input.href, location.origin);
    if (url.pathname === '/.netlify/functions/supabase-transfers') return responder(url, init);
    return json({ error: 'Pedido bloqueado no protótipo' }, 403);
  };
})();
