import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Cabecalho, Caixa, Tabela, Td, Etiqueta, NotaPlano } from './ui';

function Linha({ r, d, children }: { r: string; d?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border py-3 last:border-0">
      <div>
        <div className="text-sm text-foreground">{r}</div>
        {d && <div className="text-xs text-muted-foreground">{d}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
const Num = ({ v, suf }: { v: string; suf: string }) => (
  <div className="flex items-center gap-1.5">
    <Input defaultValue={v} className="h-8 w-20 text-right" />
    <span className="text-xs text-muted-foreground">{suf}</span>
  </div>
);

export default function Regras() {
  return (
    <div>
      <Cabecalho titulo="Motoristas e pagamentos" sub="Valores padrão aplicados a cada novo contrato. Cada ficha pode ter exceções; nada aqui é retroativo." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Caixa titulo="Taxas padrão">
          <Linha r="Aluguer semanal padrão" d="Valor por viatura vem da ficha da viatura"><Num v="—" suf="€" /></Linha>
          <Linha r="Taxa admin — Slot" d="Valor fixo semanal"><Num v="35" suf="€ + IVA" /></Linha>
          <Linha r="Taxa admin — percentagem" d="Contratos de partilha de receita"><Num v="—" suf="%" /></Linha>
          <Linha r="Acréscimo sobre cartões PRIO / PRIO.E"><Num v="—" suf="%" /></Linha>
          <Linha r="Taxa bancária por transferência"><Num v="—" suf="€" /></Linha>
          <NotaPlano>Valores a preencher com o Duarte — não copiados do Frota360 para não assumir números.</NotaPlano>
        </Caixa>

        <Caixa titulo="Impostos">
          <Linha r="IVA descontado ao motorista" d="Sobre a base das plataformas"><Num v="—" suf="%" /></Linha>
          <Linha r="Empresa retém IRS" d="Por tipo de contrato"><Switch /></Linha>
          <Linha r="IVA das faturas da empresa é pago pela empresa"><Switch /></Linha>
          <Linha r="IVA nos repasses a proprietários"><Switch /></Linha>
          <NotaPlano>A confirmar com a contabilidade antes de implementar.</NotaPlano>
        </Caixa>

        <Caixa titulo="Saldos negativos">
          <Linha r="Transitar para a semana seguinte" d="Comportamento por defeito"><Switch defaultChecked /></Linha>
          <Linha r="Fechar a zero abaixo de" d="Negativos pequenos são perdoados"><Num v="—" suf="€" /></Linha>
          <Linha r="Descontar na caução após" d="Semanas seguidas em negativo"><Num v="—" suf="semanas" /></Linha>
          <Linha r="Propor plano de pagamento" d="Cria um financiamento com o valor em dívida"><Switch /></Linha>
        </Caixa>

        <Caixa titulo="Comunicação com motoristas">
          <Linha r="Enviar extrato ao fechar a semana" d="Email + notificação no portal"><Switch defaultChecked /></Linha>
          <Linha r="Avisar pagamento feito" d="Com comprovativo anexo"><Switch defaultChecked /></Linha>
          <Linha r="Lembrete de documentos a expirar" d="30 dias antes"><Switch defaultChecked /></Linha>
          <Linha r="Resposta a pedidos (aprovado / rejeitado)"><Switch defaultChecked /></Linha>
        </Caixa>
      </div>

      <Caixa titulo="Utilizadores e permissões" className="mt-5">
        <Tabela cab={['Perfil', 'Ver motoristas', 'Ver NIF/IBAN', 'Aprovar pedidos', 'Marcar pagamentos', 'Alterar regras']}>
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
        <NotaPlano>Pré-requisito: login no dashboard e na API (hoje a API não tem autenticação). Sem isto não se liga nada de pagamentos.</NotaPlano>
      </Caixa>
    </div>
  );
}
