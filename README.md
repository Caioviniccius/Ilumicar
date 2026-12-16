# IlumiCar Centro Automotivo

Site de uma loja de LEDs para carro e moto que também faz clareamento de faróis e lavagem.
HTML, CSS e JavaScript puro (módulos ES), sem build. Os dados da loja ficam no Supabase
(plano gratuito) e são editados pelo **painel em `/admin`**, pensado para o celular.

## Como rodar

Os scripts são módulos ES, então o site precisa ser aberto por um servidor,
não com duplo clique no arquivo:

- VS Code: extensão **Live Server** → "Open with Live Server"
- ou no terminal, nesta pasta: `python3 -m http.server` e abra http://localhost:8000

Hospedado na Vercel: cada push na `main` publica o site. A pasta `api/` vira uma função
(a "pessoa fantasma", abaixo) e o `vercel.json` agenda essa função uma vez por dia.

## Painel da loja (`/admin`)

O dono entra com e-mail e senha e muda tudo pelo celular, sem mexer em código:

- **Produtos**: criar, editar, duplicar, excluir, esconder do site, marcar esgotado ou destaque.
  A foto é escolhida da câmera ou da galeria, enquadrada com o dedo e enviada já reduzida (WebP).
- **Promoções**: desconto em % ou preço fixo, em um ou vários produtos de uma vez, com data para acabar.
  O site mostra o preço antigo riscado, a porcentagem e "até dd/mm"; quando a data passa, o preço volta sozinho.
- **Serviços**: preço do clareamento e das lavagens (vazio = "Sob consulta"), itens da tabela
  Convencional × Premium e as fotos de antes e depois.
- **Loja**: WhatsApp, e-mail, endereço, horário, aviso em destaque no topo do site, categorias,
  quem tem acesso ao painel e troca de senha.

Tudo o que é salvo aparece no site na próxima vez que a página é aberta.

### Contas de acesso

Só entra quem tem login no Supabase **e** está na lista de administradores (tabela `admin_emails`,
editável pelo próprio painel em Loja → Quem acessa o painel).

Criar um login (Supabase → Authentication → Users → **Add user** → Create new user):
informe o e-mail, uma senha provisória e marque **Auto Confirm User**. Depois, no SQL Editor,
peça a troca de senha no primeiro acesso:

```sql
update auth.users
   set raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || '{"must_change_password": true}'
 where email = 'email@da-pessoa.com';
```

Esqueceu a senha? O e-mail de recuperação do plano gratuito só chega para membros da equipe
do Supabase, então defina uma senha provisória pelo SQL Editor (a pessoa troca no próximo acesso):

```sql
update auth.users
   set encrypted_password = extensions.crypt('Provisoria-1234', extensions.gen_salt('bf')),
       raw_user_meta_data = coalesce(raw_user_meta_data, '{}') || '{"must_change_password": true}'
 where email = 'email@da-pessoa.com';
```

## Pessoa fantasma (o banco nunca pausa)

O plano gratuito do Supabase pausa o projeto depois de 7 dias sem uso. Para isso não acontecer,
a Vercel chama `api/keepalive.js` todo dia às 08h17 (horário de Brasília), e essa função grava um
registro na tabela `heartbeat`. O painel mostra no Início quando foi o último acesso automático
e avisa se ele parar.

Opcional: defina a variável `CRON_SECRET` na Vercel (Settings → Environment Variables)
para que só a própria Vercel consiga chamar a rota.

## Banco de dados (`supabase/`)

| Arquivo | O que faz |
| --- | --- |
| `01_schema.sql` | tabelas, regras de acesso (RLS), funções e o bucket de fotos `media` |
| `02_seed.sql` | categorias, os 38 produtos, serviços e dados da loja iniciais |

Num projeto novo: SQL Editor → cole e rode `01_schema.sql`, depois `02_seed.sql`.
Depois troque a URL e a chave pública em `js/config.js`.

Se o banco estiver fora do ar, o site continua funcionando: usa a última cópia salva no navegador
do visitante ou, na falta dela, o catálogo embutido em `js/data/`.

## Onde mudar cada coisa

| O quê | Onde |
| --- | --- |
| Produtos, preços, promoções, fotos, contato, aviso | painel `/admin` |
| Catálogo usado só se o banco cair | `js/data/products.js`, `js/data/services.js`, `js/data/defaults.js` |
| Endereço do banco (Supabase) | `js/config.js` |
| Cores, fontes, espaçamentos | variáveis no topo de `css/style.css` (site) e `admin/admin.css` (painel) |

Não mude o `id` de um produto existente: é ele que fica salvo no carrinho dos clientes.

## Estrutura

```
index.html
css/style.css
img/                    hero, logo, antes/depois e fotos dos produtos
api/keepalive.js        pessoa fantasma (chamada pelo cron da Vercel)
vercel.json             agenda do cron
supabase/               banco: estrutura e dados iniciais
admin/                  painel da loja
  index.html, admin.css
  vendor/supabase.js    cliente oficial do Supabase (v2.120.1, MIT)
  js/
    app.js              entrada, verificação de acesso e abas
    router.js           telas pelo # do endereço e aviso de "alterações não salvas"
    state.js            leitura e gravação no banco
    image.js            escolher, enquadrar e reduzir fotos
    views/              uma tela por arquivo
js/
  main.js               inicia cada parte de forma isolada
  config.js             endereço do banco e contato padrão
  data/                 carregamento dos dados (banco → cópia local → catálogo embutido)
  lib/                  utilitários (DOM, estado, linha do tempo, diálogos, WhatsApp)
  features/
    intro.js            animação de abertura (faróis acendem e revelam o carro)
    catalog-model.js    filtro, busca, ordenação (funções puras)
    catalog.js          tela do catálogo, com filtros na URL
    cart-store.js       estado do carrinho + localStorage + sincronia entre abas
    cart-ui.js          gaveta do carrinho e mensagem do pedido
    quickview.js        detalhes do produto
    booking.js          agendamento de serviços
    compare.js          comparador antes/depois
    header.js           menu, seção ativa, botão flutuante
    toast.js            avisos com "Desfazer"
    store-info.js       aplica contato, aviso, preços e fotos vindos do banco
```

## Comportamentos

- A intro roda ao abrir a página no topo. Dura uns 4 s e termina na hora com Esc ou ao rolar a página,
  e não roda quando a pessoa prefere menos movimento, chega por um link direto (ex.: `#produtos`)
  ou recarrega no meio da página. Sem JavaScript, a página aparece normalmente.
- Os filtros do catálogo ficam na URL (`?tipo=farol&encaixe=H4&busca=canbus&ordem=menor-preco`),
  então dá para mandar um link já filtrado.
- O carrinho fica salvo no navegador, sincroniza entre abas abertas e aproveita o carrinho do site antigo.
- Nome e veículo digitados ficam lembrados para o próximo pedido ou agendamento.
- Pedidos e agendamentos abrem o WhatsApp com a mensagem pronta. Não há pagamento no site.
