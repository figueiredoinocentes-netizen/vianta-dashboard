import { useState } from 'react';
import { Campo as C, Janela, principal, grelha, num } from './Controlos';
import { teste as t } from './dados';
import { guardar, useSessao } from './sessao';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './ui';
const campos = {
  iva: 'IVA plataformas %',
  taxa: 'Taxa Slot €',
  renda: 'Aluguer semanal €',
  cartoes: 'Acréscimo cartões %',
  ivaTaxa: 'IVA sobre taxa %',
  irs: 'IRS %',
  banco: 'Taxa bancária €',
  fixa: 'Despesa fixa €',
};
export default function Regras() {
  useSessao();
  const [ed, E] = useState(false);
  return (
    <div>
      <Cabecalho
        titulo="Taxas e regras"
        sub="Valores de simulação para novas fichas. Para personalizar, abra Clientes motoristas → Editar ficha e taxas."
      >
        <button className={principal} disabled={t.fechada} onClick={() => E(true)}>
          Editar padrões
        </button>
      </Cabecalho>
      <Caixa titulo="Valores padrão">
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          {Object.entries(campos).map(([k, v]) => (
            <div key={k}>
              <div className="text-xs text-muted-foreground">{v}</div>
              {t.padrao[k]}
            </div>
          ))}
        </div>
      </Caixa>
      {ed && (
        <Janela
          titulo="Novas fichas"
          fechar={() => E(false)}
          acao={(f) =>
            guardar('Alteração de padrões', () => {
              for (const k of Object.keys(campos)) t.padrao[k] = num(f, k);
              t.padrao.proteger = f.has('proteger');
            })
          }
        >
          <div className={grelha}>
            {Object.entries(campos).map(([k, v]) => (
              <C
                nome={k}
                titulo={v}
                key={k}
                tipo="number"
                max={v.includes('%') ? 100 : undefined}
                valor={t.padrao[k]}
              />
            ))}
            <C nome="proteger" tipo="check" titulo="Proteger renda do proprietário" valor={t.padrao.proteger} />
          </div>
        </Janela>
      )}
      <Caixa className="mt-4" titulo="Histórico do separador">
        <div className="p-3 text-xs space-y-2">
          {t.historico.length
            ? t.historico.map((v, i) => (
                <p key={i} className="break-all">
                  {v}
                </p>
              ))
            : 'Sem alterações'}
        </div>
      </Caixa>
      <Caixa titulo="Utilizadores e permissões" className="mt-5">
        <Tabela
          cab={[
            'Perfil',
            'Ver motoristas',
            'Ver NIF/IBAN',
            'Aprovar pedidos',
            'Marcar pagamentos',
            'Alterar regras',
          ]}
        >
          {[
            ['Administrador', true, true, true, true, true],
            ['Gestor de frota', true, false, true, false, false],
            ['Financeiro', true, true, false, true, false],
            ['Motorista (portal)', false, false, false, false, false],
          ].map(([perfil, ...v]) => (
            <tr key={perfil as string}>
              <Td className="font-medium">{perfil}</Td>
              {v.map((x, i) => (
                <Td key={i}>{x ? <Etiqueta tom="verde">Sim</Etiqueta> : <Etiqueta>Não</Etiqueta>}</Td>
              ))}
            </tr>
          ))}
        </Tabela>
        <NotaPlano>
          Pré-requisito: login no dashboard e na API (hoje a API não tem autenticação). Sem isto não se liga nada
          de pagamentos.
        </NotaPlano>
      </Caixa>
    </div>
  );
}
