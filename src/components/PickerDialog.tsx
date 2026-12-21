import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface Props {
  titulo: string;
  aoFechar(): void;
  amplo?: boolean;
  children: ReactNode;
}

export default function PickerDialog({ titulo, aoFechar, amplo, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="picker-overlay"
      aria-label={titulo}
      onCancel={(evento) => {
        evento.preventDefault();
        aoFechar();
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget) aoFechar();
      }}
    >
      <div className={amplo ? 'picker-modal wide' : 'picker-modal'}>{children}</div>
    </dialog>
  );
}
