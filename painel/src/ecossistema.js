// Lê e grava no disco o pacote do ecossistema, no formato { "caminho/relativo.md": "conteúdo" }.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import yaml from 'js-yaml';
import { ECOSYSTEM_PATH, MODELOS, RAIZ, RAIZ_ECOSSISTEMAS } from './config.js';

const TEXTO = /\.(md|ya?ml|py|txt|json|csv)$/i;
const IGNORAR = new Set(['dist', 'node_modules', '.git', '__pycache__']);

const MANIFESTO = 'ecosystem.yaml';
// Só diretórios com este prefixo podem ser abertos, selecionados e gravados.
const PREFIXO = 'ecossistema-';
// O painel sempre abre aqui. Trocar de pasta vale só para a sessão.
const PASTA_INICIAL = 'ecossistema-educacional';
// Uma pasta por tipo de elemento, mais as fontes de RAG e a biblioteca de prompts.
// Existem em todo ecossistema criado ou preparado aqui e não somem quando ficam vazias.
export const PASTAS_PADRAO = [
  '00-dominio',
  '10-orquestradores',
  '20-multiagentes',
  '30-agentes',
  '40-subagentes',
  '50-workflows',
  '60-skills',
  '70-rag',
  '70-rag/fontes',
  '99-prompts',
];
const criarPastasPadrao = (raiz) => PASTAS_PADRAO.forEach((p) => fs.mkdirSync(path.join(raiz, p), { recursive: true }));
// Criados pelo sistema operacional: não fazem uma pasta deixar de estar vazia.
const LIXO_DO_SISTEMA = new Set(['.DS_Store', 'Thumbs.db']);

class ErroPacote extends Error {
  constructor(mensagem, status) {
    super(mensagem);
    this.status = status;
  }
}

function lerArquivos(raiz) {
  const arquivos = {};
  const visitar = (dir) => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (item.name.startsWith('.') || IGNORAR.has(item.name)) continue;
      const cheio = path.join(dir, item.name);
      if (item.isDirectory()) visitar(cheio);
      else if (TEXTO.test(item.name)) {
        arquivos[path.relative(raiz, cheio).split(path.sep).join('/')] = fs.readFileSync(cheio, 'utf8');
      }
    }
  };
  visitar(raiz);
  return arquivos;
}

// Retrato do que está na pasta, para notar se ela mudou fora do painel depois de aberta.
function versaoDe(arquivos) {
  const hash = createHash('sha256');
  for (const p of Object.keys(arquivos).sort()) hash.update(`${p}\0${arquivos[p]}\0`);
  return hash.digest('hex');
}

export const temManifesto = (raiz) => fs.existsSync(path.join(raiz, MANIFESTO));

export function lerPacote(raiz) {
  if (!temManifesto(raiz)) {
    throw new Error(`Não encontrei ecosystem.yaml em ${raiz}.`);
  }
  const brutos = lerArquivos(raiz);
  return { arquivos: adaptarCatalogo(brutos), versao: versaoDe(brutos) };
}

export const lerModelos = () => lerArquivos(MODELOS);

// Todos os diretórios na raiz do repositório, menos o do painel.
export function listarEcossistemas() {
  return fs
    .readdirSync(RAIZ_ECOSSISTEMAS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !IGNORAR.has(d.name) && d.name !== path.basename(RAIZ))
    .map((d) => d.name)
    .sort();
}

export const listarAtivos = () => listarEcossistemas().filter((d) => d.startsWith(PREFIXO));

export function pastaInicial() {
  const ativos = listarAtivos();
  return ativos.includes(PASTA_INICIAL) ? PASTA_INICIAL : ativos[0] || '';
}

// O caminho nunca vem do pedido: só nomes da lista viram pasta.
export const pastaAtiva = (dir) => (listarAtivos().includes(dir) ? path.join(RAIZ_ECOSSISTEMAS, dir) : null);

function validarCaminho(raiz, rel) {
  const partes = typeof rel === 'string' ? rel.split('/') : [];
  const permitido =
    partes.length &&
    !path.isAbsolute(rel) &&
    TEXTO.test(rel) &&
    partes.every((p) => p && !p.startsWith('.') && !/[\\:\0]/.test(p) && !IGNORAR.has(p));
  if (!permitido) throw new ErroPacote(`Caminho não permitido: ${String(rel).slice(0, 120)}`, 400);
  return path.join(raiz, ...partes);
}

