import { app, ipcMain, safeStorage } from 'electron';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { caminhos, emDesenvolvimento } from './paths';
import { janelaPrincipal } from './window';

async function acessar(valor?: string): Promise<string> {
  const arquivo = path.join(app.getPath('userData'), emDesenvolvimento ? 'senha-dev.v1' : 'senha.v1');
  if (valor === '') {
    await rm(arquivo, { force: true });
    return '';
  }

  if (!safeStorage.isEncryptionAvailable() ||
      (process.platform === 'linux' && ['basic_text', 'unknown'].includes(safeStorage.getSelectedStorageBackend()))) {
    throw new Error('Armazenamento protegido indisponível.');
  }

  if (valor === undefined) {
    const dados = await readFile(arquivo).catch((erro: NodeJS.ErrnoException) => {
      if (erro.code !== 'ENOENT') throw erro;
      return null;
    });
    return dados ? (await safeStorage.decryptStringAsync(dados)).result : '';
  }

  const dados = await safeStorage.encryptStringAsync(valor);
  const temporario = arquivo + '.tmp';
  try {
    await writeFile(temporario, dados, { mode: 0o600, flush: true });
    if ((await safeStorage.decryptStringAsync(await readFile(temporario))).result !== valor) {
      throw new Error('Falha ao confirmar gravação.');
    }
    await rename(temporario, arquivo);
  } finally {
    await rm(temporario, { force: true });
  }
  return '';
}

export function registrarSenha(): void {
  let fila = Promise.resolve();
  ipcMain.handle('greenlabs:senha', (evento, valor?: string) => {
    const janela = janelaPrincipal();
    const origem = emDesenvolvimento ? 'http://localhost:5173/' : pathToFileURL(caminhos.interface).href;
    if (!janela || evento.sender !== janela.webContents || evento.senderFrame !== evento.sender.mainFrame ||
        evento.senderFrame.url !== origem ||
        (valor !== undefined && (typeof valor !== 'string' || valor.length > 8192))) {
      throw new Error('Pedido inválido.');
    }
    const pedido = fila.then(() => acessar(valor));
    fila = pedido.then(() => {}, () => {});
    return pedido;
  });
}
