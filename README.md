# Loja de Cosméticos — Guia de instalação

Loja online local com pagamento por **Pix e cartão (Mercado Pago)**, **entrega pela 99Entrega** (ou outro app de entrega) e **painel administrativo** com pedidos em tempo real, estoque e relatórios.

```
loja-cosmeticos/
├── supabase/
│   ├── migrations/…_schema.sql   ← banco de dados, segurança, relatórios
│   ├── seed.sql                  ← categorias, bairros e produtos de exemplo
│   ├── config.toml
│   └── functions/
│       ├── criar-pedido/         ← cria o pedido e a cobrança (Pix ou cartão)
│       └── webhook-mercadopago/  ← recebe a confirmação de pagamento
└── web/                          ← site (loja + painel /admin)
```

## Como tudo funciona

1. O cliente monta a sacola, escolhe o bairro (o frete aparece na hora) e paga com Pix ou cartão.
2. A função `criar-pedido` busca os **preços reais no banco**, soma o frete e cria a cobrança no Mercado Pago. O navegador nunca define o preço.
3. Quando o cliente paga, o Mercado Pago avisa a função `webhook-mercadopago`. Ela confere a assinatura secreta, consulta o pagamento na API do MP, confere o valor e então marca o pedido como **pago** e **baixa o estoque**.
4. O painel toca um alerta. Você separa os produtos, chama a 99Entrega no app, cola o link de acompanhamento e clica em **Saiu para entrega**. O WhatsApp abre com a mensagem pronta para o cliente.
5. Ao marcar **Entregue**, a venda entra nos relatórios, com o lucro calculado (custo dos produtos, corrida e taxa do MP já descontados).

O cliente acompanha tudo pela página do pedido (link com código secreto, sem precisar criar conta).

---

## Passo 1 — Supabase (banco e backend)

1. Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo. Escolha a região **South America (São Paulo)**.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de `supabase/migrations/20261208000001_schema.sql` e clique em **Run**.
3. Faça o mesmo com `supabase/seed.sql` (dados de exemplo). Depois troque os bairros e preços pelo painel.
4. Em **Project Settings → API**, anote a **Project URL** e a **anon public key**.

### Virar admin

1. Vá em **Authentication → Users → Add user → Create new user**. Use seu e-mail e uma senha forte e marque **Auto Confirm User**.
2. No SQL Editor, rode (trocando o e-mail):

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'seu-email@exemplo.com';
```

3. Em **Authentication → Sign In / Providers**, desative **Allow new users to sign up**. Assim ninguém cria conta sozinho.

## Passo 2 — Mercado Pago

1. Na sua conta Mercado Pago, cadastre uma **chave Pix** (sem ela o Pix não funciona).
2. Acesse **Suas integrações** ([mercadopago.com.br/developers](https://www.mercadopago.com.br/developers)) e crie uma aplicação.
3. Copie o **Access Token de teste** para começar. Depois de testar, troque pelo de **produção**.
4. Em **Webhooks**, configure:
   - URL: `https://SEU-PROJETO.supabase.co/functions/v1/webhook-mercadopago`
   - Evento: **Pagamentos**
   - Salve e copie a **assinatura secreta**.

## Passo 3 — Publicar as funções de pagamento

