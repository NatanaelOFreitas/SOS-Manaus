import { useEffect, useState } from 'react';
import { StatusApi } from '../entidade/StatusApi';
import { apiNoAr } from '../fronteira/api/ClienteApi';

/** CONTROLE: consulta GET /health da API e expõe o status para a fronteira (rodapé do login). */
export function useStatusApi(): StatusApi {
  const [status, setStatus] = useState<StatusApi>('verificando');

  useEffect(() => {
    let ativo = true;
    apiNoAr().then((ok) => ativo && setStatus(ok ? 'online' : 'offline'));
    return () => {
      ativo = false;
    };
  }, []);

  return status;
}
