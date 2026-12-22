import { carregarPreferencias } from './preferences';

const antiga = 'greenlabs:defaultPassword';
let sequencia = 0;
let fila = Promise.resolve();

async function acessar(senha?: string): Promise<string> {
  if (window.lightCall?.senha) return window.lightCall.senha(senha);
  const ponte = window.senhaAndroid;
  if (!ponte) throw new Error('Sem armazenamento protegido.');

  return new Promise((resolve, reject) => {
    const id = ++sequencia;
    const limite = setTimeout(() => {
      ponte.onmessage = null;
      reject(new Error('Tempo esgotado.'));
    }, 8000);
    ponte.onmessage = ({ data }) => {
      const resposta = JSON.parse(data);
      if (resposta.id !== id) return;
      clearTimeout(limite);
      ponte.onmessage = null;
      if (typeof resposta.valor === 'string') resolve(resposta.valor);
      else reject(new Error('Falha ao acessar a senha.'));
    };
    ponte.postMessage(JSON.stringify({ id, senha }));
  });
}

function destinoPadrao() {
  const { servidorPadrao, salaPadrao } = carregarPreferencias();
  return { servidor: servidorPadrao, sala: salaPadrao };
}

export async function iniciarSenha() {
  let senha = '';
  let legado = '';
  try {
    legado = localStorage.getItem(antiga) ?? '';
    if (!window.lightCall && !window.greenlabsMobile && !window.senhaAndroid && !legado) {
      return { senha, aviso: '' };
    }
    const destino = destinoPadrao();
    let dados = await acessar();
    if (legado && !dados) {
      const migracao = JSON.stringify({ ...destino, senha: legado });
      await acessar(migracao);
      dados = await acessar();
      if (dados !== migracao) throw new Error('Migração incompleta.');
    }
    if (dados) {
      const salvo = JSON.parse(dados);
      if (typeof salvo.senha !== 'string') throw new Error('Senha inválida.');
      if (salvo.servidor === destino.servidor && salvo.sala === destino.sala) senha = salvo.senha;
    }
    localStorage.removeItem(antiga);
    return { senha, aviso: '' };
  } catch {
    const aviso = legado
      ? 'Migração pendente. A senha antiga continua no armazenamento local. Salve novamente para protegê-la.'
      : 'Não foi possível abrir o armazenamento protegido. Confira a senha antes de entrar.';
    return { senha, aviso };
  }
}

export function salvarSenha(senha: string, servidor: string, sala: string): Promise<void> {
  const dados = senha ? JSON.stringify({ servidor, sala, senha }) : '';
  const pedido = fila.then(async () => {
    if (senha || window.lightCall || window.greenlabsMobile || window.senhaAndroid) {
      await acessar(dados);
    }
    localStorage.removeItem(antiga);
  });
  fila = pedido.catch(() => {});
  return pedido;
}