Precisa do [Node.js 20+](https://nodejs.org) instalado. No terminal, dentro da pasta `loja-cosmeticos`:

```bash
npx supabase login
npx supabase link --project-ref SEU-PROJECT-REF      # o código do projeto que aparece na URL do painel

npx supabase secrets set MP_ACCESS_TOKEN="seu-access-token"
npx supabase secrets set MP_WEBHOOK_SECRET="sua-assinatura-secreta"
npx supabase secrets set SITE_URL="https://seu-site.vercel.app"   # endereço final do site

npx supabase functions deploy criar-pedido
npx supabase functions deploy webhook-mercadopago --no-verify-jwt
```

> O `--no-verify-jwt` é necessário no webhook porque quem chama é o Mercado Pago. A proteção é a assinatura secreta, que a função confere em todo aviso.

## Passo 4 — Rodar e publicar o site

```bash
cd web
cp .env.example .env        # e preencha com a Project URL e a anon key
npm install
npm run dev                 # abre em http://localhost:5173
```

**Publicar na Vercel (grátis para começar):**
1. Suba a pasta do projeto para um repositório no GitHub.
2. Na [Vercel](https://vercel.com), clique em **Add New → Project** e escolha o repositório.
3. Em **Root Directory**, coloque `web`.
4. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
5. Clique em **Deploy**. Depois, atualize o segredo `SITE_URL` (Passo 3) com o endereço gerado.

O painel fica em `https://seu-site/admin`.

## Passo 5 — Testar antes de vender

Com as credenciais **de teste** do Mercado Pago:

- [ ] Cadastre um produto com foto pelo painel.
- [ ] Faça um pedido com cartão usando os cartões de teste do Mercado Pago (veja a documentação "Cartões de teste" no site de desenvolvedores do MP).
- [ ] Confira se o pedido aparece no painel como **Novo**, com alerta sonoro, e se o estoque baixou.
- [ ] Gere um Pix e veja se o QR Code aparece. A aprovação de Pix em ambiente de teste segue as regras do MP; o teste definitivo é um Pix real de valor baixo em produção.
- [ ] Passe o pedido por todas as etapas e confira o relatório.
- [ ] Cancele um pedido e veja se o estoque voltou.

Se algo falhar, veja os logs em **Supabase → Edge Functions → (função) → Logs**.

Só então troque o `MP_ACCESS_TOKEN` pelo de **produção** e refaça o deploy das funções.

---

## Rotina do dia a dia (entrega pela 99)

1. Abra o painel e clique em **Ligar alerta sonoro** (o navegador exige um clique para liberar o som).
2. Chegou pedido → **Começar a separar**.
3. Clique em **Copiar endereço para a 99**, abra o app da 99, peça uma **99Entrega Moto** e cole o endereço.
4. Cole no painel o link de acompanhamento e quanto custou a corrida → **Saiu para entrega + avisar no WhatsApp**.
5. Quando o cliente receber → **Marcar como entregue**.

Preencher o custo real da corrida deixa o lucro do relatório exato. Se ficar em branco, o sistema considera que custou o mesmo que o frete cobrado.

**Reembolso:** cancelar no painel devolve o estoque, mas o dinheiro deve ser devolvido no painel do Mercado Pago.

## Segurança já incluída

- Preços e frete sempre calculados no servidor.
- Pedido só vira "pago" pelo webhook, com assinatura conferida, consulta à API do MP e checagem do valor.
- Webhook repetido não baixa estoque duas vezes.
- Clientes não conseguem ler pedidos de outras pessoas (RLS). Cada um vê só o seu, pelo link com código secreto.
- Nem o admin consegue alterar valores ou status de pagamento pelo navegador.
- O token do Mercado Pago e a chave `service_role` ficam só no servidor. **Nunca** coloque nenhum dos dois no `.env` do site.

## Próximos passos sugeridos

- **Variações** (tom de base, tamanho): hoje cada variação pode ser cadastrada como um produto separado.
- **Proteção anti-robô** no checkout (ex.: Cloudflare Turnstile), para evitar pedidos falsos em massa.
- **Política de privacidade e termos de troca** (LGPD e Código de Defesa do Consumidor). Converse com seu contador sobre nota fiscal.
- **Entrega automática por API** (Uber Direct ou 99, quando disponível para sua conta): a estrutura já guarda link de rastreio e custo da corrida, então basta uma função nova que chame a API.
- **Frete por distância** em vez de por bairro, usando uma API de mapas.
- **E-mail automático** de confirmação (ex.: Resend).
