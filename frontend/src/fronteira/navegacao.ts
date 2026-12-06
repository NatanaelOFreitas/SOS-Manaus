import { useEffect, useState } from 'react';

/**
 * Navegação do painel pelo endereço depois do "#" (ex.: #/usuarios).
 * Assim o F5 e o botão "voltar" do navegador funcionam sem servidor de rotas
 * (o Nginx do container `front` só entrega o index.html).
 */
export function useRota(): [string, (rota: string) => void] {
  const ler = () => window.location.hash.replace(/^#/, '') || '/';
  const [rota, setRota] = useState(ler);
  useEffect(() => {
    const mudou = () => setRota(ler());
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, []);
  const ir = (nova: string) => {
    if (ler() !== nova) window.location.hash = nova;
  };
  return [rota, ir];
}
