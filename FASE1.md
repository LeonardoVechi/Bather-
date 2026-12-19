# Bather 0.5.4 · Administração e recuperação

Inicie com `npm run dev` no computador servidor. Acesse http://127.0.0.1:5186 e abra Configurações. Para atualizar os clientes da rede local, gere o pacote com `npm run build` antes de ativar Acesso em rede.

## 16 · Equipe

Abra Equipe, pesquise por nome, e-mail, perfil ou departamento e selecione a conta. Atualizar consulta o estado atual das conexões. O último login começa a ser registrado nesta versão. Ao convidar, informe o departamento e marque Visitante quando apropriado. O convite é individual e expira em 24 horas.

Salvar permissões, desconectar, desativar ou gerar recuperação encerra as sessões da conta selecionada. Desativar mantém dados e bloqueia novos logins. Desconectar permite entrar novamente. Um administrador não pode alterar o próprio perfil de acesso ou desativar a própria conta. Isso mantém ao menos um administrador ativo.

## 17 · Departamentos e perfis

| Perfil | Acesso |
|---|---|
| Administrador | Todas as equipes, convites, perfis, mapa, auditoria e retenção. Rede e backups ficam no computador servidor. |
| Gestor | Consulta a própria equipe e pode desconectar colaboradores e visitantes do mesmo departamento. |
| Colaborador | Acesso ao escritório, salas conforme autorização e conversas. |
| Visitante | Acesso ao escritório, salas conforme autorização e conversas privadas ou da sala. Sem chat geral. |

Digite um novo departamento para criá-lo. Use a mesma grafia para agrupar pessoas. A opção de chat geral vale individualmente para gestores e colaboradores. O departamento limita o painel do gestor. A lista de presença do escritório e os contatos privados continuam compartilhados.

## 18 · Acessos

Em Senha e acessos, consulte as sessões e encerre dispositivos individuais. Alterar a senha encerra todas as sessões. Após 20 tentativas de autenticação, cadastro ou troca de senha por endereço na mesma janela de um minuto, aguarde a próxima janela.

Para recuperar o acesso, outro administrador confirma a identidade da pessoa e gera um código em Equipe → Recuperar senha. Envie-o em particular. Na tela de entrada, escolha Esqueci minha senha. O código vale 15 minutos e só funciona uma vez. Não há envio automático de e-mail. Mantenha uma segunda conta administrativa de confiança para recuperar o acesso do primeiro administrador.

Equipe → Histórico e retenção mostra os 100 eventos mais recentes. O histórico registra logins, falhas de login, ações administrativas, alterações de senha, mapa, rede e operações de backup no painel. Não inclui o conteúdo das conversas. Os registros são mantidos no banco sem expiração automática.

A exclusão automática das mensagens gerais e privadas começa desligada. O administrador pode escolher 30, 90 ou 365 dias. Após confirmação, a limpeza ocorre imediatamente, depois a cada hora e na inicialização. Ela não altera cópias anteriores. O chat temporário de sala continua em memória até a sala esvaziar.

## 19 · Backups e recuperação no Windows

Acesse Configurações → Backups no servidor. Use Criar backup agora antes de alterações importantes. Verificar confere a autenticação do arquivo, a presença dos conjuntos de dados, de um administrador ativo e a validade do mapa. Exportar baixa uma cópia cifrada. Faça testes periódicos de restauração.

- A pasta `%LOCALAPPDATA%\Bather\backups` recebe um arquivo por dia UTC enquanto o servidor roda. A verificação ocorre na inicialização, após criar o primeiro administrador e a cada 15 minutos. As cópias não são removidas automaticamente. Monitore o espaço disponível.
- Guarde uma cópia protegida de `%LOCALAPPDATA%\Bather\backup.key` em local separado dos arquivos exportados. A perda dessa chave impede a recuperação. Quem tiver a chave e o arquivo poderá ler dados privados. Transfira as cópias para outro dispositivo para cobrir perda do disco.
- Entram na cópia contas, verificadores de senha, departamentos, permissões, perfis, mapa, mensagens persistentes, política e auditoria. Ficam de fora sessões, convites, códigos temporários, certificados e configuração externa do LiveKit.
- O banco ativo e a chave ficam no computador servidor. Restrinja as permissões do Windows. A cifragem AES-256-GCM protege o arquivo de backup, não o banco ativo.

### Restaurar sem sobrescrever o banco ativo

1. No computador de recuperação, confirme que a chave correspondente está em `%LOCALAPPDATA%\Bather\backup.key`. Preserve qualquer chave existente. Para migrar entre servidores, faça o teste em outro perfil do Windows.
2. No terminal do projeto, execute o comando abaixo com o caminho da cópia.

```powershell
npm run restore -- "C:\caminho\arquivo.bkp"
```

3. Aguarde a confirmação do banco recuperado. O comando cria uma pasta nova `recuperado-...` e mantém `pg` intacta. Se ocorrer um erro, não use a pasta incompleta.
4. Para ativar a restauração, pare o servidor, preserve a pasta `pg` com outro nome e renomeie a pasta recuperada para `pg`. Inicie novamente e valide contas, mapa e permissões. Para reverter, pare o servidor e retorne os nomes anteriores.
5. Todos precisarão entrar novamente. Confira se as permissões, senhas e contas ativas do momento da cópia ainda são apropriadas antes de liberar a rede.

### Verificações do projeto

Use `npm test`, `npm run build` e `npm run test:lan`. Os testes de recuperação usam dados temporários. A Fase 2 começa no Step 20, com reconexão e tratamento de falhas.
