# Onde pôr o painel e a API no ar

Nada foi contratado nem publicado. Preços vistos em 28/12/2026; confira antes de contratar.

O que o sistema precisa: a API (Java) ligada o dia todo, PostgreSQL com cópia, HTTPS e o painel **no mesmo endereço** da API. Com um endereço só, a sessão funciona em todos os navegadores e os cabeçalhos de segurança podem ser restritivos.

| Opção | Custo | A favor | Contra |
| --- | --- | --- | --- |
| **Servidor do IFCE** | Sem mensalidade | Os dados ficam na instituição | Depende da equipe de TI do campus |
| **Railway, plano Hobby** | [US$ 5 por mês, com US$ 5 de uso](https://docs.railway.com/reference/pricing/plans); o que passar é cobrado | API e banco juntos, pouca configuração | Custo varia com o uso; cartão internacional |
| **Render, pago** | [Tabela](https://render.com/pricing) | Parecido com o Railway | API e banco são cobrados à parte |
| Render, grátis | Zero | Bom para um teste curto | [Dorme após 15 minutos sem uso, e o banco expira em 30 dias](https://render.com/docs/free) |
| Oracle, grátis | Zero | Máquina inteira | [Pode ser retomada se ficar ociosa](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm); alguém cuida do servidor |

**Recomendação:** pedir primeiro um servidor ao IFCE. Se não houver, Railway. Os planos grátis não servem para o uso real: um apaga o banco, o outro pode desligar.

## Antes da primeira publicação

1. Copiar o banco (`banco/copiar.sh`, na API) e restaurar a cópia em um banco vazio.
2. Definir `FRONTEND_URL` com o endereço do painel e `DEVICE_KEY` com uma chave nova. Não definir `SIMULATE_POSITION`.
3. Autorizar o endereço novo no login do Google.
4. Compilar o painel com `REACT_APP_BACKEND_URL` vazio e repassar à API os caminhos listados em `local/nginx.conf`, com `X-Forwarded-For` e `X-Forwarded-Proto` do próprio proxy. Sem eles, cinco senhas erradas de um desconhecido bloqueiam a conta de outra pessoa. As senhas de `local/exemplos.sql` são públicas: não usar em produção.
5. Conferir no endereço real: entrar com senha e com o Google, sair, mapa, o limite de senhas a partir de duas redes, relatório e o envio do aparelho do ônibus.
