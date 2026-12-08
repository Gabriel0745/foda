export default function FotoProduto({ url, nome, className = '' }) {
  if (url) {
    return <img src={url} alt={nome} loading="lazy" className={`object-cover ${className}`} />;
  }
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br from-rosa to-linha ${className}`}>
      <span className="font-display text-3xl text-baga/50">{(nome || '?').charAt(0)}</span>
    </div>
  );
}
