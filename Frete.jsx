import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Frete() {
  const [zonas, setZonas] = useState([]);
  const [novo, setNovo] = useState({ bairro: '', valor: '', prazo: '30 a 60 min' });
  const [rec, setRec] = useState(0);

  useEffect(() => {
    supabase.from('zonas_entrega').select('*').order('bairro').then(({ data }) => setZonas(data || []));
  }, [rec]);

  const alterarLocal = (id, campo, valor) => setZonas((z) => z.map((x) => (x.id === id ? { ...x, [campo]: valor } : x)));

  async function salvar(z) {
    const { error } = await supabase.from('zonas_entrega')
      .update({ bairro: z.bairro.trim(), valor: Number(String(z.valor).replace(',', '.')), prazo: z.prazo, ativo: z.ativo })
      .eq('id', z.id);
    if (error) alert(error.message); else setRec((r) => r + 1);
  }

  async function adicionar(e) {
    e.preventDefault();
    const { error } = await supabase.from('zonas_entrega')
      .insert({ bairro: novo.bairro.trim(), valor: Number(String(novo.valor).replace(',', '.')), prazo: novo.prazo });
    if (error) return alert(error.message.includes('duplicate') ? 'Esse bairro já existe.' : error.message);
    setNovo({ bairro: '', valor: '', prazo: '30 a 60 min' });
    setRec((r) => r + 1);
  }

  async function remover(z) {
    if (!confirm(`Remover o bairro ${z.bairro}?`)) return;
    const { error } = await supabase.from('zonas_entrega').delete().eq('id', z.id);
    if (error) alert('Esse bairro já tem pedidos. Desative-o em vez de remover.');
    else setRec((r) => r + 1);
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-2xl">Frete por bairro</h1>
      <p className="mt-1 text-sm text-suave">
        Dica: faça algumas simulações no app da 99 da loja até cada bairro e cobre um pouco acima da média,
        para não pagar do bolso quando a corrida sair mais cara.
      </p>

      <form onSubmit={adicionar} className="cartao mt-5 grid gap-3 p-4 sm:grid-cols-[1fr_120px_160px_auto]">
        <input className="campo" required placeholder="Bairro" value={novo.bairro} onChange={(e) => setNovo({ ...novo, bairro: e.target.value })} />
        <input className="campo" required placeholder="Valor R$" inputMode="decimal" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value })} />
        <input className="campo" placeholder="Prazo" value={novo.prazo} onChange={(e) => setNovo({ ...novo, prazo: e.target.value })} />
        <button className="btn-primario">Adicionar</button>
      </form>

      <div className="mt-4 space-y-2">
        {zonas.map((z) => (
          <div key={z.id} className={`cartao grid items-center gap-3 p-3 sm:grid-cols-[1fr_110px_150px_auto_auto_auto] ${z.ativo ? '' : 'opacity-60'}`}>
            <input className="campo" value={z.bairro} onChange={(e) => alterarLocal(z.id, 'bairro', e.target.value)} />
            <input className="campo" inputMode="decimal" value={z.valor} onChange={(e) => alterarLocal(z.id, 'valor', e.target.value)} />
            <input className="campo" value={z.prazo || ''} onChange={(e) => alterarLocal(z.id, 'prazo', e.target.value)} />
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={z.ativo} onChange={(e) => alterarLocal(z.id, 'ativo', e.target.checked)} /> Ativo</label>
            <button onClick={() => salvar(z)} className="btn-secundario !py-2">Salvar</button>
            <button onClick={() => remover(z)} className="text-sm text-alerta">Remover</button>
          </div>
        ))}
      </div>
    </div>
  );
}
