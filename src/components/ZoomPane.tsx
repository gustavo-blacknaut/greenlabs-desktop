import type { MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from 'react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

interface Zoom {
  scale: number;
  x: number;
  y: number;
}

interface Arrasto {
  sx: number;
  sy: number;
  ox: number;
  oy: number;
}

interface Pinca {
  distanciaInicial: number;
  escalaInicial: number;
}

interface PropsDoZoom {
  children: ReactNode;
  /** Trocar de valor zera o zoom: a imagem anterior nao vale mais. */
  resetKey?: string | null;
}

const ZOOM_MIN = 1;
const ZOOM_MAX = 4;
const SEM_ZOOM: Zoom = { scale: ZOOM_MIN, x: 0, y: 0 };

function distanciaEntreToques(t1: { clientX: number; clientY: number }, t2: { clientX: number; clientY: number }): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

// Zoom com a roda do mouse / pinça no toque e arrasto limitado ao quadro,
// para conseguir ler texto pequeno na tela de quem transmite sem perder a imagem.
export default function ZoomPane({ children, resetKey }: PropsDoZoom) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Arrasto | null>(null);
  const pinchRef = useRef<Pinca | null>(null);
  const ultimoToqueRef = useRef<number>(0);
  const [zoom, setZoom] = useState(SEM_ZOOM);

  const limitar = useCallback((scale: number, x: number, y: number): Zoom => {
    const s = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
    if (s <= ZOOM_MIN) return SEM_ZOOM;
    const el = wrapRef.current;
    if (!el) return { scale: s, x, y };
    const maxX = ((s - 1) * el.clientWidth) / 2;
    const maxY = ((s - 1) * el.clientHeight) / 2;
    return {
      scale: s,
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }, []);

  // Trocou de transmissão: o zoom da anterior não vale mais.
  useEffect(() => {
    setZoom(SEM_ZOOM);
  }, [resetKey]);

  // O listener é registrado na mão porque o React só anexa `wheel` como
  // passivo, e passivo não deixa cancelar a rolagem da página.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = -event.deltaY * 0.0015;
      setZoom((z) => limitar(z.scale + delta * z.scale, z.x, z.y));
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [limitar]);

  const onMouseDown = (e: ReactMouseEvent) => {
    if (zoom.scale <= ZOOM_MIN) return;
    dragRef.current = { sx: e.clientX, sy: e.clientY, ox: zoom.x, oy: zoom.y };
  };

  const onMouseMove = (e: ReactMouseEvent) => {
    const d = dragRef.current;
    if (!d) return;
    setZoom((z) => limitar(z.scale, d.ox + (e.clientX - d.sx), d.oy + (e.clientY - d.sy)));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const onTouchStart = (e: ReactTouchEvent) => {
    if (e.touches.length === 2) {
      dragRef.current = null;
      pinchRef.current = {
        distanciaInicial: distanciaEntreToques(e.touches[0]!, e.touches[1]!),
        escalaInicial: zoom.scale,
      };
      return;
    }

    if (e.touches.length === 1) {
      const agora = Date.now();
      if (agora - ultimoToqueRef.current < 280 && zoom.scale > ZOOM_MIN) {
        setZoom(SEM_ZOOM);
        ultimoToqueRef.current = 0;
        return;
      }
      ultimoToqueRef.current = agora;

      if (zoom.scale > ZOOM_MIN) {
        const t = e.touches[0]!;
        dragRef.current = { sx: t.clientX, sy: t.clientY, ox: zoom.x, oy: zoom.y };
      }
    }
  };

  const onTouchMove = (e: ReactTouchEvent) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const dist = distanciaEntreToques(e.touches[0]!, e.touches[1]!);
      if (pinchRef.current.distanciaInicial > 0) {
        const fator = dist / pinchRef.current.distanciaInicial;
        const novaEscala = pinchRef.current.escalaInicial * fator;
        setZoom((z) => limitar(novaEscala, z.x, z.y));
      }
      return;
    }

    if (e.touches.length === 1 && dragRef.current) {
      const t = e.touches[0]!;
      const d = dragRef.current;
      setZoom((z) => limitar(z.scale, d.ox + (t.clientX - d.sx), d.oy + (t.clientY - d.sy)));
    }
  };

  const onTouchEnd = (e: ReactTouchEvent) => {
    if (e.touches.length < 2) pinchRef.current = null;
    if (e.touches.length === 0) dragRef.current = null;
  };

  const reset = (e: ReactMouseEvent) => {
    e.stopPropagation();
    setZoom(SEM_ZOOM);
  };

  return (
    <div
      ref={wrapRef}
      className={`zoom-pane ${zoom.scale > ZOOM_MIN ? 'zoomed' : ''}`}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
      onDoubleClick={reset}
    >
      <div
        className="zoom-inner"
        style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})` }}
      >
        {children}
      </div>
      {zoom.scale > ZOOM_MIN && (
        <button className="zoom-reset" title="Redefinir zoom (duplo clique)" onClick={reset}>
          {Math.round(zoom.scale * 100)}%
        </button>
      )}
    </div>
  );
}
