// proveitos-sync — escreve a aba PROVEITOS da sheet "DB Leads Log" a partir da vista
// vendas_margem (Supabase Central Vianta). Uma linha por contrato com receita: é o que a agência
// de tráfego pago lê para cruzar vendas/LTV com a lead (coluna "ID" = ID da oportunidade, como na RAW_LEADS).
// Só sai o que está aqui: sem nomes, sem custos detalhados, sem o resto do financeiro.
// Agendada todos os dias (netlify.toml). A aba é reescrita inteira a cada corrida: não editar à mão.
// Auth: service account do Drive (GOOGLE_DRIVE_SERVICE_ACCOUNT), que tem de ser EDITOR da sheet.
import crypto from 'node:crypto';

const SHEET_ID = '1s9ByVhHXQppWAQsZrgudw4d4GMdzR-qaK0ObPLdRejg';
const ABA = 'PROVEITOS';
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const PRODUTO = { compra: 'Venda viatura', aluguer: 'Aluguer', slot: 'Slot' };
const CABECALHO = [
  'Contrato ID', 'ID', 'Contact ID', 'Produto', 'Data início', 'Data fim',
  'Receita s/ IVA', 'Margem bruta', 'Estado', 'Atualizado em',
];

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

async function sheets(token, path, init = {}) {
  const r = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(`Sheets ${path.split('?')[0]} ${r.status}: ${await r.text()}`);
  return r.json();
}

async function contratos() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY em falta');
  const cols = 'id,tipo,ghl_opportunity_id,ghl_contact_id,data_entrada,data_saida,receita_sem_iva,margem_bruta,estado';
  const r = await fetch(`${url}/rest/v1/vendas_margem?select=${cols}&receita_sem_iva=gt.0&order=data_entrada.asc`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!r.ok) throw new Error(`Supabase vendas_margem ${r.status}: ${await r.text()}`);
  return r.json();
}

export async function sincronizar() {
  const sa = JSON.parse(process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT || 'null');
  if (!sa) throw new Error('GOOGLE_DRIVE_SERVICE_ACCOUNT em falta');
  const [lista, token] = await Promise.all([contratos(), googleToken(sa)]);

  const meta = await sheets(token, '?fields=sheets.properties.title');
  if (!meta.sheets.some((s) => s.properties.title === ABA)) {
    await sheets(token, ':batchUpdate', {
      method: 'POST',
      body: JSON.stringify({ requests: [{ addSheet: { properties: { title: ABA, gridProperties: { frozenRowCount: 1 } } } }] }),
    });
  }

  // Contact ID vem da RAW_LEADS (coluna "Contact ID"), procurado pelo ID da oportunidade,
  // quando o contrato ainda não o tem gravado.
  const raw = await sheets(token, `/values/${encodeURIComponent('RAW_LEADS!A1:Z')}`);
  const [cab = [], ...rows] = raw.values || [];
  const iId = cab.indexOf('ID');
  const iContact = cab.indexOf('Contact ID');
  const contactoPorOp = new Map();
  if (iId >= 0 && iContact >= 0) {
    for (const r of rows) if (r[iId] && r[iContact]) contactoPorOp.set(String(r[iId]).trim(), String(r[iContact]).trim());
  }

  const agora = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const linhas = lista.map((c) => [
    c.id, c.ghl_opportunity_id || '',
    c.ghl_contact_id || contactoPorOp.get(c.ghl_opportunity_id || '') || '',
    PRODUTO[c.tipo] || c.tipo,
    c.data_entrada || '', c.data_saida || '',
    Number(c.receita_sem_iva) || 0, c.margem_bruta == null ? '' : Number(c.margem_bruta),
    c.estado === 'provisorio' ? 'Provisório' : 'Validado', agora,
  ]);

  await sheets(token, `/values/${encodeURIComponent(`${ABA}!A:Z`)}:clear`, { method: 'POST', body: '{}' });
  await sheets(token, `/values/${encodeURIComponent(`${ABA}!A1`)}?valueInputOption=RAW`, {
    method: 'PUT',
    body: JSON.stringify({ values: [CABECALHO, ...linhas] }),
  });
  return linhas.length;
}

export const handler = async () => {
  try {
    const n = await sincronizar();
    console.log(`proveitos-sync: ${n} contratos escritos em ${ABA}`);
    return { statusCode: 200, body: JSON.stringify({ ok: true, contratos: n }) };
  } catch (e) {
    console.error('proveitos-sync falhou:', e);
    return { statusCode: 500, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
