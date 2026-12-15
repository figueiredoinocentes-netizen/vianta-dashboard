// fechos-sync — cria contratos na tabela `vendas` a partir dos fechos do CRM.
// Lê a aba RAW_EVENTS da "DB Leads Log" (alimentada pelo GHL): cada evento com Stage = "Fechado"
// a partir de DESDE vira um contrato (oportunidade + tipo), se ainda não existir. O resto
// (valor, carro, tipo de cliente) completa-se à mão no dashboard (Vendas → Contratos).
// O histórico até DESDE veio da sheet "Base de Dados Aquisição" (importação de 2026-11-30).
// Agendada de minuto a minuto (netlify.toml). Só cria, nunca altera nem apaga.
import crypto from 'node:crypto';

const SHEET_ID = '1s9ByVhHXQppWAQsZrgudw4d4GMdzR-qaK0ObPLdRejg';
const DESDE = '2026-11-30'; // o import da sheet (30/11) não apanhou os fechos do fim desse dia
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';
const PIPELINE = {
  aluguer: { tipo: 'aluguer', tipo_cliente: 'TVDE' },
  slot: { tipo: 'slot', tipo_cliente: 'TVDE' },
  compra: { tipo: 'compra', tipo_cliente: null },
  investidor: { tipo: 'compra', tipo_cliente: 'Investidor' },
};

const b64 = (x) => Buffer.from(x).toString('base64url');

async function googleToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(
    JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: sa.token_uri, exp: now + 3600, iat: now }),
  )}`;
  const jwt = `${unsigned}.${b64(crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key))}`;
  const r = await fetch(sa.token_uri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  if (!r.ok) throw new Error(`Google auth ${r.status}: ${await r.text()}`);
  return (await r.json()).access_token;
}

async function aba(token, range) {
  const r = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!r.ok) throw new Error(`Sheets ${range} ${r.status}: ${await r.text()}`);
  const { values = [] } = await r.json();
  const [cab = [], ...linhas] = values;
  // A coluna A é sempre o ID da oportunidade, mesmo que o cabeçalho da sheet mude (em dez/2026 passou a "F").
  const nomes = cab.map((c, i) => (i === 0 ? 'ID' : String(c).trim()));
  return linhas.map((l) => Object.fromEntries(nomes.map((c, i) => [c, String(l[i] ?? '').trim()])));
}

/** Datas da RAW_EVENTS: "dd/mm/aaaa hh:mm", às vezes "mm/dd/aaaa" ou número de série do Excel. */
export function dataEvento(s) {
  const t = String(s || '').trim();
  if (/^\d{5}(\.\d+)?$/.test(t)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(t)) * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) {
    let [a, b] = [Number(m[1]), Number(m[2])];
    if (b > 12) [a, b] = [b, a]; // mm/dd/aaaa
    return `${m[3]}-${String(b).padStart(2, '0')}-${String(a).padStart(2, '0')}`;
  }
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}

// Fonte do contrato a partir da lead (mesma regra que fonteDaLead em src/lib/operacoes/contratos.ts):
// campanha, ad set ou criativo preenchidos, ou fonte Facebook/Instagram (não DM) → Anúncios Meta.
const vazioCrm = (v) => !v || /^[\s\-—]*$/.test(String(v));
function fonteDoContrato(lead) {
  const f = String(lead.Fonte || '').trim();
  if (!vazioCrm(lead.Campanha) || !vazioCrm(lead['Ad Set']) || !vazioCrm(lead.Criativo)) return 'Anúncios Meta';
  if (!/\bdm\b/i.test(f) && /facebook|instagram|^ig\b|^fb\b|meta/i.test(f)) return 'Anúncios Meta';
  if (/email/i.test(f)) return 'Email marketing';
  if (/refer[eê]ncia|boca a boca/i.test(f)) return 'Referência';
  return f || null;
}

export async function sincronizar() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  const sa = JSON.parse(process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT || 'null');
  if (!url || !key || !sa) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY / GOOGLE_DRIVE_SERVICE_ACCOUNT em falta');

  const token = await googleToken(sa);
  const [eventos, leads] = await Promise.all([aba(token, 'RAW_EVENTS!A1:Z'), aba(token, 'RAW_LEADS!A1:Z')]);
  const leadPorId = new Map(leads.filter((l) => l.ID).map((l) => [l.ID, l]));

  // Se a mesma oportunidade foi fechada numa pipeline e depois noutra, foi uma correção no CRM
  // (ex.: fechada em Compra por engano e depois em Slot): conta só a última pipeline.
  const ultimaPipeline = new Map();
  for (const e of eventos) if (e.Stage === 'Fechado' && e.ID) ultimaPipeline.set(e.ID, String(e.Pipeline || '').toLowerCase());

  const porChave = new Map();
  for (const e of eventos) {
    if (e.Stage !== 'Fechado' || !e.ID) continue;
    if (ultimaPipeline.get(e.ID) !== String(e.Pipeline || '').toLowerCase()) continue;
    const p = PIPELINE[String(e.Pipeline || '').toLowerCase()];
    const data = dataEvento(e.Data);
    if (!p || !data || data < DESDE) continue;
    const lead = leadPorId.get(e.ID) || {};
    const chave = `${e.ID}|${p.tipo}`;
    if (porChave.has(chave)) continue; // o primeiro "Fechado" de cada oportunidade+tipo
    porChave.set(chave, {
      tipo: p.tipo,
      tipo_cliente: p.tipo_cliente,
      ghl_opportunity_id: e.ID,
      ghl_contact_id: lead['Contact ID'] || null,
      cliente_nome: e.Nome || lead.Nome || '(sem nome)',
      data_lead: dataEvento(lead['Data Registo']),
      data_entrada: data,
      fonte: fonteDoContrato(lead),
      registado_por: 'crm-fechado',
    });
  }
  const novos = [...porChave.values()];
  if (!novos.length) return 0;

  const r = await fetch(`${url}/rest/v1/vendas?on_conflict=ghl_opportunity_id,tipo`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=representation',
    },
    body: JSON.stringify(novos),
  });
  if (!r.ok) throw new Error(`Supabase vendas ${r.status}: ${await r.text()}`);
  return (await r.json()).length;
}

export const handler = async () => {
  try {
    const n = await sincronizar();
    console.log(`fechos-sync: ${n} contratos novos`);
    return { statusCode: 200, body: JSON.stringify({ ok: true, novos: n }) };
  } catch (e) {
    console.error('fechos-sync falhou:', e);
    return { statusCode: 500, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
