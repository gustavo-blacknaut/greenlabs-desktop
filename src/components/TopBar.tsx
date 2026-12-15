import {
  CameraIcon,
  GearIcon,
  GridIcon,
  LogOutIcon,
  MicIcon,
  MicOffIcon,
  MonitorIcon,
  PlugIcon,
  SingleIcon,
  SplitIcon,
  VolumeIcon,
  VolumeOffIcon,
} from '@/icons';
import type { EstadoDeConexao } from '@/types/domain';

/** As tres divisoes possiveis do palco. */
const DIVISOES = [
  { quantas: 1, Icone: SingleIcon, titulo: '1 tela' },
  { quantas: 2, Icone: SplitIcon, titulo: '2 telas' },
  { quantas: 4, Icone: GridIcon, titulo: '4 telas' },
] as const;

interface Props {
  conectado: boolean;
  estadoConexao: EstadoDeConexao;
  modoSfu: boolean;
  sala: string;
  pessoas: number;
  pingMs: number;

  divisoes: number;
  aoMudarDivisoes(quantas: number): void;

  podeTransmitirTela: boolean;
  podeSomTela: boolean;
  transmitindoTela: boolean;
  transmitindoCamera: boolean;
  microfoneAtivo: boolean;
  somTelaAtivo: boolean;

  aoTransmitirTela(): void;
  aoAdicionarCamera(): void;
  aoAlternarMicrofone(): void;
  aoAlternarSomTela(): void;
  aoAbrirConfiguracao(): void;
  aoEntrar(): void;
  aoSair(): void;
}

export default function TopBar({
  conectado,
  estadoConexao,
  modoSfu,
  sala,
  pessoas,
  pingMs,
  divisoes,
  aoMudarDivisoes,
  podeTransmitirTela,
  podeSomTela,
  transmitindoTela,
  transmitindoCamera,
  microfoneAtivo,
  somTelaAtivo,
  aoTransmitirTela,
  aoAdicionarCamera,
  aoAlternarMicrofone,
  aoAlternarSomTela,
  aoAbrirConfiguracao,
  aoEntrar,
  aoSair,
}: Props) {
  const conectando = estadoConexao === 'conectando' || estadoConexao === 'reconectando';

  const textoStatus =
    estadoConexao === 'conectado'
      ? `${sala} (${pessoas})`
      : estadoConexao === 'conectando'
        ? 'Conectando…'
        : estadoConexao === 'reconectando'
          ? 'Reconectando…'
          : 'Desconectado';

  const classePonto =
    estadoConexao === 'conectado'
      ? 'online'
      : conectando
        ? 'connecting'
        : '';

  return (
    <header className="call-topbar compact">
      <div className="topbar-title">
        <div className="brand-badge-only-logo" title="GreenLabs">
          <img src="./logo.png" alt="GreenLabs" className="brand-logo-img" />
        </div>

        <div className="compact-status">
          <span className={`compact-dot ${classePonto}`} />
          <strong className="compact-text" title={textoStatus}>
            {textoStatus}
          </strong>
          {conectado && (
            <span
              className={`mode-badge ${modoSfu ? 'sfu' : 'p2p'}`}
              title={modoSfu ? 'Conexão via servidor' : 'Conexão direta entre vocês'}
            >
              {modoSfu ? 'Servidor' : 'Direto'}
            </span>
          )}
        </div>
      </div>

      <div className="actions">
        <div className="mini-ping" title="Latência em tempo real">
          <span className={`mini-ping-dot ${conectado && pingMs > 0 ? 'online' : ''}`} />
          <span>{pingMs > 0 ? `${pingMs}ms` : '0ms'}</span>
        </div>

        <div className="layout-picker" role="group" aria-label="Divisão de tela">
          {DIVISOES.map(({ quantas, Icone, titulo }) => (
            <button
              key={quantas}
              className={`layout-btn ${divisoes === quantas ? 'active' : ''}`}
              title={titulo}
              aria-label={titulo}
              aria-pressed={divisoes === quantas}
              onClick={() => aoMudarDivisoes(quantas)}
            >
              <Icone size={15} />
            </button>
          ))}
        </div>

        <div className="topbar-media-group">
          {podeTransmitirTela && (
            <button
              className={`topbar-btn ${transmitindoTela ? 'active-live' : ''}`}
              onClick={aoTransmitirTela}
              title={transmitindoTela ? 'Transmitindo tela (adicionar outra)' : 'Transmitir tela'}
              aria-label="Transmitir tela"
              aria-pressed={transmitindoTela}
            >
              <MonitorIcon size={15} />
              <span className="topbar-btn-label">Tela</span>
            </button>
          )}

          {transmitindoTela && podeSomTela && (
            <button
              className={`topbar-btn ${somTelaAtivo ? 'active-mic' : 'muted-mic'}`}
              onClick={aoAlternarSomTela}
              title={somTelaAtivo ? 'Silenciar som do computador' : 'Ativar som do computador'}
              aria-label={somTelaAtivo ? 'Silenciar som do computador' : 'Ativar som do computador'}
              aria-pressed={somTelaAtivo}
            >
              {somTelaAtivo ? <VolumeIcon size={15} /> : <VolumeOffIcon size={15} />}
              <span className="topbar-btn-label">{somTelaAtivo ? 'Som' : 'Sem som'}</span>
            </button>
          )}

          <button
            className={`topbar-btn ${transmitindoCamera ? 'active-cam' : ''}`}
            onClick={aoAdicionarCamera}
            title={transmitindoCamera ? 'Câmera ativa (adicionar outra)' : 'Adicionar câmera'}
            aria-label="Câmera"
            aria-pressed={transmitindoCamera}
          >
            <CameraIcon size={15} />
            <span className="topbar-btn-label">Câmera</span>
          </button>

          <button
            className={`topbar-btn ${microfoneAtivo ? 'active-mic' : 'muted-mic'}`}
            onClick={aoAlternarMicrofone}
            title={microfoneAtivo ? 'Silenciar microfone' : 'Ativar microfone'}
            aria-label={microfoneAtivo ? 'Silenciar microfone' : 'Ativar microfone'}
            aria-pressed={microfoneAtivo}
          >
            {microfoneAtivo ? <MicIcon size={15} /> : <MicOffIcon size={15} />}
            <span className="topbar-btn-label">{microfoneAtivo ? 'Mic' : 'Mudo'}</span>
          </button>
        </div>

        <button
          className="icon-btn-only sm"
          onClick={aoAbrirConfiguracao}
          title="Configuração"
          aria-label="Configuração"
        >
          <GearIcon size={16} />
        </button>

        {conectado || conectando ? (
          <button
            className="topbar-connect-btn connected-exit"
            onClick={aoSair}
            title={conectando ? 'Cancelar conexão' : 'Sair da sala'}
            aria-label={conectando ? 'Cancelar conexão' : 'Sair da sala'}
          >
            <LogOutIcon size={15} />
            <span className="topbar-btn-label">{conectando ? 'Cancelar' : 'Sair'}</span>
          </button>
        ) : (
          <button
            className="topbar-connect-btn primary"
            onClick={aoEntrar}
            title="Entrar na sala"
            aria-label="Entrar na sala"
          >
            <PlugIcon size={15} />
            <span className="topbar-btn-label">Entrar</span>
          </button>
        )}
      </div>
    </header>
  );
}
