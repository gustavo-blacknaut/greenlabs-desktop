import { useState, type FormEvent } from 'react';

import AvisoServidor from '@/components/AvisoServidor';
import { normalizarServidor } from '@/lib/format';
import { SALA_PADRAO } from '@/lib/preferences';

interface Props {
  /** Recebe os campos ja limpos e com o servidor normalizado. */
  aoConcluir(dados: { nome: string; servidor: string; sala: string; senha: string }): void;
}

/**
 * Primeira abertura: nome, servidor, sala e senha opcional.
 *
 * Gravar as preferencias NAO acontece aqui - quem faz e o App, pelo
 * usePreferences.
 */
export default function Onboarding({ aoConcluir }: Props) {
  const [nome, setNome] = useState('');
  const [servidor, setServidor] = useState('');
  const [sala, setSala] = useState(SALA_PADRAO);
  const [senha, setSenha] = useState('');

  const podeComecar = nome.trim().length > 0 && servidor.trim().length > 0;

  const concluir = (evento?: FormEvent) => {
    evento?.preventDefault();
    const url = normalizarServidor(servidor);
    if (!url || !nome.trim()) return;
    aoConcluir({
      nome: nome.trim(),
      servidor: url,
      sala: sala.trim() || SALA_PADRAO,
      senha: senha.trim(),
    });
  };

  return (
    <div className="onboarding">
      <form className="onboarding-card" onSubmit={concluir}>
        <div className="onboarding-head">
          <img src="./logo.png" alt="GreenLabs" className="onboarding-logo" />
          <h2>Bem-vindo ao GreenLabs</h2>
          <p>Configure seu nome e o servidor para começar.</p>
        </div>

        <label>
          Seu nome
          <input
            value={nome}
            onChange={(evento) => setNome(evento.target.value)}
            placeholder="Como você aparece para os outros"
            autoFocus
          />
        </label>

        <div className="split-fields">
          <label>
            Servidor
            <input
              value={servidor}
              onChange={(evento) => setServidor(evento.target.value)}
              placeholder="ex: 127.0.0.1:25640"
            />
          </label>
          <label>
            Sala
            <input
              value={sala}
              onChange={(evento) => setSala(evento.target.value)}
              placeholder={SALA_PADRAO}
            />
          </label>
        </div>

        <label>
          Senha da sala (opcional)
          <input
            type="password"
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            placeholder="Deixe vazio se a sala for aberta"
            autoComplete="off"
          />
        </label>

        <AvisoServidor />

        <p className="hint">
          Pode digitar com ou sem <code>ws://</code>
          {servidor.trim() ? (
            <>
              {' - vai conectar em '}
              <strong>{normalizarServidor(servidor)}</strong>
            </>
          ) : null}
        </p>

        <button type="submit" className="primary full-btn" disabled={!podeComecar}>
          Começar
        </button>
      </form>
    </div>
  );
}
