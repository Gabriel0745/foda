import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useCarrinho } from '../lib/carrinho';
import { useConfig } from '../lib/loja';
import { reais } from '../lib/format';
import Cabecalho from '../components/Cabecalho';
import Sacola from '../components/Sacola';
import FotoProduto from '../components/FotoProduto';

export default function Loja() {
  const cfg = useConfig();
  const { adicionar, itens } = useCarrinho();
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cat, setCat] = useState(null);
  const [busca, setBusca] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    Promise.all([
      supabase.from('produtos').select('*').eq('ativo', true).order('destaque', { ascending: false }).order('nome'),
      supabase.from('categorias').select('*').order('ordem'),
    ]).then(([p, c]) => {
      setProdutos(p.data || []);
      setCategorias(c.data || []);
      setCarregando(false);
    });
  }, []);

  useEffect(() => { if (cfg?.nome_loja) document.title = cfg.nome_loja; }, [cfg]);

  const lista = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return produtos.filter((p) =>
      (!cat || p.categoria_id === cat) &&
      (!t || `${p.nome} ${p.marca} ${p.descricao}`.toLowerCase().includes(t)));
  }, [produtos, cat, busca]);

  const noCarrinho = (id) => itens.find((i) => i.id === id)?.qtd || 0;

  return (
    <>
      <Cabecalho nome={cfg?.nome_loja} />
      <Sacola />

      <main className="mx-auto max-w-6xl px-4 pb-16">
        <section className="py-10 sm:py-14">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-baga">Entrega rápida na sua casa</p>
          <h1 className="mt-3 max-w-xl font-display text-4xl leading-tight sm:text-5xl">
            Seus cosméticos favoritos, entregues em minutos.
          </h1>
          <p className="mt-3 text-sm text-suave">{cfg?.horario}</p>
        </section>

        {cfg && !cfg.aberta && (
          <div className="mb-6 rounded-2xl border border-alerta/30 bg-alerta/10 p-4 text-sm text-alerta">
            Estamos fechados agora. Você pode olhar os produtos, mas os pedidos voltam no horário: {cfg.horario}
          </div>
        )}

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input className="campo sm:max-w-xs" placeholder="Buscar produto ou marca" value={busca}
            onChange={(e) => setBusca(e.target.value)} />
          <div className="flex gap-2 overflow-x-auto pb-1">
            <Chip ativo={!cat} onClick={() => setCat(null)}>Tudo</Chip>
            {categorias.map((c) => (
              <Chip key={c.id} ativo={cat === c.id} onClick={() => setCat(c.id)}>{c.nome}</Chip>
            ))}
          </div>
        </div>

        {carregando && <p className="text-sm text-suave">Carregando produtos…</p>}
        {!carregando && lista.length === 0 && <p className="text-sm text-suave">Nenhum produto encontrado.</p>}

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {lista.map((p) => {
            const esgotado = p.estoque <= 0;
            const limite = noCarrinho(p.id) >= p.estoque;
            return (
              <article key={p.id} className="cartao group flex flex-col overflow-hidden">
                <div className="relative">
                  <FotoProduto url={p.foto_url} nome={p.nome} className="aspect-square w-full" />
                  {p.preco_promocional && !esgotado && (
                    <span className="absolute left-3 top-3 rounded-full bg-baga px-2.5 py-1 text-xs text-white">Oferta</span>
                  )}
                  {esgotado && (
                    <span className="absolute left-3 top-3 rounded-full bg-tinta/80 px-2.5 py-1 text-xs text-white">Esgotado</span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  {p.marca && <p className="text-[11px] uppercase tracking-wider text-suave">{p.marca}</p>}
                  <h3 className="mt-0.5 text-sm font-medium leading-snug">{p.nome}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-suave">{p.descricao}</p>
                  <div className="mt-auto pt-3">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold">{reais(p.preco_promocional ?? p.preco)}</span>
                      {p.preco_promocional && <span className="text-xs text-suave line-through">{reais(p.preco)}</span>}
                    </div>
                    <button className="btn-primario mt-2 w-full !py-2" disabled={esgotado || limite}
                      onClick={() => adicionar(p)}>
                      {esgotado ? 'Indisponível' : limite ? 'Máximo na sacola' : 'Adicionar'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      <footer className="border-t border-linha py-8 text-center text-xs text-suave">
        <p>{cfg?.nome_loja} · {cfg?.endereco_loja}</p>
        {cfg?.whatsapp && (
          <a className="mt-2 inline-block text-baga underline" href={`https://wa.me/55${cfg.whatsapp}`} target="_blank" rel="noreferrer">
            Fale conosco no WhatsApp
          </a>
        )}
      </footer>
    </>
  );
}

function Chip({ ativo, children, ...props }) {
  return (
    <button {...props}
      className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${
        ativo ? 'border-baga bg-baga text-white' : 'border-linha bg-papel hover:border-baga'}`}>
      {children}
    </button>
  );
}
