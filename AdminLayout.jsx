import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { supabase } from '../lib/supabase';

const MENU = [
  { to: '/admin', texto: 'Pedidos', end: true },
  { to: '/admin/produtos', texto: 'Produtos' },
  { to: '/admin/frete', texto: 'Frete' },
  { to: '/admin/relatorios', texto: 'Relatórios' },
  { to: '/admin/configuracoes', texto: 'Configurações' },
];

// Toca um "plim" usando o próprio navegador (sem arquivo de áudio)
function tocarAviso() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18, 0.36].forEach((t, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = [880, 1175, 1568][i];
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
  } catch { /* navegador sem áudio */ }
}

export default function AdminLayout() {
  const [estado, setEstado] = useState('carregando'); // carregando | ok | sem_login | negado
  const [versao, setVersao] = useState(0);            // muda quando chega novidade em pedidos
  const [novos, setNovos] = useState(0);
  const [somAtivo, setSomAtivo] = useState(false);
  const somRef = useRef(false);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return setEstado('sem_login');
      const { data } = await supabase.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
      setEstado(data ? 'ok' : 'negado');
    })();
  }, []);

  useEffect(() => {
    if (estado !== 'ok') return;
    const canal = supabase
      .channel('pedidos-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, (payload) => {
        setVersao((v) => v + 1);
        const virouPago = payload.new?.status_pagamento === 'pago' && payload.old?.status_pagamento !== 'pago'
          && payload.new?.status_entrega === 'novo';
        if (virouPago) {
          setNovos((n) => n + 1);
          if (somRef.current) tocarAviso();
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`Novo pedido pago! #${payload.new.numero}`);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, [estado]);

  function ativarSom() {
    somRef.current = true;
    setSomAtivo(true);
    tocarAviso();
    if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  }

  async function sair() {
    await supabase.auth.signOut();
    window.location.href = '/admin/login';
  }

  if (estado === 'carregando') return <p className="p-8 text-sm text-suave">Carregando…</p>;
  if (estado === 'sem_login') return <Navigate to="/admin/login" replace />;
  if (estado === 'negado') {
    return (
      <div className="mx-auto max-w-md p-8 text-sm">
        <h1 className="font-display text-2xl">Sem permissão</h1>
        <p className="mt-2 text-suave">Este usuário não está cadastrado como administrador. Veja o passo "Virar admin" no guia de instalação.</p>
        <button onClick={sair} className="btn-secundario mt-4">Sair</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-linha bg-papel">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <span className="font-display text-lg">Painel</span>
          <nav className="flex flex-1 gap-1 overflow-x-auto">
            {MENU.map((m) => (
              <NavLink key={m.to} to={m.to} end={m.end} onClick={() => m.end && setNovos(0)}
                className={({ isActive }) => `whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm ${isActive ? 'bg-rosa font-medium text-baga' : 'text-suave hover:text-tinta'}`}>
                {m.texto}
                {m.end && novos > 0 && <span className="ml-1.5 rounded-full bg-baga px-1.5 text-xs text-white">{novos}</span>}
              </NavLink>
            ))}
          </nav>
          <button onClick={ativarSom} className={somAtivo ? 'btn-secundario !py-1.5 text-ok' : 'btn-primario !py-1.5'}>
            {somAtivo ? '🔔 Alerta ligado' : '🔔 Ligar alerta sonoro'}
          </button>
          <button onClick={sair} className="text-sm text-suave hover:text-tinta">Sair</button>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet context={{ versao }} />
      </main>
    </div>
  );
}
