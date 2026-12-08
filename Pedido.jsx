import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useConfig } from '../lib/loja';
import { reais } from '../lib/format';
import Cabecalho from '../components/Cabecalho';

const ETAPAS = [
  { chave: 'pago', texto: 'Pagamento confirmado' },
  { chave: 'preparando', texto: 'Separando seus produtos' },
  { chave: 'saiu_para_entrega', texto: 'Saiu para entrega' },
  { chave: 'entregue', texto: 'Entregue' },
];

function etapaAtual(p) {
  if (p.status_pagamento !== 'pago') return -1;
  return { novo: 0, preparando: 1, saiu_para_entrega: 2, entregue: 3 }[p.status_entrega] ?? 0;
}

export default function Pedido() {
  const { id } = useParams();
  const [qs] = useSearchParams();
  const codigo = qs.get('c') || '';
  const cfg = useConfig();
  const [p, setP] = useState(undefined);
  const [copiado, setCopiado] = useState(false);
  const [agora, setAgora] = useState(Date.now());

  useEffect(() => {
    let ativo = true;
    let timer;
    const buscar = async () => {
      const { data } = await supabase.rpc('consultar_pedido', { p_id: id, p_codigo: codigo });
      if (!ativo) return;
      setP(data ?? null);
      const final = !data || data.status_entrega === 'entregue' || data.status_entrega === 'cancelado';
      if (!final) timer = setTimeout(buscar, data.status_pagamento === 'aguardando' ? 4000 : 20000);
    };
    buscar();
    return () => { ativo = false; clearTimeout(timer); };
  }, [id, codigo]);

  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (p === undefined) return <Tela cfg={cfg}><p className="text-sm text-suave">Carregando pedido…</p></Tela>;
  if (p === null) return <Tela cfg={cfg}><p className="text-sm">Pedido não encontrado. Confira o link recebido.</p></Tela>;

  const etapa = etapaAtual(p);
  const restante = p.pix_expira_em ? Math.max(0, new Date(p.pix_expira_em).getTime() - agora) : 0;
  const mm = String(Math.floor(restante / 60000)).padStart(2, '0');
  const ss = String(Math.floor((restante % 60000) / 1000)).padStart(2, '0');

  async function copiar() {
    try { await navigator.clipboard.writeText(p.pix_copia_cola); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch { /* */ }
  }

  return (
    <Tela cfg={cfg}>
      <p className="text-xs uppercase tracking-[0.2em] text-baga">Pedido #{p.numero}</p>
      <h1 className="mt-2 font-display text-3xl">
        {p.status_entrega === 'cancelado' ? 'Pedido cancelado'
          : p.status_pagamento === 'aguardando' ? 'Falta só o pagamento'
          : `Obrigada, ${p.cliente_nome}!`}
      </h1>

      {p.status_pagamento === 'aguardando' && p.metodo_pagamento === 'pix' && p.pix_copia_cola && (
        <section className="cartao mt-6 p-5 text-center">
          <p className="text-sm text-suave">Abra o app do seu banco e pague com Pix</p>
          <img src={`data:image/png;base64,${p.pix_qr_base64}`} alt="QR Code Pix"
            className="mx-auto my-4 h-56 w-56 rounded-xl border border-linha" />
          <p className="text-2xl font-semibold">{reais(p.total)}</p>
          <button onClick={copiar} className="btn-primario mt-4 w-full">
            {copiado ? 'Código copiado!' : 'Copiar código Pix (copia e cola)'}
          </button>
          <p className="mt-3 text-xs text-suave">
            {restante > 0 ? `Expira em ${mm}:${ss}. Esta tela atualiza sozinha quando o pagamento cair.` : 'Este Pix expirou. Faça um novo pedido.'}
          </p>
        </section>
      )}

      {p.status_pagamento === 'aguardando' && p.metodo_pagamento === 'cartao' && (
        <p className="mt-4 rounded-xl bg-rosa p-4 text-sm">
          Estamos aguardando a confirmação do Mercado Pago. Esta página atualiza sozinha.
        </p>
      )}

      {etapa >= 0 && p.status_entrega !== 'cancelado' && (
        <ol className="cartao mt-6 space-y-4 p-5">
          {ETAPAS.map((e, i) => (
            <li key={e.chave} className="flex items-center gap-3">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                i <= etapa ? 'bg-baga text-white' : 'border border-linha text-suave'}`}>{i + 1}</span>
              <span className={`text-sm ${i <= etapa ? 'font-medium' : 'text-suave'}`}>{e.texto}</span>
            </li>
          ))}
          {p.link_rastreio && p.status_entrega === 'saiu_para_entrega' && (
            <a href={p.link_rastreio} target="_blank" rel="noreferrer" className="btn-primario w-full">
              Acompanhar entregador
            </a>
          )}
        </ol>
      )}

      <section className="cartao mt-6 p-5">
        <h2 className="font-display text-lg">Itens</h2>
        <ul className="mt-3 space-y-1.5 text-sm">
          {p.itens.map((i, k) => (
            <li key={k} className="flex justify-between"><span className="text-suave">{i.quantidade}× {i.nome}</span><span>{reais(i.subtotal)}</span></li>
          ))}
          <li className="flex justify-between border-t border-linha pt-2"><span className="text-suave">Entrega ({p.bairro})</span><span>{reais(p.frete)}</span></li>
          <li className="flex justify-between font-semibold"><span>Total</span><span>{reais(p.total)}</span></li>
        </ul>
      </section>

      <p className="mt-6 text-center text-xs text-suave">
        Guarde o link desta página para acompanhar seu pedido.
        {cfg?.whatsapp && (<> Dúvidas? <a className="text-baga underline" href={`https://wa.me/55${cfg.whatsapp}?text=${encodeURIComponent(`Olá! Sobre meu pedido #${p.numero}`)}`} target="_blank" rel="noreferrer">WhatsApp</a></>)}
      </p>
    </Tela>
  );
}

function Tela({ cfg, children }) {
  return (
    <>
      <Cabecalho nome={cfg?.nome_loja} mostrarCarrinho={false} />
      <main className="mx-auto max-w-lg px-4 py-8">
        {children}
        <Link to="/" className="mt-8 block text-center text-sm text-suave hover:text-baga">Voltar à loja</Link>
      </main>
    </>
  );
}
