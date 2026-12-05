import { useSessao } from '../controle/SessaoControle';
import { PainelAdministrador } from './administrador/PainelAdministrador';
import { CadastroTela } from './autenticacao/CadastroTela';
import { LoginTela } from './autenticacao/LoginTela';
import { PainelGestor } from './gestor/PainelGestor';
import { useRota } from './navegacao';

/**
 * Navegação do painel da prefeitura, decidida pela sessão (SD01 – Login):
 *
 *   sem sessão     → #/cadastro mostra o cadastro; qualquer outro endereço mostra o login
 *   ADMINISTRADOR  → painel do administrador (UC02, UC03, UC16, UC17)
 *   GESTOR         → painel do gestor (UC12–UC15)
 *   CIDADÃO        → nunca chega aqui: é recusado no login e no cadastro e mandado para o app
 */
export function App() {
  const { restaurando, usuario } = useSessao();
  const [rota, ir] = useRota();

  if (restaurando) {
    return (
      <div className="carregando-tela" role="status">
        <span className="giro" style={{ width: 28, height: 28 }} />
        <span className="visualmente-oculto">Carregando…</span>
      </div>
    );
  }

  if (!usuario) {
    return rota === '/cadastro' ? <CadastroTela irParaLogin={() => ir('/login')} /> : <LoginTela irParaCadastro={() => ir('/cadastro')} />;
  }

  return usuario.perfil === 'ADMINISTRADOR' ? <PainelAdministrador /> : <PainelGestor />;
}
