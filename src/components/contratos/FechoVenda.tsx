import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/operacoes/shared";
import {
  errorMessage,
  useCarros,
  useUpdateCarroField,
  useVendasContratos,
} from "@/hooks/useOperacoes";
import { createCentral, uploadFatura } from "@/lib/operacoes/central";
import { FONTES, dataPt, fonteDaLead } from "@/lib/operacoes/contratos";
import { eur, ivaVenda, toNum } from "@/lib/operacoes/custos";
import { nomeCarro } from "@/lib/operacoes/identidadeViatura";
import type { Contrato } from "@/lib/operacoes/types";
import { gravarCampos, numOuNull, round2 } from "@/lib/operacoes/vendaDetalhes";
import type { Lead } from "@/lib/leads";
import { cn } from "@/lib/utils";

function F({
  label,
  children,
  falta,
}: {
  label: string;
  children: React.ReactNode;
  falta?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span
        className={cn(
          "text-[11px]",
          falta ? "text-amber-500" : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      {children}
    </label>
  );
}

const cls = "h-8 text-xs";

/**
 * Fecho da venda, feito pela comercial no contrato de compra. Só o que a comercial sabe:
 * cliente, titular, tipo de cliente, viatura e preço, fonte, entrada inicial, comprovativo do crédito e slot.
 * Ao gravar: completa o contrato, cria a ficha do titular, regista a venda no Financeiro como provisória
 * (IVA da ficha da viatura; a fatura associa-se depois), passa a viatura a Vendido,
 * termina o aluguer em curso do cliente e, se ficar em slot, cria o contrato de slot.
 */
export function FechoVenda({
  contrato: c,
  lead,
}: {
  contrato: Contrato;
  lead?: Lead;
}) {
  const qc = useQueryClient();
  const { data: carros = [] } = useCarros();
  const { data: contratos = [] } = useVendasContratos();
  const updateCarro = useUpdateCarroField();

  // Clientes já existentes (um por contacto do CRM), para escolher quem fica com o carro.
  const clientesExistentes = useMemo(() => {
    const m = new Map<string, Contrato>();
    for (const x of contratos)
      if (x.ghl_contact_id && x.id !== c.id && !m.has(x.ghl_contact_id))
        m.set(x.ghl_contact_id, x);
    return [...m.values()].sort((a, b) =>
      a.cliente_nome.localeCompare(b.cliente_nome),
    );
  }, [contratos, c.id]);

  // Cliente: '' = o contacto deste contrato; senão o ghl_contact_id de um cliente existente.
  const [clienteContacto, setClienteContacto] = useState("");
  const clienteOutro = clientesExistentes.find(
    (x) => x.ghl_contact_id === clienteContacto,
  );
  const clienteNome = clienteOutro?.cliente_nome || c.cliente_nome;
  const [titularOutro, setTitularOutro] = useState(false);
  const [titular, setTitular] = useState(lead?.nome || c.cliente_nome);
  const titularNome = (
    titularOutro || clienteOutro ? titular : clienteNome
  ).trim();
  const [tipoCliente, setTipoCliente] = useState<string>(c.tipo_cliente || "");

  const [carroId, setCarroId] = useState(c.carro_id ? String(c.carro_id) : "");
  const carro = carros.find((x) => String(x.id) === carroId);
  const precoFicha =
    carro?.preco_venda != null && carro.preco_venda !== ""
      ? toNum(carro.preco_venda)
      : null;
  // Preço: o da ficha da viatura; a comercial só o muda se houve desconto.
  const [preco, setPreco] = useState<string | null>(null);
  const total =
    preco ??
    (precoFicha != null
      ? String(precoFicha)
      : c.valor_total != null
        ? String(c.valor_total)
        : "");
  const ivaFicha = carro ? ivaVenda(carro) : null;
  const [ivaEsc, setIvaEsc] = useState("");
  const iva = ivaFicha != null ? String(ivaFicha) : ivaEsc;

  const [fonte, setFonte] = useState(
    fonteDaLead(c.fonte) || fonteDaLead(lead?.fonte),
  );
  const [entrada, setEntrada] = useState("");
  const [comprovativo, setComprovativo] = useState<File | null>(null);
  const [slot, setSlot] = useState<"" | "sim" | "nao">("");
  const [slotSemanal, setSlotSemanal] = useState("");

  // Aluguer em curso do cliente: termina na data da venda.
  const contactoCliente = clienteOutro?.ghl_contact_id || c.ghl_contact_id;
  const aluguerAberto = contactoCliente
    ? contratos.find(
        (x) =>
          x.tipo === "aluguer" &&
          !x.data_saida &&
          x.ghl_contact_id === contactoCliente,
      )
    : undefined;
  const [terminarAluguer, setTerminarAluguer] = useState(true);
  const [aGuardar, setAGuardar] = useState(false);

  const data =
    c.data_entrada?.slice(0, 10) || new Date().toISOString().slice(0, 10);
  const t = toNum(total);
  const semIva = iva === "" || !t ? null : round2(t / (1 + Number(iva) / 100));
  const desconto =
    precoFicha != null && t > 0 && t < precoFicha ? round2(precoFicha - t) : 0;

  async function gravar() {
    if (!titularNome)
      return toast.error("Indique o titular da fatura/crédito.");
    if (!tipoCliente) return toast.error("Escolha o tipo de cliente.");
    if (!carro) return toast.error("Escolha a viatura vendida.");
    if (!t) return toast.error("Indique o preço de venda.");
    if (iva === "")
      return toast.error("A viatura não tem IVA da venda na ficha: escolha-o.");
    if (!fonte) return toast.error("Escolha a fonte.");
    if (!slot) return toast.error("Indique se o cliente fica em slot.");
    setAGuardar(true);
    try {
      const comp = comprovativo ? await uploadFatura(comprovativo, data) : null;
      const [cli] = await createCentral<{ id: number }>("clientes", {
        nome: titularNome,
        ...(titularNome === (lead?.nome || "").trim()
          ? { email: lead?.email || null, telefone: lead?.telemovel || null }
          : {}),
      });
      await gravarCampos("vendas", c.id, {
        carro_id: carro.id,
        data_saida: data,
        valor_total: round2(t),
        valor_faturado: round2(t),
        fonte,
        tipo_cliente: tipoCliente,
        ...(clienteOutro
          ? {
              cliente_nome: clienteOutro.cliente_nome,
              ghl_contact_id: clienteOutro.ghl_contact_id,
            }
          : {}),
        entrada_inicial: numOuNull(entrada),
        ...(cli?.id ? { cliente_id: cli.id } : {}),
      });
      await createCentral("financeiro", {
        carro_id: carro.id,
        venda_id: c.id,
        data,
        tipo: "Venda",
        categoria: "Venda de viatura",
        descricao: `Venda da viatura ${[carro.matricula, nomeCarro(carro)].filter(Boolean).join(" · ")}`,
        contraparte: titularNome,
        centro_custo: "Stand",
        valor: round2(t),
        valor_sem_iva: semIva,
        iva: round2(t - (semIva ?? t)),
        ghl_lead_id: c.ghl_opportunity_id || null,
        estado_validacao: "provisorio",
      });
      if (cli?.id) await updateCarro(carro, "cliente_id", cli.id);
      if (ivaFicha == null) await updateCarro(carro, "iva_venda", Number(iva));
      if ((carro.data_venda || "").slice(0, 10) !== data)
        await updateCarro(carro, "data_venda", data);
      if (carro.estado !== "Vendido")
        await updateCarro(carro, "estado", "Vendido");
      if (aluguerAberto && terminarAluguer) {
        await gravarCampos("vendas", aluguerAberto.id, {
          data_saida: data,
          motivo_saida: "comprou viatura",
        });
      }
      if (slot === "sim") {
        await createCentral("vendas", {
          tipo: "slot",
          carro_id: null,
          motorista_id: clienteOutro?.motorista_id ?? c.motorista_id ?? null,
          ghl_contact_id: contactoCliente || null,
          cliente_nome: clienteNome,
          data_entrada: data,
          valor_semanal: numOuNull(slotSemanal),
          fonte: "Cliente existente",
          tipo_cliente: tipoCliente,
          registado_por: "fecho-venda",
        });
      }
      // O comprovativo grava-se no fim: se a coluna ainda não existir, o resto já ficou feito.
      if (comp) {
        try {
          await gravarCampos("vendas", c.id, {
            comprovativo_credito: comp,
            comprovativo_credito_nome: comprovativo!.name,
          });
        } catch (e) {
          toast.warning(
            `Venda fechada, mas o comprovativo não ficou ligado ao contrato: ${errorMessage(e)}`,
          );
        }
      }
      await Promise.all(
        ["financeiro", "vendas", "vendas_margem", "clientes", "carros"].map(
          (k) => qc.invalidateQueries({ queryKey: ["central", k] }),
        ),
      );
      toast.success(
        "Venda fechada e registada no Financeiro (provisória até associar a fatura).",
      );
    } catch (e) {
      toast.error(`Erro ao fechar a venda: ${errorMessage(e)}`);
    } finally {
      setAGuardar(false);
    }
  }

  return (
    <section
      className="space-y-3"
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
      }}
    >
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Cliente (quem fica com o carro)">
          <NativeSelect
            className={cn(cls, "w-full")}
            value={clienteContacto}
            onChange={(e) => setClienteContacto(e.target.value)}
          >
            <option value="">{c.cliente_nome} (contacto deste negócio)</option>
            {clientesExistentes.map((x) => (
              <option key={x.ghl_contact_id!} value={x.ghl_contact_id!}>
                {x.cliente_nome} · já cliente
              </option>
            ))}
          </NativeSelect>
        </F>
        <F label="Titular (fatura / crédito)">
          {clienteOutro || titularOutro ? (
            <Input
              className={cls}
              value={titular}
              onChange={(e) => setTitular(e.target.value)}
            />
          ) : (
            <div className="flex h-8 items-center gap-2 text-xs">
              <span>o próprio cliente</span>
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => setTitularOutro(true)}
              >
                outra pessoa?
              </button>
            </div>
          )}
        </F>
        <F label="Tipo de cliente" falta={!tipoCliente}>
          <NativeSelect
            className={cn(cls, "w-full")}
            value={tipoCliente}
            onChange={(e) => setTipoCliente(e.target.value)}
          >
            <option value="">— escolher —</option>
            <option value="TVDE">Motorista TVDE</option>
            <option value="Investidor">Investidor</option>
            <option value="Particular">Particular</option>
          </NativeSelect>
        </F>
      </div>
      {aluguerAberto && (
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={terminarAluguer}
            onChange={(e) => setTerminarAluguer(e.target.checked)}
          />
          Terminar o aluguer #{aluguerAberto.id} (desde{" "}
          {dataPt(aluguerAberto.data_entrada)}) a {dataPt(data)}, motivo
          "comprou viatura"
        </label>
      )}

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Carro vendido" falta={!carro}>
          <NativeSelect
            className={cn(cls, "w-full")}
            value={carroId}
            onChange={(e) => {
              setCarroId(e.target.value);
              setPreco(null);
            }}
          >
            <option value="">— escolher —</option>
            {carros
              .filter((x) => x.estado !== "Vendido" || String(x.id) === carroId)
              .sort((a, b) =>
                (a.matricula || "").localeCompare(b.matricula || ""),
              )
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {[x.matricula, nomeCarro(x)].filter(Boolean).join(" · ")}
                </option>
              ))}
          </NativeSelect>
        </F>
        <F label="Preço de venda (€, c/ IVA)" falta={!t}>
          <Input
            className={cls}
            inputMode="decimal"
            value={total}
            onChange={(e) => setPreco(e.target.value)}
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            {desconto > 0
              ? `Desconto de ${eur(desconto)} sobre a ficha`
              : precoFicha != null
                ? "Preço da ficha · mude se houve desconto"
                : ""}
          </p>
        </F>
        {carro && ivaFicha == null && (
          <F label="IVA da venda (falta na ficha)" falta={iva === ""}>
            <NativeSelect
              className={cn(cls, "w-full")}
              value={ivaEsc}
              onChange={(e) => setIvaEsc(e.target.value)}
            >
              <option value="">— escolher —</option>
              <option value="23">23%</option>
              <option value="0">0%</option>
            </NativeSelect>
          </F>
        )}
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Fonte" falta={!fonte}>
          <NativeSelect
            className={cn(cls, "w-full")}
            value={fonte}
            onChange={(e) => setFonte(e.target.value)}
          >
            <option value="">— escolher —</option>
            {FONTES.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </NativeSelect>
          {c.fonte && (
            <p className="mt-1 text-[11px] text-muted-foreground">
              No CRM: {c.fonte}
            </p>
          )}
        </F>
        <F label="Entrada inicial (€)">
          <Input
            className={cls}
            inputMode="decimal"
            value={entrada}
            onChange={(e) => setEntrada(e.target.value)}
          />
        </F>
        <F label="Comprovativo do crédito (intermediário)">
          <Input
            type="file"
            accept="application/pdf,image/*"
            className={cn(cls, "file:mr-2 file:text-xs")}
            onChange={(e) => setComprovativo(e.target.files?.[0] || null)}
          />
        </F>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-3">
        <F label="Fica em slot connosco?" falta={!slot}>
          <NativeSelect
            className={cn(cls, "w-full")}
            value={slot}
            onChange={(e) => setSlot(e.target.value as typeof slot)}
          >
            <option value="">— escolher —</option>
            <option value="sim">Sim</option>
            <option value="nao">Não</option>
          </NativeSelect>
        </F>
        {slot === "sim" && (
          <F label="Valor do slot (€/semana)">
            <Input
              className={cls}
              inputMode="decimal"
              value={slotSemanal}
              onChange={(e) => setSlotSemanal(e.target.value)}
            />
          </F>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-[11px] text-muted-foreground">
          A venda fica registada no Financeiro como provisória até se associar a
          fatura.
        </p>
        <Button
          type="button"
          size="sm"
          disabled={aGuardar}
          onClick={() => void gravar()}
        >
          {aGuardar ? "A gravar…" : "Fechar venda"}
        </Button>
      </div>
    </section>
  );
}
