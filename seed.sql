-- Dados de exemplo (opcional). Rode depois do arquivo de estrutura.
-- Edite os bairros e valores de frete para a sua cidade antes de abrir a loja.

insert into public.categorias (nome, ordem) values
  ('Maquiagem', 1), ('Skincare', 2), ('Cabelos', 3), ('Perfumaria', 4), ('Corpo & Banho', 5)
on conflict (nome) do nothing;

insert into public.zonas_entrega (bairro, valor, prazo) values
  ('Centro', 8.00, '20 a 40 min'),
  ('Bairro Exemplo 1', 10.00, '30 a 50 min'),
  ('Bairro Exemplo 2', 12.00, '40 a 60 min'),
  ('Bairro Exemplo 3', 15.00, '45 a 70 min')
on conflict (bairro) do nothing;

insert into public.produtos (nome, descricao, marca, categoria_id, preco, preco_promocional, custo, estoque, destaque)
select v.nome, v.descricao, v.marca, c.id, v.preco, v.promo, v.custo, v.estoque, v.destaque
from (values
  ('Batom Matte Rosé', 'Longa duração, acabamento aveludado. 3,5 g.', 'Marca Exemplo', 'Maquiagem', 39.90, null::numeric, 18.00, 25, true),
  ('Base Líquida FPS 15', 'Cobertura média, tom 02. 30 ml.', 'Marca Exemplo', 'Maquiagem', 69.90, 59.90, 32.00, 12, true),
  ('Sérum Vitamina C 10%', 'Uniformiza o tom e ilumina. 30 ml.', 'Marca Exemplo', 'Skincare', 89.90, null, 40.00, 8, true),
  ('Protetor Solar Facial FPS 50', 'Toque seco, sem cor. 50 g.', 'Marca Exemplo', 'Skincare', 74.90, null, 35.00, 15, false),
  ('Máscara Capilar Nutritiva', 'Para cabelos secos. 300 g.', 'Marca Exemplo', 'Cabelos', 49.90, 44.90, 22.00, 20, false),
  ('Body Splash Flor de Laranjeira', 'Fragrância leve e refrescante. 200 ml.', 'Marca Exemplo', 'Perfumaria', 54.90, null, 24.00, 2, false),
  ('Hidratante Corporal Karité', 'Hidratação 24h. 400 ml.', 'Marca Exemplo', 'Corpo & Banho', 42.90, null, 19.00, 30, false)
) as v(nome, descricao, marca, categoria, preco, promo, custo, estoque, destaque)
join public.categorias c on c.nome = v.categoria
where not exists (select 1 from public.produtos p where p.nome = v.nome);

-- Para virar admin: crie seu usuário em Authentication > Users e rode:
-- insert into public.admins (user_id) select id from auth.users where email = 'seu-email@exemplo.com';
