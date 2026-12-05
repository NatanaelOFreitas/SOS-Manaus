import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Icone, NomeIcone } from './Icone';

/** Componentes de formulário e de aviso do design system (equivalem a componentes/Formulario.kt do app). */

type PropsBotao = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  pequeno?: boolean;
  largo?: boolean;
  carregando?: boolean;
  icone?: NomeIcone;
};

export function Botao({ variante = 'primario', pequeno, largo, carregando, icone, children, className, disabled, ...resto }: PropsBotao) {
  const classes = ['botao', `botao--${variante}`, pequeno && 'botao--pequeno', largo && 'botao--largo', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} disabled={disabled || carregando} aria-busy={carregando || undefined} {...resto}>
      {carregando ? <span className="giro" aria-hidden /> : icone ? <Icone nome={icone} tamanho={pequeno ? 16 : 18} /> : null}
      {children}
    </button>
  );
}

type PropsCampo = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  rotulo: string;
  icone: NomeIcone;
  erro?: string;
  ajuda?: string;
  aoAlterar: (valor: string) => void;
};

/** Campo de texto com ícone, mensagem de erro e (para senha) botão de mostrar/ocultar. */
export function Campo({ rotulo, icone, erro, ajuda, aoAlterar, type = 'text', ...resto }: PropsCampo) {
  const id = useId();
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const ehSenha = type === 'password';
  const descricao = erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined;
  return (
    <div className={`campo${erro ? ' campo--erro' : ''}`}>
      <label className="campo__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <div className="campo__caixa">
        <span className="campo__icone">
          <Icone nome={icone} tamanho={18} />
        </span>
        <input
          id={id}
          className="campo__entrada"
          type={ehSenha && mostrarSenha ? 'text' : type}
          aria-invalid={erro ? true : undefined}
          aria-describedby={descricao}
          onChange={(e) => aoAlterar(e.target.value)}
          style={ehSenha ? { paddingRight: 48 } : undefined}
          {...resto}
        />
        {ehSenha ? (
          <button
            type="button"
            className="campo__acao"
            onClick={() => setMostrarSenha((v) => !v)}
            aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
          >
            <Icone nome={mostrarSenha ? 'olhoFechado' : 'olho'} tamanho={18} />
          </button>
        ) : null}
      </div>
      {erro ? (
        <span className="campo__erro" id={`${id}-erro`} role="alert">
          {erro}
        </span>
      ) : ajuda ? (
        <span className="campo__ajuda" id={`${id}-ajuda`}>
          {ajuda}
        </span>
      ) : null}
    </div>
  );
}

export function Alerta({ tipo = 'erro', children }: { tipo?: 'erro' | 'info' | 'alerta'; children: ReactNode }) {
  return (
    <div className={`alerta alerta--${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <Icone nome={tipo === 'info' ? 'info' : 'alerta'} tamanho={18} />
      <div>{children}</div>
    </div>
  );
}

/** Aviso flutuante que some sozinho (ex.: 1.1.1.1.2 mensagemDelete()). */
export function Toast({ mensagem, aoFechar }: { mensagem: string | null; aoFechar: () => void }) {
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  useEffect(() => {
    if (!mensagem) return;
    const t = setTimeout(() => fechar.current(), 4000);
    return () => clearTimeout(t);
  }, [mensagem]);
  if (!mensagem) return null;
  return (
    <div className="toast" role="status">
      <span className="toast__icone">
        <Icone nome="confere" tamanho={14} />
      </span>
      {mensagem}
    </div>
  );
}

/** Janela sobre a tela. Fecha com Esc e com clique fora (quando `aoFechar` existir). */
export function Modal({
  titulo,
  subtitulo,
  icone,
  tom = 'verde',
  aoFechar,
  rodape,
  children,
  largura,
}: {
  titulo: string;
  subtitulo?: ReactNode;
  icone?: NomeIcone;
  tom?: 'verde' | 'perigo' | 'azul' | 'roxo';
  aoFechar?: () => void;
  rodape?: ReactNode;
  children?: ReactNode;
  largura?: number;
}) {
  const idTitulo = useId();
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const primeiro = caixa.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.modal__fechar)');
    primeiro?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar?.();
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('keydown', tecla);
      anterior?.focus?.();
    };
    // Só ao abrir: foca o primeiro campo e devolve o foco ao fechar.
  }, []);
  return (
    <div className="modal__fundo" onMouseDown={(e) => e.target === e.currentTarget && aoFechar?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={idTitulo} ref={caixa} style={largura ? { width: `min(${largura}px, 100%)` } : undefined}>
        <div className="modal__cabecalho">
          {icone ? (
            <span className={`icone-destaque icone-destaque--${tom}`}>
              <Icone nome={icone} tamanho={22} />
            </span>
          ) : null}
          <div>
            <h2 className="modal__titulo" id={idTitulo}>
              {titulo}
            </h2>
            {subtitulo ? <p className="modal__subtitulo">{subtitulo}</p> : null}
          </div>
          {aoFechar ? (
            <Botao variante="fantasma" pequeno className="modal__fechar" onClick={aoFechar} aria-label="Fechar">
              <Icone nome="fechar" tamanho={18} />
            </Botao>
          ) : null}
        </div>
        {children ? <div className="modal__corpo">{children}</div> : null}
        {rodape ? <div className="modal__rodape">{rodape}</div> : null}
      </div>
    </div>
  );
}
