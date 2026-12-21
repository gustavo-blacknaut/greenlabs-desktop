import { useEffect, useRef, useState } from 'react';

interface PropsDaPrevia {
  deviceId?: string;
}

/**
 * Previa da camera escolhida no seletor.
 *
 * Cada troca de aparelho abre uma stream nova, e a anterior precisa ser parada
 * na mao: sem isso a luz da webcam fica acesa e o aparelho continua ocupado
 * pelo app, o que impede outro programa de usar a camera.
 */
export default function CameraPreview({ deviceId }: PropsDaPrevia) {
  const ref = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<'abrindo' | 'pronta' | 'erro'>('abrindo');
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    let versao = 0;
    const video = ref.current;

    const parar = () => {
      versao++;
      stream.current?.getTracks().forEach((faixa) => faixa.stop());
      stream.current = null;
      if (video) video.srcObject = null;
    };

    const atualizar = async () => {
      parar();
      if (document.hidden || document.documentElement.hasAttribute('data-oculta') || !video) return;
      const pedido = versao;
      setEstado('abrindo');
      try {
        const nova = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: deviceId ? { exact: deviceId } : undefined },
          audio: false,
        });
        if (pedido !== versao) {
          nova.getTracks().forEach((faixa) => faixa.stop());
          return;
        }
        stream.current = nova;
        video.srcObject = nova;
        nova.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (pedido === versao) setEstado('erro');
        }, { once: true });
        setEstado('pronta');
      } catch {
        if (pedido === versao) setEstado('erro');
      }
    };

    document.addEventListener('visibilitychange', atualizar);
    window.addEventListener('greenlabs:visibilidade', atualizar);
    void atualizar();
    return () => {
      document.removeEventListener('visibilitychange', atualizar);
      window.removeEventListener('greenlabs:visibilidade', atualizar);
      parar();
    };
  }, [deviceId]);

  return (
    <>
      <video ref={ref} className="camera-preview-video" autoPlay playsInline muted />
      {estado !== 'pronta' && (
        <span className="preview-status" role="status">
          {estado === 'abrindo' ? 'Abrindo câmera…' : 'Câmera indisponível. Confira a permissão ou escolha outra câmera.'}
        </span>
      )}
    </>
  );
}
