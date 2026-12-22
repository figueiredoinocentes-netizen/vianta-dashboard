import { useState } from 'react';
import { EditarPessoa } from './Fichas';
import { arquivos, useSessao, bloqueado } from './sessao';
import { teste } from './dados';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  PESSOAS,
  FINANCIAMENTOS,
  LANCAMENTOS,
  calcular,
  repasseProprietario,
  prestacao,
  eur,
  dataPT,
  type Pessoa,
} from './dados';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta, tomTipo, NotaPlano } from './ui';
import { ExtratoCorpo } from './Extrato';

const tomDoc = { OK: 'verde', 'A expirar': 'amarelo', Expirado: 'vermelho', 'Em falta': 'vermelho' } as const;

function Campo({ r, v }: { r: string; v?: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{r}</div>
      <div className="text-sm text-foreground">{v || '—'}</div>
    </div>
  );
}

function Ficha({ p }: { p: Pessoa }) {
  const c = calcular(p);
  const R = p.regras;
  const fins = FINANCIAMENTOS.filter((f) => f.pessoaId === p.id);
  const lancs = LANCAMENTOS.filter((l) => l.pessoaId === p.id);
  const vinculo = PESSOAS.find((x) => x.id !== p.id && x.nif && x.nif === p.nif);
  return (
    <Tabs defaultValue={p.tipo === 'Proprietário' ? 'viatura' : 'extrato'}>
      <TabsList className="flex-wrap">
        {p.tipo !== 'Proprietário' && <TabsTrigger value="extrato">Extrato</TabsTrigger>}
        <TabsTrigger value="regras">Contrato e regras</TabsTrigger>
        <TabsTrigger value="viatura">
          {p.tipo === 'Proprietário' ? 'Viaturas e repasses' : 'Viatura e vínculos'}
        </TabsTrigger>
        <TabsTrigger value="docs">Documentos</TabsTrigger>
        <TabsTrigger value="fin">Financiamentos e acertos</TabsTrigger>
        <TabsTrigger value="dados">Dados</TabsTrigger>
      </TabsList>

      <TabsContent value="extrato" className="pt-3">
        <ExtratoCorpo c={c} />
        {arquivos.map((w) => {
          const antigo = w.linhas.find((x) => x.pessoa.id === p.id);
          return (
            antigo && (
              <details key={w.inicio}>
                <summary>
                  {w.inicio} · {w.estados[p.id] || 'Fechado'} · {eur(antigo.aPagar)}
                </summary>
                <ExtratoCorpo c={antigo} />
              </details>
            )
          );
        })}
      </TabsContent>

      <TabsContent value="regras" className="pt-3">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Campo r="Tipo de contrato" v={p.tipo} />
          <Campo r="Email" v={p.email} />
          <Campo r="Turno" v={p.turno} />
          <Campo r="Caixa" v={eur(p.reserva || 0)} />
          <Campo r="Linhas" v={p.linhas.join(' + ')} />
          <Campo r="Desde" v={dataPT(p.desde)} />
          <Campo
            r="Taxa administrativa"
            v={
              R.taxaAdmin.valor
                ? R.taxaAdmin.modo === 'pct'
                  ? `${R.taxaAdmin.valor}% da base`
                  : `${eur(R.taxaAdmin.valor)}/${R.mensal ? 'mês' : 'semana'}${R.ivaSobreTaxa ? ' + IVA' : ''}`
                : '—'
            }
          />
          <Campo r="Aluguer semanal" v={R.aluguer ? eur(R.aluguer) : '—'} />
          <Campo r="Caução" v={p.caucao ? eur(p.caucao) : '—'} />
          <Campo r="IVA descontado" v={R.ivaPct ? `${R.ivaPct}%` : '—'} />
          <Campo r="IVA da fatura" v={R.ivaFaturaPct ? '+' + R.ivaFaturaPct + '%' : '—'} />
          <Campo r="Base de IRS e IVA da fatura" v={R.baseFiscal === 'liquido' ? 'Líquido' : R.baseFiscal === 'bruto' ? 'Bruto' : 'Base ajustada'} />
          <Campo r="Retenção IRS" v={R.irsPct ? `${R.irsPct}%` : '—'} />
          <Campo r="Acréscimo cartões" v={R.acrescimoCartoes ? `${R.acrescimoCartoes}%` : '—'} />
        </div>
        <NotaPlano>
          Cada alteração de regra fica com data de início: semanas passadas continuam calculadas com a regra que
          estava em vigor.
        </NotaPlano>
      </TabsContent>

      <TabsContent value="viatura" className="pt-3">
        {p.tipo === 'Proprietário' ? (
          <Tabela
            cab={['Viatura', 'Motorista', 'Aluguer', `Comissão Vianta (${p.comissaoVianta}%)`, 'Repasse']}
            alinharDireita={[2, 3, 4]}
          >
            {repasseProprietario(p).viaturas.map((v) => (
              <tr key={v.id}>
                <Td>{v.viatura}</Td>
                <Td>{v.motorista}</Td>
                <Td direita>{eur(v.aluguer)}</Td>
                <Td direita>{eur(v.comissao)}</Td>
                <Td direita className="font-semibold">
                  {eur(v.repasse)}
                </Td>
              </tr>
            ))}
          </Tabela>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <Campo r="Viatura atual" v={p.viatura} />
            <Campo r="Ligação à ficha da viatura" v="tabela carros (Operações)" />
            <Campo r="ID Uber" v={p.idUber} />
            <Campo r="ID Bolt" v={p.idBolt} />
            <Campo r="Cartão PRIO / PRIO.E" v={p.cartaoPrio} />
            <Campo r="Identificador Via Verde" v={p.identificadorViaVerde} />
            <Campo
              r="Vínculos"
              v={vinculo ? `Também é ${vinculo.tipo.toLowerCase()} (${vinculo.nome})` : 'Sem outros papéis'}
            />
          </div>
        )}
        <NotaPlano>
          Histórico de atribuições viatura ↔ motorista (datas de entrega/devolução) para imputar despesas à pessoa
          certa.
        </NotaPlano>
      </TabsContent>

      <TabsContent value="docs" className="pt-3">
        <Tabela cab={['Documento', 'Validade', 'Estado']}>
          {p.documentos.map((d) => (
            <tr key={d.nome}>
              <Td>{d.nome}</Td>
              <Td>{dataPT(d.validade)}</Td>
              <Td>
                <Etiqueta tom={tomDoc[d.estado]}>{d.estado}</Etiqueta>
              </Td>
            </tr>
          ))}
        </Tabela>
      </TabsContent>

      <TabsContent value="fin" className="pt-3 space-y-4">
        <Tabela cab={['Financiamento', 'Capital', 'Prestação', 'Pagas', 'Estado']} alinharDireita={[1, 2]}>
          {fins.length ? (
            fins.map((f) => (
              <tr key={f.id}>
                <Td>{f.motivo}</Td>
                <Td direita>{eur(f.capital)}</Td>
                <Td direita>{eur(prestacao(f))}</Td>
                <Td>
                  {f.pagas}/{f.prestacoes}
                </Td>
                <Td>
                  <Etiqueta tom={f.estado === 'Ativo' ? 'azul' : f.estado === 'Pedido' ? 'amarelo' : 'cinza'}>
                    {f.estado}
                  </Etiqueta>
                </Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan={5} className="text-muted-foreground">
                Sem financiamentos
              </Td>
            </tr>
          )}
        </Tabela>
        <Tabela cab={['Acerto', 'Valor', 'Estado']} alinharDireita={[1]}>
          {lancs.length ? (
            lancs.map((l) => (
              <tr key={l.id}>
                <Td>
                  {l.tipo} · {l.descricao}
                </Td>
                <Td direita>{eur(l.valor)}</Td>
                <Td>
                  <Etiqueta
                    tom={l.estado === 'Aprovado' ? 'verde' : l.estado === 'Rejeitado' ? 'vermelho' : 'amarelo'}
                  >
                    {l.estado}
                  </Etiqueta>
                </Td>
              </tr>
            ))
          ) : (
            <tr>
              <Td colSpan={3} className="text-muted-foreground">
                Sem acertos esta semana
              </Td>
            </tr>
          )}
        </Tabela>
      </TabsContent>

      <TabsContent value="dados" className="pt-3">
        <div className="grid grid-cols-2 gap-4">
          <Campo r="NIF" v={p.nif} />
          <Campo r="IBAN" v={p.iban} />
          <Campo r="Telefone" v={p.telefone} />
          <Campo r="Estado" v={p.estado} />
        </div>
        <NotaPlano>
          NIF e IBAN só visíveis a quem tem permissão de pagamentos; alterações ao IBAN ficam registadas e pedem
          confirmação.
        </NotaPlano>
      </TabsContent>
    </Tabs>
  );
}

export default function Pessoas() {
  useSessao();
  const [ed, E] = useState<Pessoa | null | undefined>();
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState<string>('Todos');
  const [aberta, setAberta] = useState<Pessoa | null>(null);
  const lista = PESSOAS.filter(
    (p) => (tipo === 'Todos' || p.tipo === tipo) && p.nome.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div>
      <Cabecalho
        titulo="Clientes motoristas"
        sub="Clientes TVDE (aluguer e slot), motoristas de Turismo e investidores na mesma ficha de contacto: uma pessoa pode ter vários papéis."
      >
        <Button disabled={teste.fechada} onClick={() => E(null)} size="sm">
          <Plus className="mr-1.5 h-4 w-4" />
          Nova pessoa
        </Button>
      </Cabecalho>
      <Caixa
        titulo={
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Procurar"
              className="h-9 w-56 pl-8"
            />
          </div>
        }
        acao={
          <div className="flex flex-wrap gap-1 rounded-lg bg-white/5 p-1 text-xs">
            {['Todos', 'Aluguer', 'Slot', 'Só Turismo', 'Proprietário'].map((t) => (
              <button
                key={t}
                onClick={() => setTipo(t)}
                className={
                  t === tipo
                    ? 'rounded-md bg-primary/15 px-2 py-1 text-primary'
                    : 'px-2 py-1 text-muted-foreground'
                }
              >
                {t}
              </button>
            ))}
          </div>
        }
      >
        <Tabela
          cab={['Nome', 'Tipo', 'Linhas', 'Viatura', 'Documentos', 'Estado', 'Esta semana']}
          alinharDireita={[6]}
        >
          {lista.map((p) => {
            const probs = p.documentos.filter((d) => d.estado !== 'OK').length;
            const valor = p.tipo === 'Proprietário' ? repasseProprietario(p).total : calcular(p).aPagar;
            return (
              <tr key={p.id} className="cursor-pointer hover:bg-white/[0.03]" onClick={() => setAberta(p)}>
                <Td className="font-medium">{p.nome}</Td>
                <Td>
                  <Etiqueta tom={tomTipo[p.tipo]}>{p.tipo}</Etiqueta>
                </Td>
                <Td>{p.linhas.join(' + ')}</Td>
                <Td className="text-muted-foreground">
                  {p.viatura || (p.viaturasProprias ? `${p.viaturasProprias.length} viatura(s) própria(s)` : '—')}
                </Td>
                <Td>
                  {probs ? (
                    <Etiqueta tom="vermelho">{probs} por resolver</Etiqueta>
                  ) : (
                    <Etiqueta tom="verde">OK</Etiqueta>
                  )}
                </Td>
                <Td>{p.estado}</Td>
                <Td direita className={valor < 0 ? 'text-red-300' : ''}>
                  {eur(valor)}
                </Td>
              </tr>
            );
          })}
        </Tabela>
      </Caixa>

      {ed !== undefined && <EditarPessoa p={ed} fechar={() => E(undefined)} />}
      <Dialog open={!!aberta} onOpenChange={(o) => !o && setAberta(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {aberta && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {aberta.nome} <Etiqueta tom={tomTipo[aberta.tipo]}>{aberta.tipo}</Etiqueta>
                </DialogTitle>
              </DialogHeader>
              <Button
                disabled={bloqueado(aberta.id)}
                onClick={() => {
                  E(aberta);
                  setAberta(null);
                }}
              >
                Editar ficha e taxas
              </Button>
              <Ficha p={aberta} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
