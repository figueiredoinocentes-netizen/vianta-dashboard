// Gestor de Turismo no painel: dados reais, só leitura.
// As consultas vão para a função turismo-leitura; qualquer outro pedido é recusado aqui.
(function () {
  const rede = window.fetch.bind(window);
  const recusar = () => new Response(JSON.stringify({ error: 'Só leitura' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url || input.href, location.origin);
    const metodo = (init?.method || input?.method || 'GET').toUpperCase();
    if (metodo !== 'GET' || url.origin !== location.origin || url.pathname !== '/.netlify/functions/supabase-transfers') return recusar();
    const r = await rede('/.netlify/functions/turismo-leitura' + url.search);
    if (!r.ok) throw new Error('Não foi possível ler os dados do Turismo');
    return r;
  };
})();
