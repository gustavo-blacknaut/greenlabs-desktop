// Abrir tela e camera daqui: getDisplayMedia, getUserMedia e a ponte do
// Android, mais o audio do sistema que entra depois.
//
// Separado do useCall de proposito: a chamada nao precisa saber COMO um
// MediaStream nasceu, so recebe um pronto. E quem cuida da captura nao precisa
// saber o que e um RTCPeerConnection.

import { useCallback, useEffect, useRef, useState } from 'react';

import { abrirAudioDoSistema } from '@/lib/wasapi-audio';
import { abrirTelaAndroid, pararTelaAndroid, temCapturaAndroid } from '@/lib/android-screen';
import { qualidadePorId } from '@/lib/media';
import type { Chamada } from '@/hooks/useCall';
import type { IdDeCartao } from '@/types/domain';

export interface UsoDeCaptura {
  /** Falso onde nao ha nenhum caminho de captura de tela. */
  podeTransmitirTela: boolean;
  erro: string;
  limparErro(): void;

  cameras: MediaDeviceInfo[] | null;
  fecharSeletorDeCamera(): void;

  microfoneAtivo: boolean;
  alternarMicrofone(): Promise<void>;
  encerrarMicrofone(): void;

  somTelaAtivo: boolean;
  alternarSomTela(): Promise<void>;

  transmitirTela(qualidadeId: string, comAudio: boolean): Promise<void>;
  abrirSeletorDeCamera(): Promise<void>;
  transmitirCamera(deviceId: string): Promise<void>;
}

function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

