# Bather 0.4.1 • apresentação

Entre no áudio da sala ou aceite uma conversa por proximidade. Clique em Compartilhar tela e escolha no navegador uma aba, janela ou monitor disponível. Todos os participantes da chamada, inclusive quem entrar depois, verão o conteúdo escolhido. Prefira compartilhar apenas a janela necessária. O som do sistema não é transmitido.

Um participante apresenta por vez. Use Ampliar chamada para tela cheia. Clique em Parar apresentação ou encerre pelo navegador para liberar a apresentação sem finalizar o áudio e a câmera. Ao sair da chamada, a captura é encerrada. O modo individual offline não oferece essa função.

# Bather 0.4.0 • salas de reunião

Use Ambientes ou caminhe até uma porta. A Diretoria (6 lugares) exige que o administrador abra a sala e convide os demais. A Sala de reunião (10) é pública. Na Sala de foco (4), a primeira pessoa entra livremente e as seguintes usam Solicitar entrada. O botão no alto do mapa exibe ocupação e pedidos.

O primeiro ocupante organiza a sala. Pode aceitar, recusar, convidar, remover e trancar. Convites valem um minuto e uma entrada. Trancar invalida convites e pedidos. Quem for removido precisa de novo convite enquanto a reunião existir. Se o organizador sair, o próximo ocupante assume. Quando todos saem, a sala é reiniciada.

Clique em Entrar no áudio da sala para falar com os demais participantes, mesmo em lados opostos. A câmera é opcional. Sair na barra da chamada encerra apenas a mídia. Sair da sala no painel superior leva ao escritório. Os avatares e nomes continuam visíveis no mapa.

# Bather 0.3.1 • vídeo por proximidade

Inicie uma conversa de áudio com outra conta e aguarde a conexão. Clique em Ligar câmera e autorize o navegador. Cada participante controla sua própria câmera. O vídeo fica visível para todos da conversa, inclusive colegas que entrarem depois. A prévia local é espelhada. A borda verde identifica quem fala.

Dispositivos permite selecionar câmera e microfone. Alguns navegadores só exibem os nomes após a permissão. Use Ampliar chamada para tela cheia e Esc para voltar. Desligar câmera mantém o áudio. Sair, mudar de ambiente ou permanecer além do alcance por dois segundos encerra a captura. Se o navegador negar permissão, revise as configurações do site. Use localhost ou o endereço HTTPS confiável da rede.

# Bather 0.3.0 • áudio por proximidade

Com o servidor ativo, entre com duas contas diferentes. No mesmo ambiente, aproxime os avatares até três células e clique em Conversar com. O convite expira em 30 segundos. Após o aceite, autorize o microfone nos dois navegadores. Use fones para evitar eco. A barra exibe os participantes e destaca quem fala. Use Silenciar, o controle de volume ou Sair. Cada participante pode convidar colegas próximos até o limite de cinco.

O volume diminui ao se afastar. A conversa termina para quem ultrapassa cinco células por dois segundos ou troca de ambiente. Em uma dupla a saída de um encerra a conversa para ambos. A versão offline não tem chamadas.

No Wi-Fi, ambos precisam confiar no certificado HTTPS e a rede precisa permitir comunicação direta entre clientes. Se houver falha, verifique permissões do microfone, saída de áudio e isolamento de dispositivos. Sem configuração adicional, a conexão usa WebRTC local sem servidor de retransmissão.

# Bather 0.2.3 • acesso pelo Wi-Fi

1. No computador anfitrião, execute `npm run build` depois de qualquer alteração no aplicativo. Execute `npm run dev` e mantenha o terminal aberto. O Git para Windows fornece o OpenSSL utilizado na geração do certificado.
2. Entre como administrador em http://127.0.0.1:5186. Em Configurações, escolha Acesso em rede e ative apenas em um Wi-Fi confiável. Copie o endereço HTTPS. É possível baixar o certificado público para validação pela TI. A chave privada permanece local.
3. Em Convidar colaborador, gere um convite por e-mail de destino e comunique o código e endereço em particular. Usuários cadastrados podem entrar diretamente.
4. No outro computador conectado à mesma rede, acesse o endereço mostrado. O certificado local é autoassinado. Confira a impressão SHA-256 no visualizador do certificado com o administrador por canal independente. Se o navegador não confiar nele, peça à TI a validação e configuração de confiança antes do login. Não desative a verificação de certificados.
5. Confira dois participantes online e movimente os avatares. Ao terminar use Desligar e desconectar colegas. A configuração volta a desligado ao reiniciar o servidor.

Se o segundo computador não conectar, verifique IP, isolamento de clientes do roteador e política do firewall para TCP 8443. Peça à TI liberação restrita aos dispositivos autorizados, sem expor a porta de desenvolvimento 5186. O modo atual limita o acesso à sub-rede Wi-Fi, no máximo um bloco /24. Não há acesso público pela internet ou Radmin VPN.

# Bather 0.2.2 • presença

Clique no contador online para escolher seu estado, publicar uma mensagem curta e buscar um colega. Clique no avatar ou nome para ver a sala atual, destacar a localização por quatro segundos, caminhar até uma célula vizinha ou enviar uma reação privada. Ir até usa a posição no instante do clique.

