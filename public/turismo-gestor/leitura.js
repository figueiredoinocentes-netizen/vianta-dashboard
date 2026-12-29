// Gestor de Turismo no painel: todas as funções da app, sobre dados reais só de leitura.
// As consultas vão à função turismo-leitura. O que se cria, edita ou apaga fica apenas neste
// separador (sessionStorage) e é aplicado por cima dos dados reais; nunca é enviado para a app.
(function () {
  const CHAVE = 'vianta.turismo.alteracoes';
  const FUNCAO = '/.netlify/functions/supabase-transfers';
  const rede = window.fetch.bind(window);
  const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

  // Por tipo: linhas novas, campos editados por id e ids apagados.
  let alt = {};
  try { alt = JSON.parse(sessionStorage.getItem(CHAVE)) || {}; } catch { /* recomeça */ }
  const de = (tipo) => (alt[tipo] ||= { novas: [], editadas: {}, apagadas: [] });
  const gravar = () => { try { sessionStorage.setItem(CHAVE, JSON.stringify(alt)); } catch { /* só em memória */ } };
  window.reporDadosReais = () => { sessionStorage.removeItem(CHAVE); location.reload(); };

  async function ler(tipo) {
    const r = await rede('/.netlify/functions/turismo-leitura?type=' + encodeURIComponent(tipo));
    if (!r.ok) throw new Error('Não foi possível ler os dados do Turismo');
    const a = de(tipo);
    const reais = await r.json();
    const ids = new Set(reais.map((x) => String(x.id)));
    return [...reais, ...a.novas.filter((x) => !ids.has(String(x.id)))]
      .filter((x) => !a.apagadas.includes(String(x.id)))
      .map((x) => ({ ...x, ...a.editadas[x.id] }));
  }

  const editar = (tipo, id, campos) => {
    const a = de(tipo);
    a.editadas[id] = { ...a.editadas[id], ...campos };
    delete a.editadas[id].id;
  };

  async function criarServicos(b) {
    const lote = Array.isArray(b.transfers);
    const [parceiros, existentes] = await Promise.all([ler('partners'), ler('transfers')]);
    const ids = new Set(existentes.map((x) => String(x.id)));
    const novas = (lote ? b.transfers : [b]).map((t) => ({
      ...t,
      id: String(t.id || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`),
      hotel: parceiros.find((p) => String(p.id) === String(t.partner_id))?.name,
      created_via: lote ? 'batch_import' : t.created_via || 'api',
      status: t.status || 'pendente',
      created_at: t.created_at || new Date().toISOString(),
    }));
    if (novas.some((t) => !t.hotel)) return json({ error: 'The specified partner_id does not exist' }, 400);
    de('transfers').novas.push(...novas.filter((t) => !ids.has(t.id)));
    return json(lote ? { ok: true, imported: novas.length } : { ok: true, id: novas[0].id });
  }

  async function responder(tipo, metodo, b, motorista) {
    if (metodo === 'GET') {
      const linhas = await ler(tipo);
      return json(motorista ? linhas.filter((x) => String(x.driver_id) === motorista) : linhas);
    }
    if (metodo === 'POST') {
      if (tipo === 'transfers') return criarServicos(b);
      const a = de(tipo);
      const usados = [...(await ler(tipo)).map((x) => x.id), ...a.apagadas].map((x) => Number(x) || 0);
      const row = { active: true, ...b, id: b.id ?? Math.max(0, ...usados) + 1 };
      a.novas.push(row);
      return json({ ok: true, id: row.id, row });
    }
    if (metodo === 'PUT') {
      editar(tipo, b.id, b);
      return json({ ok: true });
    }
    if (metodo === 'DELETE') {
      if (tipo === 'transfers' && !b.hard && !b.ids) editar(tipo, b.id, { status: 'cancelado' });
      else de(tipo).apagadas.push(...(b.ids || [b.id]).map(String));
      return json({ ok: true });
    }
    return json({ error: 'Method not allowed' }, 405);
  }

  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url || input.href, location.origin);
    if (url.origin !== location.origin || url.pathname !== FUNCAO) return json({ error: 'Pedido bloqueado no painel' }, 403);
    const metodo = (init?.method || 'GET').toUpperCase();
    const r = await responder(url.searchParams.get('type'), metodo, init?.body ? JSON.parse(init.body) : {}, url.searchParams.get('driver_id'));
    if (metodo !== 'GET' && r.ok) gravar();
    return r;
  };
})();
