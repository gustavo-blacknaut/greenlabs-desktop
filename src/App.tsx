// A tela inteira, montada a partir das pecas.
//
// Este arquivo NAO contem logica de WebRTC, de captura, de localStorage nem de
// IPC. Tudo isso mora nos hooks; aqui so se decide o que aparece e quem chama
// o que.

import { useCallback, useEffect, useRef, useState } from 'react';

import CameraPicker from '@/components/CameraPicker';
import ConfigModal from '@/components/config/ConfigModal';
import Onboarding from '@/components/Onboarding';
import SidePanel, { montarPessoas } from '@/components/SidePanel';
import SourcePicker from '@/components/SourcePicker';
import Stage from '@/components/Stage';
import TitleBar from '@/components/TitleBar';
import TopBar from '@/components/TopBar';

import { useChamada as useCall } from '@/hooks/useCall';
import { useFullscreen } from '@/hooks/useFullscreen';
import { useHospedagem as useHosting } from '@/hooks/useHosting';
import { pararTelaAndroid, useLocalCapture } from '@/hooks/useLocalCapture';
import { usePreferencias as usePreferences } from '@/hooks/usePreferences';

import {
  CameraIcon,
  CloseIcon,
  GearIcon,
  LogOutIcon,
  MicIcon,
  MicOffIcon,
  MonitorIcon,
  PlugIcon,
  RadioIcon,
  SplitIcon,
  UsersIcon,
} from '@/icons';
import { salvarSenha } from '@/lib/senha';
import { dentroDoElectron, type FonteDeTela, type ProcessoEmExecucao } from '@/types/bridge';
import type { IdDeCartao } from '@/types/domain';

type AbaMovel = 'palco' | 'transmissoes' | 'usuarios';

const ABAS_MOVEIS = [
  { id: 'palco', rotulo: 'Telas', Icone: MonitorIcon },
  { id: 'transmissoes', rotulo: 'Transmissões', Icone: SplitIcon },
  { id: 'usuarios', rotulo: 'Pessoas', Icone: UsersIcon },
] as const satisfies readonly { id: AbaMovel; rotulo: string; Icone: unknown }[];

function useEhMobile(): boolean {
  const [ehMobile, setEhMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 720 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 720px)');
    const aoMudar = (e: MediaQueryListEvent) => setEhMobile(e.matches);
    setEhMobile(mq.matches);
    mq.addEventListener('change', aoMudar);
    return () => mq.removeEventListener('change', aoMudar);
  }, []);

  return ehMobile;
}

