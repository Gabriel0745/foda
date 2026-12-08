-- =====================================================================
-- LOJA DE COSMÉTICOS — ESTRUTURA DO BANCO (Supabase / PostgreSQL)
-- Rode este arquivo inteiro no SQL Editor do Supabase (ou via `supabase db push`).
-- =====================================================================

-- ---------- Tabelas ----------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists public.configuracoes (
  id int primary key default 1 check (id = 1),
  nome_loja text not null default 'Minha Loja de Cosméticos',
  whatsapp text default '',               -- só números, com DDD. Ex: 96999990000
  endereco_loja text default '',
  aberta boolean not null default true,   -- desligue para pausar pedidos
  horario text default 'Seg a Sáb, 9h às 19h',
  pedido_minimo numeric(10,2) not null default 0,
  taxa_pix_pct numeric(5,2) not null default 0.99,     -- usada só para estimativa, se o MP não informar a taxa
  taxa_cartao_pct numeric(5,2) not null default 4.98,
  atualizado_em timestamptz not null default now()
);
insert into public.configuracoes (id) values (1) on conflict do nothing;

create table if not exists public.categorias (
  id bigint generated always as identity primary key,
  nome text not null unique,
  ordem int not null default 0
);

create table if not exists public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  descricao text default '',
  marca text default '',
  categoria_id bigint references public.categorias (id) on delete set null,
  preco numeric(10,2) not null check (preco >= 0),
  preco_promocional numeric(10,2) check (preco_promocional is null or preco_promocional >= 0),
  custo numeric(10,2) not null default 0 check (custo >= 0),  -- quanto você pagou (para o lucro)
  foto_url text,
  estoque int not null default 0,
  estoque_minimo int not null default 3,
  ativo boolean not null default true,
  destaque boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.zonas_entrega (
  id bigint generated always as identity primary key,
  bairro text not null unique,
  valor numeric(10,2) not null check (valor >= 0),
  prazo text default '30 a 60 min',
  ativo boolean not null default true
);

create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  codigo_acesso text not null default replace(gen_random_uuid()::text, '-', ''),

  cliente_nome text not null,
  cliente_telefone text not null,
  cliente_email text not null,

  rua text not null,
  numero_endereco text not null,
  complemento text default '',
  bairro text not null,
  referencia text default '',
  zona_id bigint references public.zonas_entrega (id),
  observacoes text default '',

  subtotal numeric(10,2) not null,
  frete numeric(10,2) not null,
  total numeric(10,2) not null,

  metodo_pagamento text not null check (metodo_pagamento in ('pix', 'cartao')),
  status_pagamento text not null default 'aguardando'
    check (status_pagamento in ('aguardando', 'pago', 'cancelado', 'reembolsado')),
  status_entrega text not null default 'aguardando_pagamento'
    check (status_entrega in ('aguardando_pagamento', 'novo', 'preparando', 'saiu_para_entrega', 'entregue', 'cancelado')),

  mp_payment_id text,
  mp_preference_id text,
  pix_qr_base64 text,
  pix_copia_cola text,
  pix_expira_em timestamptz,
  taxa_mp numeric(10,2),                 -- taxa real cobrada pelo Mercado Pago

  custo_entrega_real numeric(10,2),      -- quanto você pagou na corrida da 99 / Uber
  link_rastreio text,
  estoque_baixado boolean not null default false,
  alerta_estoque boolean not null default false,

  pago_em timestamptz,
  saiu_em timestamptz,
  entregue_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.itens_pedido (
  id bigint generated always as identity primary key,
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  produto_id uuid references public.produtos (id) on delete set null,
  nome_produto text not null,
  preco_unitario numeric(10,2) not null,
  custo_unitario numeric(10,2) not null default 0,
  quantidade int not null check (quantidade > 0),
  subtotal numeric(10,2) not null
);

create index if not exists idx_pedidos_status on public.pedidos (status_pagamento, status_entrega);
create index if not exists idx_pedidos_pago_em on public.pedidos (pago_em);
create index if not exists idx_itens_pedido on public.itens_pedido (pedido_id);
create index if not exists idx_produtos_categoria on public.produtos (categoria_id);

-- ---------- atualizado_em automático ----------

create or replace function public.tg_atualizado_em() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists trg_produtos_upd on public.produtos;
create trigger trg_produtos_upd before update on public.produtos
  for each row execute function public.tg_atualizado_em();
