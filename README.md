# Bather

**Bather é um escritório virtual em pixel art que funciona no navegador.** Personalize seu personagem, explore o mapa e veja quem está por perto.

Para conversar, aproxime-se de alguém e envie um convite. Para reunir a equipe, escolha uma sala e compartilhe sua tela. Cada equipe pode organizar o espaço, escolher os móveis e dar nomes aos ambientes.

**Versão 0.8.0** · Em desenvolvimento · [Instalação](#instalação) · [Produção local e Docker](PRODUCAO.md) · [Testes](#testes) · [Documentação](#documentação)

## Funcionalidades

- **Escritório compartilhado** com sete ambientes, movimentação por teclado ou clique, presença em tempo real e personagens personalizáveis.
- **Chamadas por proximidade** com convite, áudio, vídeo, compartilhamento de tela e volume individual.
- **Salas de reunião** com convites, pedidos de entrada e controle de acesso pelo organizador.
- **Chat** geral, privado e por sala. O servidor guarda o histórico geral e privado. A conversa da sala é apagada quando o último participante sai.
- **Editor de ambientes** para mover móveis, escolher acabamentos e renomear espaços.
- **Administração** de contas, departamentos, permissões, sessões, auditoria e backups criptografados.

## Instalação

Use **Node.js 24.15 ou superior**, npm e um navegador como Chrome ou Edge. Confira as versões instaladas com `node --version` e `npm --version`.

Depois de clonar o repositório, abra um terminal na pasta que contém `package.json` e execute os comandos abaixo.

```bash
npm ci
npm run dev
```

Abra [http://127.0.0.1:5186](http://127.0.0.1:5186) e mantenha o terminal aberto. Use `Ctrl + C` para encerrar o servidor. Se a porta estiver ocupada, confira se outra instância do Bather já está em execução.

### Produção local

Para testar a versão compilada no mesmo computador, abra outro terminal na pasta do projeto e execute os comandos abaixo.

```bash
npm run build
npm start
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). A verificação de saúde está em [/health](http://127.0.0.1:3000/health). O servidor Node.js funciona sem o Vite em execução. Recompile e reinicie após mudanças no aplicativo.

**Desenvolvimento e produção local usam bancos e sessões separados.** Crie o primeiro administrador de produção com o código desse terminal. Seus dados de desenvolvimento continuam disponíveis na porta 5186. Consulte [Produção local e Docker](PRODUCAO.md) para configurar portas, volumes e restauração.

### Primeiro acesso

1. Copie o código de administrador exibido no terminal do servidor.
2. Informe o código, seu nome, e-mail e uma senha de 12 a 128 caracteres.
3. Abra **Configurações → Equipe** para convidar colaboradores e definir departamentos.

O código inicial muda a cada reinício até a criação da primeira conta. Depois disso, use seu e-mail e senha para entrar.

### Testar com duas contas no mesmo computador

1. Na conta administrativa, gere um convite para outro e-mail.
2. Abra o mesmo endereço em uma janela anônima e selecione **Tenho um convite**.
3. Cadastre a segunda conta com o e-mail convidado e o código gerado.
4. Aproxime os personagens, selecione **Conversar com** e aceite o convite na outra janela. Use fones para evitar eco.

Abrir a mesma conta em duas abas transfere o controle para a mais recente.

## Controles

| Ação | Controle |
| --- | --- |
| Andar | `WASD` ou setas |
| Caminhar até um ponto | Clique no piso |
| Ir até uma sala | Menu **Ambientes** |
| Sentar ou levantar | Clique na cadeira ou use `E` sobre ela |
| Reagir a um colega | Selecione o personagem ou o nome em Pessoas e escolha um dos cinco gestos |
| Acenar na demonstração offline | `G` |
| Personalizar o personagem | Clique no retrato no rodapé |
| Silenciar ou ativar o microfone | `Alt + M` durante a chamada |
| Conferir FPS e latência | **Configurações → Desempenho e diagnóstico** |

### Disponibilidade

Clique na contagem de pessoas online para abrir **Pessoas**. Escolha **Disponível** para ativar as mudanças automáticas. Quando o áudio estiver pronto, o escritório mostra **Em reunião** em uma chamada de sala e **Ocupado** em uma conversa por proximidade. Silenciar o microfone mantém esse estado. Fora de chamadas, cinco minutos sem atividade mudam o estado para **Ausente** até você voltar a interagir.

Se escolher **Ausente**, **Ocupado** ou **Em reunião** manualmente, essa escolha prevalece até você mudar de estado ou encerrar a sessão atual na página. Você pode combinar a busca por nome com o filtro de disponibilidade para encontrar colegas online.

### Notificações

Em **Configurações → Notificações**, escolha os alertas de mensagens, chamadas e reuniões, regule o volume ou ative **Não perturbe**. As preferências ficam no navegador, por conta. Interaja com a página para liberar o áudio. Os alertas do sistema exigem autorização e suporte do navegador e funcionam com a aba aberta em segundo plano.

### Chat e anexos

Clique em **Responder** para citar uma mensagem ou escolha um emoji junto ao campo de texto. Use **Anexar** para enviar um PNG, JPG, PDF ou TXT de até 32 KB. Prefira nomes simples de até 100 caracteres. O arquivo é baixado sob demanda pelos participantes da conversa. Anexos de sala desaparecem com o histórico ao esvaziar a sala.

### Agenda

Clique no calendário da barra superior e escolha **Agendar reunião**. Informe o título, um contato ou o canal geral, o início em horário local, a duração e a sala. É possível agendar com até um ano de antecedência. A agenda lista até 100 reuniões em andamento ou futuras ao carregar. Os convites ficam no histórico do chat e seguem a política de retenção da empresa. Se o histórico expirar antes da reunião, o convite também será removido.

Com o Bather aberto, o lembrete aparece nos cinco minutos anteriores à reunião. **Ir até a sala** inicia o deslocamento. O convite não reserva lugares nem libera portas. O organizador pode cancelar a reunião. **Adicionar ao calendário** baixa um arquivo iCalendar (.ics). Eventos importados são cópias independentes e precisam ser removidos manualmente se houver cancelamento.

### Celulares e tablets

Toque no piso para caminhar, na cadeira para sentar e em **Levantar** para sair dela. Use os botões de zoom no rodapé. Em telas compactas, o diagnóstico continua disponível em **Configurações → Desempenho e diagnóstico**. A disponibilidade de tela cheia e de alertas do sistema depende do navegador.

## Modos de uso

| Modo | Como acessar | Recursos |
| --- | --- | --- |
| Demonstração offline | Execute `npm run build` e abra `dist/index.html` diretamente | Exploração individual do mapa, sem contas ou multiplayer |
| Desenvolvimento | `npm run dev` · porta 5186 | Vite com atualização durante a edição |
| Produção local | `npm run build` e `npm start` · porta 3000 | Aplicação compilada, contas e dados próprios |
| Wi-Fi local | Ative **Acesso em rede** no servidor | Escritório compartilhado por HTTPS na rede local |

### Acesso por outros computadores

No computador anfitrião, execute `npm run build` antes de iniciar `npm run dev` ou `npm start`. Repita a compilação após alterar o aplicativo para atualizar a versão servida pela rede. No Windows, a geração do certificado usa o OpenSSL incluído no Git para Windows.

Entre como administrador em `127.0.0.1`, abra **Configurações → Acesso em rede** e ative o compartilhamento. Envie aos colaboradores o endereço HTTPS exibido pelo Bather. O serviço usa a porta `8443` e restringe conexões à sub-rede Wi-Fi detectada.

> O certificado local é autoassinado. Valide a impressão digital com a TI antes de confiar nele. Mantenha a porta de desenvolvimento `5186` restrita ao computador anfitrião. A versão atual ainda não foi validada para exposição pública na internet.

## Tecnologias e estrutura

| Componente | Tecnologias | Código |
| --- | --- | --- |
| Interface e controles | React, TypeScript, Lucide | [src/main.tsx](src/main.tsx) |
| Mapa e personagens | Phaser, Canvas | [src/game.ts](src/game.ts), [src/art.ts](src/art.ts) |
| Presença e sincronização | Node.js, WebSocket | [server/office.mjs](server/office.mjs) |
| Contas e persistência | PGlite, Argon2id | [server/auth.mjs](server/auth.mjs) |
| Áudio e vídeo | WebRTC, LiveKit opcional | [src/voice.tsx](src/voice.tsx), [server/voice.mjs](server/voice.mjs) |
| Compilação e desenvolvimento | Vite | [vite.config.js](vite.config.js) |
| Servidor de produção | Node.js HTTP e WebSocket | [server/production.mjs](server/production.mjs) |

Por padrão, as chamadas usam WebRTC direto entre os participantes. Para usar um servidor LiveKit existente, defina `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET` no ambiente do processo servidor antes de iniciá-lo. Mantenha as credenciais fora do repositório.

## Dados e recuperação

No Windows, os dados de desenvolvimento ficam em `%LOCALAPPDATA%\Bather` e os de produção local em `%LOCALAPPDATA%\Bather\production` por padrão. Em cada ambiente, `pg` contém o banco ativo e `backups` contém as cópias. O servidor gera uma cópia diária enquanto estiver ligado. O administrador local também pode criar, verificar e exportar cópias em **Configurações → Backups**.

> **Guarde a chave `backup.key` separadamente das cópias exportadas.** Sem a chave correspondente, não será possível restaurar os dados. Não publique chaves, bancos, backups ou códigos de acesso no GitHub.

O comando `npm run restore -- "caminho/arquivo.bkp"` cria um banco em uma nova pasta. Consulte o [guia de restauração](FASE1.md#restaurar-sem-sobrescrever-o-banco-ativo) antes de trocar o banco ativo.

## Testes

| Comando | O que verifica |
| --- | --- |
| `npm test` | Contas, permissões, salas, chat, chamadas, mapa e recuperação |
| `npm run build` | Tipos TypeScript e geração de `dist/index.html` |
| `npm run test:prod` | Servidor compilado, sessão, WebSocket e persistência após reiniciar. Execute após a compilação |
| `npm run test:lan` | HTTPS e WebSocket seguro na rede local. Execute após a compilação |
| `npm run test:load` | Presença, chat, movimentação, lotação e reconexão com clientes simulados |

O teste de carga local chegou a **30 conexões WebSocket simultâneas**. Ele não inclui 30 câmeras ou microfones. Ainda faltam a validação em computadores físicos, uma sessão de oito horas e uma chamada com servidor LiveKit ativo.

## Documentação

- [Produção local, variáveis de ambiente e Docker](PRODUCAO.md)
- [Arquitetura e decisões técnicas](ARCHITECTURE.md)
- [Administração, permissões e recuperação de dados](FASE1.md)
- [Desempenho, resultados dos testes e roteiro do piloto](FASE2.md)
- [Histórico de desenvolvimento](PROGRESS.md)
