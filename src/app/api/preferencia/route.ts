import { NextRequest, NextResponse } from 'next/server';
import { montoEnvio, total, verificarLink, type EleccionEnvio, type PayloadCheckout } from '@/lib/firma';
import { esDemo } from '@/lib/demo';
import { obtenerDatos, type DatosCheckout } from '@/lib/datos';
import { envioOferta, ofertaVigente, totalOferta, vencimientoPreferencia } from '@/lib/oferta';
import { tarifaEnvio } from '@/lib/envios';
import { crearPreferencia } from '@/lib/mp';
import { normalizarRetiroModo } from '@/lib/retiroModo';

// Crea la preferencia de Mercado Pago (Checkout Pro). Acepta las dos
// formas del link — corto {c, t} (busca datos VIVOS en Malvinas) y viejo
// {p, t} (payload firmado en la URL) — y el monto SIEMPRE se calcula en
// el servidor: el navegador no puede mandar un precio propio. B1
// (16-nov): el envío a domicilio ya no busca una localidad en ningún
// tarifario — el monto sale de `tarifaEnvio(provincia)` (dos tarifas
// planas, Córdoba / resto del país), la misma regla que usa el checkout
// para mostrar el precio. Si la cotización ya está paga, no se crea nada.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  let payload: (PayloadCheckout & Partial<DatosCheckout>) | null = null;
  if (typeof body?.c === 'string' || typeof body?.c === 'number') {
    payload = await obtenerDatos(body.c, String(body?.t ?? ''));
  } else {
    payload = verificarLink(body?.p, body?.t);
  }
  if (!payload) return NextResponse.json({ error: 'Link inválido' }, { status: 400 });
  if (payload.pagada) {
    return NextResponse.json({ error: 'Este pedido ya está pago.' }, { status: 409 });
  }

  if (payload.oferta) return preferenciaOferta(payload, body);

  // Un retiroModo desconocido nunca frena un pago: se ignora y el
  // paciente sigue como si hubiera elegido retiro sin especificar medio.
  const retiroModo = normalizarRetiroModo(body?.retiroModo);
  const retiroLugar = typeof body?.retiroLugar === 'string' ? body.retiroLugar.trim().slice(0, 80) : '';
  const envioLocalidadTexto = typeof body?.envioLocalidad === 'string' ? body.envioLocalidad.trim() : '';
  const envioProvincia = typeof body?.envioProvincia === 'string' ? body.envioProvincia.trim() : '';
  const tipo: 'contado' | 'cuotas' = body?.tipo === 'cuotas' ? 'cuotas' : 'contado';
  const celular = typeof body?.celular === 'string' ? body.celular.trim().slice(0, 60) : '';
  const direccionTexto = typeof body?.direccionTexto === 'string' ? body.direccionTexto.trim().slice(0, 200) : '';
  const retiroFechaColegio = typeof body?.retiroFechaColegio === 'string' ? body.retiroFechaColegio.trim().slice(0, 80) : '';

  let eleccion: EleccionEnvio;
  let refEnvio = 'retiro';

  if (retiroModo) {
    eleccion = { modo: 'retiro' };
    refEnvio = retiroModo;
  } else if (envioLocalidadTexto) {
    const monto = tarifaEnvio(envioProvincia);
    if (monto === null) {
      return NextResponse.json({ error: 'Elegí la provincia de destino — volvé al paso anterior y probá de nuevo' }, { status: 400 });
    }
    eleccion = { modo: 'envio', monto: payload.envioAdentro ? 0 : monto };
    refEnvio = envioLocalidadTexto;
  } else {
    return NextResponse.json({ error: 'Elegí cómo recibirlo' }, { status: 400 });
  }

  const envioMonto = montoEnvio(eleccion);

  try {
    const pref = await crearPreferencia({
      cotizacion: payload.o,
      titulo: 'Tratamiento personalizado PILL.AR',
      monto: total(payload, eleccion, tipo),
      cuotas: tipo === 'cuotas' ? 3 : 1,
      envio: refEnvio,
      tipo,
      metadata: {
        nombre: payload.n,
        retiro_modo: retiroModo,
        retiro_lugar: retiroLugar,
        retiro_fecha_colegio: retiroFechaColegio,
        envio_localidad: envioLocalidadTexto,
        envio_provincia: envioProvincia,
        envio_monto: envioMonto,
        direccion_texto: direccionTexto,
        celular,
      },
    });
    return NextResponse.json({ init_point: pref.init_point });
  } catch (e: any) {
    // Nunca se le manda al paciente el motivo técnico (token faltante,
    // respuesta de Mercado Pago, etc.) — eso queda en el log del server.
    console.error('preferencia: no se pudo crear el pago —', e?.message ?? e);
    return NextResponse.json({ error: 'No pudimos iniciar el pago — probá de nuevo en un ratito' }, { status: 502 });
  }
}

