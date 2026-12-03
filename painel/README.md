# Painel da Fábrica de IA

Console local para explorar um ecossistema de prompts e ver as chamadas acontecendo. Você começa pelo topo da hierarquia, expande só o que quer ver e acompanha cada envelope passando de um recurso para outro, com o modelo que quiser em cada nível.

## Como iniciar

Precisa do Node.js 20 ou mais novo.

| Sistema | Iniciar | Só verificar, sem instalar nada |
| --- | --- | --- |
| macOS e Linux | `./start.sh` | `./start.sh --check` |
| Windows | `start.bat` | `start.bat --check` |

O script mostra se faltam módulos do Node, pergunta antes de instalar, cria o `.env` na primeira vez e abre o navegador. Use `--install` para reinstalar os módulos.

Sem nenhuma chave o painel funciona em **Simulação**: mostra o fluxo completo, sem custo.

## Conectar os modelos

Tudo fica no `.env`, que só existe na sua máquina. As chaves não vão ao navegador: é o servidor local que chama cada provedor. Depois de editar o arquivo, clique em **Recarregar .env**, em **Configurações** (a engrenagem à direita do modo escuro); não precisa reiniciar.

| Provedor | Variável |
| --- | --- |
| Anthropic, OpenAI, Gemini, Mistral, Groq, DeepSeek, xAI, OpenRouter | `<PROVEDOR>_API_KEY` |
| Ollama | `OLLAMA_BASE_URL` |
| Qualquer servidor compatível com a API da OpenAI | `CUSTOM_BASE_URL` |

O modelo de cada nível vem do mais específico para o mais geral:

1. O modelo escolhido para o recurso, no Inspetor
2. O modelo escolhido para o nível, em Configurações
3. `MODELO_<NÍVEL>` no `.env`
4. `MODELO_PADRAO` no `.env`
5. O primeiro modelo ativado
6. Simulação

**Conectado não significa em uso.** Configurações mostra todos os modelos, com o status de cada um, e cada modelo tem um interruptor próprio:

| Status | Significado |
| --- | --- |
| Conectado | O provedor confirmou o modelo |
| Não listado | O modelo está no `.env`, mas o provedor não o listou |
| Sem resposta | O provedor configurado não respondeu |
| Sem chave ou Sem URL | Falta configurar o provedor no `.env` |

Cada provedor é uma caixa fechada: um clique abre a lista de modelos, outro fecha. A bolinha mostra o estado da conexão:

| Bolinha | Significado |
| --- | --- |
| Verde claro, piscando | Tem chave e está conectado |
| Amarelo claro | Tem chave, mas não conectou ou foi desligado |
| Vermelho claro | Não tem chave e não está habilitado |

Ao lado de **Testar**, o interruptor desliga a conexão mesmo com a chave no `.env`: nenhum modelo daquele provedor atende às chamadas até ele ser religado. A escolha fica no navegador, como a dos modelos.

Só modelos ativados aparecem nas listas e atendem às chamadas, então preencher uma chave não gera gasto sozinho. Os modelos citados em `MODELO_*` já vêm ativados, e dá para desligá-los ali sem alterar o `.env`. Quem ainda não tem chave vê os modelos conhecidos do provedor; Gemini, Groq e xAI só mostram a lista depois de conectados.

Para usar um único modelo em tudo, ative-o e escolha em **Configurações → Todos os níveis**.

## O que dá para fazer