export function useLocalCapture(chamada: Chamada): UsoDeCaptura {
  const [erro, setErro] = useState('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[] | null>(null);
  const [microfoneAtivo, setMicrofoneAtivo] = useState(false);
  const [somTelaAtivo, setSomTelaAtivo] = useState(false);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micTrackRef = useRef<MediaStreamTrack | null>(null);
  const telaAndroidIdRef = useRef<IdDeCartao | null>(null);
  const telaLocalRef = useRef<{ id: IdDeCartao; videoTrack: MediaStreamTrack } | null>(null);
  const somTelaTrackRef = useRef<MediaStreamTrack | null>(null);
  const encerrarSomTelaRef = useRef<(() => void) | null>(null);

  const podeTransmitirTela =
    temCapturaAndroid() || typeof navigator.mediaDevices?.getDisplayMedia === 'function';

  // Quando o usuario toca em "Parar transmissao" na notificacao do Android,
  // o lado nativo chama window.__glScreenStopped(). Encerramos a transmissao
  // de tela limpa, sem disparar banner de erro.
  useEffect(() => {
    if (!window.greenlabsMobile) return;
    window.__glScreenStopped = () => {
      pararTelaAndroid();
      const id = telaAndroidIdRef.current;
      telaAndroidIdRef.current = null;
      if (id) {
        void chamada.encerrar(id);
      }
    };
    return () => {
      delete window.__glScreenStopped;
    };
  }, [chamada]);

  const encerrarMicrofone = useCallback(() => {
    const track = micTrackRef.current;
    const stream = micStreamRef.current;
    micTrackRef.current = null;
    micStreamRef.current = null;
    setMicrofoneAtivo(false);
    void chamada.definirMicrofone(null, null);
    if (track) {
      try {
        track.stop();
      } catch {
        // Ja parada.
      }
    }
    if (stream) {
      for (const t of stream.getTracks()) {
        try {
          t.stop();
        } catch {
          // Ja parada.
        }
      }
    }
  }, [chamada]);

  useEffect(() => {
    return () => {
      const stream = micStreamRef.current;
      if (stream) {
        for (const t of stream.getTracks()) {
          try {
            t.stop();
          } catch {
            // Ja parada.
          }
        }
      }
    };
  }, []);

  const alternarMicrofone = useCallback(async () => {
    const existente = micTrackRef.current;
    if (existente && existente.readyState === 'live') {
      const proximo = !existente.enabled;
      existente.enabled = proximo;
      setMicrofoneAtivo(proximo);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      const faixa = stream.getAudioTracks()[0];
      if (!faixa) {
        setErro('Nenhum microfone disponível.');
        return;
      }
      micStreamRef.current = stream;
      micTrackRef.current = faixa;
      faixa.addEventListener('ended', () => {
        micTrackRef.current = null;
        micStreamRef.current = null;
        setMicrofoneAtivo(false);
        void chamada.definirMicrofone(null, null);
      });
      await chamada.definirMicrofone(faixa, stream);
      setMicrofoneAtivo(true);
    } catch (falha) {
      setErro(`Não foi possível acessar o microfone: ${mensagemDe(falha)}`);
    }
  }, [chamada]);

  const transmitirTela = useCallback(
    async (qualidadeId: string, comAudio: boolean) => {
      const qualidade = qualidadePorId(qualidadeId);

      // No Android a captura vem do lado nativo: nenhum navegador de la
      // implementa getDisplayMedia.
      if (temCapturaAndroid()) {
        try {
          const { stream } = await abrirTelaAndroid({
            qualidade,
            aoCair: (motivo) => setErro(motivo),
          });
          const id = await chamada.publicar('screen', `Tela - ${qualidade.rotulo}`, stream, qualidade);
          telaAndroidIdRef.current = id;
        } catch (falha) {
          setErro(`Não foi possível compartilhar a tela: ${mensagemDe(falha)}`);
        }
        return;
      }

      let bruto: MediaStream;
      try {
        bruto = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: qualidade.largura, max: qualidade.largura },
            height: { ideal: qualidade.altura, max: qualidade.altura },
            frameRate: { ideal: qualidade.fps, max: qualidade.fps },
          },
          // O audio NAO vem daqui: o do navegador nao sabe excluir o Discord.
          // Ele entra logo abaixo, pela captura por processo.
          audio: false,
        });
      } catch {
        // Cancelar a janela de escolha do sistema nao e erro: a pessoa mudou
        // de ideia, e um aviso vermelho depois disso so assusta.
        return;
      }

      const faixaDeVideo = bruto.getVideoTracks()[0];
      if (!faixaDeVideo) return;

      const stream = new MediaStream([faixaDeVideo]);
      const idPublicado = await chamada.publicar(
        'screen',
        `Tela - ${qualidade.rotulo}`,
        stream,
        qualidade,
      );
      telaLocalRef.current = { id: idPublicado, videoTrack: faixaDeVideo };
      faixaDeVideo.addEventListener('ended', () => {
        if (telaLocalRef.current?.id === idPublicado) {
          telaLocalRef.current = null;
        }
        somTelaTrackRef.current = null;
        encerrarSomTelaRef.current?.();
        encerrarSomTelaRef.current = null;
        setSomTelaAtivo(false);
      });
      if (!comAudio) {
        setSomTelaAtivo(false);
        return;
      }

      // O video ja esta no ar; o audio entra quando abrir.
      void (async () => {
        try {
          const { faixa, encerrar } = await abrirAudioDoSistema();
          somTelaTrackRef.current = faixa;
          encerrarSomTelaRef.current = encerrar;
          await chamada.anexarFaixa(idPublicado, faixa);
          setSomTelaAtivo(true);

          const limpar = () => {
            if (somTelaTrackRef.current === faixa) {
              somTelaTrackRef.current = null;
              setSomTelaAtivo(false);
            }
            encerrar();
          };
          faixa.addEventListener('ended', limpar);
          faixaDeVideo.addEventListener('ended', limpar);
        } catch {
          setSomTelaAtivo(false);
        }
      })();
    },
    [chamada],
  );

  const alternarSomTela = useCallback(async () => {
    const faixaAtual = somTelaTrackRef.current;
    if (faixaAtual && faixaAtual.readyState === 'live') {
      const proximo = !faixaAtual.enabled;
      faixaAtual.enabled = proximo;
      setSomTelaAtivo(proximo);
      return;
    }

    const telaAtiva = telaLocalRef.current;
    if (!telaAtiva || telaAtiva.videoTrack.readyState !== 'live') return;

    try {
      const { faixa, encerrar } = await abrirAudioDoSistema();
      somTelaTrackRef.current = faixa;
      encerrarSomTelaRef.current = encerrar;
      await chamada.anexarFaixa(telaAtiva.id, faixa);
      setSomTelaAtivo(true);

      const limpar = () => {
        if (somTelaTrackRef.current === faixa) {
          somTelaTrackRef.current = null;
          setSomTelaAtivo(false);
        }
        encerrar();
      };
      faixa.addEventListener('ended', limpar);
      telaAtiva.videoTrack.addEventListener('ended', limpar);
    } catch {
      setErro('Não foi possível ativar o som do computador agora.');
    }
  }, [chamada]);

  const abrirSeletorDeCamera = useCallback(async () => {
    try {
      // Uma permissao antes de listar: sem ela os rotulos vem vazios e o
      // seletor mostra "Camera 1", "Camera 2" sem dizer qual e qual.
      const provisoria = await navigator.mediaDevices.getUserMedia({ video: true });
      for (const faixa of provisoria.getTracks()) faixa.stop();

      const todos = await navigator.mediaDevices.enumerateDevices();
      const encontradas = todos.filter((d) => d.kind === 'videoinput');
      if (!encontradas.length) {
        setErro('Nenhuma câmera encontrada.');
        return;
      }
      setCameras(encontradas);
    } catch (falha) {
      setErro(`Não foi possível acessar a câmera: ${mensagemDe(falha)}`);
    }
  }, []);

  const transmitirCamera = useCallback(
    async (deviceId: string) => {
      setCameras(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: deviceId ? { exact: deviceId } : undefined },
          audio: false,
        });
        const qualidade = qualidadePorId('720p30');
        await chamada.publicar('camera', 'Câmera', stream, qualidade);
      } catch (falha) {
        setErro(`Não foi possível abrir a câmera: ${mensagemDe(falha)}`);
      }
    },
    [chamada],
  );

  return {
    podeTransmitirTela,
    erro,
    limparErro: useCallback(() => setErro(''), []),
    cameras,
    fecharSeletorDeCamera: useCallback(() => setCameras(null), []),
    microfoneAtivo,
    alternarMicrofone,
    encerrarMicrofone,
    somTelaAtivo,
    alternarSomTela,
    transmitirTela,
    abrirSeletorDeCamera,
    transmitirCamera,
  };
}

/** Reexportado para o App avisar o Android quando a tela local encerra. */
export { pararTelaAndroid };
