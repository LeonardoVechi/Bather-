# Bather 0.6.3 · Estabilidade, chamadas e testes

## Step 20 · Reconexão

O escritório mede o tempo de ida e volta pelo WebSocket. A cada queda, o cliente aumenta o intervalo das tentativas até cerca de 15 segundos. Sessão expirada exige login. Aba duplicada e limite de lotação encerram as tentativas. O servidor mantém a última posição em memória por até dois minutos para a mesma sessão após interrupção inesperada. Valida colisões, lotação e regras de entrada novamente. Se o servidor reiniciar, a posição temporária se perde.

Quando a mesma reunião segue ativa e a entrada é autorizada, o navegador tenta retomar o áudio silenciado. Câmera e tela continuam desligadas. Conversas por proximidade exigem novo convite. A conversa privada selecionada é consultada novamente ao reconectar. O chat da sala deve ser selecionado de novo após a entrada.

## Step 21 · Desempenho

Clique no indicador de latência ou abra Configurações → Desempenho e diagnóstico. O navegador salva o modo econômico, equilibrado ou alto, com alvos de 20, 30 e 60 FPS. Em segundo plano, o mapa fica limitado a cerca de 5 FPS ou é suspenso pelo navegador. A contagem de bytes inclui apenas as mensagens da conexão do escritório. O indicador de memória mostra o heap JavaScript quando o navegador o disponibiliza.

Uma entrada ou saída gera uma lista completa. Durante o movimento, cada atualização contém somente os identificadores e campos alterados. O servidor envia até dez atualizações de presença por segundo. A latência do indicador mede ping, sem incluir o tempo para renderizar um movimento.

## Step 22 · Chamadas

Em Configurações → Testar áudio e vídeo escolha os dispositivos e teste a captura local. Na chamada, Alt + M alterna o microfone. Clique no vídeo para ampliar. Dispositivos inclui volume individual, saída quando disponível, grade, apresentação, modo compacto, qualidade automática ou manual da câmera e resolução da tela. A escolha de qualidade é uma solicitação ao navegador e depende do equipamento e da rede.

Para incluir som, ative Som da tela antes de compartilhar e permita o áudio no seletor do navegador. Prefira uma aba sem a própria chamada para evitar eco. O áudio da apresentação é independente do botão de silenciar o microfone. Desligue a apresentação para encerrar ambos os canais da tela.

## Step 23 · Evidências locais

O comando `npm run test:load` usa servidor temporário em loopback, banco PGlite em memória e sessões de teste. Os clientes usam WebSockets reais sem navegador e sem mídia. Em cada etapa, o teste verifica presença, distribuição de chat e pings durante a movimentação. As quatro primeiras etapas duram cerca de um segundo cada e a última cerca de cinco segundos.

| Clientes | Movimentos enviados | Ping p95 em ms |
|---:|---:|---:|
| 2 | 12 | 0,91 |
| 5 | 30 | 2,48 |
| 10 | 60 | 1,65 |
| 20 | 120 | 1,92 |
| 30 | 870 | 2,59 |

A 31ª conexão foi recusada. A segunda aba da mesma conta substituiu a primeira. A posição foi recuperada após desconexão forçada. Os valores são de uma execução local curta. Não medem capacidade de videoconferência, latência de Wi-Fi nem disponibilidade durante o expediente.

Em duas sessões isoladas do Chrome, com câmeras, microfones e tela sintéticos, foram verificados acesso à sala trancada, áudio, troca de microfone, permissão de câmera negada, vídeo, tela cheia, silenciamento, apresentação alternada com som e reconexão à mesma reunião com o microfone silenciado. O diagnóstico registrou 30 FPS em uma leitura. O teste do SDK LiveKit cobre emissão de credencial local. Falta testar uma chamada com servidor LiveKit ativo.

### Validações pendentes

Para prolongar a etapa de 30 clientes no PowerShell, execute em terminal de teste:

```powershell
$env:BATHER_SOAK_SECONDS = "28800"
npm run test:load
Remove-Item Env:BATHER_SOAK_SECONDS
```

Essa simulação cobre a carga WebSocket. Para o piloto, use dois computadores físicos primeiro e depois três a cinco colaboradores. Verifique câmera e microfone desconectados durante uso, troca de saída, suspensão do computador, perda de Wi-Fi, reinício do servidor e diferentes navegadores. Registre FPS, memória, tempos de entrada, atrasos de movimento e falhas a cada hora durante oito horas. Verifique as metas de entrada em até cinco segundos e movimento abaixo de 150 ms com medição ponta a ponta.

| Dia | Exercício |
|---|---|
| 1 | Entrada, perfil, mapa e diagnóstico |
| 2 | Conversas por proximidade, chat e quedas de rede |
| 3 | Reuniões simultâneas e apresentação com áudio |
| 4 | Expediente completo de oito horas |
| 5 | Consolidar falhas, corrigir e repetir cenários afetados |

Amplie o piloto após verificar que as permissões foram preservadas, que não houve falhas críticas e que o desempenho permaneceu aceitável nos equipamentos da empresa.
