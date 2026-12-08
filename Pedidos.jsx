import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { reais, dataHora, telefoneFmt, STATUS_ENTREGA } from '../lib/format';

const ABAS = [
  { chave: 'ativos', texto: 'Em andamento', filtro: (q) => q.eq('status_pagamento', 'pago').in('status_entrega', ['novo', 'preparando', 'saiu_para_entrega']).order('pago_em', { ascending: true }) },
  { chave: 'entregues', texto: 'Entregues', filtro: (q) => q.eq('status_entrega', 'entregue').order('entregue_em', { ascending: false }).limit(50) },
  { chave: 'aguardando', texto: 'Aguardando pagamento', filtro: (q) => q.eq('status_pagamento', 'aguardando').order('criado_em', { ascending: false }).limit(50) },
  { chave: 'cancelados', texto: 'Cancelados', filtro: (q) => q.eq('status_entrega', 'cancelado').order('atualizado_em', { ascending: false }).limit(50) },
];

export const enderecoTexto = (p) =>
  `${p.rua}, ${p.numero_endereco}${p.complemento ? ` - ${p.complemento}` : ''} - ${p.bairro}${p.referencia ? ` (Ref.: ${p.referencia})` : ''}`;

export default function Pedidos() {
  const { versao } = useOutletContext();
  const [aba, setAba] = useState('ativos');
  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [recarregar, setRecarregar] = useState(0);

  useEffect(() => {
    const def = ABAS.find((a) => a.chave === aba);
    def.filtro(supabase.from('pedidos').select('*, itens_pedido(*)')).then(({ data, error }) => {
      if (error) console.error(error);
      setPedidos(data || []);
      setCarregando(false);
    });
  }, [aba, versao, recarregar]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap gap-2">
        {ABAS.map((a) => (
          <button key={a.chave} onClick={() => { setAba(a.chave); setCarregando(true); }}
            className={`rounded-full border px-4 py-1.5 text-sm ${aba === a.chave ? 'border-baga bg-baga text-white' : 'border-linha bg-papel'}`}>
            {a.texto}
          </button>
        ))}
      </div>

      {carregando && <p className="text-sm text-suave">Carregando…</p>}
      {!carregando && pedidos.length === 0 && (
        <p className="cartao p-8 text-center text-sm text-suave">
          {aba === 'ativos' ? 'Nenhum pedido em andamento. Ligue o alerta sonoro para ser avisado quando chegar um.' : 'Nada por aqui.'}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {pedidos.map((p) => <CartaoPedido key={p.id} p={p} onMudou={() => setRecarregar((r) => r + 1)} />)}
      </div>
    </div>
  );
}

function CartaoPedido({ p, onMudou }) {
  const [link, setLink] = useState(p.link_rastreio || '');
  const [custo, setCusto] = useState(p.custo_entrega_real ?? '');
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const st = STATUS_ENTREGA[p.status_entrega];

  async function atualizar(campos) {
    setSalvando(true);
    const { error } = await supabase.from('pedidos').update(campos).eq('id', p.id);
    setSalvando(false);
    if (error) alert('Erro: ' + error.message);
    else onMudou();
  }

  async function copiarEndereco() {
    const txt = `${p.cliente_nome} - ${telefoneFmt(p.cliente_telefone)}\n${enderecoTexto(p)}`;
    try { await navigator.clipboard.writeText(txt); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { prompt('Copie o endereço:', txt); }
  }

  async function saiuParaEntrega() {
    if (link && !/^https?:\/\//i.test(link)) return alert('O link de rastreio deve começar com http:// ou https://');
    await atualizar({
      status_entrega: 'saiu_para_entrega',
      link_rastreio: link || null,
      custo_entrega_real: custo === '' ? null : Number(String(custo).replace(',', '.')),
    });
    const linkPedido = `${window.location.origin}/pedido/${p.id}?c=${p.codigo_acesso}`;
    const msg = `Olá, ${p.cliente_nome.split(' ')[0]}! Seu pedido #${p.numero} saiu para entrega 🛵` +
      (link ? `\nAcompanhe o entregador: ${link}` : '') +
      `\nDetalhes do pedido: ${linkPedido}`;
    window.open(`https://wa.me/55${p.cliente_telefone}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function cancelar() {
    const aviso = p.status_pagamento === 'pago'
      ? 'Cancelar este pedido? O estoque será devolvido. ATENÇÃO: o reembolso ao cliente deve ser feito no painel do Mercado Pago.'
      : 'Cancelar este pedido?';
    if (!confirm(aviso)) return;
    const { error } = await supabase.rpc('admin_cancelar_pedido', { p_id: p.id });
    if (error) alert('Erro: ' + error.message); else onMudou();
  }

  return (
    <article className={`cartao flex flex-col p-4 ${p.status_entrega === 'novo' ? 'ring-2 ring-baga' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-xl">#{p.numero}</p>
          <p className="text-xs text-suave">{dataHora(p.pago_em || p.criado_em)} · {p.metodo_pagamento === 'pix' ? 'Pix' : 'Cartão'}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${st?.cor}`}>{st?.texto}</span>
      </div>

      {p.alerta_estoque && (
        <p className="mt-3 rounded-lg bg-alerta/10 p-2 text-xs text-alerta">
          Atenção: o estoque não era suficiente para todos os itens. Confira antes de separar.
        </p>
      )}

      <div className="mt-3 rounded-xl bg-creme p-3 text-sm">
        <p className="font-medium">{p.cliente_nome}</p>
        <a className="text-baga underline" href={`https://wa.me/55${p.cliente_telefone}`} target="_blank" rel="noreferrer">
          {telefoneFmt(p.cliente_telefone)}
        </a>
        <p className="mt-1 text-suave">{enderecoTexto(p)}</p>
        {p.observacoes && <p className="mt-1 italic text-suave">Obs.: {p.observacoes}</p>}
        <button onClick={copiarEndereco} className="btn-secundario mt-2 !px-3 !py-1.5 text-xs">
          {copiado ? 'Copiado!' : 'Copiar endereço para a 99'}
        </button>
      </div>

      <ul className="mt-3 space-y-1 text-sm">
        {p.itens_pedido.map((i) => (
          <li key={i.id} className="flex justify-between gap-2"><span><b>{i.quantidade}×</b> {i.nome_produto}</span><span className="text-suave">{reais(i.subtotal)}</span></li>
        ))}
        <li className="flex justify-between border-t border-linha pt-1 text-suave"><span>Frete cobrado</span><span>{reais(p.frete)}</span></li>
        <li className="flex justify-between font-semibold"><span>Total</span><span>{reais(p.total)}</span></li>
      </ul>

      <div className="mt-4 space-y-2">
        {p.status_entrega === 'novo' && (
          <button disabled={salvando} onClick={() => atualizar({ status_entrega: 'preparando' })} className="btn-primario w-full">Começar a separar</button>
        )}

        {p.status_entrega === 'preparando' && (
          <div className="space-y-2 rounded-xl border border-linha p-3">
            <p className="text-xs text-suave">Chame a 99Entrega no app, depois preencha:</p>
            <input className="campo" placeholder="Link de acompanhamento da corrida" value={link} onChange={(e) => setLink(e.target.value)} />
            <input className="campo" placeholder="Quanto custou a corrida? (ex: 9,50)" inputMode="decimal" value={custo} onChange={(e) => setCusto(e.target.value)} />
            <button disabled={salvando} onClick={saiuParaEntrega} className="btn-primario w-full">Saiu para entrega + avisar no WhatsApp</button>
          </div>
        )}

        {p.status_entrega === 'saiu_para_entrega' && (
          <>
            {p.link_rastreio && <a href={p.link_rastreio} target="_blank" rel="noreferrer" className="btn-secundario w-full">Ver rastreio</a>}
            <button disabled={salvando} onClick={() => atualizar({ status_entrega: 'entregue' })} className="btn-primario w-full">Marcar como entregue</button>
          </>
        )}

        <div className="flex gap-2">
          <button onClick={() => imprimirComanda(p)} className="btn-secundario flex-1 !py-1.5 text-xs">Imprimir comanda</button>
          {!['entregue', 'cancelado'].includes(p.status_entrega) && (
            <button onClick={cancelar} className="btn-perigo flex-1 !py-1.5 text-xs">Cancelar</button>
          )}
        </div>
      </div>
    </article>
  );
}

function imprimirComanda(p) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const w = window.open('', '_blank', 'width=380,height=600');
  if (!w) return;
  w.document.write(`<html><head><title>Pedido #${p.numero}</title>
  <style>body{font-family:monospace;font-size:13px;padding:8px;max-width:300px}h1{font-size:18px;margin:0 0 4px}hr{border:0;border-top:1px dashed #000}td{padding:2px 0}</style></head><body>
  <h1>PEDIDO #${p.numero}</h1>${esc(dataHora(p.pago_em || p.criado_em))}<hr>
  <b>${esc(p.cliente_nome)}</b><br>${esc(telefoneFmt(p.cliente_telefone))}<br>${esc(enderecoTexto(p))}
  ${p.observacoes ? `<br><i>Obs.: ${esc(p.observacoes)}</i>` : ''}<hr>
  <table width="100%">${p.itens_pedido.map((i) => `<tr><td>${i.quantidade}x ${esc(i.nome_produto)}</td><td align="right">${reais(i.subtotal)}</td></tr>`).join('')}
  <tr><td>Entrega</td><td align="right">${reais(p.frete)}</td></tr><tr><td><b>TOTAL</b></td><td align="right"><b>${reais(p.total)}</b></td></tr></table>
  <hr>Pago via ${p.metodo_pagamento === 'pix' ? 'Pix' : 'Cartão'}
  <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
}