export default function App({ senhaInicial, avisoInicial }: { senhaInicial: string; avisoInicial: string }) {
  const { preferencias, definir, restaurarFabrica } = usePreferences();
  const ehMobile = useEhMobile();

  // Servidor, sala e senha em uso agora, que podem diferir do padrao gravado.
  const [servidor, setServidor] = useState(preferencias.servidorPadrao);
  const [sala, setSala] = useState(preferencias.salaPadrao);
  const [senha, setSenha] = useState(senhaInicial);
  const [avisoSenha, setAvisoSenha] = useState(avisoInicial);

  const guardarSenha = useCallback((valor: string, url: string, salaAlvo: string) => {
    void salvarSenha(valor, url, salaAlvo).then(
      () => setAvisoSenha(''),
      () => setAvisoSenha(valor
        ? 'Não foi possível salvar a senha. A senha usada nesta sessão pode ser diferente da salva.'
        : 'Não foi possível apagar a senha salva. Tente novamente.'),
    );
  }, []);

  const [configAberta, setConfigAberta] = useState(false);
  const [fontes, setFontes] = useState<FonteDeTela[] | null>(null);
  const [processos, setProcessos] = useState<ProcessoEmExecucao[]>([]);
  const [painelEncolhido, setPainelEncolhido] = useState(false);
  const [abaMovel, setAbaMovel] = useState<AbaMovel>('palco');
  const [divisaoMovel, setDivisaoMovel] = useState<1 | 2>(1);
  const [avisoAoVivo, setAvisoAoVivo] = useState(true);
  const [copiado, setCopiado] = useState('');

  const palco = useRef<HTMLDivElement>(null);
  const telaCheia = useFullscreen(palco);
  const hospedagem = useHosting();

  const chamada = useCall({
    nome: preferencias.nome,
    aoEncerrarTelaLocal: pararTelaAndroid,
  });
  const captura = useLocalCapture(chamada);

  const qualidadeId = preferencias.qualidadeId;

  // ------------------------------------------------------------------ efeitos

  // O Electron manda as fontes quando a pessoa pede para transmitir: quem abre
  // a janela de escolha e o processo principal, nao a interface.
  useEffect(() => {
    window.greenlabsPicker?.onPickSource(setFontes);
  }, []);

  // A lista de programas so interessa com a configuracao aberta, e le-la custa
  // uma chamada ao PowerShell.
  useEffect(() => {
    if (!configAberta) return;
    void window.greenlabsApp?.getRunningProcesses().then(setProcessos).catch(() => {});
  }, [configAberta]);

  // A acao "Sair da chamada" da notificacao do Android precisa chegar aqui
  // mesmo quando nao foi esta tela que iniciou a transmissao.
  useEffect(() => {
    if (!window.greenlabsMobile) return;
    window.__glLeaveCall = chamada.desconectar;
    return () => {
      delete window.__glLeaveCall;
    };
  }, [chamada.desconectar]);

  // Fechar a janela sem soltar a captura deixa a webcam acesa e a notificacao
  // de gravacao no topo, mesmo com o app fora do ar.
  useEffect(() => {
    const aoFechar = () => {
      chamada.desconectar();
      pararTelaAndroid();
    };
    window.addEventListener('beforeunload', aoFechar);
    window.addEventListener('pagehide', aoFechar);
    return () => {
      window.removeEventListener('beforeunload', aoFechar);
      window.removeEventListener('pagehide', aoFechar);
    };
  }, [chamada.desconectar]);

  // O aviso de erro de captura some sozinho.
  useEffect(() => {
    if (!captura.erro) return;
    const t = setTimeout(captura.limparErro, 5000);
    return () => clearTimeout(t);
  }, [captura.erro, captura.limparErro]);

  // ------------------------------------------------------------------- acoes

  const copiar = useCallback(async (valor: string) => {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(valor);
      setTimeout(() => setCopiado(''), 1500);
    } catch {
      // Area de transferencia negada.
    }
  }, []);

  const salvarComoPadrao = useCallback(
    (url: string, novaSala: string) => {
      definir('servidorPadrao', url);
      definir('salaPadrao', novaSala);
      guardarSenha(url === servidor && novaSala === sala ? senha : '', url, novaSala);
    },
    [definir, guardarSenha, sala, senha, servidor],
  );

  const escolherFonte = useCallback((id: string) => {
    window.greenlabsPicker?.chooseSource(id);
    setFontes(null);
  }, []);

  const transmitirTela = useCallback(() => {
    setAvisoAoVivo(true);
    void captura.transmitirTela(qualidadeId, preferencias.transmitirAudio);
  }, [captura, qualidadeId, preferencias.transmitirAudio]);

  const encerrar = useCallback(
    (id: IdDeCartao) => {
      void chamada.encerrar(id);
    },
    [chamada],
  );

  const entrar = useCallback(() => {
    chamada.conectar(servidor, sala, senha);
  }, [chamada, servidor, sala, senha]);

  // ------------------------------------------------------------------ derivados

  const transmitindoMinhaTela = chamada.transmissoes.some(
    (t) => t.local && t.tipo === 'screen',
  );
  const transmitindoMinhaCamera = chamada.transmissoes.some(
    (t) => t.local && t.tipo === 'camera',
  );
  const conectando =
    chamada.estadoConexao === 'conectando' || chamada.estadoConexao === 'reconectando';

  // No celular, o palco usa 1 slot por padrao para nao desperdicarmos metade
  // da tela num slot vazio; se houver 2+ transmissoes, permite alternar 1/2.
  const divisoes = ehMobile
    ? divisaoMovel === 2 && chamada.transmissoes.length > 1
      ? 2
      : 1
    : preferencias.colunasDaGrade;

  const ordenadas = [...chamada.transmissoes].sort((a, b) =>
    a.id === chamada.ativaId ? -1 : b.id === chamada.ativaId ? 1 : 0,
  );
  const noPalco = ordenadas.slice(0, divisoes);

  const pessoas = montarPessoas(
    chamada.participantes,
    preferencias.nome,
    chamada.pingMs,
    chamada.pingsDaSala,
  );

  const erroVisivel = captura.erro || chamada.erroConexao || avisoSenha;
  const limparErroVisivel = () => {
    if (erroVisivel === avisoSenha) setAvisoSenha('');
    if (captura.erro) captura.limparErro();
    if (chamada.erroConexao) chamada.limparErroConexao();
  };

  if (!preferencias.jaPassouPelaAbertura) {
    return (
      <main className="shell single-layout">
        <TitleBar />
        {avisoSenha && <div className="error-banner" role="alert">{avisoSenha}</div>}
        <Onboarding
          aoConcluir={({ nome, servidor: url, sala: novaSala, senha: novaSenha }) => {
            definir('nome', nome);
            definir('servidorPadrao', url);
            definir('salaPadrao', novaSala);
            guardarSenha(novaSenha, url, novaSala);
            definir('jaPassouPelaAbertura', true);
            setServidor(url);
            setSala(novaSala);
            setSenha(novaSenha);
          }}
        />
      </main>
    );
  }

  return (
    <main className="shell single-layout">
      <TitleBar />

      {fontes && (
        <SourcePicker
          fontes={fontes}
          comAudio={preferencias.transmitirAudio}
          aoAlternarAudio={() => definir('transmitirAudio', !preferencias.transmitirAudio)}
          aoEscolher={escolherFonte}
          aoCancelar={() => {
            window.greenlabsPicker?.cancelPick();
            setFontes(null);
          }}
        />
      )}

      {captura.cameras && (
        <CameraPicker
          aparelhos={captura.cameras}
          aoConfirmar={(deviceId) => void captura.transmitirCamera(deviceId)}
          aoCancelar={captura.fecharSeletorDeCamera}
        />
      )}

      {configAberta && (
        <ConfigModal
          preferencias={preferencias}
          definir={definir}
          servidor={servidor}
          aoMudarServidor={(valor) => {
            if (valor !== servidor) setSenha('');
            setServidor(valor);
          }}
          sala={sala}
          aoMudarSala={(valor) => {
            if (valor !== sala) setSenha('');
            setSala(valor);
          }}
          senha={senha}
          aoMudarSenha={setSenha}
          qualidadeId={qualidadeId}
          aoMudarQualidade={(id) => definir('qualidadeId', id)}
          ehMobile={ehMobile}
          processos={processos}
          hospedagem={hospedagem}
          copiado={copiado}
          aoCopiar={(valor) => void copiar(valor)}
          aoSalvarComoPadrao={salvarComoPadrao}
          aoRestaurarFabrica={() => {
            guardarSenha('', '', '');
            setSenha('');
            restaurarFabrica();
          }}
          aoFechar={() => setConfigAberta(false)}
        />
      )}

      <section className="main-panel full-width">
        {transmitindoMinhaTela && avisoAoVivo && (
          <div className="live-banner">
            <div className="live-banner-left">
              <span className="live-pulse" />
              <RadioIcon size={16} />
              <span>Você está transmitindo ao vivo</span>
            </div>
            <button
              className="live-banner-close"
              onClick={() => setAvisoAoVivo(false)}
              title="Fechar aviso"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        )}

        <TopBar
          conectado={chamada.conectado}
          estadoConexao={chamada.estadoConexao}
          modoSfu={chamada.modoSfu}
          sala={sala}
          pessoas={pessoas.length}
          pingMs={chamada.pingMs}
          divisoes={divisoes}
          aoMudarDivisoes={(quantas) => definir('colunasDaGrade', quantas)}
          podeTransmitirTela={captura.podeTransmitirTela}
          podeSomTela={dentroDoElectron()}
          transmitindoTela={transmitindoMinhaTela}
          transmitindoCamera={transmitindoMinhaCamera}
          microfoneAtivo={captura.microfoneAtivo}
          somTelaAtivo={captura.somTelaAtivo}
          aoTransmitirTela={transmitirTela}
          aoAdicionarCamera={() => void captura.abrirSeletorDeCamera()}
          aoAlternarMicrofone={() => void captura.alternarMicrofone()}
          aoAlternarSomTela={() => void captura.alternarSomTela()}
          aoAbrirConfiguracao={() => setConfigAberta(true)}
          aoEntrar={entrar}
          aoSair={chamada.desconectar}
        />

        {/* No celular, o seletor segmentado fica logo abaixo da TopBar para
            liberar a parte inferior para um único dock compacto. */}
        <nav className="mobile-segmented" aria-label="Seções">
          {ABAS_MOVEIS.map(({ id, rotulo, Icone }) => {
            const quantos =
              id === 'transmissoes'
                ? chamada.transmissoes.length
                : id === 'usuarios'
                  ? pessoas.length
                  : 0;
            return (
              <button
                key={id}
                className={`mobile-seg-btn ${abaMovel === id ? 'active' : ''}`}
                onClick={() => setAbaMovel(id)}
              >
                <Icone size={14} />
                <span>{rotulo}</span>
                {quantos > 0 && <span className="mobile-seg-badge">{quantos}</span>}
              </button>
            );
          })}
        </nav>

        {erroVisivel && (
          <div className="error-banner" role="alert">
            <span>{erroVisivel}</span>
            <button className="live-banner-close" onClick={limparErroVisivel} title="Fechar">
              <CloseIcon size={13} />
            </button>
          </div>
        )}

        <div
          className={`call-grid ${painelEncolhido ? 'streams-collapsed' : ''}`}
          data-mobile-tab={abaMovel}
        >
          <Stage
            visiveis={noPalco}
            totalTransmissoes={chamada.transmissoes.length}
            divisoes={divisoes}
            ehMobile={ehMobile}
            ativaId={chamada.ativaId}
            painelEncolhido={painelEncolhido}
            aoExpandirPainel={() => setPainelEncolhido(false)}
            emTelaCheia={telaCheia.ativa}
            aoAlternarTelaCheia={() => void telaCheia.alternar()}
            aoAlternarDivisaoMovel={() => setDivisaoMovel((v) => (v === 1 ? 2 : 1))}
            aoEscolher={chamada.escolherAtiva}
            aoAlternarOculta={chamada.alternarOculta}
            ancora={palco}
          />

          <SidePanel
            transmissoes={chamada.transmissoes}
            pessoas={pessoas}
            ativaId={chamada.ativaId}
            encolhido={painelEncolhido}
            aoAlternarEncolhido={() => setPainelEncolhido((v) => !v)}
            aoEscolher={(id) => {
              chamada.escolherAtiva(id);
              if (ehMobile) setAbaMovel('palco');
            }}
            aoEncerrar={encerrar}
            aoMudarVolume={chamada.ajustarVolume}
            aoAlternarOculta={chamada.alternarOculta}
          />
        </div>

        {/* Dock único e compacto no celular: todos os controles essenciais
            ao alcance do polegar, sem empilhar duas barras. */}
        <div className="mobile-dock">
          {captura.podeTransmitirTela && (
            <button
              className={`mobile-dock-btn ${transmitindoMinhaTela ? 'active-live' : ''}`}
              onClick={transmitirTela}
              aria-label="Transmitir tela"
            >
              <MonitorIcon size={18} />
              <span>Tela</span>
            </button>
          )}
          <button
            className={`mobile-dock-btn ${transmitindoMinhaCamera ? 'active-cam' : ''}`}
            onClick={() => void captura.abrirSeletorDeCamera()}
            aria-label="Câmera"
          >
            <CameraIcon size={18} />
            <span>Câmera</span>
          </button>
          <button
            className={`mobile-dock-btn ${captura.microfoneAtivo ? 'active-mic' : ''}`}
            onClick={() => void captura.alternarMicrofone()}
            aria-label={captura.microfoneAtivo ? 'Silenciar microfone' : 'Ativar microfone'}
          >
            {captura.microfoneAtivo ? <MicIcon size={18} /> : <MicOffIcon size={18} />}
            <span>{captura.microfoneAtivo ? 'Mic' : 'Mudo'}</span>
          </button>
          <button
            className="mobile-dock-btn"
            onClick={() => setConfigAberta(true)}
            aria-label="Configuração"
          >
            <GearIcon size={18} />
            <span>Config</span>
          </button>
          {chamada.conectado || conectando ? (
            <button
              className="mobile-dock-btn danger"
              onClick={chamada.desconectar}
              aria-label="Sair"
            >
              <LogOutIcon size={18} />
              <span>{conectando ? 'Parar' : 'Sair'}</span>
            </button>
          ) : (
            <button
              className="mobile-dock-btn join"
              onClick={entrar}
              aria-label="Entrar"
            >
              <PlugIcon size={18} />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
