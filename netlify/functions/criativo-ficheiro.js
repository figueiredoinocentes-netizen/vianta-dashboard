// Criativos finais do Marketing → Paid — Supabase Storage, bucket privado `criativos-paid` (ESM).
//   POST { filename, contentType }  → { path, uploadUrl }: o browser envia o ficheiro diretamente
//        para o uploadUrl (PUT), sem passar pela função (vídeos passam o limite de ~6 MB das funções).
//   GET  ?path=<caminho>            → redireciona para um URL assinado temporário (1 h).

const BUCKET = 'criativos-paid';
const TIPOS = ['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg', 'image/png', 'image/webp'];
const PATH_RE = /^\d{4}\/\d{2}\/[A-Za-z0-9._-]+$/;

const PROD_ORIGIN = 'https://vianta-dashboard.netlify.app';
const PREVIEW_ORIGIN_RE = /^https:\/\/[a-z0-9-]+--vianta-dashboard\.netlify\.app$/;

function cors(event) {
  const h = event.headers || {};
  const origin = h.origin || h.Origin;
  const allow = origin && (origin === PROD_ORIGIN || PREVIEW_ORIGIN_RE.test(origin)) ? origin : PROD_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  };
}

const json = (statusCode, headers, body) => ({
  statusCode,
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

function nomeSeguro(filename) {
  const base = String(filename || 'criativo')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (base || 'criativo').slice(-80);
}

export const handler = async (event) => {
  const headers = cors(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return json(500, headers, { error: 'Configuração do Supabase em falta' });
  const auth = { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' };

  try {
    if (event.httpMethod === 'POST') {
      const { filename, contentType } = JSON.parse(event.body || '{}');
      if (!TIPOS.includes(contentType)) return json(400, headers, { error: 'Tipo não suportado (vídeo MP4/MOV/WebM ou imagem)' });
      const agora = new Date();
      const pasta = `${agora.getFullYear()}/${String(agora.getMonth() + 1).padStart(2, '0')}`;
      const path = `${pasta}/${Date.now()}-${nomeSeguro(filename)}`;
      const r = await fetch(`${url}/storage/v1/object/upload/sign/${BUCKET}/${path}`, { method: 'POST', headers: auth, body: '{}' });
      if (!r.ok) {
        console.error('Supabase sign upload:', await r.text());
        return json(502, headers, { error: 'Não deu para preparar o envio' });
      }
      const d = await r.json();
      return json(200, headers, { path, uploadUrl: `${url}/storage/v1${d.url}` });
    }

    if (event.httpMethod === 'GET') {
      const path = (event.queryStringParameters || {}).path || '';
      if (!PATH_RE.test(path)) return json(400, headers, { error: 'Caminho inválido' });
      const r = await fetch(`${url}/storage/v1/object/sign/${BUCKET}/${path}`, {
        method: 'POST',
        headers: auth,
        body: JSON.stringify({ expiresIn: 3600 }),
      });
      if (!r.ok) {
        console.error('Supabase sign download:', await r.text());
        return json(404, headers, { error: 'Ficheiro não encontrado' });
      }
      const d = await r.json();
      return { statusCode: 302, headers: { ...headers, Location: `${url}/storage/v1${d.signedURL}` }, body: '' };
    }

    return json(405, headers, { error: 'Método não permitido' });
  } catch (e) {
    console.error('criativo-ficheiro:', e);
    return json(500, headers, { error: 'Erro interno' });
  }
};
