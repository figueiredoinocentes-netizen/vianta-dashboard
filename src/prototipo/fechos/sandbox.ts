// PROTÓTIPO — Fechos sem base de dados.
// Enquanto a página Fechos está aberta, todos os pedidos às funções Netlify (/.netlify/functions/*)
// e ao Supabase são respondidos aqui, a partir de dados fictícios em memória. A página funciona
// toda (abrir, editar, fechar vendas, anexar ficheiros), mas nada sai do browser e tudo volta ao
// início quando se recarrega a página.
import { DADOS_INICIAIS, LEADS_FICTICIAS } from './dadosFicticios';

type Linha = Record<string, unknown> & { id: number };

let ativo = false;
let instalado = false;
let store: Record<string, Linha[]> = {};
let proximoId = 100_000;

const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x));

function repor() {
  store = copia(DADOS_INICIAIS) as Record<string, Linha[]>;
}
repor();

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function corpo(init?: RequestInit): Promise<unknown> {
  if (!init?.body || typeof init.body !== 'string') return null;
  try {
    return JSON.parse(init.body);
  } catch {
    return null;
  }
}

async function responder(url: URL, init?: RequestInit): Promise<Response> {
  const metodo = (init?.method || 'GET').toUpperCase();
  const fn = url.pathname.replace(/^\/\.netlify\/functions\//, '').split('/')[0];

  if (fn === 'central') {
    const tipo = url.searchParams.get('type') || '';
    const tabela = (store[tipo] ||= []);
    if (metodo === 'GET') return json(copia(tabela));
    if (metodo === 'POST') {
      const b = await corpo(init);
      const novas = (Array.isArray(b) ? b : [b]).filter(Boolean).map((r) => ({
        ...(r as Record<string, unknown>),
        id: proximoId++,
        created_at: new Date().toISOString(),
      }));
      tabela.push(...(novas as Linha[]));
      return json(novas);
    }
    if (metodo === 'PUT' || metodo === 'PATCH') {
      const b = (await corpo(init)) as { id: number; field: string; value: unknown } | null;
      const l = b && tabela.find((x) => x.id === b.id);
      if (l && b) l[b.field] = b.value;
      return json({ ok: true });
    }
    if (metodo === 'DELETE') {
      const id = Number(url.searchParams.get('id'));
      store[tipo] = tabela.filter((x) => x.id !== id);
      return json({ ok: true });
    }
  }

  if (fn === 'leads') {
    const ids = (url.searchParams.get('ids') || '').split(',').filter(Boolean);
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const r = ids.length
      ? LEADS_FICTICIAS.filter((l) => ids.includes(l.id))
      : LEADS_FICTICIAS.filter((l) => [l.nome, l.email, l.telemovel].some((v) => v.toLowerCase().includes(q)));
    return json(r);
  }

  if (fn === 'fatura-ficheiro') {
    if (metodo === 'POST') {
      const b = (await corpo(init)) as { filename?: string } | null;
      return json({ path: `prototipo/${Date.now()}_${b?.filename || 'ficheiro.pdf'}` });
    }
    if (metodo === 'GET')
      return new Response('Protótipo: o ficheiro não foi guardado em lado nenhum.', {
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      });
    return json({ ok: true });
  }

  // Outras funções (Drive, declarações, uploads): respostas vazias, sem tocar em nada.
  if (metodo === 'GET') return json([]);
  return json({ ok: true, prototipo: true });
}

/** Instala o intercetor de fetch (uma vez). Só atua enquanto `ativarSandbox(true)`. */
export function instalarSandbox() {
  if (instalado || typeof window === 'undefined') return;
  instalado = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!ativo) return original(input, init);
    const href = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(href, window.location.origin);
    if (url.pathname.startsWith('/.netlify/functions/')) {
      const i = init ?? (input instanceof Request ? { method: input.method, body: await input.clone().text() } : undefined);
      return responder(url, i);
    }
    // Nunca deixar chegar ao Supabase a partir desta página.
    if (url.hostname.endsWith('.supabase.co')) return json([], 200);
    return original(input, init);
  };
}

export function ativarSandbox(sim: boolean) {
  ativo = sim;
  if (sim) repor();
}
