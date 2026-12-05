import { useEffect } from 'react';
import { CascaPainel, ItemMenu } from '../componentes/CascaPainel';
import { useRota } from '../navegacao';
import { OcorrenciasTela } from './OcorrenciasTela';
import { UsuariosTela } from './UsuariosTela';

/**
 * Painel do ADMINISTRADOR (ator Administrador do Diagrama de Casos de Uso).
 *
 *   Usuários    → UC02 Cadastrar gestor (SD02), UC17 Cadastrar administrador (SD17), UC03 Remover usuário (SD03)
 *   Ocorrências → UC16 Remover ocorrências (SD16), localizando antes pelos filtros (SD12) e pelo protocolo (SD14)
 */
const MENU: ItemMenu[] = [
  { rota: '/usuarios', rotulo: 'Usuários', icone: 'pessoas', casoDeUso: 'UC02·03·17' },
  { rota: '/ocorrencias', rotulo: 'Ocorrências', icone: 'documento', casoDeUso: 'UC16' },
];

export function PainelAdministrador() {
  const [rota, ir] = useRota();
  const valida = MENU.some((item) => item.rota === rota);

  useEffect(() => {
    if (!valida) ir('/usuarios');
  }, [valida, ir]);

  return (
    <CascaPainel itens={MENU} rotaAtual={valida ? rota : '/usuarios'} papel="Administração">
      {rota === '/ocorrencias' ? <OcorrenciasTela /> : <UsuariosTela />}
    </CascaPainel>
  );
}
