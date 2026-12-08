import { useNavigate } from 'react-router-dom';
import { useCarrinho } from '../lib/carrinho';
import { reais } from '../lib/format';
import FotoProduto from './FotoProduto';

export default function Sacola() {
  const { itens, alterar, subtotal, aberto, setAberto } = useCarrinho();
  const nav = useNavigate();
  if (!aberto) return null;

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-tinta/30" onClick={() => setAberto(false)} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-creme shadow-2xl">
        <div className="flex items-center justify-between border-b border-linha px-5 py-4">
          <h2 className="font-display text-xl">Sua sacola</h2>
          <button onClick={() => setAberto(false)} className="text-2xl leading-none text-suave" aria-label="Fechar">×</button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {itens.length === 0 && <p className="text-sm text-suave">Sua sacola está vazia.</p>}
          {itens.map((i) => (
            <div key={i.id} className="cartao flex gap-3 p-3">
              <FotoProduto url={i.foto_url} nome={i.nome} className="h-16 w-16 rounded-xl" />
              <div className="flex-1">
                <p className="text-sm font-medium">{i.nome}</p>
                <p className="text-sm text-suave">{reais(i.preco)}</p>
                <div className="mt-2 flex items-center gap-2">
                  <button className="h-7 w-7 rounded-full border border-linha" onClick={() => alterar(i.id, i.qtd - 1)}>−</button>
                  <span className="w-6 text-center text-sm">{i.qtd}</span>
                  <button className="h-7 w-7 rounded-full border border-linha disabled:opacity-40"
                    disabled={i.qtd >= i.estoque} onClick={() => alterar(i.id, i.qtd + 1)}>+</button>
                </div>
              </div>
              <p className="text-sm font-medium">{reais(i.preco * i.qtd)}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-linha p-5">
          <div className="mb-4 flex justify-between text-sm">
            <span className="text-suave">Subtotal</span>
            <span className="font-semibold">{reais(subtotal)}</span>
          </div>
          <button className="btn-primario w-full" disabled={!itens.length}
            onClick={() => { setAberto(false); nav('/checkout'); }}>
            Finalizar compra
          </button>
          <p className="mt-2 text-center text-xs text-suave">O frete é calculado pelo seu bairro no próximo passo.</p>
        </div>
      </aside>
    </div>
  );
}