Após cinco minutos sem interação no Bather, Disponível muda para Ausente. Atividade restaura o estado anterior. Ausente manual, Ocupado e Em reunião permanecem até nova escolha. Os estados e mensagens são temporários. Em reunião é manual, sem chamada de voz. A demonstração offline não tem painel de pessoas.

# Bather 0.2.1 • escritório compartilhado

Use http://127.0.0.1:5186 com o servidor iniciado por npm run dev. Entre como administrador e gere um convite em Configurações. Abra uma janela anônima no mesmo computador, escolha Tenho um convite e cadastre uma segunda conta. Com as janelas lado a lado, confira o indicador de duas pessoas online, mova os personagens e encerre uma sessão. Abrir a mesma conta duas vezes transfere o controle para a janela mais recente.

O acesso continua restrito ao computador local. Áudio e vídeo ainda não fazem parte desta versão.

# Bather 0.2.0 • contas locais

Use Node 24.15 ou superior. Execute `npm run dev` e abra http://127.0.0.1:5186. Copie o código do terminal para criar o primeiro administrador. O código muda a cada reinício enquanto não existir administrador. Crie uma senha exclusiva de 12 a 128 caracteres e guarde-a com segurança. Não há recuperação automática.

Em Configurações, use Convidar colaborador. Compartilhe em particular o código de uso único válido por 24 horas. Em outro perfil de navegador neste computador, use Tenho um convite com o mesmo e-mail. O aplicativo não envia mensagens.

O arquivo dist/index.html continua como demonstração offline independente, sem acesso às contas. Para entrar na versão autenticada use o servidor local.

## Versão anterior • protótipo individual

Abra dist/index.html no Chrome ou Edge. O arquivo contém o aplicativo compilado e funciona sem servidor ou internet. Para reconstruir a partir do código, instale Node 24 e use npm ci, npm test e npm run build. Para editar com recarga automática execute npm run dev.

## Teste rápido

1. Ande com WASD ou setas e tente atravessar uma mesa. O avatar deve parar antes dela.
2. Clique em Sala de reunião. A rota pontilhada deve passar pela porta.
3. Clique em uma cadeira para sentar. Use E para levantar e sente novamente.
4. Teste o zoom e o painel Ambientes. Clique no percentual para voltar à escala inicial.
5. Edite o nome e a roupa pelo avatar. Reabra o mesmo arquivo no mesmo navegador para conferir a persistência local.

## Estado do roteiro

- Base local com Git, Vite, TypeScript e testes. Sem servidor de aplicação ou esquema de banco. A fase de contas exigirá configurar o backend e um banco isolado.
- Identidade original em tema escuro, sete ambientes, colisões, câmera e avatar. Tema claro e interação específica com mesas pendentes.
- Próxima entrega prevista: contas individuais por convite e presença sincronizada. Ainda não há usuários remotos, chamadas ou chat.
- Os relatórios anteriores são estimativas. Não há consumo de serviços de mídia nesta versão.
# Bather 0.4.2 • chat

Clique no balão de conversa no cabeçalho. Escolha Geral, um colaborador ou a sala de reunião em que você está. Pressione Enter para enviar até 1.000 caracteres. O contador de não lidas vale para a conexão atual. O histórico mostra até 100 mensagens recentes por conversa.

O chat da sala inclui todos os ocupantes, mesmo sem áudio. Quem entrar depois também verá o histórico da reunião em andamento. Ao sair o último participante, as mensagens da sala são descartadas.

# Bather 0.4.3 • personalização

Abra Meu personagem pelo retrato no rodapé. Escolha pele, cabelo, roupa, penteado, vestuário, óculos e chapéu. Confira as quatro direções e clique em Salvar. Fechar sem salvar descarta as alterações. O perfil acompanha a conta ou fica no navegador em modo local.

# Bather 0.5.0 • editor de ambientes

Entre com a conta de administrador e abra Configurações → Editar ambientes. Em Ferramenta, selecione um móvel para adicionar, escolha Remover peça ou clique na base de uma peça e depois no destino para movê-la. Os pontos verdes representam pessoas conectadas. Escolha os acabamentos globais e use Ambiente para renomear cada área.

Desfazer e Restaurar padrão atuam no rascunho. Fechar descarta o rascunho. Salvar para todos publica o mapa e interrompe as rotas em andamento. A estrutura das paredes e as permissões dos sete ambientes permanecem fixas.

# Bather 0.5.4 • Fase 1

Passos 16 a 19 concluídos. Equipe, departamentos, permissões, sessões, recuperação, retenção e backups estão documentados em [FASE1.md](FASE1.md). Próximo passo previsto para a Fase 2 é a reconexão automática.

# Bather 0.6.3 • Fase 2

Passos 20 a 22 implementados e parte automatizada do Step 23 executada. Consulte [FASE2.md](FASE2.md) para resultados, comandos e validações pendentes do piloto.

Step 23 em aberto. Foi realizado um teste inicial com celular. Os resultados detalhados e a validação do piloto continuam pendentes.