- **Conversar:** a aba Prompt funciona como um chat, com o histórico em cima e o prompt sempre embaixo. Enter envia e Shift+Enter quebra a linha. Cada mensagem segue a conversa, inclusive para responder a uma pergunta do sistema: o modelo recebe os últimos 3 turnos, resumidos, e **Nova conversa** limpa esse histórico. Os portões dos workflows esperam sua aprovação. Para começar em um recurso específico, use **Executar a partir daqui**, no Inspetor.
- **Receber arquivos:** quando o pedido pede arquivos, como planilha, código ou documento, o modelo os devolve junto com a entrega e eles aparecem no fim da resposta, com **Baixar** em cada um e **Baixar todos (.zip)**. Um bloco de código com nome de arquivo, como ` ```python main.py `, também vira arquivo; bloco sem nome continua sendo só exemplo. O nome vindo do modelo é reduzido ao nome do arquivo, sem pastas. Na Simulação, um pedido que fala em arquivo ou planilha devolve exemplos.
- **Receber a entrega:** o orquestrador consolida o que os agentes devolveram no prompt final, e o resultado aparece no chat. **Baixar .md** salva a entrega com o pedido, as fontes, o checklist e a entrega de cada agente. Se a execução parar antes do fim, o que ficou pronto aparece como **Entrega parcial**. O rodapé do resultado confere quantos agentes foram acionados, quantas chamadas foram ao LLM e avisa se algum ficou sem resposta ou rodou em Simulação.
- **Ver a execução:** o mapa e a Hierarquia partem só da raiz e mostram os elementos que o roteamento e os planos escolherem para aquela demanda. **Exibir → Expandir tudo** volta a mostrar a hierarquia inteira.
- **Visual:** cada tipo tem uma forma geométrica e uma cor, as mesmas no mapa, na hierarquia, na barra de componentes e na legenda. Enquanto um modelo responde, o cartão e a linha de status mostram o logotipo do provedor configurado (Claude, OpenAI, Gemini, Mistral, Groq, DeepSeek, Grok, OpenRouter, Ollama), que gira, para e gira de novo, com um arco na cor dele. O logotipo acompanha o modelo em todo lugar: cabeçalho, Resposta por, cartões do mapa, Inspetor, Configurações, telemetria e resumo da execução. Os logotipos vêm de `@lobehub/icons-static-svg` (MIT) e estão em `public/vendor/logos-llm.js`; o servidor compatível com OpenAI usa uma tomada, e a Simulação, a forma da Fábrica.
- **Rodapé do mapa:** sempre visível, mostra a pasta, a versão e o total de recursos do ecossistema aberto, seguidos da legenda com a quantidade de cada tipo, como `Agente (5)`.
- **Ler um mapa grande:** a partir de 12 recursos à vista, passar o mouse em um nó destaca só as ligações dele, e as consultas a skills e RAG ficam ocultas até serem pedidas em **Exibir → Mostrar todas as consultas**. De longe, os nós mostram só o nome. O título aparece sempre completo: a altura de cada caixa acompanha o número de linhas.
- **Saber quem responde:** acima do prompt aparece o que será usado, Simulação ou modelo, e se isso gera custo. A troca feita ali vale para todos os níveis. O nome do ecossistema, no topo, abre a lista para trocar de pasta ou criar uma nova.
- **Montar no mapa:** arraste componentes para o mapa e ligue os cartões. Veja [Construir o ecossistema](#construir-o-ecossistema).
- **Validação:** erro é o que impede a execução, como ligação inexistente, arquivo ausente, raiz inválida ou recurso solto. Seção com outro nome e chamada fora da matriz são avisos, porque cada pacote tem vocabulário próprio. A lista fica recolhida e agrupada; clique em um item para abrir o recurso.
- **Acompanhar as entregas:** a aba **Entregáveis** lista o que cada execução produziu, por versão, e a faixa acima da linha do tempo mostra interações, revisões, tempo, tokens, contexto e controle de qualidade. A nota de qualidade vem do checklist do orquestrador; sem checklist, ela fica em branco.
- **Gerar ecossistema** (menu Arquivo): a Fábrica desenha a estrutura e escreve o arquivo de cada recurso.
- **Evoluir ecossistema** (menu Arquivo): pede uma mudança no ecossistema aberto. O botão **Desfazer** volta à versão anterior.
- **Demonstração:** roda um exemplo completo em Simulação, com a árvore recolhida, para ver o ecossistema se abrindo.
- **Ajustar a tela:** arraste as divisórias entre os painéis, ou use as setas com a divisória em foco. Clique duplo restaura o tamanho. Os painéis ficam colados, separados só por uma linha, e os botões na barra do mapa mostram ou recolhem Hierarquia, Telemetria e o painel direito. O tamanho e os painéis recolhidos ficam salvos no navegador. Um portão de aprovação reabre o painel direito sozinho. Em janelas com até 1.240 px as divisórias somem, porque os painéis ficam empilhados.
- **Animações:** ligar ou desligar o fluxo no mapa, a câmera e a velocidade ficam em **Configurações → Animações e execução**, com o limite de chamadas e as tarefas por plano. A escolha fica salva no navegador.
- **Passo a passo:** pausa antes de cada envelope e de cada chamada. Avance com o botão ou com a barra de espaço.

Clique em qualquer barra da linha do tempo para ver o que foi enviado ao modelo e o que voltou.

## Leitura do ecossistema

Ao passar em **Testar** ou **Testar todos**, o painel lê o ecossistema publicado na conta do provedor, em três passos:

1. O painel lista o que existe na conta. Anthropic: skills próprias, agentes e arquivos. OpenAI: vector stores e arquivos. Gemini: arquivos e contextos em cache.
2. O modelo testado classifica essa lista em domínios, orquestradores, agentes, workflows e os demais tipos. Isso gasta tokens. Com a conta vazia o modelo não é chamado, porque só poderia inventar.
3. O painel confere a resposta contra a lista e descarta o que não existe na conta.

O resultado aparece em Configurações, atualiza o grafo e a legenda, que mostra a quantidade entre parênteses, como `Agente (5)`, e fica em `.ecosystem`, ao lado do `.env`, com uma entrada por conta. Só a estrutura é carregada: o conteúdo de cada recurso continua na conta. Um ecossistema alterado na tela ou em execução não é substituído.

**Projetos do claude.ai e GPTs não são acessíveis pela chave de API.** Para trazê-los, exporte os arquivos e use **Arquivo → Importar pacote**.

Sem nada publicado, o painel mostra o ecossistema local escolhido, e Configurações avisa isso.

## Escolher o ecossistema

**O painel sempre começa pelo `ecossistema-educacional`.** O nome do ecossistema, no topo, abre a lista de diretórios ao lado do `painel/`: é ali que se escolhe em qual trabalhar, e a escolha vale até recarregar a página. Se essa pasta não existir, o painel abre o primeiro ecossistema da lista.

**Só as pastas que começam com `ecossistema-` podem ser selecionadas**; as demais aparecem desativadas, e o servidor também as recusa. Se o ecossistema aberto tiver alterações, o painel pede confirmação antes de trocar.

Uma pasta com o prefixo que ainda não tem `ecosystem.yaml` pode ser preparada: o painel pergunta e cria a estrutura inicial sem alterar o que já existe nela.

Pacotes que listam os recursos por tipo no manifesto, como o `ecossistema-empresa`, também abrem. As ligações vêm do que cada arquivo declara por id: `Vinculação` no orquestrador, `Coordenador` e `Membros` na formação, `Dependências autorizáveis` no agente. A validação aceita os nomes de seção equivalentes, como `Escopo` no lugar de `Fronteira`. Um workflow sem executor declarado responde pelas próprias etapas e para no seu gate. Ações e ferramentas não têm tipo no painel e não entram no grafo.

## Construir o ecossistema

**Criar um ecossistema:** escolha **+ Criar novo ecossistema** na mesma lista das pastas. O nome vira a pasta `ecossistema-<nome>`, que nasce com o manifesto, o domínio raiz, o protocolo, os modelos de `painel/modelos/` e as pastas padrão.

**Pastas padrão:** cada elemento é gravado na pasta do seu tipo. As pastas existem mesmo vazias e não somem quando o último elemento de um tipo é excluído.

| Tipo | Pasta |
| --- | --- |
| Domínio | `00-dominio/` |
| Orquestrador | `10-orquestradores/` |
| Multiagentes | `20-multiagentes/` |
| Agente | `30-agentes/` |
| Subagente | `40-subagentes/` |
| Workflow | `50-workflows/` |
| Skill | `60-skills/<id>/SKILL.md`, com os arquivos de apoio em `references/` |
| RAG | `70-rag/`, com as fontes em `70-rag/fontes/` |
| Prompts da biblioteca | `99-prompts/` |

Um elemento criado, pela barra de componentes, por **+ Adicionar** ou por **Duplicar**, é gravado na pasta na hora, sem esperar o Salvar. Isso grava também o que mais estiver pendente. Duplicar e trocar o id levam o arquivo para a pasta padrão do tipo, mesmo que o original esteja em outra.

**No mapa:** a barra **Componentes** fica fixa ao lado do mapa, mesmo com os outros painéis recolhidos.

| Ação | Como |
| --- | --- |
| Criar um elemento | Arraste um componente para o mapa. Um clique ou Enter coloca no centro |
| Ligar | Puxe a bolinha da lateral do cartão até outro. Os destinos permitidos ficam em verde |
| Desligar | Clique na linha e depois no ×, ou use Delete |
| Mover | Arraste o cartão. A posição fica em `canvas.json`, dentro do pacote |
| Editar | Clique duplo, ou o lápis do cartão selecionado |
| Excluir | O × do cartão selecionado, ou Delete |

Para ligar a um cartão que não está à vista, use **Exibir → Expandir tudo**. **Exibir → Reorganizar** descarta as posições escolhidas à mão e refaz a disposição automática.

As ligações seguem a matriz de chamadas: Domínio chama Orquestrador, Orquestrador chama Agente, Multiagentes e Workflow, e assim por diante. O que a matriz não permite é recusado com o motivo. O sinal **!** no cartão indica erro na validação.

**Formulário:** cada campo `{{…}}` do modelo vira um campo a preencher, e o artefato é montado com o que você digita. A coluna ao lado traz nome, id, versão, quem chama e o que usa. Em **Ver o texto desta seção** dá para editar o texto, por exemplo para acrescentar linhas a uma tabela. Em uma base RAG o formulário gerencia as fontes, e em uma skill, os arquivos de apoio.

**Markdown completo, Lado a lado e Visualizar conteúdo:** usam o editor de `tools/markdown`, com barra de formatação, numeração de linhas, realce e prévia ao vivo. A quebra de linha vem ligada: cada linha se ajusta à largura do editor. O botão no fim da barra, ou Alt+Z, desliga e religa, e a escolha fica salva no navegador. A quebra é só visual: nenhuma quebra entra no arquivo. O editor mostra o arquivo inteiro, com o cabeçalho YAML; o conteúdo mostra o documento formatado. Tudo trabalha sobre o mesmo texto.

**Arquivo → Gerenciar elementos:** a tabela com tudo o que há no ecossistema, com busca, filtro por tipo e estado da validação, para editar, duplicar e excluir. Abaixo dela ficam os outros arquivos do pacote, e **Propriedades** edita nome, versão, descrição, autonomia e raiz.

Trocar o id de um elemento atualiza as ligações, o arquivo e as citações nos demais arquivos, menos no `CHANGELOG`.

### Salvar

**Aplicar** muda o ecossistema aberto na tela. **Salvar**, no topo, ou Ctrl/⌘ + S, grava na pasta, e o número no botão mostra quantos arquivos mudaram. Só esses arquivos são escritos. Excluir um elemento apaga o arquivo dele nesse momento.

- Se a pasta mudou fora do painel depois de aberta, o painel avisa e só grava com confirmação.
- Um pacote importado, gerado pela Fábrica ou lido da conta não veio de uma pasta: o botão vira **Salvar como…** e cria uma pasta nova, sem gravar por cima de outro ecossistema.
- Quando ligações ou elementos mudam, o `ecosystem.yaml` é reescrito: os dados ficam, mas comentários e formatação do arquivo original se perdem.
- `dist/` não é lido nem gravado. Depois de alterar um pacote que tem `dist/`, rode de novo as ferramentas dele.

## Biblioteca de prompts

Prompts de execução prontos, guardados em `99-prompts/` dentro de cada ecossistema e gravados com o **Salvar**. Se a pasta ainda não existir, ela é criada ao salvar o primeiro prompt.

- **Abrir:** **Abrir**, ao lado de **Biblioteca** na aba Prompt, ou **Arquivo → Biblioteca de prompts**. Cada prompt da lista tem **Duplicar** e **Excluir**.
- **Editar:** clicar em um prompt abre o editor de Markdown com o visualizador, além de título, descrição e onde a execução começa. **Cada alteração é salva sozinha na pasta**, sem precisar do Salvar; o aviso ao lado mostra quando foi gravado. O nome do arquivo acompanha o título. Num pacote que não veio de uma pasta, as alterações ficam na tela até o **Salvar como…**.
- **Incorporar:** escolha um prompt no campo **Biblioteca**, acima da caixa do prompt. O texto entra na caixa, para revisar antes de enviar; se ela já tiver texto, o prompt vai para o fim. Se o prompt define onde começar, o próximo envio começa ali.
- **Campos:** `{{turma}}` no texto vira uma pergunta na hora de incorporar. O mesmo campo repetido é preenchido uma vez só, e o que ficar em branco entra como está.
- **Sugestões:** os "Iniciadores de conversa" do domínio raiz aparecem na biblioteca, prontos para adicionar.

## Validação

O botão **Validação**, no cabeçalho, analisa o ecossistema inteiro e mede se os processos funcionam. São três etapas, escolhidas na coluna da esquerda:

1. **Análise estrutural local**, sem gastar tokens: ligações, elementos soltos, ciclos, profundidade, orquestradores sobrecarregados, prompts longos, campos `{{…}}`, workflows sem portão, orquestradores sem checklist e casos de teste do pacote.
2. **Teste e performance**: executa os casos escolhidos pelo mesmo motor das execuções reais, com os modelos configurados, e mede rota, latência, chamadas, tokens, respostas refeitas e cortes por limite. Os portões são aprovados sozinhos. Os casos vêm das tabelas e listas de `90-testes/`, da biblioteca de prompts e dos iniciadores do domínio. Quando o caso diz qual orquestrador espera, como "HANDOFF para `orq.pedagogico`", a rota obtida é conferida.
3. **Análise especialista**: um modelo, escolhido em **Modelo do especialista**, avalia a estrutura e os resultados dos testes com conhecimento de LLM, IA, modelos, algoritmos, Lean, Ágil, BPM, BPMN, BPMS e PDCA. O painel confere a resposta: id que não existe no ecossistema é descartado. Em Simulação, o parecer vem de regras locais, sem custo.

O relatório traz a nota geral, a nota e os achados de oito áreas (arquitetura de agentes, prompts e contexto, modelos e custo, processos BPM e BPMN, Lean, Ágil, PDCA, teste e performance), as melhorias priorizadas com os elementos afetados, o resultado de cada caso e os modelos recomendados por nível. **Baixar relatório (.md)** guarda tudo.

**Consumo e custo:** toda validação termina com os tokens totais, de entrada e de saída, as chamadas, a duração e o custo real, também por modelo e por caso. Os tokens são os que o provedor informou; quando ele não informa, o valor aparece com ≈. O custo multiplica esses tokens pelo preço de cada modelo, informado em **Configurações → Custos**, por milhão de tokens de entrada e de saída, na moeda que você escolher. Ollama e Simulação não têm custo. Modelo sem preço aparece como "sem preço", e o total vira custo parcial. Os preços ficam salvos no navegador.

## O que você precisa saber

- **As alterações ficam na tela até você clicar em Salvar.** O navegador avisa antes de fechar uma página com alterações pendentes. **Arquivo → Exportar pacote .zip** continua disponível para guardar uma cópia.
- **Cada recurso acionado é uma chamada cobrada pelo provedor.** O limite de chamadas, em **Configurações → Animações e execução**, interrompe a execução ao ser atingido.
- **Modelos locais podem ser lentos.** Se as chamadas passarem de 5 minutos, aumente `LLM_TIMEOUT_MS`. O Ollama trabalha com contexto de 4.096 tokens por padrão, e prompts maiores são cortados; ajuste `OLLAMA_CONTEXT_LENGTH` no ambiente dele para workflows grandes.
- O painel só atende em `127.0.0.1` e só aceita pedidos da própria página.

## Desenvolvimento

```
npm test            testa o servidor com um provedor falso, sem gastar chamadas
npm run verificar   mostra se o ambiente está pronto
```

`PAINEL_ECOSSISTEMAS` aponta o servidor para outra pasta de ecossistemas, para testar a gravação sem tocar nos pacotes do repositório.

| Caminho | Conteúdo |
| --- | --- |
| `server.js` | Servidor local e rotas da API |
| `src/config.js` | Leitura do `.env` e catálogo de provedores |
| `src/llm.js` | Chamadas aos provedores |
| `src/conta.js` | Leitura do ecossistema publicado na conta do provedor |
| `src/ecossistema.js` | Leitura, gravação e criação de ecossistemas no disco |
| `modelos/` | Modelos dos artefatos e protocolo, copiados para cada ecossistema novo |
| `public/js/construtor.js` | Construção no mapa: barra de componentes, posições e ligações arrastadas |
| `public/js/editor.js` | Formulário dos elementos |
| `public/js/estudio.js` | Editor de Markdown, com o código de `tools/markdown` |
| `public/js/validacao.js` | Validação: análise local, teste e performance, parecer do especialista, consumo e custo |
| `public/js/biblioteca.js` | Biblioteca de prompts de execução |
| `public/js/elementos.js` | Gerenciar elementos, outros arquivos e propriedades |
| `public/js/configuracoes.js` | Configurações: conexões, modelos, animações e execução |
| `public/vendor/markdown-studio.js` | Motor do editor, copiado de `tools/markdown` |
| `public/js/motor.js` | Execução: domínio, orquestrador, agentes, workflows e multiagentes |
| `public/js/fabrica.js` | Geração e evolução de ecossistemas |
| `public/js/simulacao.js` | Respostas da Simulação |
| `public/js/grafo.js` | Grafo, animações e câmera |
| `legado/` | Versão antiga em arquivo único, mantida só como referência |

Para acrescentar um provedor compatível com a API da OpenAI, adicione uma entrada ao `CATALOGO` em `src/config.js`.
