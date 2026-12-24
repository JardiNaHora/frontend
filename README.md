# JardiNaHora - Frontend

## Visão Geral

O frontend do Sistema de Monitoramento da Jardineira é uma aplicação web desenvolvida em React, uma biblioteca JavaScript amplamente reconhecida para a criação de interfaces de usuário responsivas e interativas. Ele é a interface principal para os usuários finais, permitindo que eles visualizem em tempo real a localização da "Jardineira", obtenham informações sobre o horário de chegada e tenham acesso a notificações relevantes.

## Segurança

O frontend do Sistema de Monitoramento da Jardineira implementa as seguintes medidas de segurança para proteger os dados dos usuários:

* **Autenticação e autorização:** Todos os usuários precisam se autenticar antes de acessar o sistema. Os usuários são autorizados a acessar apenas as informações que são relevantes para suas funções.

## Rodar e publicar

Copie `.env-template` para `.env` e preencha:

* `REACT_APP_BACKEND_URL`: endereço da API, sem barra no fim.

Use `npm ci` e `npm run dev`. A página `/demonstracao` mostra o mapa sem login.

### Demonstração sem servidor

No ar em <https://jardinahora.github.io/frontend/>.

`REACT_APP_DEMO=true npm run build` gera só o mapa, com a posição simulada no navegador: sem login, API, banco ou cookies. O fluxo `demonstracao.yml` testa, compila e grava o resultado no branch `gh-pages`, que o GitHub Pages pode servir sem custo.

## Contribuir

Se você deseja contribuir para o desenvolvimento do frontend, fique à vontade para enviar um pull request no repositório [https://github.com/JardiNaHora/frontend](https://github.com/JardiNaHora/frontend).

## Licença

O frontend do Sistema de Monitoramento da Jardineira é licenciado sob a licença [MIT](https://opensource.org/licenses/MIT).
