# Step 32 · Produção local e Docker

O Bather 0.8.0 pode rodar com Node.js sem o servidor de desenvolvimento. O frontend compilado, a API e o WebSocket usam a mesma origem. Nenhuma contratação ou conta na nuvem é necessária.

## Rodar no computador

Use Node.js 24.15 ou superior. Na primeira instalação, execute `npm ci`. Para gerar e iniciar a versão compilada, execute na raiz do projeto:

```powershell
npm run build
npm start
```

Abra http://127.0.0.1:3000 e crie o primeiro administrador com o código do terminal. O código é confidencial. Mantenha o terminal aberto. Para encerrar, use Ctrl + C. O servidor carrega o HTML na inicialização. Após alterar o frontend, recompile e reinicie.

| Modo | Endereço padrão | Diretório de dados padrão no Windows |
| --- | --- | --- |
| Desenvolvimento com `npm run dev` | http://127.0.0.1:5186 | `%LOCALAPPDATA%\Bather` |
| Produção com `npm start` | http://127.0.0.1:3000 | `%LOCALAPPDATA%\Bather\production` |
| Docker | http://127.0.0.1:3000 | Volume montado em `/data` no contêiner |

O desenvolvimento mantém o banco anterior. Cada ambiente tem seus próprios usuários, sessões, mapas, conversas, backups e chave. A demonstração individual continua disponível abrindo `dist/index.html` diretamente. Fora do Windows, o diretório base padrão é `~/Bather` quando LOCALAPPDATA não está definido.

### Configuração opcional

Copie `.env.production.example` para `.env.production` para personalizar a execução com Node.js. O ambiente do processo tem precedência. Mantenha o arquivo real fora do Git. Não use o prefixo VITE_ para segredos.

| Variável | Padrão | Uso |
| --- | --- | --- |
| PORT | 3000 | Porta HTTP do processo |
| HOST | 127.0.0.1 | Use 0.0.0.0 somente em rede isolada ou contêiner com acesso controlado |
| BATHER_DATA_DIR | Diretório de produção acima | Caminho persistente e gravável. Prefira um caminho absoluto fora do repositório |
| BATHER_LAN_PORT | 8443 | Porta do Wi-Fi HTTPS opcional |
| BATHER_ORIGIN | http://127.0.0.1 seguido da porta configurada | Origem exata visível ao navegador, sem caminho |
| LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET | Ausentes | Configure as três no servidor se for usar LiveKit |

Se a porta 3000 estiver ocupada, defina `PORT=3100` no arquivo e abra http://127.0.0.1:3100. Quando os dois modos usarem **Acesso em rede** simultaneamente, configure outra porta HTTPS em produção, por exemplo `BATHER_LAN_PORT=8444`. O recurso requer Wi-Fi compatível e OpenSSL. O endereço HTTPS aparece nas configurações do administrador local.

### Verificação

```powershell
Invoke-RestMethod http://127.0.0.1:3000/health
```

A resposta esperada é `{"status":"ok"}` após a inicialização. O endpoint indica que o processo está pronto para servir requisições. Ele não executa um teste de chamada nem verifica o banco a cada consulta.

## Docker local

Use Docker Desktop com contêineres Linux. Pare a outra instância da porta 3000 ou use o exemplo de porta alternativa abaixo.

```powershell
docker build -t bather:0.8.0 .
docker run --name bather -d -p 127.0.0.1:3000:3000 -v bather-data:/data bather:0.8.0
docker logs bather
```

O primeiro código administrativo aparece nos logs. Use `docker stop bather` e `docker start bather` para parar e retomar. Reutilize o volume `bather-data` ao substituir o contêiner. Inicie apenas uma instância por volume. O PGlite é embutido e o bloqueio local não coordena réplicas em contêineres distintos.

Para publicar somente no computador local em outra porta, substitua o comando de criação do contêiner por:

```powershell
docker run --name bather -d -p 127.0.0.1:3100:3000 -e BATHER_ORIGIN=http://127.0.0.1:3100 -v bather-data:/data bather:0.8.0
```

A imagem usa o usuário sem privilégios `node`. O arquivo `.env.production` não entra na imagem. Passe as variáveis necessárias com `-e`. Os painéis locais de rede e backup ficam restritos ao servidor nativo em loopback. O backup automático continua funcionando no contêiner.

## Persistência e recuperação

Preserve o diretório de dados completo, inclusive a chave `backup.key`. Mantenha uma cópia protegida da chave separada dos arquivos exportados. Para restaurar um backup do ambiente de produção local, use a mesma configuração de diretório e a chave correspondente.

```powershell
npm run restore:prod -- "C:\caminho\arquivo.bkp"
```

O comando cria um banco em uma nova pasta dentro do diretório de produção. Para ativá-lo, pare o processo, preserve a pasta `pg` antiga e siga o [guia de recuperação](FASE1.md#restaurar-sem-sobrescrever-o-banco-ativo). O comando `npm run restore` continua usando o ambiente de desenvolvimento. Não aponte a produção para o banco de desenvolvimento.

## Antes de publicar

A publicação na nuvem pertence ao Step 33. Para usar um proxy HTTPS, configure BATHER_ORIGIN com a URL externa, preserve o cabeçalho Host e encaminhe WebSocket em `/api/office`. Configure TLS no proxy e restrinja o acesso direto à porta HTTP. A origem configurada controla a validação do navegador e o atributo Secure dos cookies. Definir essa variável não instala certificados.

Valide o proxy, a persistência do volume, os backups e as chamadas entre redes antes de liberar acesso externo. A simulação local de carga e as pendências do piloto estão em [FASE2.md](FASE2.md).
