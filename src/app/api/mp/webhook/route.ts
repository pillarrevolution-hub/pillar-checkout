import { NextRequest, NextResponse } from 'next/server';
import { obtenerPago } from '@/lib/mp';
import { avisarPagoAMalvinas, avisarTransferenciaAMalvinas } from '@/lib/aviso';

// Webhook de Mercado Pago — el RESPALDO del circuito (la confirmación
// principal la hace /gracias al volver del pago, porque en la primera
// prueba real MP nunca llamó acá). Procesa POST y también GET con query
// (formato IPN viejo), y ante error al avisar devuelve 500 para que MP
// reintente solo. 409 de Malvinas (ya pagada) = dado por bueno.
async function procesar(req: NextRequest): Promise<NextResponse> {
  const url = req.nextUrl;
  const body = req.method === 'POST' ? await req.json().catch(() => ({} as Record<string, unknown>)) : {};

  const tipo =
    (body as any)?.type ?? (body as any)?.topic ?? url.searchParams.get('topic') ?? url.searchParams.get('type');
  const pagoId = (body as any)?.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id');

  if (String(tipo) !== 'payment' || !pagoId) return NextResponse.json({ ok: true });

  const pago = await obtenerPago(String(pagoId));
  if (!pago) return NextResponse.json({ ok: true });

  // 10-dic-2026: una transferencia al CVU/alias no tiene cotización en el
  // external_reference — va a /api/transferencias-mp de Malvinas, que la
  // une con la cotización por monto. (Para que MP avise de estas, el
  // webhook de la cuenta tiene que estar configurado en el panel de
  // Mercado Pago apuntando acá, con el evento «Pagos».)
  let resultado: string = await avisarPagoAMalvinas(pago);
  if (resultado === 'ignorado') resultado = await avisarTransferenciaAMalvinas(pago);
  console.log(`webhook: pago ${pagoId} status=${pago.status} aviso=${resultado}`);
  if (resultado === 'error') {
    return NextResponse.json({ error: 'No se pudo avisar a Malvinas' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, resultado });
}

export async function POST(req: NextRequest) {
  return procesar(req);
}

export async function GET(req: NextRequest) {
  return procesar(req);
}
