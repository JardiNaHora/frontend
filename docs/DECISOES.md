# Decisões

Uma decisão por linha de título, com o motivo. Decisão tomada não se reabre sem fato novo.

## Dezembro de 2026

**A posição simulada só aparece onde foi pedida.** Sem sinal do ônibus, a API responde vazio (204), e o painel mostra "Sem sinal do ônibus" com os horários. A simulação exige `SIMULATE_POSITION=true` e aparece sempre como simulada. Antes, quem dependia do ônibus podia confiar em uma posição inventada.

**O mapa abre com um desenho simples das ruas, guardado no painel.** Foi traçado à mão sobre o OpenStreetMap, com crédito, e fica em `src/services/ruas.js`. Não marca o trajeto do ônibus, que ainda não foi informado. O mapa completo vem do OpenStreetMap, que recebe o IP da pessoa. O botão "Ruas" explica isso antes. A escolha fica guardada no aparelho e pode ser desfeita. Paradas e ônibus aparecem sempre.

**"Onde eu estou" não sai do aparelho.** O navegador informa o lugar só depois do toque, e nenhum pedido o envia. A mais de 3 km do trajeto, o painel diz a distância e não move o mapa.

**A lista de ônibus, com placa, é só para quem entrou.** A API já exigia login nessa rota.

**Apagar veículo ou viagem só esconde.** "Desfazer" traz de volta o mesmo registro, mesmo que ele seja antigo e não siga as regras de hoje.

**A API trabalha em UTC, seja qual for o fuso do servidor.** Sem isso, corrigir uma viagem deslocaria os horários.

**Se duas pessoas corrigem o mesmo registro, a segunda é avisada.** O que ela digitou fica, e salvar de novo é escolha dela. A API compara a versão (409). Um painel antigo, que não envia a versão, continua gravando como antes.

**Sempre sobra uma pessoa na Administração.** A API recusa retirar o último acesso (409). Quem perde um acesso sai na hora.

**Cinco senhas erradas bloqueiam por 15 minutos.** Contam juntos o e-mail e o endereço de rede, para que um desconhecido não bloqueie a conta de outra pessoa. Escolha técnica.

**Um aviso de proximidade a cada 15 minutos, no máximo.** Antes, repetia a cada posição recebida. Escolha técnica; muda em `NOTIFICATION_PROXIMITY_INTERVAL_MINUTES`, na API.

**Viagens vão até as 22:00.** O quadro do site do campus, visto em 27/12/2026, tem viagem das 21:45 às 22:00. A API recusava.

**O banco muda por migrações numeradas (Flyway).** Antes, a API alterava as tabelas sozinha ao iniciar, sem registro nem volta. A V1 aceita o banco que já existe.

**O rascunho fica no aparelho e é de quem digitou.** Some ao enviar, ao descartar, ao sair ou se outra pessoa entrar.

**Bibliotecas.** `react-router-dom` virou `react-router`, por falhas conhecidas na versão antiga. `@playwright/test` e `axe-core` entraram só para testes: não vão para quem usa o painel.

**Cancelamentos aparecem também para quem não entrou.** A API entrega sem login só o que muda nos horários, de hoje em diante (`GET /special-occurrence/public`). O motivo é texto livre, pode citar pessoas e continua só para quem entrou. As viagens extras vão junto: sem elas, a próxima viagem sairia errada.

**Com o servidor fora, Rastreio e Horários continuam abrindo.** Os horários ficam no próprio painel. A tela avisa que não conferiu cancelamentos nem viagens extras.

**A posição diz a própria idade.** Até 30 segundos, o limite da API, é "Ao vivo". Sem sinal, o ônibus sai do mapa e ficam a hora e o lugar da última posição. A idade usa a hora do servidor.

**"Perto" é até um terço da distância entre as paradas.** Muda em `src/services/posicao.js`. A API real não informa o sentido da viagem: sem ele, o painel diz só o lugar.

**"Em 1 h 10 min" conta até o início do horário no quadro.** Não é previsão de chegada do ônibus.

**"Dia inteiro" vai da primeira à última viagem do quadro, com as extras do período.** Hoje, das 07:00 às 22:00. Só aparece ao cancelar.