function validarArquivos(raiz, arquivos) {
  if (!arquivos || typeof arquivos !== 'object' || Array.isArray(arquivos)) throw new ErroPacote('Pedido inválido: faltam os arquivos.', 400);
  return Object.entries(arquivos).map(([rel, conteudo]) => {
    if (typeof conteudo !== 'string') throw new ErroPacote(`Conteúdo inválido em ${rel}.`, 400);
    return [rel, validarCaminho(raiz, rel), conteudo];
  });
}

// O temporário evita deixar um arquivo pela metade se a escrita falhar.
function escrever(cheio, conteudo) {
  fs.mkdirSync(path.dirname(cheio), { recursive: true });
  const temporario = `${cheio}.tmp-painel`;
  fs.writeFileSync(temporario, conteudo);
  fs.renameSync(temporario, cheio);
}

function apagar(raiz, cheio) {
  fs.rmSync(cheio, { force: true });
  let dir = path.dirname(cheio);
  const padrao = new Set(PASTAS_PADRAO.map((p) => path.join(raiz, p)));
  while (dir !== raiz && !padrao.has(dir) && fs.readdirSync(dir).every((nome) => LIXO_DO_SISTEMA.has(nome))) {
    fs.rmSync(dir, { recursive: true });
    dir = path.dirname(dir);
  }
}

// Tudo é conferido antes da primeira escrita: pedido recusado não altera a pasta.
export function gravarPacote(raiz, { arquivos = {}, removidos = [], versao, forcar = false }) {
  const escrita = validarArquivos(raiz, arquivos);
  if (!Array.isArray(removidos)) throw new ErroPacote('Pedido inválido: removidos precisa ser uma lista.', 400);
  const remocao = removidos.map((rel) => validarCaminho(raiz, rel));
  const atual = lerArquivos(raiz);
  if (!forcar && versao !== versaoDe(atual)) {
    throw new ErroPacote('A pasta mudou fora do painel depois de aberta.', 409);
  }
  const mudados = escrita.filter(([rel, , conteudo]) => atual[rel] !== conteudo);
  for (const [, cheio, conteudo] of mudados) escrever(cheio, conteudo);
  for (const cheio of remocao) apagar(raiz, cheio);
  return { gravados: mudados.length, removidos: remocao.length, versao: versaoDe(lerArquivos(raiz)) };
}

const slug = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');

function pastaDoNome(nome) {
  const s = slug(nome).replace(/^ecossistema-?/, '');
  if (!s) throw new ErroPacote('Informe um nome com letras ou números.', 400);
  return PREFIXO + s;
}

function pacoteInicial(pasta, nome, descricao) {
  const modelos = lerModelos();
  const id = `dom.${pasta.slice(PREFIXO.length)}`;
  const arquivo = `00-dominio/${id}.md`;
  const cabecalho = yaml.dump({ id, tipo: 'dominio', nome, versao: '0.1.0', pai: null, usa: [], plataformas: ['claude', 'chatgpt', 'copilot'] });
  const corpo = modelos['_templates/dominio.md']
    .replace(/^---[\s\S]*?\n---\n/, '')
    .replaceAll('{{Nome do domínio}}', nome)
    .replaceAll('{{nome}}', nome);
  const manifesto = {
    nome,
    versao: '0.1.0',
    idioma: 'pt-BR',
    autonomia: 'perguntar-antes',
    ...(descricao ? { descricao } : {}),
    raiz: id,
    protocolo: '_protocolo/protocolo.md',
    recursos: [{ id, arquivo, usa: [] }],
  };
  return {
    ...modelos,
    [MANIFESTO]: `# Manifesto do ecossistema — gerado pelo Painel da Fábrica de IA\n${yaml.dump(manifesto, { lineWidth: 140 })}`,
    [arquivo]: `---\n${cabecalho}---\n${corpo}`,
    'README.md': `# ${nome}\n\n${descricao || 'Ecossistema criado no Painel da Fábrica de IA.'}\n`,
  };
}

