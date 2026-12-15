/**
 * Catálogo de produtos.
 *
 * - id: não mude de um produto existente (é o que fica salvo no carrinho do cliente).
 * - price: em reais, com ponto decimal (249.90).
 * - unit: como o preço é vendido ("o par", "unidade"...).
 * - categories: chaves de CATEGORIES abaixo. Um produto pode estar em mais de uma.
 * - features: selos extras mostrados no card ("canbus", "3 cores").
 * - imagens: img/produtos/<id>.webp (1000 px) e <id>-480.webp (miniatura).
 *
 * O encaixe (H1, H4, T10...) e a temperatura de cor (6.000K, 8.000K) são lidos
 * do nome automaticamente — veja enrich() em catalog-model.js.
 */

/** Ordem em que os filtros aparecem. */
export const CATEGORIES = Object.freeze([
  { key: 'farol', label: 'Faróis' },
  { key: 'bi-led', label: 'Projetores Bi-LED' },
  { key: 'lanterna', label: 'Lanternas e setas' },
  { key: 'interna', label: 'Luz interna' },
  { key: 'moto', label: 'Moto' },
  { key: 'acessorio', label: 'Acessórios' },
  { key: 'limpeza', label: 'Limpeza' },
]);

export const PRODUCTS = Object.freeze([
  { id: "prod-1", name: "LED de Teto 41mm — Modelo 1", price: 15.00, unit: "unidade", categories: ["interna"], features: [],
    description: "Lâmpada torpedo para luz de teto, plug-and-play, encaixe direto no soquete original." },
  { id: "prod-2", name: "LED de Teto 41mm — Modelo 2", price: 15.00, unit: "unidade", categories: ["interna"], features: [],
    description: "Variação com chip de maior potência, luz branca uniforme para o teto do carro." },
  { id: "prod-3", name: "Super LED H1", price: 150.00, unit: "o par", categories: ["farol"], features: [],
    description: "Conversão plug-and-play para farol de milha e principal, alta luminosidade." },
  { id: "prod-4", name: "Super LED H1 8.000K", price: 150.00, unit: "o par", categories: ["farol"], features: [],
    description: "Temperatura de cor 8.000K, tom branco-azulado, dissipador em alumínio." },
  { id: "prod-5", name: "Super LED H1 M8 PRO", price: 150.00, unit: "o par", categories: ["farol"], features: ["canbus"],
    description: "Linha PRO com decodificador embutido, sem erro de painel no carro." },
  { id: "prod-6", name: "Super LED H7 8.000K", price: 150.00, unit: "o par", categories: ["farol"], features: [],
    description: "Encaixe direto, corpo compacto, ideal para faróis de projetor." },
  { id: "prod-7", name: "Super LED H11 8.000K", price: 150.00, unit: "o par", categories: ["farol"], features: ["canbus"],
    description: "Com decodificador anti-erro, alto brilho e boa dissipação de calor." },
  { id: "prod-8", name: "LED Pingo T10 — Modelo 1", price: 10.00, unit: "unidade", categories: ["lanterna"], features: [],
    description: "Lâmpada T10 para lanterna e placa, encaixe padrão, luz branca." },
  { id: "prod-9", name: "LED Pingo T10 — Modelo 2", price: 10.00, unit: "unidade", categories: ["lanterna"], features: [],
    description: "Chip COB de maior área de iluminação, ótimo custo-benefício." },
  { id: "prod-10", name: "LED Pingo T10 Clássico", price: 10.00, unit: "unidade", categories: ["lanterna"], features: [],
    description: "5 chips 5050, branco puro, o queridinho pra lanterna e placa." },
  { id: "prod-11", name: "LED Pingo T10 Canbus", price: 15.00, unit: "unidade", categories: ["lanterna"], features: ["canbus"],
    description: "Placa canbus multi-chip, sem erro de painel em carros injetados." },
  { id: "prod-12", name: "Projetor LED H4", price: 249.90, unit: "o par", categories: ["farol"], features: [],
    description: "Módulo projetor compacto, corte de luz preciso, encaixe universal." },
  { id: "prod-13", name: "Projetor LED H4 Y7D", price: 349.90, unit: "o par", categories: ["farol"], features: [],
    description: "Versão Y7D com maior fluxo luminoso e dissipador reforçado." },
  { id: "prod-14", name: "Par Seta Sequencial de LED", price: 30.00, unit: "o par", categories: ["moto"], features: [],
    description: "Pisca sequencial para moto, efeito \"correndo\", encaixe universal." },
  { id: "prod-15", name: "Projetor Bi-LED Universal", price: 899.90, unit: "o par", categories: ["bi-led"], features: [],
    description: "Módulo duplo alto/baixo em lente de projetor, alto padrão de acabamento." },
  { id: "prod-16", name: "Projetor Bi-LED 3 Cores", price: 899.90, unit: "o par", categories: ["bi-led"], features: [],
    description: "Três tons em um só farol: branco, branco quente e amarelo neblina." },
  { id: "prod-17", name: "Sensor de Ré com Instalação", price: 150.00, unit: "kit + instalação", categories: ["acessorio"], features: [],
    description: "Kit com 4 sensores e display, alarme sonoro e visual de distância." },
  { id: "prod-18", name: "Super LED Meia Luz e Freio", price: 45.00, unit: "o par", categories: ["lanterna"], features: [],
    description: "Lâmpada dupla função, luz de posição e freio no mesmo soquete." },
  { id: "prod-19", name: "Super LED para Ré", price: 45.00, unit: "o par", categories: ["lanterna"], features: [],
    description: "Alto brilho branco, ideal para luz de ré mais visível à noite." },
  { id: "prod-20", name: "Super LED Seta", price: 45.00, unit: "o par", categories: ["lanterna"], features: [],
    description: "Tom âmbar intenso, resposta rápida, sem efeito hyperflash." },
  { id: "prod-21", name: "Flanela de Microfibra 30x30", price: 18.00, unit: "unidade", categories: ["limpeza"], features: [],
    description: "Flanela de microfibra dupla face, alta absorção, não risca a pintura." },
  { id: "prod-22", name: "Flanela de Microfibra 30x60", price: 22.00, unit: "unidade", categories: ["limpeza"], features: [],
    description: "Versão maior, ideal pra secar o carro inteiro sem trocar de pano." },
  { id: "prod-23", name: "Kit 3 Cheirinhos para Carro", price: 15.00, unit: "kit com 3", categories: ["acessorio"], features: [],
    description: "Três aromatizantes variados, fragrância de longa duração." },
  { id: "prod-24", name: "Super LED 9005 6.000K", price: 120.00, unit: "o par", categories: ["farol"], features: [],
    description: "Tom branco puro, encaixe direto, ótimo custo-benefício." },
  { id: "prod-25", name: "Super LED 9005 8.000K", price: 150.00, unit: "o par", categories: ["farol"], features: [],
    description: "Tom branco-azulado, maior luminosidade, dissipador em alumínio." },
  { id: "prod-26", name: "Super LED 9006 6.000K", price: 120.00, unit: "o par", categories: ["farol"], features: [],
    description: "Tom branco puro, encaixe direto, ótimo custo-benefício." },
  { id: "prod-27", name: "Super LED 9006 8.000K", price: 150.00, unit: "o par", categories: ["farol"], features: [],
    description: "Tom branco-azulado, maior luminosidade, dissipador em alumínio." },
  { id: "prod-28", name: "LED de Teto 36mm", price: 15.00, unit: "unidade", categories: ["interna"], features: [],
    description: "Lâmpada torpedo para luz de teto, plug-and-play, encaixe direto." },
  { id: "prod-29", name: "Super LED P7 Plus Modelo H4", price: 280.00, unit: "o par", categories: ["farol"], features: [],
    description: "Alta potência com dissipador reforçado, encaixe direto no soquete H4." },
  { id: "prod-30", name: "Bi-LED Projetor H4 a Laser", price: 220.00, unit: "a unidade", categories: ["bi-led", "moto"], features: [],
    description: "Projetor a laser ideal para moto 250cc, foco preciso e alto alcance." },
  { id: "prod-31", name: "Super LED D7 Modelo H4", price: 220.00, unit: "o par", categories: ["farol"], features: [],
    description: "Corpo compacto, boa dissipação de calor, encaixe direto H4." },
  { id: "prod-32", name: "Super LED K5C Modelo H4", price: 120.00, unit: "a unidade", categories: ["farol"], features: [],
    description: "Ótimo custo-benefício, luz branca intensa, instalação plug-and-play." },
  { id: "prod-33", name: "Super LED K5C Plus Modelo H4", price: 170.00, unit: "a unidade", categories: ["farol"], features: [],
    description: "Versão Plus com maior fluxo luminoso e dissipador aprimorado." },
  { id: "prod-34", name: "Super LED Modelo H1 M8 PRO", price: 150.00, unit: "o par", categories: ["farol"], features: ["canbus"],
    description: "Linha PRO com decodificador embutido, sem erro de painel." },
  { id: "prod-35", name: "Super LED Modelo H1 Simples", price: 120.00, unit: "o par", categories: ["farol"], features: [],
    description: "Conversão direta para farol H1, alta luminosidade e bom custo-benefício." },
  { id: "prod-36", name: "Super LED H7 3 Cores (Controle pelo Celular)", price: 300.00, unit: "o par", categories: ["farol"], features: ["3 cores"],
    description: "Troca de cor pelo app do celular: branco, branco quente e amarelo neblina." },
  { id: "prod-37", name: "Super LED Modelo H7 M8 PRO", price: 150.00, unit: "o par", categories: ["farol"], features: ["canbus"],
    description: "Linha PRO com decodificador embutido, sem erro de painel." },
  { id: "prod-38", name: "Super LED Modelo H27 60.000LM", price: 250.00, unit: "o par", categories: ["farol"], features: [],
    description: "Altíssima luminosidade (60.000LM), ideal para quem quer o máximo de clarão." },
]);
