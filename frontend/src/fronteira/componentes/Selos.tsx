import { COR_STATUS, ROTULO_STATUS, StatusOcorrencia } from '../../entidade/Ocorrencia';
import { iniciais, Perfil, ROTULO_PERFIL } from '../../entidade/Usuario';

/** Selo colorido do status da ocorrência (mesmas cores do StatusSelo do app). */
export function StatusSelo({ status }: { status: StatusOcorrencia }) {
  const cor = COR_STATUS[status];
  return (
    <span className="selo" style={{ color: cor.texto, background: cor.fundo }}>
      <span className="selo__ponto" />
      {ROTULO_STATUS[status]}
    </span>
  );
}

/** Selo do tipoUsuario (E-CIDADÃO, E-GESTOR, E-ADMINISTRADOR). */
export function PerfilSelo({ perfil }: { perfil: Perfil }) {
  return <span className={`selo selo--${perfil}`}>{ROTULO_PERFIL[perfil]}</span>;
}

export function Avatar({ nome }: { nome: string }) {
  return (
    <span className="avatar" aria-hidden>
      {iniciais(nome)}
    </span>
  );
}
