# Decisões técnicas

## Versão 0.4.1

O navegador solicita captura de vídeo sem áudio por getDisplayMedia. O servidor coordena uma reserva de apresentação por chamada antes da publicação. No modo WebRTC direto, o segundo transceptor de vídeo transporta a tela e o primeiro continua dedicado à câmera. O LiveKit opcional usa a fonte ScreenShare. Parar a faixa pelo navegador libera a reserva, assim como sair ou ser removido da conversa. A captura não é gravada.

## Versão 0.4.0

O servidor verifica a transição de zona antes de aplicar um movimento. A ocupação e as permissões duram até o esvaziamento da sala. A autorização é por conexão e a remoção bloqueia a conta até novo convite. O canal room recebe knock, invite, deny, lock e remove. O ingresso de mídia é explícito via voice/meeting e deriva da posição validada. Uma única conversa por sala substitui a regra de distância nas três salas. Ao mudar de zona, desconectar ou ser removido, o jogador sai da mídia. O limite de 30 contas simultâneas é de admissão, sem garantia de desempenho.

## Versão 0.3.1

O WebRTC reserva um transceptor de vídeo na negociação da chamada. A câmera só é solicitada por ação do participante. A substituição da faixa no emissor preserva a conexão de áudio. Os elementos de vídeo ficam sem som, pois o áudio continua na cadeia Web Audio existente. O servidor sincroniza o estado da câmera somente entre membros da chamada. A captura solicita 640 × 360 em dupla e 480 × 270 em grupos maiores, conforme suporte do dispositivo. O modo opcional LiveKit autoriza microfone e câmera, com publicação sob demanda.

## Versão 0.3.0

O servidor valida proximidade, ambiente, aceite e participantes por meio do WebSocket autenticado. Por padrão o WebRTC conecta diretamente os navegadores da rede local sem serviços de terceiros. A conexão direta pode revelar endereços de rede entre participantes. O cliente usa Web Audio para medir atividade e ajustar ganho. Não há gravação.

Para usar LiveKit opcionalmente, defina LIVEKIT_URL (wss), LIVEKIT_API_KEY e LIVEKIT_API_SECRET no ambiente do processo servidor antes de iniciar o Vite. Não use prefixo VITE_ nem salve segredos no projeto. As três variáveis ativam o transporte LiveKit. Sem elas, o áudio segue direto. O backend emite tokens limitados à sala e à publicação do microfone. Este modo requer validação contra uma instância real e pode gerar custos no provedor.

Testes de regras em server/voice.test.mjs. O piloto de voz deve validar também permissão negada, perda de rede e fones em dois dispositivos físicos.

## Versão 0.2.3

O processo local mantém uma única instância PGlite e um mapa compartilhado. A API de administração /api/network aceita ativação e desligamento apenas de um administrador no endereço de loopback. O HTTPS optativo entrega o HTML compilado em memória e rotas explicitamente permitidas, com WSS em /api/office. O host e a origem devem corresponder ao endereço e porta do socket. Cookies remotos usam Secure. A troca do endereço Wi-Fi desliga o compartilhamento. O certificado autoassinado por IP vale 90 dias e fica em %LOCALAPPDATA%/Bather/tls. O comando npm run test:lan exige uma compilação prévia e simula a rede via loopback.

## Versão 0.2.2

O servidor deriva a presença da última atividade e da escolha manual. O WebSocket recebe state, active, note e reaction. A lista offline usa o cadastro sem expor e-mails e é atualizada nas entradas e saídas. Reações são entregues apenas ao remetente e ao destinatário conectado, com intervalo mínimo de um segundo. Nenhum histórico de atividade é gravado.

## Versão 0.2.1

Uma sala em memória usa WebSocket via ws em /api/office no servidor local do Vite. O servidor verifica origem e sessão, aceita uma conexão ativa por conta e revalida o perfil a cada dois segundos. O navegador envia passos de uma célula. O servidor valida os obstáculos, velocidade e cadeiras com o mapa compartilhado. Mudanças são transmitidas a cada 100 ms e interpoladas pelo Phaser. Após queda da conexão, o cliente tenta entrar novamente. A posição pode voltar à entrada. Sem persistência de posições ou comunicação entre servidores.

## Versão 0.2.0

O servidor local do Vite monta a API HTTP de desenvolvimento em /api. Um único processo usa o PostgreSQL embarcado PGlite em %LOCALAPPDATA%/Bather/pg. Não publique esse servidor na internet. Não há integração com o serviço PostgreSQL instalado no Windows.

O cadastro por convite vincula e-mail e código em transação. Senhas usam Argon2id e sal aleatório. O banco armazena hashes dos códigos e das sessões de oito horas. O cookie HttpOnly é limitado a /api e SameSite Strict. Operações de escrita validam a origem local. A limitação de tentativas é global ao processo local. Antes do piloto remoto serão necessários servidor dedicado de aplicação, HTTPS, revisão de cookies, controle de tentativas por origem, recuperação de acesso e cópias de segurança.

## Demonstração offline

- React controla perfil, menus e controles em português. O nome e a cor persistem no localStorage do navegador. Use apenas dados de teste.
- Phaser renderiza em Canvas. O cenário é composto em memória no início da cena. As texturas do personagem são geradas por direção, roupa e quadro de animação.
- A grade de 48 × 30 células de 16 pixels lógicos define posições e colisões. A escala varia conforme a tela. A busca em largura usa quatro vizinhos e retorna o caminho livre mais curto. A movimentação interpola cada passo em 125 ms. Cadeiras são destinos transitáveis.
- O mapa fica em src/map.ts para compartilhar o mesmo modelo de dados com os testes. Em uma versão multiplayer, a validação de passos e acessos deverá ocorrer no servidor.
- A versão distribuída usa vite-plugin-singlefile para embutir recursos. Não depende de CDN nem faz chamadas de API. O servidor Vite de desenvolvimento escuta apenas em loopback.
- Os fontes e o arquivo de dependências estão no Git. O diretório dist é gerado por npm run build.
## Chat na versão 0.4.2

O WebSocket autenticado identifica o autor. A conversa privada usa o par ordenado de UUIDs das contas. O servidor consulta a lista de membros e valida a ocupação da sala a cada operação. O chat de reunião mantém até 100 mensagens em memória por sala até ela esvaziar. O histórico geral e privado fica no PGlite local, sem expiração automática ou criptografia de ponta a ponta. A interface consulta as últimas 100 mensagens de cada conversa.

## Mapa compartilhado na versão 0.5.0

O servidor carrega a linha única de office_layout no PGlite antes de aceitar conexões. O editor envia uma versão do mapa pelo WebSocket autenticado. O servidor exige administrador e a versão atual, valida nomes, catálogo, dimensões, ocupação e acessibilidade e suspende o movimento durante a gravação. Após salvar, distribui mapa e posição de cada jogador. O cliente reconstrói a textura, as colisões e as cadeiras. Os índices das salas continuam sendo usados pelo chat, áudio e permissões.

