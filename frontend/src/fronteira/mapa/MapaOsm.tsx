import { PointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icone } from '../componentes/Icone';

/**
 * FRONTEIRA – mapa do OpenStreetMap desenhado pelo próprio painel (mesmo provedor do app, que usa osmdroid).
 *
 * Sem biblioteca: os "tiles" (quadrados de 256 px) do OSM são posicionados com a projeção Web Mercator.
 * Dá para arrastar, aproximar/afastar pelos botões ou com duplo clique, e tocar num alfinete.
 * O OSM exige a atribuição "© OpenStreetMap", mostrada no canto.
 */

export interface MarcadorMapa {
  id: string;
  latitude: number;
  longitude: number;
  /** Cor do alfinete (a cor do status, como no app). */
  cor: string;
  titulo: string;
}

const TAMANHO_TILE = 256;
const ZOOM_MINIMO = 10;
const ZOOM_MAXIMO = 18;

/** Latitude/longitude → pixel global no zoom pedido (Web Mercator). */
function paraPixel(latitude: number, longitude: number, zoom: number) {
  const escala = TAMANHO_TILE * 2 ** zoom;
  const seno = Math.sin((latitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * escala,
    y: (0.5 - Math.log((1 + seno) / (1 - seno)) / (4 * Math.PI)) * escala,
  };
}

/** Pixel global → latitude/longitude (inverso de paraPixel). */
function paraCoordenada(x: number, y: number, zoom: number) {
  const escala = TAMANHO_TILE * 2 ** zoom;
  const longitude = (x / escala) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / escala;
  const latitude = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return { latitude, longitude };
}

/** Maior zoom em que todos os marcadores cabem na área (com folga). */
function zoomQueCabe(marcadores: MarcadorMapa[], largura: number, altura: number, padrao: number) {
  if (marcadores.length < 2 || !largura || !altura) return padrao;
  for (let z = 16; z >= ZOOM_MINIMO; z--) {
    const pontos = marcadores.map((m) => paraPixel(m.latitude, m.longitude, z));
    const xs = pontos.map((p) => p.x);
    const ys = pontos.map((p) => p.y);
    if (Math.max(...xs) - Math.min(...xs) < largura * 0.8 && Math.max(...ys) - Math.min(...ys) < altura * 0.8) return z;
  }
  return ZOOM_MINIMO;
}

export function MapaOsm({
  centro,
  zoomInicial = 13,
  marcadores = [],
  ajustarAosMarcadores = false,
  altura = 320,
  aoSelecionar,
  selecionado,
}: {
  centro: { latitude: number; longitude: number };
  zoomInicial?: number;
  marcadores?: MarcadorMapa[];
  /** Na primeira vez que houver marcadores, enquadra todos eles. */
  ajustarAosMarcadores?: boolean;
  altura?: number | string;
  aoSelecionar?: (id: string) => void;
  selecionado?: string | null;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 });
  const [zoom, setZoom] = useState(zoomInicial);
  const [meio, setMeio] = useState(centro);
  const arraste = useRef<{ x: number; y: number; meio: { x: number; y: number }; moveu: boolean } | null>(null);
  const jaAjustou = useRef(false);

  // Acompanha o tamanho do mapa (a tela pode mudar de largura).
  useLayoutEffect(() => {
    const elemento = caixa.current;
    if (!elemento) return;
    const medir = () => setTamanho({ largura: elemento.clientWidth, altura: elemento.clientHeight });
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  // Recentraliza quando o centro pedido muda (ex.: outra ocorrência aberta).
  useEffect(() => {
    setMeio(centro);
  }, [centro.latitude, centro.longitude]);

  // Enquadra os marcadores uma vez, quando chegarem.
  useEffect(() => {
    if (!ajustarAosMarcadores || jaAjustou.current || marcadores.length === 0 || !tamanho.largura) return;
    jaAjustou.current = true;
    const lat = marcadores.map((m) => m.latitude);
    const lon = marcadores.map((m) => m.longitude);
    setMeio({ latitude: (Math.min(...lat) + Math.max(...lat)) / 2, longitude: (Math.min(...lon) + Math.max(...lon)) / 2 });
    setZoom(zoomQueCabe(marcadores, tamanho.largura, tamanho.altura, zoomInicial));
  }, [ajustarAosMarcadores, marcadores, tamanho, zoomInicial]);

  const pixelMeio = paraPixel(meio.latitude, meio.longitude, zoom);
  const origem = { x: pixelMeio.x - tamanho.largura / 2, y: pixelMeio.y - tamanho.altura / 2 };

  const tiles = useMemo(() => {
    if (!tamanho.largura) return [];
    const lista: { chave: string; url: string; x: number; y: number }[] = [];
    const quantidade = 2 ** zoom;
    const x0 = Math.floor(origem.x / TAMANHO_TILE);
    const y0 = Math.floor(origem.y / TAMANHO_TILE);
    const x1 = Math.floor((origem.x + tamanho.largura) / TAMANHO_TILE);
    const y1 = Math.floor((origem.y + tamanho.altura) / TAMANHO_TILE);
    for (let ty = y0; ty <= y1; ty++) {
      if (ty < 0 || ty >= quantidade) continue;
      for (let tx = x0; tx <= x1; tx++) {
        const xNormal = ((tx % quantidade) + quantidade) % quantidade;
        lista.push({
          chave: `${zoom}/${tx}/${ty}`,
          url: `https://tile.openstreetmap.org/${zoom}/${xNormal}/${ty}.png`,
          x: tx * TAMANHO_TILE - origem.x,
          y: ty * TAMANHO_TILE - origem.y,
        });
      }
    }
    return lista;
  }, [zoom, origem.x, origem.y, tamanho.largura, tamanho.altura]);

  const mudarZoom = (delta: number) => setZoom((z) => Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, z + delta)));

  const iniciarArraste = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    arraste.current = { x: e.clientX, y: e.clientY, meio: pixelMeio, moveu: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const arrastar = (e: PointerEvent<HTMLDivElement>) => {
    const a = arraste.current;
    if (!a) return;
    const dx = e.clientX - a.x;
    const dy = e.clientY - a.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) a.moveu = true;
    setMeio(paraCoordenada(a.meio.x - dx, a.meio.y - dy, zoom));
  };
  const soltar = () => {
    arraste.current = null;
  };

  return (
    <div
      ref={caixa}
      className="mapa"
      style={{ height: altura }}
      onPointerDown={iniciarArraste}
      onPointerMove={arrastar}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onDoubleClick={() => mudarZoom(1)}
      role="region"
      aria-label="Mapa das ocorrências"
    >
      {tiles.map((t) => (
        <img key={t.chave} className="mapa__tile" src={t.url} alt="" draggable={false} style={{ transform: `translate(${t.x}px, ${t.y}px)` }} />
      ))}
      {marcadores.map((m) => {
        const p = paraPixel(m.latitude, m.longitude, zoom);
        const x = p.x - origem.x;
        const y = p.y - origem.y;
        if (x < -20 || y < -40 || x > tamanho.largura + 20 || y > tamanho.altura + 40) return null;
        return (
          <button
            key={m.id}
            type="button"
            className={`mapa__alfinete${selecionado === m.id ? ' mapa__alfinete--selecionado' : ''}`}
            style={{ transform: `translate(${x}px, ${y}px)`, color: m.cor }}
            title={m.titulo}
            aria-label={m.titulo}
            onClick={() => aoSelecionar?.(m.id)}
            disabled={!aoSelecionar}
          >
            <svg width="28" height="36" viewBox="0 0 28 36" aria-hidden>
              <path d="M14 35s12-11.4 12-21A12 12 0 0 0 2 14c0 9.6 12 21 12 21Z" fill="currentColor" stroke="#fff" strokeWidth="2.5" />
              <circle cx="14" cy="14" r="4.5" fill="#fff" />
            </svg>
          </button>
        );
      })}
      <div className="mapa__zoom">
        <button type="button" onClick={() => mudarZoom(1)} aria-label="Aproximar" disabled={zoom >= ZOOM_MAXIMO}>
          <Icone nome="mais" tamanho={16} />
        </button>
        <button type="button" onClick={() => mudarZoom(-1)} aria-label="Afastar" disabled={zoom <= ZOOM_MINIMO}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
            <path d="M5 12h14" />
          </svg>
        </button>
      </div>
      <a className="mapa__creditos" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        © OpenStreetMap
      </a>
    </div>
  );
}
