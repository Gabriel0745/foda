import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { reais, dataHora, baixarCSV } from '../lib/format';

const iso = (d) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

function periodo(chave) {
  const hoje = new Date();
  const ini = new Date(hoje);
  if (chave === 'hoje') return [iso(hoje), iso(hoje)];
  if (chave === '7d') { ini.setDate(hoje.getDate() - 6); return [iso(ini), iso(hoje)]; }
  if (chave === '30d') { ini.setDate(hoje.getDate() - 29); return [iso(ini), iso(hoje)]; }
  if (chave === 'mes') return [iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), iso(hoje)];
  if (chave === 'mes_passado') {
    return [iso(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)), iso(new Date(hoje.getFullYear(), hoje.getMonth(), 0))];
  }
  return [iso(hoje), iso(hoje)];
}

const ATALHOS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['30d', '30 dias'], ['mes', 'Este mês'], ['mes_passado', 'Mês passado']];

export default function Relatorios() {
  const [atalho, setAtalho] = useState('mes');
  const [[ini, fim], setPer] = useState(periodo('mes'));
  const [r, setR] = useState(null);
  const [erro, setErro] = useState('');
  const [estoqueBaixo, setEstoqueBaixo] = useState([]);

  useEffect(() => {
    setR(null);
    supabase.rpc('relatorio_vendas', { p_inicio: ini, p_fim: fim }).then(({ data, error }) => {
      if (error) setErro(error.message); else { setErro(''); setR(data); }
    });
  }, [ini, fim]);

  useEffect(() => {
    supabase.from('produtos').select('nome, estoque, estoque_minimo').eq('ativo', true).order('estoque')
      .then(({ data }) => setEstoqueBaixo((data || []).filter((p) => p.estoque <= p.estoque_minimo)));
  }, []);

  async function exportar() {
    const inicio = new Date(`${ini}T00:00:00`).toISOString();
    const final = new Date(`${fim}T23:59:59.999`).toISOString();
    const { data, error } = await supabase.from('pedidos')
      .select('numero, pago_em, cliente_nome, bairro, metodo_pagamento, status_entrega, subtotal, frete, custo_entrega_real, taxa_mp, total, itens_pedido(nome_produto, quantidade, custo_unitario)')
      .eq('status_pagamento', 'pago').gte('pago_em', inicio).lte('pago_em', final).order('pago_em');
    if (error) return alert(error.message);
    if (!data.length) return alert('Nenhum pedido pago nesse período.');
    const f = (v) => (v === null || v === undefined ? '' : String(Number(v).toFixed(2)).replace('.', ','));
    baixarCSV(`vendas_${ini}_a_${fim}.csv`, data.map((p) => ({
      pedido: p.numero,
      data: dataHora(p.pago_em),
      cliente: p.cliente_nome,
      bairro: p.bairro,
      pagamento: p.metodo_pagamento,
      status: p.status_entrega,
      itens: p.itens_pedido.map((i) => `${i.quantidade}x ${i.nome_produto}`).join(' | '),
      produtos: f(p.subtotal),
      frete_cobrado: f(p.frete),
      custo_corrida: f(p.custo_entrega_real),
      taxa_mercado_pago: f(p.taxa_mp),
      custo_produtos: f(p.itens_pedido.reduce((s, i) => s + i.custo_unitario * i.quantidade, 0)),
      total: f(p.total),
    })));
  }

  const maxDia = Math.max(1, ...(r?.por_dia || []).map((d) => Number(d.faturamento)));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto font-display text-2xl">Relatórios</h1>
        <button onClick={exportar} className="btn-secundario">Exportar CSV (Excel)</button>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        {ATALHOS.map(([k, t]) => (
          <button key={k} onClick={() => { setAtalho(k); setPer(periodo(k)); }}
            className={`rounded-full border px-4 py-1.5 text-sm ${atalho === k ? 'border-baga bg-baga text-white' : 'border-linha bg-papel'}`}>{t}</button>
        ))}
        <input type="date" className="campo !w-auto" value={ini} onChange={(e) => { setAtalho(''); setPer([e.target.value, fim]); }} />
        <span className="text-suave">até</span>
        <input type="date" className="campo !w-auto" value={fim} onChange={(e) => { setAtalho(''); setPer([ini, e.target.value]); }} />
      </div>

      {erro && <p className="text-sm text-red-700">{erro}</p>}
      {!r && !erro && <p className="text-sm text-suave">Calculando…</p>}

      {r && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi t="Faturamento bruto" v={reais(r.faturamento)} />
            <Kpi t="Pedidos pagos" v={r.pedidos} />
            <Kpi t="Ticket médio" v={reais(r.ticket_medio)} />
            <Kpi t="Lucro estimado" v={reais(r.lucro_estimado)} destaque />
          </div>

          <div className="cartao mt-4 p-4">
            <h2 className="text-sm font-medium">Como o lucro é calculado</h2>
            <dl className="mt-3 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
              <Linha t="Vendas de produtos" v={reais(r.vendas_produtos)} />
              <Linha t="(−) Custo dos produtos" v={reais(r.custo_produtos)} />
              <Linha t="Frete cobrado dos clientes" v={reais(r.frete_cobrado)} />
              <Linha t="(−) Custo das corridas" v={reais(r.custo_entregas)} />
              <Linha t="(−) Taxas do Mercado Pago" v={reais(r.taxas_pagamento)} />
              <Linha t="= Lucro estimado" v={reais(r.lucro_estimado)} forte />
            </dl>
            <p className="mt-3 text-xs text-suave">
              Quando o custo da corrida não é preenchido no pedido, o sistema considera que custou o mesmo que o frete cobrado.
              Não inclui aluguel, embalagens, impostos e outras despesas fixas.
            </p>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="cartao p-4">
              <h2 className="text-sm font-medium">Faturamento por dia</h2>
              {r.por_dia.length === 0 && <p className="mt-3 text-sm text-suave">Sem vendas no período.</p>}
              <div className="mt-3 space-y-1.5">
                {r.por_dia.map((d) => (
                  <div key={d.dia} className="grid grid-cols-[52px_1fr_92px] items-center gap-2 text-xs">
                    <span className="text-suave">{d.dia.slice(8, 10)}/{d.dia.slice(5, 7)}</span>
                    <div className="h-5 rounded bg-rosa">
                      <div className="h-5 rounded bg-baga" style={{ width: `${(Number(d.faturamento) / maxDia) * 100}%` }} />
                    </div>
                    <span className="text-right">{reais(d.faturamento)} <span className="text-suave">({d.pedidos})</span></span>
                  </div>
                ))}
              </div>
            </div>

            <div className="cartao p-4">
              <h2 className="text-sm font-medium">Mais vendidos</h2>
              {r.mais_vendidos.length === 0 && <p className="mt-3 text-sm text-suave">Sem vendas no período.</p>}
              <ol className="mt-3 space-y-1.5 text-sm">
                {r.mais_vendidos.map((m, i) => (
                  <li key={m.nome} className="flex justify-between gap-2">
                    <span><span className="text-suave">{i + 1}.</span> {m.nome}</span>
                    <span className="text-suave">{m.quantidade} un · {reais(m.total)}</span>
                  </li>
                ))}
              </ol>
              {r.por_metodo.length > 0 && (
                <div className="mt-4 border-t border-linha pt-3 text-sm">
                  {r.por_metodo.map((m) => (
                    <Linha key={m.metodo} t={m.metodo === 'pix' ? 'Pix' : 'Cartão'} v={`${m.pedidos} pedidos · ${reais(m.total)}`} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <div className="cartao mt-4 p-4">
        <h2 className="text-sm font-medium">Estoque baixo</h2>
        {estoqueBaixo.length === 0
          ? <p className="mt-2 text-sm text-suave">Tudo certo com o estoque.</p>
          : (
            <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
              {estoqueBaixo.map((p) => (
                <li key={p.nome} className="flex justify-between"><span>{p.nome}</span><span className="font-medium text-alerta">{p.estoque} un</span></li>
              ))}
            </ul>
          )}
      </div>
    </div>
  );
}

const Kpi = ({ t, v, destaque }) => (
  <div className={`cartao p-4 ${destaque ? 'border-baga bg-rosa' : ''}`}>
    <p className="text-xs text-suave">{t}</p>
    <p className="mt-1 font-display text-2xl">{v}</p>
  </div>
);

const Linha = ({ t, v, forte }) => (
  <div className={`flex justify-between ${forte ? 'font-semibold' : ''}`}><dt className={forte ? '' : 'text-suave'}>{t}</dt><dd>{v}</dd></div>
);