// Cria a pasta nova ou prepara uma pasta com o prefixo que ainda não tem manifesto.
// Arquivo que já existe nunca é trocado aqui.
export function criarEcossistema({ nome, descricao, dir, arquivos }) {
  if (dir !== undefined) {
    const raiz = pastaAtiva(dir);
    if (!raiz) throw new ErroPacote('Diretório de ecossistema não encontrado.', 404);
    if (temManifesto(raiz)) throw new ErroPacote('Esta pasta já tem um ecosystem.yaml.', 409);
    for (const [rel, conteudo] of Object.entries(pacoteInicial(dir, dir.slice(PREFIXO.length), ''))) {
      const cheio = validarCaminho(raiz, rel);
      if (!fs.existsSync(cheio)) escrever(cheio, conteudo);
    }
    criarPastasPadrao(raiz);
    return dir;
  }
  const pasta = pastaDoNome(nome);
  const raiz = path.join(RAIZ_ECOSSISTEMAS, pasta);
  if (fs.existsSync(raiz)) throw new ErroPacote(`A pasta ${pasta} já existe.`, 409);
  const conteudo = arquivos ?? pacoteInicial(pasta, String(nome).trim(), String(descricao ?? '').trim());
  if (typeof conteudo[MANIFESTO] !== 'string') throw new ErroPacote('O pacote precisa de um ecosystem.yaml.', 400);
  const escrita = validarArquivos(raiz, conteudo);
  fs.mkdirSync(raiz);
  for (const [, cheio, texto] of escrita) escrever(cheio, texto);
  criarPastasPadrao(raiz);
  return pasta;
}

const CATALOGOS = [
  {
    chave: 'dominios',
    tipo: 'dominio',
    arquivo: '00-dominios/DOMINIOS.md',
    ids: (m) => [m.dominio_raiz, ...(m.dominios || []).map((d) => d.id)],
  },
  {
    chave: 'orquestradores',
    tipo: 'orquestrador',
    arquivo: '10-orquestradores/ORQUESTRADORES.md',
    ids: (m) => (m.dominios || []).map((d) => d.orquestrador),
  },
  { chave: 'multiagentes', tipo: 'multiagentes', arquivo: '20-multiagentes/MULTIAGENTES.md', ids: (m) => m.multiagentes },
  { chave: 'agentes', tipo: 'agente', arquivo: '30-agentes/AGENTES.md', ids: (m) => m.agentes },
  { chave: 'subagentes', tipo: 'subagente', arquivo: '40-subagentes/SUBAGENTES.md', ids: (m) => m.subagentes },
  { chave: 'workflows', tipo: 'workflow', arquivo: '50-workflows/WORKFLOWS.md', ids: (m) => m.workflows },
  { chave: 'skills', tipo: 'skill', arquivo: '60-skills/SKILLS.md', ids: (m) => m.skills },
  { chave: 'rags', tipo: 'rag', arquivo: '70-rag/RAGS.md', ids: (m) => m.rags },
];

const celulas = (linha) =>
  linha
    .split('|')
    .slice(1, -1)
    .map((c) => c.trim());

function tabela(md = '') {
  const linhas = md.split('\n').filter((l) => l.startsWith('|'));
  const cabecalho = celulas(linhas[0] || '');
  return new Map(
    linhas.slice(2).map((l) => {
      const c = celulas(l);
      return [c[0], cabecalho.slice(1).map((h, i) => [h, c[i + 1] || ''])];
    }),
  );
}

