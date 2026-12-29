// Turismo (transfers e tours) em modo só de leitura para o painel. Lê a app vianta-transfers.
// O painel não tem login: esta função só aceita GET e só devolve os campos listados abaixo.
// Nome, telefone, voo, notas, moradas e idades dos clientes nunca saem daqui, nem os contactos,
// residência e matrículas dos motoristas. Não acrescentar esses campos sem haver login.
const ORIGEM = 'https://vianta-transfers.netlify.app/.netlify/functions/supabase-transfers';

const HORA = /^\d{1,2}:\d{2}/;
const MATRICULA = /\b(?:[A-Z]{2}|\d{2})[- ]?(?:[A-Z]{2}|\d{2})[- ]?(?:[A-Z]{2}|\d{2})\b/gi;

// A página insere estes valores em HTML e a base de dados de origem aceita escritas sem login.
const limpo = (v) => (typeof v === 'string' ? v.replace(/[<>"'`&]/g, '') : v ?? '');
const escolher = (campos) => (r) => Object.fromEntries(campos.map((c) => [c, limpo(r[c])]));
const hora = (v) => (HORA.test(String(v || '')) ? String(v).slice(0, 5) : '');
const nomeCurto = (v) => {
  const p = String(limpo(v)).trim().split(/\s+/);
  return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0];
};
const semMatricula = (v) => String(limpo(v)).replace(MATRICULA, '').replace(/[\s·\-–(),]+$/, '').trim() || 'Viatura';

const TIPOS = {
  transfers: (r) => ({
    ...escolher(['id', 'dir', 'service_type', 'date', 'status', 'partner_id', 'driver', 'vehicle', 'car_type', 'adults', 'children', 'luggage', 'payment', 'price', 'driver_payout', 'created_via', 'child_seat'])(r),
    time: hora(r.time),
    tour_arrival: hora(r.tour_arrival),
    name: 'Cliente (nome oculto)',
  }),
  drivers: (r) => ({ ...escolher(['id', 'active', 'category', 'vehicle_type', 'color'])(r), name: nomeCurto(r.name), car: r.car ? semMatricula(r.car) : '' }),
  vehicles: (r) => ({ ...escolher(['id', 'active'])(r), name: semMatricula(r.name) }),
  partners: escolher(['id', 'slug', 'name', 'premium']),
  pricing: escolher(['id', 'price_h2a_sedan', 'price_h2a_van', 'price_a2h_sedan', 'price_a2h_van', 'commission_percent']),
  driver_schedules: escolher(['id', 'driver_id', 'days', 'start_time', 'end_time', 'max_shift_h']),
};

const resposta = (statusCode, corpo) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  body: JSON.stringify(corpo),
});

export const handler = async (event) => {
  if (event.httpMethod !== 'GET') return resposta(405, { error: 'Só leitura' });
  const tipo = event.queryStringParameters?.type;
  if (!Object.hasOwn(TIPOS, tipo || '')) return resposta(400, { error: 'Tipo inválido' });
  try {
    const r = await fetch(`${ORIGEM}?type=${tipo}`, { method: 'GET' });
    const linhas = r.ok ? await r.json() : null;
    if (!Array.isArray(linhas)) throw new Error(`origem respondeu ${r.status}`);
    return resposta(200, linhas.map(TIPOS[tipo]));
  } catch (e) {
    console.error('turismo-leitura:', e.message);
    return resposta(502, { error: 'Não foi possível ler os dados do Turismo' });
  }
};
