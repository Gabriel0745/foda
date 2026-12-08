import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export default function Login() {
  const nav = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    setCarregando(false);
    if (error) return setErro('E-mail ou senha incorretos.');
    nav('/admin', { replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={entrar} className="cartao w-full max-w-sm p-6">
        <h1 className="font-display text-2xl">Painel da loja</h1>
        <p className="mt-1 text-sm text-suave">Acesso restrito ao administrador.</p>
        <label className="mt-6 block">
          <span className="rotulo">E-mail</span>
          <input className="campo" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <label className="mt-3 block">
          <span className="rotulo">Senha</span>
          <input className="campo" type="password" required value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" />
        </label>
        {erro && <p className="mt-3 text-sm text-red-700">{erro}</p>}
        <button className="btn-primario mt-5 w-full" disabled={carregando}>{carregando ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}
