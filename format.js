const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const reais = (v) => brl.format(Number(v || 0));

export const dataHora = (d) =>
  d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

export const precoFinal = (p) => Number(p.preco_promocional ?? p.preco);

export const telefoneFmt = (t = '') => {
  const d = String(t).replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
};

export const STATUS_ENTREGA = {
  aguardando_pagamento: { texto: 'Aguardando pagamento', cor: 'bg-linha text-suave' },
  novo: { texto: 'Novo', cor: 'bg-baga text-white' },
  preparando: { texto: 'Em preparo', cor: 'bg-amber-100 text-amber-900' },
  saiu_para_entrega: { texto: 'Saiu para entrega', cor: 'bg-sky-100 text-sky-900' },
  entregue: { texto: 'Entregue', cor: 'bg-emerald-100 text-emerald-900' },
  cancelado: { texto: 'Cancelado', cor: 'bg-red-100 text-red-900' },
};

export function baixarCSV(nome, linhas) {
  if (!linhas.length) return;
  const cols = Object.keys(linhas[0]);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.join(';'), ...linhas.map((l) => cols.map((c) => esc(l[c])).join(';'))].join('\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}
