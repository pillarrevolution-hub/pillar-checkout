import { NextRequest, NextResponse } from 'next/server';
import { total, verificarLink, type EleccionEnvio, type PayloadCheckout } from '@/lib/firma';
import { esDemo } from '@/lib/demo';
import { obtenerDatos, type DatosCheckout } from '@/lib/datos';
import { envioOferta, ofertaVigente, totalOferta } from '@/lib/oferta';
import { normalizarRetiroModo } from '@/lib/retiroModo';

// Contacto del paciente (v2.2, extendido en v3 con envío/retiro): celular,
// dirección y la elección de recibo que hace en el paso a paso. Se
// reenvían a Malvinas (POST /api/cotizaciones/[id]/contacto-externa,
// secreto compartido) apenas los completa y también al cambiar de medio
// de pago (cambia el total esperado) — si después paga por transferencia
// al alias no hay ningún webhook, así que este es el único momento
// seguro. Acepta las dos formas del link (corto {c,t} y viejo {p,t}).
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  let payload: (PayloadCheckout & Partial<DatosCheckout>) | null = null;
  if (typeof body?.c === 'string' || typeof body?.c === 'number') {
    payload = await obtenerDatos(body.c, String(body?.t ?? ''));
  } else {
    payload = verificarLink(body?.p, body?.t);
  }
  if (!payload) return NextResponse.json({ error: 'Link inválido' }, { status: 400 });

  if (esDemo(body?.c, body?.t)) return NextResponse.json({ ok: true });

  const celular = typeof body?.celular === 'string' ? body.celular.trim().slice(0, 60) : '';
  const direccion = typeof body?.direccion === 'string' ? body.direccion.trim().slice(0, 300) : '';
  // Un retiroModo desconocido (versión vieja/nueva del checkout, valor
  // corrupto) se ignora en silencio — nunca frena el guardado de contacto.
  const retiroModo = normalizarRetiroModo(body?.retiroModo);
  const retiroLugar = typeof body?.retiroLugar === 'string' ? body.retiroLugar.trim().slice(0, 80) : '';
  // Localidad en texto libre (B1, 16-nov: ya no se matchea contra ningún
  // tarifario) + provincia, que es de lo único que depende el monto
  // ($15.000 Córdoba / $17.000 resto del país — ver tarifaEnvio() en
  // @/lib/envios y el contrato pendiente del lado de Malvinas en
  // DESIGN.md). Esto es solo para que el guardado no se quede mudo
  // mientras el paciente escribe.
  const envioLocalidad = typeof body?.envioLocalidad === 'string' ? body.envioLocalidad.trim().slice(0, 80) : '';
  const envioProvincia = typeof body?.envioProvincia === 'string' ? body.envioProvincia.trim().slice(0, 60) : '';
  const envioMonto = typeof body?.envioMonto === 'number' && Number.isFinite(body.envioMonto) ? body.envioMonto : null;
  const tipo: 'contado' | 'cuotas' = body?.tipo === 'cuotas' ? 'cuotas' : 'contado';
  // 19-dic-2026: fecha de nacimiento opcional (AAAA-MM-DD). Si no es una
  // fecha válida se descarta en silencio; Malvinas la vuelve a validar.
  const fechaNacimiento =
    typeof body?.fechaNacimiento === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.fechaNacimiento)
      ? body.fechaNacimiento
      : '';

  // Oferta de 24 h: el paciente paga primero y carga los datos después.
  // `pagoIniciado` = se le acaba de mostrar el alias: ahí (y solo ahí) se
  // fija cuánto tiene que entrar, con el reloj del servidor. Los datos que
  // manda más tarde no tocan montos: el precio puede haber vencido en el medio.
  const oferta = payload.oferta ?? null;
  const pagoIniciado = !!oferta && body?.pagoIniciado === 'transferencia' && !payload.pagada;
  const recibe = body?.recibe === 'envio' || body?.recibe === 'retiro' ? body.recibe : null;

  if (!pagoIniciado && !celular && !direccion && !retiroModo && !envioLocalidad && !fechaNacimiento) {
    return NextResponse.json({ ok: true });
  }

  const eleccion: EleccionEnvio | null =
    retiroModo || envioLocalidad === ''
      ? { modo: 'retiro' }
      : envioLocalidad
        ? { modo: 'envio', monto: envioMonto ?? 0 }
        : null;
  const totalEsperado = eleccion ? total(payload, eleccion, tipo) : undefined;

  let montos: Record<string, unknown> = { envioMonto, tipo, totalEsperado };
  if (oferta) {
    const vigente = ofertaVigente(oferta, new Date());
    montos = {
      oferta: true,
      ...(pagoIniciado
        ? {
            pagoIniciado: 'transferencia',
            ofertaVigente: vigente,
            recibe,
            envioMonto: envioOferta(vigente, recibe),
            totalEsperado: totalOferta(payload.tr, vigente, 'contado', recibe),
            tipo: 'contado',
          }
        : {}),
    };
  }

  const malvinas = (process.env.MALVINAS_URL ?? '').replace(/\/$/, '');
  const secreto = process.env.CHECKOUT_SECRET ?? '';
  if (!malvinas || !secreto) {
    console.error('contacto: falta MALVINAS_URL o CHECKOUT_SECRET en las variables de entorno');
    return NextResponse.json({ error: 'No se pudo guardar' }, { status: 500 });
  }

  const res = await fetch(`${malvinas}/api/cotizaciones/${payload.o}/contacto-externa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-checkout-secret': secreto },
    body: JSON.stringify({
      celular,
      direccion,
      retiroModo,
      retiroLugar,
      envioLocalidad,
      envioProvincia,
      ...montos,
      ...(fechaNacimiento ? { fechaNacimiento } : {}),
    }),
  }).catch(() => null);

  if (!res || !res.ok) return NextResponse.json({ error: 'No se pudo guardar' }, { status: 502 });
  return NextResponse.json({ ok: true });
}
