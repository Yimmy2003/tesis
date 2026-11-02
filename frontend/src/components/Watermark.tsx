interface WatermarkProps {
  /**
   * 'centro'  -> logo centrado en la pantalla (pantallas del panel).
   * 'arriba'  -> logo desplazado hacia arriba, para que asome por detrás de la
   *              tarjeta del login (en móvil la tarjeta ocupa casi todo el ancho).
   */
  placement?: 'centro' | 'arriba';
}

const POSICION = {
  centro: 'items-center justify-center',
  arriba: 'items-start justify-center pt-[7vh]',
} as const;

export function Watermark({ placement = 'centro' }: WatermarkProps) {
  return (
    <div
      aria-hidden="true"
      data-testid="watermark"
      className={`pointer-events-none fixed inset-0 z-0 flex overflow-hidden select-none ${POSICION[placement]}`}
    >
      <img
        src="/uleam-logo.png"
        alt=""
        draggable={false}
        className="w-[min(70vmin,520px)] max-w-none opacity-[0.06]"
      />
    </div>
  );
}