import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function Config() {
  const [f, setF] = useState(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    supabase.from('configuracoes').select('*').eq('id', 1).single().then(({ data }) => setF(data));
  }, []);

  if (!f) return <p className="text-sm text-suave">Carregando…</p>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function salvar(e) {
    e.preventDefault();
    const { error } = await supabase.from('configuracoes').update({
      nome_loja: f.nome_loja, whatsapp: String(f.whatsapp || '').replace(/\D/g, ''), endereco_loja: f.endereco_loja,
      aberta: f.aberta, horario: f.horario,
      pedido_minimo: Number(String(f.pedido_minimo).replace(',', '.')) || 0,
      taxa_pix_pct: Number(String(f.taxa_pix_pct).replace(',', '.')) || 0,
      taxa_cartao_pct: Number(String(f.taxa_cartao_pct).replace(',', '.')) || 0,
    }).eq('id', 1);
    setMsg(error ? 'Erro: ' + error.message : 'Salvo!');
    setTimeout(() => setMsg(''), 2500);
  }

  return (
    <form onSubmit={salvar} className="max-w-xl">
      <h1 className="font-display text-2xl">Configurações</h1>

      <label className={`cartao mt-5 flex cursor-pointer items-center justify-between p-4 ${f.aberta ? '' : 'border-alerta'}`}>
        <div>
          <p className="font-medium">{f.aberta ? 'Loja aberta' : 'Loja fechada'}</p>
          <p className="text-xs text-suave">Fechada: o site mostra os produtos, mas não aceita pedidos.</p>
        </div>
        <input type="checkbox" className="h-5 w-5" checked={f.aberta} onChange={set('aberta')} />
      </label>

      <div className="cartao mt-4 grid gap-3 p-4 sm:grid-cols-2">
        <L t="Nome da loja" c="sm:col-span-2"><input className="campo" value={f.nome_loja} onChange={set('nome_loja')} /></L>
        <L t="WhatsApp (só números, com DDD)"><input className="campo" value={f.whatsapp || ''} onChange={set('whatsapp')} /></L>
        <L t="Horário de funcionamento"><input className="campo" value={f.horario || ''} onChange={set('horario')} /></L>
        <L t="Endereço da loja" c="sm:col-span-2"><input className="campo" value={f.endereco_loja || ''} onChange={set('endereco_loja')} /></L>
        <L t="Pedido mínimo (R$)"><input className="campo" inputMode="decimal" value={f.pedido_minimo} onChange={set('pedido_minimo')} /></L>
      </div>

      <div className="cartao mt-4 grid gap-3 p-4 sm:grid-cols-2">
        <p className="text-xs text-suave sm:col-span-2">
          Taxas usadas só para estimar o lucro quando o Mercado Pago não informar a taxa real. Confira as suas no painel do Mercado Pago.
        </p>
        <L t="Taxa Pix (%)"><input className="campo" inputMode="decimal" value={f.taxa_pix_pct} onChange={set('taxa_pix_pct')} /></L>
        <L t="Taxa cartão (%)"><input className="campo" inputMode="decimal" value={f.taxa_cartao_pct} onChange={set('taxa_cartao_pct')} /></L>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <button className="btn-primario">Salvar</button>
        {msg && <span className="text-sm text-ok">{msg}</span>}
      </div>
    </form>
  );
}

const L = ({ t, c = '', children }) => (
  <label className={c}><span className="rotulo">{t}</span>{children}</label>
);
