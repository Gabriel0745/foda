import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useCarrinho } from '../lib/carrinho';
import { useConfig } from '../lib/loja';
import { reais } from '../lib/format';
import Cabecalho from '../components/Cabecalho';

async function mensagemDeErro(error) {
  try {
    const corpo = await error.context.json();
    if (corpo?.erro) return corpo.erro;
  } catch { /* sem corpo */ }
  return 'Não foi possível concluir. Verifique sua conexão e tente novamente.';
}

export default function Checkout() {
  const { itens, subtotal, limpar } = useCarrinho();
  const cfg = useConfig();
  const nav = useNavigate();
  const [zonas, setZonas] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [f, setF] = useState({
    nome: '', telefone: '', email: '', rua: '', numero: '', complemento: '', referencia: '',
    zona_id: '', observacoes: '', metodo: 'pix',
  });

  useEffect(() => {
    supabase.from('zonas_entrega').select('*').eq('ativo', true).order('bairro').then(({ data }) => setZonas(data || []));
  }, []);

  if (!itens.length && !enviando) return <Navigate to="/" replace />;

  const zona = zonas.find((z) => String(z.id) === String(f.zona_id));
  const frete = zona ? Number(zona.valor) : 0;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setEnviando(true);
    const { data, error } = await supabase.functions.invoke('criar-pedido', {
      body: {
        itens: itens.map((i) => ({ produto_id: i.id, quantidade: i.qtd })),
        cliente: { nome: f.nome, telefone: f.telefone, email: f.email },
        endereco: { rua: f.rua, numero: f.numero, complemento: f.complemento, referencia: f.referencia },
        zona_id: Number(f.zona_id),
        observacoes: f.observacoes,
        metodo: f.metodo,
      },
    });
    if (error) {
      setErro(await mensagemDeErro(error));
      setEnviando(false);
      return;
    }
    limpar();
    if (data.checkout_url) {
      window.location.href = data.checkout_url;
    } else {
      nav(`/pedido/${data.pedido_id}?c=${data.codigo}`, { replace: true });
    }
  }

  return (
    <>
      <Cabecalho nome={cfg?.nome_loja} mostrarCarrinho={false} />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link to="/" className="text-sm text-suave hover:text-baga">← Continuar comprando</Link>
        <h1 className="mt-3 font-display text-3xl">Finalizar compra</h1>

        <form onSubmit={enviar} className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <Secao titulo="Seus dados">
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome completo" className="sm:col-span-2">
                  <input className="campo" required minLength={3} value={f.nome} onChange={set('nome')} autoComplete="name" />
                </Campo>
                <Campo rotulo="WhatsApp (com DDD)">
                  <input className="campo" required inputMode="tel" value={f.telefone} onChange={set('telefone')} autoComplete="tel" placeholder="(00) 90000-0000" />
                </Campo>
                <Campo rotulo="E-mail">
                  <input className="campo" required type="email" value={f.email} onChange={set('email')} autoComplete="email" />
                </Campo>
              </div>
            </Secao>

            <Secao titulo="Endereço de entrega">
              <div className="grid gap-3 sm:grid-cols-6">
                <Campo rotulo="Bairro" className="sm:col-span-6">
                  <select className="campo" required value={f.zona_id} onChange={set('zona_id')}>
                    <option value="">Selecione seu bairro</option>
                    {zonas.map((z) => (
                      <option key={z.id} value={z.id}>{z.bairro} — {reais(z.valor)} ({z.prazo})</option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Rua" className="sm:col-span-4">
                  <input className="campo" required value={f.rua} onChange={set('rua')} autoComplete="address-line1" />
                </Campo>
                <Campo rotulo="Número" className="sm:col-span-2">
                  <input className="campo" required value={f.numero} onChange={set('numero')} />
                </Campo>
                <Campo rotulo="Complemento" className="sm:col-span-3">
                  <input className="campo" value={f.complemento} onChange={set('complemento')} placeholder="Apto, bloco…" />
                </Campo>
                <Campo rotulo="Ponto de referência" className="sm:col-span-3">
                  <input className="campo" value={f.referencia} onChange={set('referencia')} />
                </Campo>
                <Campo rotulo="Observações (opcional)" className="sm:col-span-6">
                  <textarea className="campo" rows={2} value={f.observacoes} onChange={set('observacoes')} />
                </Campo>
              </div>
              <p className="mt-3 text-xs text-suave">Não achou seu bairro? Fale com a gente no WhatsApp.</p>
            </Secao>

            <Secao titulo="Pagamento">
              <div className="grid gap-3 sm:grid-cols-2">
                <Opcao ativo={f.metodo === 'pix'} onClick={() => setF({ ...f, metodo: 'pix' })}
                  titulo="Pix" desc="Aprovação na hora. QR Code na próxima tela." />
                <Opcao ativo={f.metodo === 'cartao'} onClick={() => setF({ ...f, metodo: 'cartao' })}
                  titulo="Cartão de crédito" desc="Pagamento seguro pelo Mercado Pago." />
              </div>
            </Secao>
          </div>

          <aside className="cartao h-fit p-5 lg:sticky lg:top-20">
            <h2 className="font-display text-lg">Resumo</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {itens.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="text-suave">{i.qtd}× {i.nome}</span>
                  <span>{reais(i.preco * i.qtd)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-1.5 border-t border-linha pt-4 text-sm">
              <Linha rotulo="Subtotal" valor={reais(subtotal)} />
              <Linha rotulo="Entrega" valor={zona ? reais(frete) : 'Escolha o bairro'} />
              <div className="flex justify-between pt-2 text-base font-semibold">
                <span>Total</span><span>{reais(subtotal + frete)}</span>
              </div>
            </div>
            {erro && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{erro}</p>}
            {cfg && !cfg.aberta && (
              <p className="mt-4 rounded-xl bg-alerta/10 p-3 text-sm text-alerta">Loja fechada agora. {cfg.horario}</p>
            )}
            <button className="btn-primario mt-5 w-full" disabled={enviando || (cfg && !cfg.aberta)}>
              {enviando ? 'Gerando pagamento…' : f.metodo === 'pix' ? 'Gerar Pix' : 'Ir para pagamento'}
            </button>
            <p className="mt-2 text-center text-xs text-suave">O valor final é conferido pelo sistema antes do pagamento.</p>
          </aside>
        </form>
      </main>
    </>
  );
}

const Secao = ({ titulo, children }) => (
  <section className="cartao p-5">
    <h2 className="mb-4 font-display text-lg">{titulo}</h2>
    {children}
  </section>
);

const Campo = ({ rotulo, className = '', children }) => (
  <label className={className}>
    <span className="rotulo">{rotulo}</span>
    {children}
  </label>
);

const Linha = ({ rotulo, valor }) => (
  <div className="flex justify-between"><span className="text-suave">{rotulo}</span><span>{valor}</span></div>
);

const Opcao = ({ ativo, onClick, titulo, desc }) => (
  <button type="button" onClick={onClick}
    className={`rounded-xl border p-4 text-left transition ${ativo ? 'border-baga bg-rosa' : 'border-linha bg-papel hover:border-baga'}`}>
    <p className="text-sm font-medium">{titulo}</p>
    <p className="mt-1 text-xs text-suave">{desc}</p>
  </button>
);
