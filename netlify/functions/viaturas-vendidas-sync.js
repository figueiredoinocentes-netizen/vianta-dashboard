// viaturas-vendidas-sync — cria a ficha de viaturas vendidas que ainda não existem no sistema.
// Lê as faturas de venda do Stand (linhas SAF-T da tabela `financeiro`, centro Stand, com matrícula
// na descrição). Se a matrícula não existe na tabela `carros`, cria a viatura como Vendido
// (proprietário VIANTA, data e valor da venda), para entrar no custo das vendas do P&L.
// O preço de compra fica por preencher: a viatura aparece no aviso "Dados incompletos" do P&L.
// Mesmas regras do P&L (src/lib/plMatriz.ts). Agendada de hora a hora (netlify.toml).
// Só cria, nunca altera nem apaga.

/** Só faturas de venda a partir desta data (as anteriores não entram no P&L atual). */
export const DESDE = '2026-01-01';

const MATRICULA = /\b([A-Z0-9]{2}-[A-Z0-9]{2}-[A-Z0-9]{2})\b/;
const chave = (m) => String(m || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Fatura de venda emitida (SAF-T), não anulada, do Stand e com matrícula na descrição. */
export function eVendaStand(m) {
  return (
    String(m.n_documento || '').startsWith('SAFT ') &&
    m.tipo !== 'Venda' &&
    num(m.valor) > 0 &&
    !String(m.descricao || '').startsWith('[ANULADA]') &&
    m.centro_custo === 'Stand' &&
    MATRICULA.test(String(m.descricao || '').toUpperCase())
  );
}

/** "Venda VW Touareg CB-61-QL, VIN:…" → { marca: 'VW', marca_modelo: 'Touareg' }. */
export function marcaModelo(descricao) {
  const desc = String(descricao || '');
  const i = desc.toUpperCase().search(MATRICULA);
  const antes = (i >= 0 ? desc.slice(0, i) : desc)
    .replace(/^\s*venda(\s+da)?(\s+viatura)?\s*/i, '')
    .replace(/[,;:·\-–\s]+$/, '')
    .trim();
  const [marca = '', ...resto] = antes.split(/\s+/);
  return { marca: marca || null, marca_modelo: resto.join(' ') || null };
}

/** Viaturas a criar: uma por matrícula vendida que não existe em `carros` (data e valor da 1.ª venda). */
export function viaturasEmFalta(movs, carros, desde = DESDE) {
  const existentes = new Set(carros.map((c) => chave(c.matricula)).filter(Boolean));
  const porMatricula = new Map();
  for (const m of movs) {
    const data = String(m.data || '').slice(0, 10);
    if (data < desde || !eVendaStand(m)) continue;
    const matricula = String(m.descricao).toUpperCase().match(MATRICULA)[1];
    const k = chave(matricula);
    if (existentes.has(k)) continue;
    const atual = porMatricula.get(k);
    if (atual && atual.data_venda <= data) continue;
    porMatricula.set(k, {
      matricula,
      ...marcaModelo(m.descricao),
      proprietario: 'VIANTA',
      tipo_gestao: 'Venda',
      estado: 'Vendido',
      data_venda: data,
      preco_venda: String(num(m.valor)),
    });
  }
  return [...porMatricula.values()];
}

export async function sincronizar() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL / SUPABASE_SERVICE_KEY em falta');
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

  const ler = async (tabela, campos) => {
    const r = await fetch(`${url}/rest/v1/${tabela}?select=${campos}`, { headers });
    if (!r.ok) throw new Error(`Supabase ${tabela} ${r.status}: ${await r.text()}`);
    return r.json();
  };
  const [movs, carros] = await Promise.all([
    ler('financeiro', 'id,data,tipo,valor,descricao,n_documento,centro_custo'),
    ler('carros', 'id,matricula'),
  ]);

  const novas = viaturasEmFalta(movs, carros);
  if (!novas.length) return [];
  const r = await fetch(`${url}/rest/v1/carros`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=representation' },
    body: JSON.stringify(novas),
  });
  if (!r.ok) throw new Error(`Supabase carros ${r.status}: ${await r.text()}`);
  return (await r.json()).map((c) => c.matricula);
}

export const handler = async () => {
  try {
    const criadas = await sincronizar();
    console.log(`viaturas-vendidas-sync: ${criadas.length} viatura(s) criada(s)`, criadas.join(', '));
    return { statusCode: 200, body: JSON.stringify({ ok: true, criadas }) };
  } catch (e) {
    console.error('viaturas-vendidas-sync falhou:', e);
    return { statusCode: 500, body: JSON.stringify({ error: String((e && e.message) || e) }) };
  }
};