# Step 24 · Modernização da interface

Concluído. A tela de acesso usa a arte do escritório. A barra superior destaca o painel de pessoas, o chat e as configurações. O rodapé agrupa navegação e zoom. Os menus têm cabeçalho fixo e as configurações separam preferências, administração e sessões conforme as permissões de cada conta.

O painel de pessoas destaca a busca e a disponibilidade. A chamada mostra o número de participantes, o volume em porcentagem e o estado dos controles de mídia.

Validação local com `npm run build` e `npm test` (23 testes aprovados). No Edge, com servidor e mídia simulados, foram verificados os formulários de acesso, o painel de pessoas, a navegação nas configurações e os controles de áudio. As verificações de layout incluíram larguras entre 320 e 1366 pixels. O piloto em equipamentos reais continua no Step 23.

# Step 25 · Evolução gráfica do escritório

Concluído. O mapa ganhou iluminação nas janelas e nos corredores, vista da cidade, entradas identificadas por cor e novos detalhes nos tapetes, cadeiras, estações de trabalho, estantes e mesas de café. O editor e a tela de acesso usam o mesmo desenho. As posições, colisões e dimensões lógicas dos móveis foram preservadas.

Validação local com `npm run build` e `npm test` (23 testes aprovados). No Edge, foram renderizadas duas vezes as 16 combinações de piso e parede do mapa padrão. Cada combinação produziu a mesma imagem nas duas execuções. O Step 23 permanece aberto.

# Step 26 · Animações e interações dos personagens

Concluído. Personagens em repouso piscam e respiram. A postura sentada ganhou pernas dobradas. Selecione um colega no mapa ou em Pessoas para acenar, aplaudir, curtir, enviar um coração ou comemorar. O remetente e o destinatário veem o gesto por 1,8 segundo. Durante a caminhada, o balão aparece sem interromper a passada. Com movimento reduzido, a reação usa uma pose fixa e as animações de repouso ficam desativadas. Na demonstração offline, use `G` para acenar.

Compilação e 23 testes automatizados aprovados. No Edge, com servidor simulado, foram verificados o envio das cinco reações, o recebimento de aplausos com movimento reduzido e a remoção do balão. O aceno offline foi verificado no aplicativo compilado. O teste entre dispositivos reais continua no Step 23.

# Step 27 · Disponibilidade dos colaboradores

Concluído. Com Disponível selecionado, o servidor mostra Em reunião durante o áudio de sala e Ocupado em chamadas por proximidade. Ao sair, volta a considerar o tempo de inatividade. As escolhas manuais têm prioridade. O painel Pessoas indica o estado automático e permite filtrar colegas por disponibilidade. A mensagem de status é reenviada após reconexão na mesma página.

Compilação e 24 testes automatizados aprovados. Duas sessões WebSocket locais verificaram a transição para Ocupado e a preservação do estado manual ao sair da chamada. No Edge, com estados simulados, foram verificados o filtro, a indicação automática e o layout em 320, 390 e 1366 pixels. O Step 23 permanece aberto.

# Step 28 · Notificações sonoras e visuais

Implementado. Alertas por categoria, volume, modo Não perturbe e avisos opcionais do sistema com a aba em segundo plano. Preferências por conta e navegador.

# Step 29 · Chat avançado

Implementado. Respostas com citação, emojis e anexos PNG, JPG, PDF e TXT de até 32 KB. O servidor valida a conversa ao citar e baixar. Os dados persistentes usam novas colunas opcionais na tabela de mensagens.

# Step 30 · Agenda e calendário

Implementado. Convites por contato ou canal geral, lembrete em até cinco minutos antes do início, deslocamento para a sala, cancelamento pelo organizador e exportação .ics. Os convites seguem a retenção do chat. Não há sincronização bidirecional com serviços externos.

# Step 31 · Celulares e tablets

Implementado. Controles de toque, botão Levantar, ajustes de área útil, formulários e painéis compactos em retrato e paisagem.

Compilação e 25 testes aprovados. Duas sessões do Edge com servidor local e banco temporário validaram envio e download de TXT, resposta, agenda após recarregar, exportação, cancelamento e persistência do modo Não perturbe. Verificações de largura com toque emulado entre 320 e 1366 pixels. No Step 23, ainda aberto, validar os aparelhos físicos, o som, a entrega dos alertas do sistema e o uso prolongado.

# Step 32 · Servidor de produção local

Versão 0.8.0. O comando `npm start` serve o pacote compilado, a API e o WebSocket sem precisar do Vite em execução. A produção local usa porta 3000, sessão e dados separados do desenvolvimento na porta 5186. O [guia de produção](PRODUCAO.md) cobre Docker, variáveis de ambiente, backup, restauração e o endpoint `/health`.

Validação local com 25 testes gerais, dois de rede e dois de produção. Duas instâncias simultâneas com o mesmo e-mail mantiveram perfis independentes. Em Docker, o serviço respondeu ao teste de saúde e preservou a sessão após reiniciar. O Step 33 será a publicação para testes na nuvem. O piloto do Step 23 permanece em aberto.

