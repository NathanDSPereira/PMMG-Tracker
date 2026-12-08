import { useEffect, useState } from 'react';

const ler = () => window.location.hash.replace(/^#\/?/, '');

export function useRoute(rotas, padrao) {
  const [rota, setRota] = useState(() => (rotas.includes(ler()) ? ler() : padrao));
  useEffect(() => {
    const ouvir = () => rotas.includes(ler()) && setRota(ler());
    window.addEventListener('hashchange', ouvir);
    return () => window.removeEventListener('hashchange', ouvir);
  }, [rotas]);
  const navegar = (destino) => {
    setRota(destino);
    try {
      window.history.replaceState(null, '', `#${destino}`);
    } catch { /* ambientes embutidos podem bloquear o histórico */ }
    window.scrollTo(0, 0);
  };
  return [rota, navegar];
}