// Oferta de 24 h: se paga antes de cargar los datos de entrega, así que acá
// no se piden. El precio lo decide el reloj del servidor; si venció mientras
// el paciente miraba la pantalla, no se le cobra un monto distinto del que
// vio: se le avisa y toca de nuevo.
async function preferenciaOferta(payload: PayloadCheckout & Partial<DatosCheckout>, body: any) {
  const oferta = payload.oferta!;
  const vigente = ofertaVigente(oferta, new Date());
  const tipo = body?.tipo === 'cuotas' ? 'cuotas' : 'contado';
  const recibe = body?.recibe === 'envio' || body?.recibe === 'retiro' ? body.recibe : null;
  const monto = totalOferta(payload.tr, vigente, tipo, recibe);

  if (!vigente && Number(body?.montoMostrado) !== totalOferta(payload.tr, false, tipo, recibe)) {
    return NextResponse.json(
      { error: 'La oferta de 24 horas terminó. Te mostramos el precio actual.', vencida: true },
      { status: 409 }
    );
  }
  if (!vigente && !recibe) return NextResponse.json({ error: 'Elegí cómo lo recibís' }, { status: 400 });
  if (Number(body?.montoMostrado) !== monto) {
    return NextResponse.json({ error: 'El precio se actualizó. Recargá la página para ver el nuevo.' }, { status: 409 });
  }

  if (esDemo(body?.c, body?.t)) {
    return NextResponse.json({ init_point: `/prueba/mp?o=${payload.o}&monto=${monto}${recibe ? `&recibe=${recibe}` : ''}` });
  }

  try {
    const pref = await crearPreferencia({
      cotizacion: payload.o,
      titulo: 'Tratamiento personalizado PILL.AR',
      monto,
      cuotas: tipo === 'cuotas' ? 3 : 1,
      envio: 'a-definir',
      tipo,
      // La vuelta trae el par firmado del link, para poder pedirle los datos
      // de entrega en /gracias sin que tenga que abrir el link de nuevo.
      vuelta: typeof body?.c === 'string' || typeof body?.c === 'number' ? { o: payload.o, t: String(body.t) } : undefined,
      vence: vigente ? vencimientoPreferencia(oferta.vence) : undefined,
      metadata: {
        nombre: payload.n,
        retiro_modo: '',
        retiro_lugar: '',
        retiro_fecha_colegio: '',
        envio_localidad: '',
        envio_provincia: '',
        envio_monto: envioOferta(vigente, recibe),
        direccion_texto: '',
        celular: '',
        oferta: vigente ? '24h' : 'vencida',
        recibe: recibe ?? '',
      },
    });
    return NextResponse.json({ init_point: pref.init_point });
  } catch (e: any) {
    console.error('preferencia: no se pudo crear el pago —', e?.message ?? e);
    return NextResponse.json({ error: 'No pudimos iniciar el pago — probá de nuevo en un ratito' }, { status: 502 });
  }
}
