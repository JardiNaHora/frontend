# Pendências

## Andamento

O `development` do painel (`3127b05`) e o da API (`8513ec0`) têm tudo o que está pronto.

**Publicado em 28/12/2026, com aprovação:** a demonstração, no commit `3127b05` do painel. A API foi para o branch `demonstracao`, no commit `8674d38`, e não está no ar.

Para voltar atrás: reverter, no branch `demonstracao`, as mudanças feitas depois de `bce3aed` (painel) ou de `4c2b64c` (API). No painel, o envio gera a demonstração de novo.

| Etapa | Situação |
| --- | --- |
| 1. Regras e registro | Pronta |
| 2. Endereço no GitHub e dados da equipe | Depende do responsável, abaixo |
| 3. API: banco, veículos, viagens, posição, acessos, avisos | Pronta |
| 4. Rastreio: sem sinal, ruas, onde eu estou, vários ônibus | Pronta |
| 5. Rascunho, "Desfazer" e edição simultânea | Pronta |
| 6. Viagens feitas, veículos e acessos | Pronta |
| 7. Cabeçalhos, velocidade e acessibilidade | Pronta |
| 8. Hospedagem | [Comparada](HOSPEDAGEM.md); falta escolher |

Duas revisões em 28/12/2026, por um agente que só lê: oito defeitos na primeira e cinco na segunda, todos corrigidos.

As três primeiras linhas valem para a versão publicada. As outras são de antes das melhorias da crítica.

| Conferência de 28/12/2026 | Resultado |
| --- | --- |
| Painel, `npm test` | 181 passaram |
| Painel, `npm run test:navegador` | 81 passaram |
| API, `mvn test` | 90 passaram |
| API, `banco/testar.sh` | 6 passaram |
| Painel, API e PostgreSQL juntos, no computador de teste | 40 passaram |
| Velocidade em celular simulado, com rede e processador lentos | LCP 1,97 s, CLS 0,089 (no ar: 1,74 a 2,07 s e 0,152) |

## Crítica do painel

Das 12 sugestões, seis estão prontas e publicadas na demonstração: servidor fora, cancelamentos, letra ampliada, idade da posição, lugar do ônibus em texto e faixa da demonstração. A API entra no ar antes do painel: sem a leitura pública, quem não entrou vê o aviso de que os cancelamentos não foram conferidos.

Faltam seis:

- **Dependem de regras do responsável:** a faixa de horário ("Das 11:40 às 12:20") e os feriados.
- **No branch `claude/project-thread-koj9ab`, com o protótipo aprovado:** a viagem seguinte, o botão "Dia inteiro", a hora dos avisos e o desenho das ruas. Falta juntar e publicar.

Anotado, não corrigido: quando o servidor volta e a sessão acabou, o painel leva à entrada sem a pessoa tocar em nada. Na véspera de um dia todo cancelado, o cartão mostra a viagem seguinte, mas não diz que o dia foi cancelado.

Opiniões da revisão, não aplicadas: o botão "Ruas" poderia se chamar "Mapa completo", e o título da lista e as canceladas poderiam dizer "amanhã", como o cartão.

## Depende do responsável

- Trocar o endereço em **About > Website**, no repositório do painel, por <https://jardinahora.github.io/frontend/>. O atual abre um site que não é do projeto.
- Dados pessoais da equipe no histórico do Git. Apagar do histórico reescreve o repositório: quem tiver uma cópia precisa baixar de novo.
- Escolher a hospedagem.

## Falta testar

- Celular de verdade, leitor de tela e tempo de resposta ao toque (INP).
- Entrada com o Google e avisos no celular, que precisam de chaves reais.
- O aparelho do ônibus (ESP32) enviando a posição na rua. Ele precisa mandar a hora em UTC.

## API: anotado, não corrigido

- Sair aceita um link simples (`GET /logout`): outro site pode encerrar a sessão de alguém.
- Pedir outra confirmação de e-mail não tem limite de envios. O link do e-mail leva a `/confirm-email`, tela que o painel novo não tem: hoje, a conta nova é pelo Google.
- Excluir uma pessoa que tem avisos ou aparelhos registrados falha.
- A contagem de senhas erradas recomeça se a API reiniciar.
- A pessoa de `ADMIN_EMAIL` volta a ter acesso de Administração sempre que entra.
- Spring Boot 3.1.5 é antigo. O Flyway avisa que o PostgreSQL 16 é mais novo do que ele conhece; os testes passam.