drop trigger if exists trg_pedidos_upd on public.pedidos;
create trigger trg_pedidos_upd before update on public.pedidos
  for each row execute function public.tg_atualizado_em();
drop trigger if exists trg_config_upd on public.configuracoes;
create trigger trg_config_upd before update on public.configuracoes
  for each row execute function public.tg_atualizado_em();

-- ---------- Quem é admin ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Segurança (RLS) ----------

alter table public.admins          enable row level security;
alter table public.configuracoes   enable row level security;
alter table public.categorias      enable row level security;
alter table public.produtos        enable row level security;
alter table public.zonas_entrega   enable row level security;
alter table public.pedidos         enable row level security;
alter table public.itens_pedido    enable row level security;

-- admins: cada usuário só enxerga a própria linha (usado para checar acesso ao painel)
drop policy if exists admins_self on public.admins;
create policy admins_self on public.admins for select using (user_id = auth.uid());

-- configurações: todos leem, só admin altera
drop policy if exists config_ler on public.configuracoes;
create policy config_ler on public.configuracoes for select using (true);
drop policy if exists config_admin on public.configuracoes;
create policy config_admin on public.configuracoes for update using (public.is_admin()) with check (public.is_admin());

-- categorias
drop policy if exists cat_ler on public.categorias;
create policy cat_ler on public.categorias for select using (true);
drop policy if exists cat_admin on public.categorias;
create policy cat_admin on public.categorias for all using (public.is_admin()) with check (public.is_admin());

-- produtos: público vê só os ativos
drop policy if exists prod_ler on public.produtos;
create policy prod_ler on public.produtos for select using (ativo or public.is_admin());
drop policy if exists prod_admin on public.produtos;
create policy prod_admin on public.produtos for all using (public.is_admin()) with check (public.is_admin());

-- zonas de entrega
drop policy if exists zona_ler on public.zonas_entrega;
create policy zona_ler on public.zonas_entrega for select using (ativo or public.is_admin());
drop policy if exists zona_admin on public.zonas_entrega;
create policy zona_admin on public.zonas_entrega for all using (public.is_admin()) with check (public.is_admin());

-- pedidos e itens: SÓ admin lê/edita. Criação acontece pelo backend (Edge Function com service role).
drop policy if exists ped_admin_sel on public.pedidos;
create policy ped_admin_sel on public.pedidos for select using (public.is_admin());
drop policy if exists ped_admin_upd on public.pedidos;
create policy ped_admin_upd on public.pedidos for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists itens_admin_sel on public.itens_pedido;
create policy itens_admin_sel on public.itens_pedido for select using (public.is_admin());

-- Admin não pode mexer em campos financeiros pelo navegador (valores, status de pagamento, IDs do MP)
create or replace function public.tg_proteger_pedido() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('app.bypass_protecao', true), '') <> 'on'
     and coalesce(auth.role(), '') = 'authenticated' then
    if new.total is distinct from old.total
       or new.subtotal is distinct from old.subtotal
       or new.frete is distinct from old.frete
       or new.status_pagamento is distinct from old.status_pagamento
       or new.mp_payment_id is distinct from old.mp_payment_id
       or new.taxa_mp is distinct from old.taxa_mp
       or new.estoque_baixado is distinct from old.estoque_baixado then
      raise exception 'Campos financeiros só podem ser alterados pelo sistema de pagamento';
    end if;
    if new.status_entrega = 'cancelado' and old.status_entrega <> 'cancelado' then
      raise exception 'Use a função admin_cancelar_pedido para cancelar (ela devolve o estoque)';
    end if;
  end if;
  if new.status_entrega = 'saiu_para_entrega' and old.status_entrega <> 'saiu_para_entrega' then
    new.saiu_em := now();
  end if;
  if new.status_entrega = 'entregue' and old.status_entrega <> 'entregue' then
    new.entregue_em := now();
  end if;
  return new;
end $$;

drop trigger if exists trg_proteger_pedido on public.pedidos;
create trigger trg_proteger_pedido before update on public.pedidos
  for each row execute function public.tg_proteger_pedido();

-- ---------- Confirmação de pagamento (chamada SÓ pelo webhook) ----------

