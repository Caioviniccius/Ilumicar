# IlumiCar Centro Automotivo

Site de uma loja de LEDs para carro e moto que também faz clareamento de faróis e lavagem.
HTML, CSS e JavaScript puro (módulos ES), sem build e sem dependências.

## Como rodar

Os scripts são módulos ES, então o site precisa ser aberto por um servidor,
não com duplo clique no arquivo:

- VS Code: extensão **Live Server** → "Open with Live Server"
- ou no terminal, nesta pasta: `python3 -m http.server` e abra http://localhost:8000

Em hospedagem (GitHub Pages, Vercel, Netlify) funciona sem nenhuma configuração.

## Onde mudar cada coisa

| O quê | Arquivo |
| --- | --- |
| Telefone, WhatsApp, e-mail, endereço | `js/config.js` (e os textos fixos do `index.html`) |
| Produtos, preços, categorias | `js/data/products.js` |
| Serviços que podem ser agendados e preços | `js/data/services.js` |
| Itens da lavagem simples e completa | tabela em `index.html` (`#lavagem`) |
| Cores, fontes, espaçamentos | variáveis no topo de `css/style.css` |

Foto de produto novo: `img/produtos/<id>.webp` (1000×1000) e `<id>-480.webp` (480×480).
Não mude o `id` de um produto existente: é ele que fica salvo no carrinho dos clientes.

## Estrutura

```
index.html
css/style.css
img/                    hero, logo, antes/depois e fotos dos produtos
js/
  main.js               inicia cada parte de forma isolada
  config.js             dados da loja
  data/                 catálogo e serviços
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
