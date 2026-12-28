# Pendências

## Andamento

Branch de trabalho `claude/peaceful-johnson-4d5tru`, no painel e na API.

**Publicado em 28/12/2026, com aprovação:** a demonstração, no commit `bce3aed` do painel. A API foi para o branch `demonstracao`, no commit `4c2b64c`, e não está no ar.

Para voltar atrás: reverter, no branch `demonstracao`, as mudanças feitas depois de `fa32566` (painel) ou de `38c25af` (API). No painel, o envio gera a demonstração de novo.

| Etapa | Situação |
| --- | --- |
| 1. Regras e registro | Pronta |
| 2. Endereço no GitHub e dados da equipe | Depende do responsável, abaixo |
| 3. API: banco, veículos, viagens, posição, acessos, avisos | Pronta no branch |
| 4. Rastreio: sem sinal, ruas, onde eu estou, vários ônibus | Pronta no branch |
| 5. Rascunho, "Desfazer" e edição simultânea | Pronta no branch |
| 6. Viagens feitas, veículos e acessos | Pronta no branch |
| 7. Cabeçalhos, velocidade e acessibilidade | Pronta no branch |
| 8. Hospedagem | [Comparada](HOSPEDAGEM.md); falta escolher |

Revisão feita em 28/12/2026 por um agente que só lê: oito defeitos, todos corrigidos, com testes no painel e na API.

| Conferência de 28/12/2026 | Resultado |
| --- | --- |
| Painel, `npm test` | 160 passaram |
| Painel, `npm run test:navegador` | 70 passaram |
| API, `mvn test` | 88 passaram, em dois fusos |
| API, `banco/testar.sh` | 6 passaram |
| Painel, API e PostgreSQL juntos, no computador de teste | 40 passaram |
| Velocidade em celular simulado, com rede e processador lentos | LCP 1,97 s, CLS 0,089 (no ar: 1,74 a 2,07 s e 0,152) |

## Crítica do painel

Das 12 sugestões, seis estão no branch `claude/project-thread-koj9ab`, no painel e na API: servidor fora, cancelamentos, letra ampliada, idade da posição, lugar do ônibus em texto e faixa da demonstração. A API entra no ar antes do painel: sem a leitura pública, quem não entrou vê o aviso de que os cancelamentos não foram conferidos.

Faltam seis: a faixa de horário ("Das 11:40 às 12:20"), feriados, a viagem seguinte, o botão "Dia inteiro", a hora dos avisos e o desenho das ruas.

Anotado, não corrigido: quando o servidor volta e a sessão acabou, o painel leva à entrada sem a pessoa tocar em nada. Na véspera de um dia todo cancelado, o cartão mostra a viagem seguinte, mas não diz que o dia foi cancelado.

## Depende do responsável

- Juntar ao `development` os PRs [da API](https://github.com/JardiNaHora/backend/pull/158) e [do painel](https://github.com/JardiNaHora/frontend/pull/47), nessa ordem.
- Trocar o endereço em **About > Website**, no repositório do painel, por <https://jardinahora.github.io/frontend/>. O atual abre um site que não é do projeto.
- Dados pessoais da equipe em três arquivos do branch `development` e no histórico do Git. A versão nova não os tem. Apagar do histórico reescreve o repositório: quem tiver uma cópia precisa baixar de novo.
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