create or replace function public.confirmar_pagamento(
  p_pedido uuid, p_payment_id text, p_valor numeric, p_taxa numeric
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_ped public.pedidos;
  v_item record;
  v_novo int;
  v_alerta boolean := false;
begin
  select * into v_ped from public.pedidos where id = p_pedido for update;
  if not found then
    return 'pedido_nao_encontrado';
  end if;
  if v_ped.status_pagamento = 'pago' then
    return 'ja_pago';  -- webhooks podem chegar repetidos; não baixa estoque duas vezes
  end if;
  if abs(p_valor - v_ped.total) > 0.01 then
    raise exception 'Valor pago (%) difere do total do pedido (%)', p_valor, v_ped.total;
  end if;

  for v_item in select produto_id, quantidade from public.itens_pedido where pedido_id = p_pedido loop
    if v_item.produto_id is not null then
      update public.produtos
         set estoque = estoque - v_item.quantidade
       where id = v_item.produto_id
       returning estoque into v_novo;
      if v_novo < 0 then
        v_alerta := true;
        update public.produtos set estoque = 0 where id = v_item.produto_id;
      end if;
    end if;
  end loop;

  update public.pedidos set
    status_pagamento = 'pago',
    status_entrega = case when status_entrega = 'aguardando_pagamento' then 'novo' else status_entrega end,
    mp_payment_id = p_payment_id,
    taxa_mp = p_taxa,
    pago_em = now(),
    estoque_baixado = true,
    alerta_estoque = v_alerta,
    pix_qr_base64 = null,
    pix_copia_cola = null
  where id = p_pedido;

  return 'confirmado';
end $$;

create or replace function public.marcar_pagamento_falhou(p_pedido uuid, p_status text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.pedidos
     set status_pagamento = case when p_status = 'reembolsado' then 'reembolsado' else 'cancelado' end,
         status_entrega = 'cancelado'
   where id = p_pedido and status_pagamento = 'aguardando';
end $$;

revoke all on function public.confirmar_pagamento(uuid, text, numeric, numeric) from public, anon, authenticated;
revoke all on function public.marcar_pagamento_falhou(uuid, text) from public, anon, authenticated;

-- ---------- Cliente acompanha o pedido sem login (com código secreto) ----------

create or replace function public.consultar_pedido(p_id uuid, p_codigo text)
returns json
language plpgsql stable security definer set search_path = public as $$
declare v json;
begin
  select json_build_object(
    'numero', p.numero,
    'cliente_nome', split_part(p.cliente_nome, ' ', 1),
    'bairro', p.bairro,
    'subtotal', p.subtotal, 'frete', p.frete, 'total', p.total,
    'metodo_pagamento', p.metodo_pagamento,
    'status_pagamento', p.status_pagamento,
    'status_entrega', p.status_entrega,
    'link_rastreio', p.link_rastreio,
    'pix_qr_base64', case when p.status_pagamento = 'aguardando' then p.pix_qr_base64 end,
    'pix_copia_cola', case when p.status_pagamento = 'aguardando' then p.pix_copia_cola end,
    'pix_expira_em', p.pix_expira_em,
    'criado_em', p.criado_em,
    'itens', coalesce((select json_agg(json_build_object(
                'nome', i.nome_produto, 'quantidade', i.quantidade, 'subtotal', i.subtotal))
              from public.itens_pedido i where i.pedido_id = p.id), '[]'::json)
  ) into v
  from public.pedidos p
  where p.id = p_id and p.codigo_acesso = p_codigo;
  return v;
end $$;

grant execute on function public.consultar_pedido(uuid, text) to anon, authenticated;

-- ---------- Admin cancela pedido (devolve estoque se já tinha baixado) ----------

create or replace function public.admin_cancelar_pedido(p_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v_ped public.pedidos; v_item record;
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;
  select * into v_ped from public.pedidos where id = p_id for update;
  if not found or v_ped.status_entrega = 'cancelado' then return; end if;
  perform set_config('app.bypass_protecao', 'on', true);  -- vale só nesta transação

  if v_ped.estoque_baixado then
    for v_item in select produto_id, quantidade from public.itens_pedido where pedido_id = p_id loop
      update public.produtos set estoque = estoque + v_item.quantidade where id = v_item.produto_id;
    end loop;
  end if;

  update public.pedidos set
    status_entrega = 'cancelado',
    status_pagamento = case when status_pagamento = 'aguardando' then 'cancelado' else status_pagamento end,
    estoque_baixado = false
  where id = p_id;
end $$;

revoke all on function public.admin_cancelar_pedido(uuid) from public, anon;
grant execute on function public.admin_cancelar_pedido(uuid) to authenticated;

-- ---------- Relatório de vendas ----------
-- Considera pedidos pagos e não cancelados, pelo dia do pagamento (horário de Brasília).

create or replace function public.relatorio_vendas(p_inicio date, p_fim date)
returns json
language plpgsql stable security definer set search_path = public as $$
declare v json;
begin
  if not public.is_admin() then raise exception 'Acesso negado'; end if;

  with ped as (
    select p.*, (p.pago_em at time zone 'America/Sao_Paulo')::date as dia
      from public.pedidos p
     where p.status_pagamento = 'pago'
       and p.status_entrega <> 'cancelado'
       and (p.pago_em at time zone 'America/Sao_Paulo')::date between p_inicio and p_fim
  ),
  cfg as (select * from public.configuracoes where id = 1),
  taxas as (
    select ped.id,
           coalesce(ped.taxa_mp,
             round(ped.total * (case when ped.metodo_pagamento = 'pix' then cfg.taxa_pix_pct else cfg.taxa_cartao_pct end) / 100, 2)
           ) as taxa
      from ped, cfg
  ),
  custos as (
    select i.pedido_id, sum(i.custo_unitario * i.quantidade) as custo_produtos
      from public.itens_pedido i join ped on ped.id = i.pedido_id
     group by i.pedido_id
  ),
  resumo as (
    select
      count(*)::int as pedidos,
      coalesce(sum(ped.total), 0) as faturamento,
      coalesce(sum(ped.subtotal), 0) as vendas_produtos,
      coalesce(sum(ped.frete), 0) as frete_cobrado,
      coalesce(sum(coalesce(ped.custo_entrega_real, ped.frete)), 0) as custo_entregas,
      coalesce(sum(t.taxa), 0) as taxas_pagamento,
      coalesce(sum(c.custo_produtos), 0) as custo_produtos
    from ped
    left join taxas t on t.id = ped.id
    left join custos c on c.pedido_id = ped.id
  )
  select json_build_object(
    'pedidos', r.pedidos,
    'faturamento', r.faturamento,
    'vendas_produtos', r.vendas_produtos,
    'frete_cobrado', r.frete_cobrado,
    'custo_entregas', r.custo_entregas,
    'taxas_pagamento', r.taxas_pagamento,
    'custo_produtos', r.custo_produtos,
    'ticket_medio', case when r.pedidos > 0 then round(r.faturamento / r.pedidos, 2) else 0 end,
    'lucro_estimado', r.faturamento - r.custo_entregas - r.taxas_pagamento - r.custo_produtos,
    'por_dia', coalesce((
        select json_agg(d order by d.dia) from (
          select dia, count(*)::int as pedidos, sum(total) as faturamento
            from ped group by dia) d), '[]'::json),
    'mais_vendidos', coalesce((
        select json_agg(m) from (
          select i.nome_produto as nome, sum(i.quantidade)::int as quantidade, sum(i.subtotal) as total
            from public.itens_pedido i join ped on ped.id = i.pedido_id
           group by i.nome_produto
           order by sum(i.quantidade) desc
           limit 10) m), '[]'::json),
    'por_metodo', coalesce((
        select json_agg(x) from (
          select metodo_pagamento as metodo, count(*)::int as pedidos, sum(total) as total
            from ped group by metodo_pagamento) x), '[]'::json)
  ) into v
  from resumo r;

  return v;
end $$;

revoke all on function public.relatorio_vendas(date, date) from public, anon;
grant execute on function public.relatorio_vendas(date, date) to authenticated;

-- ---------- Tempo real (painel recebe pedidos na hora) ----------
-- "replica identity full" faz o aviso trazer o status anterior, para o painel saber quando virou "pago".
alter table public.pedidos replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'pedidos'
  ) then
    alter publication supabase_realtime add table public.pedidos;
  end if;
end $$;

-- ---------- Fotos dos produtos (Storage) ----------

insert into storage.buckets (id, name, public)
values ('produtos', 'produtos', true)
on conflict (id) do nothing;

drop policy if exists fotos_admin_insert on storage.objects;
create policy fotos_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'produtos' and public.is_admin());
drop policy if exists fotos_admin_update on storage.objects;
create policy fotos_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'produtos' and public.is_admin());
drop policy if exists fotos_admin_delete on storage.objects;
create policy fotos_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'produtos' and public.is_admin());
