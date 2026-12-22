import { Janela, Campo as C, num, str } from './Controlos';
import { useSessao, arquivos, guardar, bloqueado } from './sessao';
import { teste, LANCAMENTOS, TipoLancamento } from './dados';
import { useState } from 'react';
import { Camera, FileText, Home, Send } from 'lucide-react';
import { PESSOAS, calcular, eur, dataPT, SEMANA } from './dados';
import { Cabecalho, Caixa, Etiqueta } from './ui';
import { ExtratoCorpo } from './Extrato';
import { cn } from '@/lib/utils';

export default function Portal() {
  useSessao();
  const [pedido, P] = useState<TipoLancamento>();
  const opcoes = PESSOAS.filter((p) => p.tipo !== 'Proprietário');
  const [id, setId] = useState(1);
  const [aba, setAba] = useState<'semana' | 'pedidos' | 'docs'>('semana');
  const p = opcoes.find((x) => x.id === id)!;
  const c = calcular(p);

  return (
    <div>
      {pedido && (
        <Janela
          titulo={pedido}
          fechar={() => P(undefined)}
          botao="Registar pedido de teste"
          acao={(f) => {
            if (bloqueado(id)) throw Error('Semana ou pagamento bloqueado.');
            guardar('Pedido · ' + pedido, () =>
              LANCAMENTOS.push({
                id: teste.sequencia++,
                pessoaId: id,
                descricao: str(f, 'desc'),
                tipo: pedido,
                valor: num(f, 'valor') * (pedido === 'Adiantamento' ? -1 : 1),
                estado: 'Pedido do motorista',
                data: SEMANA.fim,
                origem: 'Portal do motorista',
                anexo: (f.get('anexo') as File)?.name,
              }),
            );
          }}
        >
          <div className="space-y-3">
            <C nome="desc" titulo="Descrição" obrigatorio />
            <C
              nome="valor"
              tipo="number"
              titulo={pedido === 'Adiantamento' ? 'Adiantamento a deduzir (€)' : 'Valor solicitado (€)'}
              obrigatorio
              min={0.01}
            />
            <C nome="anexo" titulo="Comprovativo de teste · só nome" tipo="file" />
          </div>
        </Janela>
      )}
      <Cabecalho
        titulo="Portal do motorista"
        sub="O que cada motorista vê no telemóvel (app instalável, entra com o número de telefone). Substitui a app do Frota360."
      >
        <select
          value={id}
          onChange={(e) => setId(Number(e.target.value))}
          className="h-9 rounded-md border border-border bg-card px-2 text-sm"
        >
          {opcoes.map((o) => (
            <option key={o.id} value={o.id}>
              Ver como: {o.nome}
            </option>
          ))}
        </select>
      </Cabecalho>
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="mx-auto w-[360px] rounded-[2.2rem] border-4 border-white/15 bg-background p-3 shadow-2xl">
          <div className="flex h-[680px] flex-col overflow-hidden rounded-[1.6rem] bg-card">
            <div className="border-b border-border px-4 py-3">
              <div className="text-xs text-muted-foreground">Olá,</div>
              <div className="font-semibold">{p.nome.split(' ')[0]}</div>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {aba === 'semana' && (
                <>
                  <div className="mb-2 text-xs text-muted-foreground">Semana {SEMANA.rotulo}</div>
                  <ExtratoCorpo c={c} />
                  {arquivos.map((w) => {
                    const ant = w.linhas.find((x) => x.pessoa.id === id);
                    return (
                      ant && (
                        <details key={w.inicio}>
                          <summary>
                            {w.inicio} · {w.estados[id] || 'Fechado'}
                          </summary>
                          <ExtratoCorpo c={ant} />
                        </details>
                      )
                    );
                  })}
                  <div className="mt-3 text-xs text-muted-foreground">
                    Pagamento previsto: terça-feira · IBAN {p.iban}
                  </div>
                </>
              )}
              {aba === 'pedidos' && (
                <div className="space-y-3 text-sm">
                  <button
                    disabled={bloqueado(id)}
                    onClick={() => P('Reembolso')}
                    className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-3"
                  >
                    <Camera className="h-4 w-4" />
                    Pedir reembolso (foto da fatura)
                  </button>
                  <button
                    disabled={bloqueado(id)}
                    onClick={() => P('Adiantamento')}
                    className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-3"
                  >
                    <Send className="h-4 w-4" />
                    Pedir adiantamento
                  </button>
                  <button
                    disabled={bloqueado(id)}
                    onClick={() => P('Indicação')}
                    className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-3"
                  >
                    <Send className="h-4 w-4" />
                    Indicar um motorista
                  </button>
                  <div className="pt-2 text-xs text-muted-foreground">
                    O gestor valida os pedidos em Lançamentos.
                  </div>
                  {LANCAMENTOS.filter((l) => l.pessoaId === id && l.origem === 'Portal do motorista').map((l) => (
                    <p key={l.id}>
                      {l.descricao} · {eur(l.valor)} · {l.estado}
                    </p>
                  ))}
                </div>
              )}
              {aba === 'docs' && (
                <ul className="space-y-2 text-sm">
                  {p.documentos.map((d) => (
                    <li
                      key={d.nome}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                    >
                      <span>
                        {d.nome}
                        <div className="text-xs text-muted-foreground">validade {dataPT(d.validade)}</div>
                      </span>
                      <Etiqueta
                        tom={d.estado === 'OK' ? 'verde' : d.estado === 'A expirar' ? 'amarelo' : 'vermelho'}
                      >
                        {d.estado}
                      </Etiqueta>
                    </li>
                  ))}
                  <li className="pt-2 text-xs text-muted-foreground">
                    Carregar documento novo: tirar foto ou escolher ficheiro.
                  </li>
                </ul>
              )}
            </div>
            <div className="grid grid-cols-3 border-t border-border text-[11px]">
              {(
                [
                  ['semana', 'Semana', Home],
                  ['pedidos', 'Pedidos', Send],
                  ['docs', 'Documentos', FileText],
                ] as const
              ).map(([k, r, Icone]) => (
                <button
                  key={k}
                  onClick={() => setAba(k)}
                  className={cn(
                    'flex flex-col items-center gap-1 py-2.5',
                    aba === k ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  <Icone className="h-4 w-4" />
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        <Caixa titulo="O que o portal faz">
          <ul className="list-disc space-y-2 pl-5 text-sm text-foreground">
            <li>
              Extrato da semana com o mesmo detalhe que o gestor vê em "Explicar cálculo", e histórico de semanas e
              comprovativos.
            </li>
            <li>
              Quem faz TVDE e Turismo vê as duas partes no mesmo extrato ({eur(c.aPagar)} esta semana para {p.nome}
              ).
            </li>
            <li>Pedidos: reembolsos com foto da fatura, adiantamentos, indicações.</li>
            <li>Documentos: ver validade, carregar novos.</li>
            <li>Mais tarde: serviços de Turismo atribuídos (agenda), notificações push.</li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Fora do âmbito inicial: controlo de horas/mapa e monitor de localização do Frota360 (precisam de dados
            de telemetria das plataformas). Decidir se fazem falta.
          </p>
        </Caixa>
      </div>
    </div>
  );
}
