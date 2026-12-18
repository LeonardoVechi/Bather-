# Decisões técnicas

- React controla perfil, menus e controles em português. O nome e a cor persistem no localStorage do navegador. Use apenas dados de teste.
- Phaser renderiza em Canvas. O cenário é composto em memória no início da cena. As texturas do personagem são geradas por direção, roupa e quadro de animação.
- A grade de 48 × 30 células de 16 pixels lógicos define posições e colisões. A escala varia conforme a tela. A busca em largura usa quatro vizinhos e retorna o caminho livre mais curto. A movimentação interpola cada passo em 125 ms. Cadeiras são destinos transitáveis.
- O mapa fica em src/map.ts para compartilhar o mesmo modelo de dados com os testes. Em uma versão multiplayer, a validação de passos e acessos deverá ocorrer no servidor.
- A versão distribuída usa vite-plugin-singlefile para embutir recursos. Não depende de CDN nem faz chamadas de API. O servidor Vite de desenvolvimento escuta apenas em loopback.
- Os fontes e o arquivo de dependências estão no Git. O diretório dist é gerado por npm run build.
