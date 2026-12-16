-- Dados iniciais: o catálogo e os textos que o site já tinha.

insert into public.categories (key, label, sort) values
  ('farol', 'Faróis', 0),
  ('bi-led', 'Projetores Bi-LED', 10),
  ('lanterna', 'Lanternas e setas', 20),
  ('interna', 'Luz interna', 30),
  ('moto', 'Moto', 40),
  ('acessorio', 'Acessórios', 50),
  ('limpeza', 'Limpeza', 60);

insert into public.products (id, name, description, price, unit, categories, features, image, thumb, sort, created_at) values
  ('prod-1', 'LED de Teto 41mm — Modelo 1', 'Lâmpada torpedo para luz de teto, plug-and-play, encaixe direto no soquete original.', 15.00, 'unidade', array['interna']::text[], array[]::text[], 'img/produtos/prod-1.webp', 'img/produtos/prod-1-480.webp', 0, '2025-01-01'),
  ('prod-2', 'LED de Teto 41mm — Modelo 2', 'Variação com chip de maior potência, luz branca uniforme para o teto do carro.', 15.00, 'unidade', array['interna']::text[], array[]::text[], 'img/produtos/prod-2.webp', 'img/produtos/prod-2-480.webp', 10, '2025-01-01'),
  ('prod-3', 'Super LED H1', 'Conversão plug-and-play para farol de milha e principal, alta luminosidade.', 150.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-3.webp', 'img/produtos/prod-3-480.webp', 20, '2025-01-01'),
  ('prod-4', 'Super LED H1 8.000K', 'Temperatura de cor 8.000K, tom branco-azulado, dissipador em alumínio.', 150.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-4.webp', 'img/produtos/prod-4-480.webp', 30, '2025-01-01'),
  ('prod-5', 'Super LED H1 M8 PRO', 'Linha PRO com decodificador embutido, sem erro de painel no carro.', 150.00, 'o par', array['farol']::text[], array['canbus']::text[], 'img/produtos/prod-5.webp', 'img/produtos/prod-5-480.webp', 40, '2025-01-01'),
  ('prod-6', 'Super LED H7 8.000K', 'Encaixe direto, corpo compacto, ideal para faróis de projetor.', 150.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-6.webp', 'img/produtos/prod-6-480.webp', 50, '2025-01-01'),
  ('prod-7', 'Super LED H11 8.000K', 'Com decodificador anti-erro, alto brilho e boa dissipação de calor.', 150.00, 'o par', array['farol']::text[], array['canbus']::text[], 'img/produtos/prod-7.webp', 'img/produtos/prod-7-480.webp', 60, '2025-01-01'),
  ('prod-8', 'LED Pingo T10 — Modelo 1', 'Lâmpada T10 para lanterna e placa, encaixe padrão, luz branca.', 10.00, 'unidade', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-8.webp', 'img/produtos/prod-8-480.webp', 70, '2025-01-01'),
  ('prod-9', 'LED Pingo T10 — Modelo 2', 'Chip COB de maior área de iluminação, ótimo custo-benefício.', 10.00, 'unidade', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-9.webp', 'img/produtos/prod-9-480.webp', 80, '2025-01-01'),
  ('prod-10', 'LED Pingo T10 Clássico', '5 chips 5050, branco puro, o queridinho pra lanterna e placa.', 10.00, 'unidade', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-10.webp', 'img/produtos/prod-10-480.webp', 90, '2025-01-01'),
  ('prod-11', 'LED Pingo T10 Canbus', 'Placa canbus multi-chip, sem erro de painel em carros injetados.', 15.00, 'unidade', array['lanterna']::text[], array['canbus']::text[], 'img/produtos/prod-11.webp', 'img/produtos/prod-11-480.webp', 100, '2025-01-01'),
  ('prod-12', 'Projetor LED H4', 'Módulo projetor compacto, corte de luz preciso, encaixe universal.', 249.90, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-12.webp', 'img/produtos/prod-12-480.webp', 110, '2025-01-01'),
  ('prod-13', 'Projetor LED H4 Y7D', 'Versão Y7D com maior fluxo luminoso e dissipador reforçado.', 349.90, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-13.webp', 'img/produtos/prod-13-480.webp', 120, '2025-01-01'),
  ('prod-14', 'Par Seta Sequencial de LED', 'Pisca sequencial para moto, efeito "correndo", encaixe universal.', 30.00, 'o par', array['moto']::text[], array[]::text[], 'img/produtos/prod-14.webp', 'img/produtos/prod-14-480.webp', 130, '2025-01-01'),
  ('prod-15', 'Projetor Bi-LED Universal', 'Módulo duplo alto/baixo em lente de projetor, alto padrão de acabamento.', 899.90, 'o par', array['bi-led']::text[], array[]::text[], 'img/produtos/prod-15.webp', 'img/produtos/prod-15-480.webp', 140, '2025-01-01'),
  ('prod-16', 'Projetor Bi-LED 3 Cores', 'Três tons em um só farol: branco, branco quente e amarelo neblina.', 899.90, 'o par', array['bi-led']::text[], array[]::text[], 'img/produtos/prod-16.webp', 'img/produtos/prod-16-480.webp', 150, '2025-01-01'),
  ('prod-17', 'Sensor de Ré com Instalação', 'Kit com 4 sensores e display, alarme sonoro e visual de distância.', 150.00, 'kit + instalação', array['acessorio']::text[], array[]::text[], 'img/produtos/prod-17.webp', 'img/produtos/prod-17-480.webp', 160, '2025-01-01'),
  ('prod-18', 'Super LED Meia Luz e Freio', 'Lâmpada dupla função, luz de posição e freio no mesmo soquete.', 45.00, 'o par', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-18.webp', 'img/produtos/prod-18-480.webp', 170, '2025-01-01'),
  ('prod-19', 'Super LED para Ré', 'Alto brilho branco, ideal para luz de ré mais visível à noite.', 45.00, 'o par', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-19.webp', 'img/produtos/prod-19-480.webp', 180, '2025-01-01'),
  ('prod-20', 'Super LED Seta', 'Tom âmbar intenso, resposta rápida, sem efeito hyperflash.', 45.00, 'o par', array['lanterna']::text[], array[]::text[], 'img/produtos/prod-20.webp', 'img/produtos/prod-20-480.webp', 190, '2025-01-01'),
  ('prod-21', 'Flanela de Microfibra 30x30', 'Flanela de microfibra dupla face, alta absorção, não risca a pintura.', 18.00, 'unidade', array['limpeza']::text[], array[]::text[], 'img/produtos/prod-21.webp', 'img/produtos/prod-21-480.webp', 200, '2025-01-01'),
  ('prod-22', 'Flanela de Microfibra 30x60', 'Versão maior, ideal pra secar o carro inteiro sem trocar de pano.', 22.00, 'unidade', array['limpeza']::text[], array[]::text[], 'img/produtos/prod-22.webp', 'img/produtos/prod-22-480.webp', 210, '2025-01-01'),
  ('prod-23', 'Kit 3 Cheirinhos para Carro', 'Três aromatizantes variados, fragrância de longa duração.', 15.00, 'kit com 3', array['acessorio']::text[], array[]::text[], 'img/produtos/prod-23.webp', 'img/produtos/prod-23-480.webp', 220, '2025-01-01'),
  ('prod-24', 'Super LED 9005 6.000K', 'Tom branco puro, encaixe direto, ótimo custo-benefício.', 120.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-24.webp', 'img/produtos/prod-24-480.webp', 230, '2025-01-01'),
  ('prod-25', 'Super LED 9005 8.000K', 'Tom branco-azulado, maior luminosidade, dissipador em alumínio.', 150.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-25.webp', 'img/produtos/prod-25-480.webp', 240, '2025-01-01'),
  ('prod-26', 'Super LED 9006 6.000K', 'Tom branco puro, encaixe direto, ótimo custo-benefício.', 120.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-26.webp', 'img/produtos/prod-26-480.webp', 250, '2025-01-01'),
  ('prod-27', 'Super LED 9006 8.000K', 'Tom branco-azulado, maior luminosidade, dissipador em alumínio.', 150.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-27.webp', 'img/produtos/prod-27-480.webp', 260, '2025-01-01'),
  ('prod-28', 'LED de Teto 36mm', 'Lâmpada torpedo para luz de teto, plug-and-play, encaixe direto.', 15.00, 'unidade', array['interna']::text[], array[]::text[], 'img/produtos/prod-28.webp', 'img/produtos/prod-28-480.webp', 270, '2025-01-01'),
  ('prod-29', 'Super LED P7 Plus Modelo H4', 'Alta potência com dissipador reforçado, encaixe direto no soquete H4.', 280.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-29.webp', 'img/produtos/prod-29-480.webp', 280, '2025-01-01'),
  ('prod-30', 'Bi-LED Projetor H4 a Laser', 'Projetor a laser ideal para moto 250cc, foco preciso e alto alcance.', 220.00, 'a unidade', array['bi-led', 'moto']::text[], array[]::text[], 'img/produtos/prod-30.webp', 'img/produtos/prod-30-480.webp', 290, '2025-01-01'),
  ('prod-31', 'Super LED D7 Modelo H4', 'Corpo compacto, boa dissipação de calor, encaixe direto H4.', 220.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-31.webp', 'img/produtos/prod-31-480.webp', 300, '2025-01-01'),
  ('prod-32', 'Super LED K5C Modelo H4', 'Ótimo custo-benefício, luz branca intensa, instalação plug-and-play.', 120.00, 'a unidade', array['farol']::text[], array[]::text[], 'img/produtos/prod-32.webp', 'img/produtos/prod-32-480.webp', 310, '2025-01-01'),
  ('prod-33', 'Super LED K5C Plus Modelo H4', 'Versão Plus com maior fluxo luminoso e dissipador aprimorado.', 170.00, 'a unidade', array['farol']::text[], array[]::text[], 'img/produtos/prod-33.webp', 'img/produtos/prod-33-480.webp', 320, '2025-01-01'),
  ('prod-34', 'Super LED Modelo H1 M8 PRO', 'Linha PRO com decodificador embutido, sem erro de painel.', 150.00, 'o par', array['farol']::text[], array['canbus']::text[], 'img/produtos/prod-34.webp', 'img/produtos/prod-34-480.webp', 330, '2025-01-01'),
  ('prod-35', 'Super LED Modelo H1 Simples', 'Conversão direta para farol H1, alta luminosidade e bom custo-benefício.', 120.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-35.webp', 'img/produtos/prod-35-480.webp', 340, '2025-01-01'),
  ('prod-36', 'Super LED H7 3 Cores (Controle pelo Celular)', 'Troca de cor pelo app do celular: branco, branco quente e amarelo neblina.', 300.00, 'o par', array['farol']::text[], array['3 cores']::text[], 'img/produtos/prod-36.webp', 'img/produtos/prod-36-480.webp', 350, '2025-01-01'),
  ('prod-37', 'Super LED Modelo H7 M8 PRO', 'Linha PRO com decodificador embutido, sem erro de painel.', 150.00, 'o par', array['farol']::text[], array['canbus']::text[], 'img/produtos/prod-37.webp', 'img/produtos/prod-37-480.webp', 360, '2025-01-01'),
  ('prod-38', 'Super LED Modelo H27 60.000LM', 'Altíssima luminosidade (60.000LM), ideal para quem quer o máximo de clarão.', 250.00, 'o par', array['farol']::text[], array[]::text[], 'img/produtos/prod-38.webp', 'img/produtos/prod-38-480.webp', 370, '2025-01-01');

insert into public.services (id, name, price, unit, sort) values
  ('clareamento', 'Clareamento de faróis', 150.00, 'o par', 10),
  ('lavagem-convencional', 'Lavagem Convencional', null, null, 20),
  ('lavagem-premium', 'Lavagem Premium', null, null, 30);

insert into public.settings (id, whatsapp, phone_display, email, address, hours, headlight_before, headlight_after, wash_before, wash_after, wash_items) values
  (1, '557488460249', '(74) 8846-0249', 'ilumicarcentroautomotivo@gmail.com',
   'Rua das Margaridas, 105, Bosque das Mangueiras, Campo Formoso, BA', '',
   'img/farol-antes.webp', 'img/farol-depois.webp', 'img/lavagem-antes.webp', 'img/lavagem-depois.webp',
   '[{"label":"Lavagem externa com shampoo automotivo","conv":true,"prem":true},{"label":"Rodas e pneus","conv":true,"prem":true},{"label":"Secagem com microfibra","conv":true,"prem":true},{"label":"Aspiração de bancos, tapetes e porta-malas","conv":false,"prem":true},{"label":"Limpeza do painel e das partes plásticas","conv":false,"prem":true},{"label":"Vidros por dentro","conv":false,"prem":true},{"label":"Pretinho nos pneus","conv":false,"prem":true}]'::jsonb);

insert into public.heartbeat (id, beat_at, beats, source) values (1, now(), 0, 'setup');

insert into public.admin_emails (email) values ('ilumicarcentroautomotivo@gmail.com');
