import { Link } from 'react-router-dom';
import { useCarrinho } from '../lib/carrinho';

export default function Cabecalho({ nome = 'Loja', mostrarCarrinho = true }) {
  const { quantidade, setAberto } = useCarrinho();
  return (
    <header className="sticky top-0 z-30 border-b border-linha bg-creme/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="font-display text-xl tracking-tight">{nome}</Link>
        {mostrarCarrinho && (
          <button onClick={() => setAberto(true)} className="btn-secundario !px-4" aria-label="Abrir sacola">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" />
            </svg>
            Sacola
            {quantidade > 0 && (
              <span className="rounded-full bg-baga px-2 py-0.5 text-xs text-white">{quantidade}</span>
            )}
          </button>
        )}
      </div>
    </header>
  );
}
