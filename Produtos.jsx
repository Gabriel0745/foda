import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { reais } from '../lib/format';
import FotoProduto from '../components/FotoProduto';

const VAZIO = {
  nome: '', marca: '', descricao: '', categoria_id: '', preco: '', preco_promocional: '', custo: '',
  estoque: 0, estoque_minimo: 3, ativo: true, destaque: false, foto_url: null,
};
const num = (v) => (v === '' || v === null || v === undefined ? null : Number(String(v).replace(',', '.')));

export default function Produtos() {
  const [lista, setLista] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [busca, setBusca] = useState('');
  const [soBaixo, setSoBaixo] = useState(false);
  const [editando, setEditando] = useState(null);
  const [rec, setRec] = useState(0);

  useEffect(() => {
    supabase.from('produtos').select('*').order('nome').then(({ data }) => setLista(data || []));
    supabase.from('categorias').select('*').order('ordem').then(({ data }) => setCategorias(data || []));
  }, [rec]);

  const filtrada = useMemo(() => lista.filter((p) =>
    (!soBaixo || p.estoque <= p.estoque_minimo) &&
    `${p.nome} ${p.marca}`.toLowerCase().includes(busca.toLowerCase())), [lista, busca, soBaixo]);
  const baixos = lista.filter((p) => p.ativo && p.estoque <= p.estoque_minimo).length;

  async function ajustarEstoque(p, delta) {
    const novo = Math.max(0, p.estoque + delta);
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, estoque: novo } : x)));
    const { error } = await supabase.from('produtos').update({ estoque: novo }).eq('id', p.id);
    if (error) { alert(error.message); setRec((r) => r + 1); }
  }

  async function novaCategoria() {
    const nome = prompt('Nome da nova categoria:');
    if (!nome?.trim()) return;
    const { error } = await supabase.from('categorias').insert({ nome: nome.trim(), ordem: categorias.length + 1 });
    if (error) alert(error.message); else setRec((r) => r + 1);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-display text-2xl">Produtos</h1>
        <button onClick={novaCategoria} className="btn-secundario">+ Categoria</button>
        <button onClick={() => setEditando(VAZIO)} className="btn-primario">+ Novo produto</button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className="campo max-w-xs" placeholder="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={soBaixo} onChange={(e) => setSoBaixo(e.target.checked)} />
          Só estoque baixo {baixos > 0 && <span className="rounded-full bg-alerta px-2 text-xs text-white">{baixos}</span>}
        </label>
      </div>

      <div className="cartao overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-linha text-left text-xs text-suave">
            <tr><th className="p-3">Produto</th><th className="p-3">Categoria</th><th className="p-3">Preço</th><th className="p-3">Custo</th><th className="p-3">Estoque</th><th className="p-3">Status</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {filtrada.map((p) => (
              <tr key={p.id} className="border-b border-linha last:border-0">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <FotoProduto url={p.foto_url} nome={p.nome} className="h-10 w-10 rounded-lg" />
                    <div><p className="font-medium">{p.nome}</p><p className="text-xs text-suave">{p.marca}</p></div>
                  </div>
                </td>
                <td className="p-3 text-suave">{categorias.find((c) => c.id === p.categoria_id)?.nome || '—'}</td>
                <td className="p-3">
                  {reais(p.preco_promocional ?? p.preco)}
                  {p.preco_promocional && <span className="ml-1 text-xs text-suave line-through">{reais(p.preco)}</span>}
                </td>
                <td className="p-3 text-suave">{reais(p.custo)}</td>
                <td className="p-3">
                  <div className="flex items-center gap-1.5">
                    <button className="h-6 w-6 rounded-full border border-linha" onClick={() => ajustarEstoque(p, -1)}>−</button>
                    <span className={`w-8 text-center font-medium ${p.estoque <= p.estoque_minimo ? 'text-alerta' : ''}`}>{p.estoque}</span>
                    <button className="h-6 w-6 rounded-full border border-linha" onClick={() => ajustarEstoque(p, 1)}>+</button>
                  </div>
                </td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs ${p.ativo ? 'bg-emerald-100 text-emerald-900' : 'bg-linha text-suave'}`}>{p.ativo ? 'Ativo' : 'Pausado'}</span>
                </td>
                <td className="p-3 text-right"><button className="text-baga underline" onClick={() => setEditando(p)}>Editar</button></td>
              </tr>
            ))}
            {filtrada.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-suave">Nenhum produto.</td></tr>}
          </tbody>
        </table>
      </div>

      {editando && (
        <FormProduto inicial={editando} categorias={categorias}
          onFechar={() => setEditando(null)} onSalvo={() => { setEditando(null); setRec((r) => r + 1); }} />
      )}
    </div>
  );
}

function FormProduto({ inicial, categorias, onFechar, onSalvo }) {
  const [f, setF] = useState({ ...VAZIO, ...inicial, preco_promocional: inicial.preco_promocional ?? '' });
  const [salvando, setSalvando] = useState(false);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function subirFoto(e) {
    const arq = e.target.files?.[0];
    if (!arq) return;
    if (arq.size > 5 * 1024 * 1024) return alert('Foto muito grande (máx. 5 MB).');
    setEnviandoFoto(true);
    const ext = arq.name.split('.').pop().toLowerCase();
    const caminho = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('produtos').upload(caminho, arq, { cacheControl: '31536000' });
    setEnviandoFoto(false);
    if (error) return alert('Erro ao enviar foto: ' + error.message);
    const { data } = supabase.storage.from('produtos').getPublicUrl(caminho);
    setF((x) => ({ ...x, foto_url: data.publicUrl }));
  }

  async function salvar(e) {
    e.preventDefault();
    const dados = {
      nome: f.nome.trim(), marca: f.marca.trim(), descricao: f.descricao.trim(),
      categoria_id: f.categoria_id ? Number(f.categoria_id) : null,
      preco: num(f.preco), preco_promocional: num(f.preco_promocional), custo: num(f.custo) ?? 0,
      estoque: parseInt(f.estoque, 10) || 0, estoque_minimo: parseInt(f.estoque_minimo, 10) || 0,
      ativo: f.ativo, destaque: f.destaque, foto_url: f.foto_url,
    };
    if (dados.preco === null || Number.isNaN(dados.preco)) return alert('Informe o preço.');
    if (dados.preco_promocional !== null && dados.preco_promocional >= dados.preco) return alert('O preço promocional deve ser menor que o preço normal.');
    setSalvando(true);
    const q = inicial.id
      ? supabase.from('produtos').update(dados).eq('id', inicial.id)
      : supabase.from('produtos').insert(dados);
    const { error } = await q;
    setSalvando(false);
    if (error) alert('Erro: ' + error.message); else onSalvo();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-tinta/30 sm:items-center" onClick={onFechar}>
      <form onSubmit={salvar} onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-creme p-5 sm:rounded-2xl">
        <h2 className="font-display text-xl">{inicial.id ? 'Editar produto' : 'Novo produto'}</h2>

        <div className="mt-4 flex items-center gap-4">
          <FotoProduto url={f.foto_url} nome={f.nome} className="h-20 w-20 rounded-xl" />
          <label className="btn-secundario cursor-pointer">
            {enviandoFoto ? 'Enviando…' : 'Escolher foto'}
            <input type="file" accept="image/*" className="hidden" onChange={subirFoto} />
          </label>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <L t="Nome" c="sm:col-span-2"><input className="campo" required value={f.nome} onChange={set('nome')} /></L>
          <L t="Marca"><input className="campo" value={f.marca} onChange={set('marca')} /></L>
          <L t="Categoria">
            <select className="campo" value={f.categoria_id ?? ''} onChange={set('categoria_id')}>
              <option value="">Sem categoria</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </L>
          <L t="Descrição" c="sm:col-span-2"><textarea className="campo" rows={3} value={f.descricao} onChange={set('descricao')} /></L>
          <L t="Preço (R$)"><input className="campo" required inputMode="decimal" value={f.preco} onChange={set('preco')} /></L>
          <L t="Preço promocional (opcional)"><input className="campo" inputMode="decimal" value={f.preco_promocional} onChange={set('preco_promocional')} /></L>
          <L t="Custo — quanto você pagou (R$)"><input className="campo" inputMode="decimal" value={f.custo} onChange={set('custo')} /></L>
          <L t="Estoque atual"><input className="campo" type="number" min="0" value={f.estoque} onChange={set('estoque')} /></L>
          <L t="Avisar quando estoque chegar a"><input className="campo" type="number" min="0" value={f.estoque_minimo} onChange={set('estoque_minimo')} /></L>
          <div className="flex items-end gap-5 pb-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.ativo} onChange={set('ativo')} /> À venda</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.destaque} onChange={set('destaque')} /> Destaque</label>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onFechar} className="btn-secundario">Cancelar</button>
          <button className="btn-primario" disabled={salvando || enviandoFoto}>{salvando ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </div>
  );
}

const L = ({ t, c = '', children }) => (
  <label className={c}><span className="rotulo">{t}</span>{children}</label>
);