const citados = (texto = '') => texto.match(/\b(?:dom|orq|ma|wf|ag|sa|sk|rag)\.[a-z0-9-]+/g) || [];
const secao = (md, titulo) => new RegExp(`^## ${titulo}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(md)?.[1] || '';
const campo = (md, rotulo) => new RegExp(`^- ${rotulo}:(.*)$`, 'm').exec(md)?.[1] || '';

// Em cada arquivo, as ligações ficam nos campos que citam ids: o orquestrador diz seu domínio,
// agentes e rotas; a formação diz coordenador e membros; o agente diz suas dependências.
function ligarRecursos(recursos, arquivos, raiz) {
  const porId = new Map(recursos.map((r) => [r.id, r]));
  const ligar = (de, ...para) => {
    const origem = porId.get(de);
    if (!origem) return;
    for (const id of para) if (id !== de && porId.has(id) && !origem.usa.includes(id)) origem.usa.push(id);
  };
  for (const r of recursos) {
    const md = arquivos[r.arquivo] || '';
    if (r.tipo === 'dominio') ligar(raiz, r.id);
    if (r.tipo === 'orquestrador') {
      const vinculo = secao(md, 'Vinculação');
      ligar(citados(campo(vinculo, 'Domínio'))[0], r.id);
      ligar(r.id, ...citados(campo(vinculo, 'Agentes elegíveis')), ...citados(campo(vinculo, 'Rotas elegíveis')));
    }
    if (r.tipo === 'multiagentes') {
      ligar(citados(campo(md, 'Coordenador'))[0], r.id);
      ligar(r.id, ...citados(campo(md, 'Membros')));
    }
    if (r.tipo === 'agente') ligar(r.id, ...citados(secao(md, 'Dependências autorizáveis')));
  }
}

// Pacote em formato de catálogo: a lista de ids no manifesto e os detalhes em tabelas.
// Vira um arquivo por recurso. As ligações são só as declaradas: nada é deduzido da descrição.
export function adaptarCatalogo(arquivos) {
  let man;
  try {
    man = yaml.load(arquivos['ecosystem.yaml']) || {};
  } catch {
    return arquivos;
  }
  if (Array.isArray(man.recursos) || !man.dominio_raiz) return arquivos;

  // Alguns pacotes declaram cada tipo em uma lista de registros { id, arquivo }.
  // Nesse formato os arquivos já são completos: só unificamos as listas no manifesto
  // que o painel consome, sem substituir o conteúdo real por páginas sintetizadas.
  const estruturado = CATALOGOS.some(({ chave }) =>
    (man[chave] || []).some((item) => item && typeof item === 'object' && item.id && item.arquivo),
  );
  if (estruturado) {
    const recursos = CATALOGOS.flatMap(({ chave, tipo }) =>
      (man[chave] || [])
        .filter((item) => item && typeof item === 'object' && item.id && item.arquivo)
        .map((item) => ({ ...item, tipo: item.tipo || tipo, usa: Array.isArray(item.usa) ? item.usa : [] })),
    );
    ligarRecursos(recursos, arquivos, man.dominio_raiz);
    const colecoes = new Set(CATALOGOS.map(({ chave }) => chave));
    const resto = Object.fromEntries(Object.entries(man).filter(([chave]) => chave !== 'dominio_raiz' && !colecoes.has(chave)));
    return { ...arquivos, 'ecosystem.yaml': yaml.dump({ ...resto, raiz: man.dominio_raiz, recursos }) };
  }

  const itens = CATALOGOS.flatMap(({ tipo, arquivo, ids }) => {
    const detalhes = tabela(arquivos[arquivo]);
    return [...new Set(ids(man) || [])].map((id) => ({ id, tipo, pasta: arquivo.split('/')[0], campos: detalhes.get(id) || [] }));
  });
  const existentes = new Set(itens.map((i) => i.id));
  const orquestradorDe = new Map((man.dominios || []).map((d) => [d.id, d.orquestrador]));
  const usaDe = (i) => {
    if (i.id === man.dominio_raiz) return (man.dominios || []).map((d) => d.id);
    if (orquestradorDe.has(i.id)) return [orquestradorDe.get(i.id)];
    const citados = i.campos.flatMap(([, valor]) => valor.match(/\b[a-z]+\.[a-z0-9-]+/g) || []);
    return [...new Set(citados)].filter((u) => u !== i.id && existentes.has(u));
  };
  const saida = { ...arquivos };
  const recursos = itens.map((i) => {
    const titulo = i.id.split('.')[1].replace(/-/g, ' ');
    const nome = titulo[0].toUpperCase() + titulo.slice(1);
    const usa = usaDe(i);
    const corpo = i.campos.map(([campo, valor]) => `## ${campo}\n\n${valor}\n`).join('\n');
    const arquivo = `${i.pasta}/${i.id}.md`;
    saida[arquivo] = `---\n${yaml.dump({ id: i.id, nome, tipo: i.tipo, usa })}---\n# ${nome}\n\n${corpo}`;
    return { id: i.id, arquivo, usa };
  });
  const { dominio_raiz: raiz, dominios, multiagentes, agentes, subagentes, workflows, skills, rags, ...resto } = man;
  saida['ecosystem.yaml'] = yaml.dump({ ...resto, raiz, recursos });
  return saida;
}

const lerRegistro = () => {
  try {
    return JSON.parse(fs.readFileSync(ECOSYSTEM_PATH, 'utf8'));
  } catch {
    return {};
  }
};

// Uma entrada por conta, para o teste de um provedor não apagar a leitura de outro.
// A entrada só é regravada se mudou, para lido_em marcar a leitura que valeu.
export function gravarLeitura(provedor, leitura) {
  const contas = lerRegistro().contas || {};
  const { lido_em: _, ...anterior } = contas[provedor] || {};
  if (JSON.stringify(anterior) === JSON.stringify(leitura)) return false;
  contas[provedor] = { ...leitura, lido_em: new Date().toISOString() };
  fs.writeFileSync(ECOSYSTEM_PATH, `${JSON.stringify({ contas }, null, 2)}\n`);
  return true;
}
