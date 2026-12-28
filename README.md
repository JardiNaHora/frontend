# JardiNaHora: painel

Mostra onde está a Jardineira, o ônibus entre o IFCE Maracanaú e a estação de metrô Virgílio Távora. React, Redux, Leaflet e Vite.

Demonstração com dados fictícios: <https://jardinahora.github.io/frontend/>.

## Rodar

Copie `.env-template` para `.env` e preencha `REACT_APP_BACKEND_URL` com o endereço da API, sem barra no fim.

```bash
npm ci
npm run dev
npm test
```

## Versão completa no computador

Liga o painel, a API e o banco, sem custo e sem conta em nenhum serviço. Precisa do [Docker](https://docs.docker.com/get-started/get-docker/) aberto. Nesta pasta, rode:

```bash
docker compose up -d
```

A primeira vez baixa e monta tudo, e demora alguns minutos. Quando o comando terminar, abra <http://localhost:3000>. A senha das duas contas é `jardineira`.

| Conta | Pode |
| --- | --- |
| `admin@exemplo.test` | Tudo, como registrar ocorrências |
| `passageiro@exemplo.test` | Consultar |

As contas e as viagens são inventadas, e a posição é simulada. Só este computador abre o endereço. A entrada com o Google não funciona aqui.

```bash
docker compose down             # desliga e guarda os dados
docker compose down -v          # desliga e apaga os dados
docker compose up -d --build    # monta de novo, com a API mais recente
```

## Telas

| Tela | Quem usa | Origem dos dados |
| --- | --- | --- |
| Rastreio (`/home`; sem login em `/demonstracao`) | Todos | API, `GET /position` |
| Horários | Todos | Site do campus, copiado em `src/services/horarios.js`. Ao conferir de novo, mude também a data em `src/components/Fonte.jsx` |
| Avisos | Todos | API, `/api/notifications`. "Marcar como lido" só é enviado quando a pessoa segue em frente, para dar tempo de desfazer |
| Histórico de viagens | Todos | API, `/travel/byDateRange` |
| Relatório, com PDF | Administração | API, `/travel/byDateRange` |
| Ocorrência | Administração | API, `/special-occurrence`. Muda os horários que todos veem depois de entrar. Precisa da API com essa rota |
| Veículo e Cadastros | Administração | API |

A tela esconde o que a pessoa não pode usar, mas quem garante a permissão é a API.

## Organização

- `src/pages`: uma tela por arquivo. `src/components/Moldura.jsx`: menu, sessão e foco ao trocar de tela.
- `src/components/Folha.jsx`: painel com as viagens do dia. No celular, sobe sobre o mapa; no computador, fica ao lado.
- `src/estilo.css`: todas as cores e medidas, nos temas claro e escuro.
- `src/services/ficticio.js`: respostas da demonstração.
- `src/inventario.test.jsx`: um teste para cada função das telas. Os testes sempre começam em uma terça-feira, por `src/setupTests.js`.

## Demonstração sem servidor

`sh scripts/demonstracao.sh` gera o painel inteiro com dados fictícios: sem login, API, banco ou cookies. O fundo do mapa vem do OpenStreetMap, que recebe o IP de quem abre. O fluxo `demonstracao.yml` testa, compila e grava o resultado no branch `gh-pages` a cada envio ao branch `demonstracao`.

No Rastreio, fora do horário das viagens, a demonstração oferece "Ver em funcionamento": as telas passam a usar terça-feira, 11:50, e uma faixa avisa. Isso só existe na demonstração (`src/services/relogio.js`).

## Licença

[MIT](https://opensource.org/licenses/MIT)
