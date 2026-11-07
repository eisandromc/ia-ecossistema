# Prompt Instalador — Ecossistema Empresarial Senior

## Compatibilidade
Este pacote foi organizado segundo o **modelo de manifesto `ecosystem.yaml`** do material de planejamento do ecossistema.
A compatibilidade com o aplicativo local específico é **NÃO OBSERVADA**, pois seu código de carregamento não foi disponibilizado.

## Instalação na pasta solicitada pelo carregador
1. Faça backup do diretório existente, se houver.
2. Extraia o ZIP no diretório `~/Documents/ia-ecossistema/`, preservando o nome `ecossistema-empresa`.
3. Confirme que existe `~/Documents/ia-ecossistema/ecossistema-empresa/ecosystem.yaml`.
4. Configure `ECOSSISTEMA_DIR` no `.env` com o caminho **absoluto** dessa pasta, se o aplicativo depender dele.
5. Execute `python3 90-testes/validar_ecossistema.py` após instalar PyYAML, ou confira manualmente as referências.
6. Reinicie o processo do carregador, se ele não reler a configuração automaticamente.

## Prompt para a interface de IA
Você receberá o pacote `ecosystem.yaml` e arquivos Markdown. Leia primeiro o manifesto, confira IDs, referências e arquivos.
Identifique a plataforma (ChatGPT, Claude, Copilot) e escolha entre simulação de papéis na conversa e instruções de configuração nativa.
Registre domínio, orquestradores, multiagentes, agentes, subagentes, workflows, skills e RAG documental.
Apresente `/mapa`, `/status` e o contrato de entrada. Selecione apenas recursos indicados no manifesto.
Execute os casos de `90-testes/casos.md` com dados fictícios. Reporte como *configurado*, *simulado* e *não aplicado*,
sem inventar execuções de agentes independentes, integrações ou conexões com Senior.

## Limites
As configurações não habilitam API, ERP, CRM, HCM, persistência, RAG indexado nem agentes autônomos.
São materiais educacionais não oficiais, sem afiliação ou homologação da Senior Sistemas.
