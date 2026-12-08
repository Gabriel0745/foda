import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { configurado } from './lib/supabase';
import Loja from './pages/Loja';
import Checkout from './pages/Checkout';
import Pedido from './pages/Pedido';

// O painel só é baixado quando alguém abre /admin (a loja fica mais leve para o cliente)
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const Login = lazy(() => import('./admin/Login'));
const Pedidos = lazy(() => import('./admin/Pedidos'));
const Produtos = lazy(() => import('./admin/Produtos'));
const Frete = lazy(() => import('./admin/Frete'));
const Relatorios = lazy(() => import('./admin/Relatorios'));
const Config = lazy(() => import('./admin/Config'));

export default function App() {
  if (!configurado) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <h1 className="font-display text-2xl">Falta configurar o Supabase</h1>
        <p className="mt-3 text-sm text-suave">
          Crie o arquivo <code>.env</code> na pasta <code>web</code> com <code>VITE_SUPABASE_URL</code> e{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> (veja o <code>.env.example</code>) e reinicie o site.
        </p>
      </div>
    );
  }

  return (
    <Suspense fallback={<p className="p-8 text-sm text-suave">Carregando…</p>}>
    <Routes>
      <Route path="/" element={<Loja />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/pedido/:id" element={<Pedido />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Pedidos />} />
        <Route path="produtos" element={<Produtos />} />
        <Route path="frete" element={<Frete />} />
        <Route path="relatorios" element={<Relatorios />} />
        <Route path="configuracoes" element={<Config />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
