# Regras do JardiNaHora

Valem para quem mexe no projeto, pessoa ou agente. O painel fica aqui; a API, em `JardiNaHora/backend`. Leia também [docs/PENDENCIAS.md](docs/PENDENCIAS.md) e [docs/DECISOES.md](docs/DECISOES.md).

## Antes de tudo

1. Se duas regras discordarem, vale a mais restritiva. Mostre o conflito e pergunte.
2. Produção e banco de produção só mudam com aprovação. Antes, diga o que muda, por quê, o risco e como desfazer. A aprovação vale só para aquilo. "Aplicar" é no branch; "publicar" é no ar.
3. Ninguém perde dados. No banco, prefira só acrescentar. Faça cópia, escreva o desfazer junto e compare antes e depois.
4. Nenhuma função se perde: atalho, gesto, texto de ajuda e acessibilidade contam. Para tirar algo, pergunte.
5. Faça só o que foi pedido. Outro problema vai para as pendências.
6. Não invente regra de negócio, número nem depoimento. Todo número tem origem anotada.
7. Privacidade (LGPD): só dados fictícios em testes, protótipos, capturas e mensagens. Colete só o necessário. Avise antes do toque que envia o IP da pessoa a outro site.
8. Segredos nunca no código, no protótipo nem na conversa.
9. Commits pequenos, em português, em um branch de trabalho. Confirme que o envio não publica nada. Branch principal e PR, só quando pedirem.
10. Quem decide é o responsável pelo projeto; não é preciso aprovação da equipe. O trabalho teve mais autores: apresente-o assim.
11. Diga o que testou, o que falhou e o que não testou. Celular simulado não é celular de verdade.

## O que publica

| Envio | Efeito |
| --- | --- |
| `demonstracao`, no painel | Testa e publica a demonstração no GitHub Pages |
| Outro branch, no painel ou na API | Só testa |

Na Vercel, a publicação automática está desligada em `vercel.json`.

## Segurança

- A API garante a permissão; a tela só esconde. Teste o permitido e o proibido.
- Os cabeçalhos ficam em `vercel.json` e em `local/nginx.conf`: mude os dois. O painel só fala com o próprio endereço, então a API fica no mesmo endereço, e `FRONTEND_URL`, na API, é exatamente ele.
- Mudança no banco é uma migração nova em `src/main/resources/db/migration`, na API, com o desfazer em `banco/desfazer`. Migração já aplicada não se edita.

## Telas

- Cores, letra e medidas ficam em `src/estilo.css` e só mudam a pedido.
- WCAG 2.2 AA. Alvos de 44 px (mínimo 24), letra de 12 px ou mais, nada para os lados em 320 px, foco visível, nada só por cor.
- Tudo o que se registra na tela tem "Desfazer". O que se digita fica como rascunho até enviar.
- Textos curtos, em voz ativa, sem jargão nem slogan.
- Metas no celular: LCP até 2,5 s, CLS até 0,1, INP até 200 ms.

## Testes

```bash
npm test
npm run test:navegador
```

`src/inventario.test.jsx` tem um teste para cada função. `testes/` abre o painel no navegador: os casos de uso (UC01 a UC22) e cada tela em nove tamanhos e dois temas. Defeito corrigido ganha um teste que falhava antes. Não apague, pule nem afrouxe teste. Rode tudo antes de publicar.

Para revisar uma mudança, use o agente [revisor](.claude/agents/revisor.md).
