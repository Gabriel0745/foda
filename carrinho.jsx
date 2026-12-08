import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { precoFinal } from './format';

const Ctx = createContext(null);
const CHAVE = 'carrinho_v1';

function ler() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; }
}

export function CarrinhoProvider({ children }) {
  const [itens, setItens] = useState(ler);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(itens)); } catch { /* sem storage */ }
  }, [itens]);

  const api = useMemo(() => {
    const adicionar = (p, qtd = 1) => {
      setItens((atual) => {
        const ex = atual.find((i) => i.id === p.id);
        const max = p.estoque ?? 99;
        if (ex) return atual.map((i) => (i.id === p.id ? { ...i, qtd: Math.min(i.qtd + qtd, max) } : i));
        return [...atual, { id: p.id, nome: p.nome, foto_url: p.foto_url, preco: precoFinal(p), estoque: max, qtd: Math.min(qtd, max) }];
      });
      setAberto(true);
    };
    const alterar = (id, qtd) =>
      setItens((a) => a.flatMap((i) => (i.id !== id ? [i] : qtd <= 0 ? [] : [{ ...i, qtd: Math.min(qtd, i.estoque) }])));
    const limpar = () => setItens([]);
    const subtotal = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
    const quantidade = itens.reduce((s, i) => s + i.qtd, 0);
    return { itens, adicionar, alterar, limpar, subtotal, quantidade, aberto, setAberto };
  }, [itens, aberto]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export const useCarrinho = () => useContext(Ctx);
