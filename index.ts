// Recebe os avisos do Mercado Pago. Este é o ÚNICO lugar que marca um pedido como pago.
// 1) Confere a assinatura secreta (x-signature) para garantir que o aviso veio do Mercado Pago.
// 2) Consulta o pagamento direto na API do MP (nunca confia só no conteúdo do aviso).
// 3) Se aprovado e com o valor certo, marca como pago e dá baixa no estoque (no banco, de forma atômica).
// Publicar SEM verificação de JWT:  supabase functions deploy webhook-mercadopago --no-verify-jwt

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const MP_TOKEN = Deno.env.get('MP_ACCESS_TOKEN')!;
const MP_SECRET = Deno.env.get('MP_WEBHOOK_SECRET') ?? '';

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

async function assinaturaValida(req: Request, dataId: string) {
  if (!MP_SECRET) {
    console.error('MP_WEBHOOK_SECRET não configurado — recusando aviso');
    return false;
  }
  const xSig = req.headers.get('x-signature') ?? '';
  const xReq = req.headers.get('x-request-id') ?? '';
  const partes = Object.fromEntries(
    xSig.split(',').map((p) => p.split('=').map((s) => s.trim())).filter((p) => p.length === 2),
  );
  const ts = partes['ts'];
  const v1 = partes['v1'];
  if (!ts || !v1) return false;

  let manifesto = '';
  if (dataId) manifesto += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (xReq) manifesto += `request-id:${xReq};`;
  manifesto += `ts:${ts};`;

  return iguais(await hmacHex(MP_SECRET, manifesto), v1);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');

  const url = new URL(req.url);
  let body: any = {};
  try { body = await req.json(); } catch { /* alguns avisos vêm só na URL */ }

  const tipo = body?.type ?? url.searchParams.get('type') ?? url.searchParams.get('topic');
  const dataId = String(url.searchParams.get('data.id') ?? body?.data?.id ?? '');

  if (tipo !== 'payment' || !dataId) return new Response('ignorado', { status: 200 });
  if (!(await assinaturaValida(req, dataId))) return new Response('assinatura inválida', { status: 401 });

  // Fonte da verdade: a própria API do Mercado Pago
  const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
    headers: { Authorization: `Bearer ${MP_TOKEN}` },
  });
  if (!r.ok) {
    console.error('Falha ao consultar pagamento', dataId, r.status);
    return new Response('erro consulta', { status: 500 }); // MP vai reenviar depois
  }
  const pg = await r.json();
  const pedidoId = pg.external_reference;
  if (!pedidoId) return new Response('sem referência', { status: 200 });

  const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  if (pg.status === 'approved') {
    const taxa = Array.isArray(pg.fee_details)
      ? pg.fee_details.reduce((s: number, f: any) => s + Number(f.amount ?? 0), 0)
      : null;
    const { data, error } = await db.rpc('confirmar_pagamento', {
      p_pedido: pedidoId,
      p_payment_id: String(pg.id),
      p_valor: Number(pg.transaction_amount),
      p_taxa: taxa,
    });
    if (error) {
      console.error('Erro ao confirmar', pedidoId, error.message);
      return new Response('erro', { status: 500 });
    }
    console.log('Pedido', pedidoId, data);
  } else if (pg.status === 'cancelled' || (pg.status === 'rejected' && pg.payment_method_id === 'pix')) {
    // Pix expirado/cancelado. Cartão recusado NÃO cancela: o cliente pode tentar outro cartão.
    await db.rpc('marcar_pagamento_falhou', { p_pedido: pedidoId, p_status: 'cancelado' });
  } else if (pg.status === 'refunded' || pg.status === 'charged_back') {
    console.warn('Pagamento estornado — verifique no painel:', pedidoId, pg.status);
  }

  return new Response('ok', { status: 200 });
});
