import AvisoServidor from '@/components/AvisoServidor';
import { AppWindowIcon, CheckIcon, StarIcon } from '@/icons';
import { temCapturaAndroid } from '@/lib/android-screen';
import { QUALIDADES } from '@/lib/media';
import type { Preferencias } from '@/lib/preferences';
import { dentroDoElectron, type ProcessoEmExecucao } from '@/types/bridge';

type OpcaoSomTela = 'blacklist' | 'whitelist' | 'off';

interface Props {
  preferencias: Preferencias;
  definir<C extends keyof Preferencias>(chave: C, valor: Preferencias[C]): void;

  servidor: string;
  aoMudarServidor(valor: string): void;
  sala: string;
  aoMudarSala(valor: string): void;
  senha: string;
  aoMudarSenha(valor: string): void;
  qualidadeId: string;
  aoMudarQualidade(id: string): void;
  ehMobile: boolean;

  processos: ProcessoEmExecucao[];
  aoSalvarComoPadrao(): void;
  aoRestaurarFabrica(): void;
}

export default function ConnectionTab({
  preferencias,
  definir,
  servidor,
  aoMudarServidor,
  sala,
  aoMudarSala,
  senha,
  aoMudarSenha,
  qualidadeId,
  aoMudarQualidade,
  ehMobile,
  processos,
  aoSalvarComoPadrao,
  aoRestaurarFabrica,
}: Props) {
  const noElectron = dentroDoElectron();
  const limitarQualidade = ehMobile || temCapturaAndroid();
  const qualidadesDisponiveis = limitarQualidade
    ? QUALIDADES.filter((q) => q.id === '480p24' || q.id === '480p30' || q.id === '720p30')
    : QUALIDADES;
  const qualidadeNormalizada = qualidadeId === '480p15' ? '480p24' : qualidadeId;
  const qualidadeSelecionada = qualidadesDisponiveis.some((q) => q.id === qualidadeNormalizada)
    ? qualidadeNormalizada
    : (qualidadesDisponiveis[qualidadesDisponiveis.length - 1]?.id ?? '720p30');

  const listaAtual = preferencias.aplicativosExcluidos;
  const opcaoSom: OpcaoSomTela = !preferencias.transmitirAudio
    ? 'off'
    : preferencias.modoDeFiltro === 'whitelist'
      ? 'whitelist'
      : 'blacklist';
  const soUmPrograma = opcaoSom === 'whitelist';

  const mudarOpcaoSom = (valor: string) => {
    if (valor === 'off') {
      definir('transmitirAudio', false);
      return;
    }
    definir('transmitirAudio', true);
    definir('modoDeFiltro', valor === 'whitelist' ? 'whitelist' : 'blacklist');
  };

  /**
   * Em "Só um programa", clicar em um app aberto escolhe SOMENTE aquele app
   * (1 clique = captura só o som dele). Em "Tudo, menos o Discord", marca ou
   * desmarca da lista de ignorados.
   */
  const alternarPrograma = (nome: string) => {
    const partes = listaAtual
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const jaEsta = partes.some((p) => p.toLowerCase() === nome.toLowerCase());

    if (soUmPrograma) {
      if (jaEsta && partes.length === 1) {
        definir('aplicativosExcluidos', '');
      } else {
        definir('aplicativosExcluidos', nome);
      }
      return;
    }

    const novas = jaEsta
      ? partes.filter((p) => p.toLowerCase() !== nome.toLowerCase())
      : [...partes, nome];

    definir('aplicativosExcluidos', novas.join(', '));
  };

  return (
    <div className="field-grid">
      <label>
        Seu nome
        <input
          value={preferencias.nome}
          onChange={(evento) => definir('nome', evento.target.value)}
          placeholder="Digite seu nome…"
        />
      </label>

      <label>
        Servidor
        <input
          value={servidor}
          onChange={(evento) => aoMudarServidor(evento.target.value)}
          placeholder="localhost:25640"
        />
      </label>

      <AvisoServidor />

      <div className="split-fields">
        <label>
          Sala
          <input value={sala} onChange={(evento) => aoMudarSala(evento.target.value)} />
        </label>
        <label>
          Qualidade da tela
          <select
            className="styled-select"
            value={qualidadeSelecionada}
            onChange={(evento) => aoMudarQualidade(evento.target.value)}
          >
            {qualidadesDisponiveis.map((q) => (
              <option key={q.id} value={q.id}>
                {q.rotulo}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label>
        Senha da sala (opcional)
        <input
          type="password"
          value={senha}
          onChange={(evento) => aoMudarSenha(evento.target.value)}
          placeholder="Deixe vazio se a sala for aberta"
          autoComplete="off"
        />
      </label>

      {noElectron && (
        <>
          <hr className="divider" />

          <label>
            Som do computador na tela
            <select
              className="styled-select"
              value={opcaoSom}
              onChange={(evento) => mudarOpcaoSom(evento.target.value)}
            >
              <option value="blacklist">Tudo, menos o Discord</option>
              <option value="whitelist">Só um programa (ex.: Edge, jogo)</option>
              <option value="off">Sem som</option>
            </select>
          </label>

          {opcaoSom === 'off' ? (
            <p className="hint">
              Sua tela será transmitida sem áudio do computador. Você pode ligar o som a qualquer
              momento pela barra superior.
            </p>
          ) : (
            <>
              {processos.length > 0 && (
                <div className="process-selector-wrap">
                  <div className="block-title">
                    <AppWindowIcon size={14} />{' '}
                    <span>
                      {soUmPrograma
                        ? `Escolha o programa (${processos.length} abertos)`
                        : `Programas abertos agora (${processos.length})`}
                    </span>
                  </div>
                  <div className="process-chips-grid scrollable-area">
                    {processos.map((processo) => {
                      const partes = listaAtual
                        .split(',')
                        .map((p) => p.trim().toLowerCase())
                        .filter(Boolean);
                      const marcado = partes.includes(processo.name.toLowerCase());
                      return (
                        <button
                          key={processo.name}
                          type="button"
                          className={`process-chip ${
                            marcado
                              ? soUmPrograma
                                ? 'active-included'
                                : 'active-excluded'
                              : ''
                          }`}
                          onClick={() => alternarPrograma(processo.name)}
                        >
                          <span
                            className={`chip-check ${
                              marcado
                                ? soUmPrograma
                                  ? 'checked-included'
                                  : 'checked'
                                : ''
                            }`}
                          >
                            {marcado ? <CheckIcon size={12} /> : null}
                          </span>
                          <span className="chip-name">{processo.title || processo.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label>
                {soUmPrograma ? 'Programa escolhido' : 'Programas silenciados'}
                <input
                  value={listaAtual}
                  onChange={(evento) => definir('aplicativosExcluidos', evento.target.value)}
                  placeholder={soUmPrograma ? 'ex: msedge, chrome, vlc' : 'ex: discord, spotify'}
                />
              </label>

              <p className="hint">
                {soUmPrograma
                  ? 'Só o som do programa escolhido vai para a sala. Todo o resto fica em silêncio — inclusive chamadas.'
                  : 'O som dos programas acima não vai para a sala. Você continua ouvindo tudo normalmente.'}
              </p>
            </>
          )}

          <hr className="divider" />

          <label
            className="check-row"
            onClick={() => {
              const proximo = !preferencias.aceleracaoDeHardware;
              definir('aceleracaoDeHardware', proximo);
              window.greenlabsApp?.toggleHardwareAcceleration(proximo);
            }}
          >
            <span className={`switch ${preferencias.aceleracaoDeHardware ? 'on' : ''}`} />
            Usar a placa de vídeo
          </label>
          <p className="hint">
            Deixa o app mais leve. Desligue só se a imagem travar ou a tela piscar.
          </p>
        </>
      )}

      <hr className="divider" />

      <div className="config-actions">
        <button className="ghost" onClick={aoSalvarComoPadrao}>
          <StarIcon size={15} filled /> Salvar atual como padrão
        </button>
        <button className="ghost" onClick={aoRestaurarFabrica}>
          Restaurar fábrica
        </button>
      </div>
    </div>
  );
}
