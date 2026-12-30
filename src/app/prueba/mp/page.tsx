import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TOKEN_DEMO, esDemo } from '@/lib/demo';
import { formatoPeso } from '@/lib/firma';

export const dynamic = 'force-dynamic';

// Hace de Mercado Pago en el modo de prueba: no cobra nada.
export default function PruebaMP({ searchParams }: { searchParams: { o?: string; monto?: string; recibe?: string } }) {
  const o = String(searchParams.o ?? '');
  const monto = Number(searchParams.monto);
  if (!esDemo(o, TOKEN_DEMO) || !Number.isFinite(monto)) notFound();
  const recibe = searchParams.recibe === 'envio' || searchParams.recibe === 'retiro' ? `&recibe=${searchParams.recibe}` : '';
  return (
    <div className="tarjeta">
      <h1 className="text-[28px] font-bold leading-tight text-tinta">Acá se abriría Mercado Pago</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-[#475569]">
        Es una prueba: no se cobra nada. El paciente pagaría <b className="tabular-nums text-tinta">{formatoPeso(monto)}</b>.
      </p>
      <Link href={`/c/${o}/${TOKEN_DEMO}?pagado=${monto}${recibe}`} className="btn-siguiente mt-6">
        Hacer como que pagué
      </Link>
      <Link href={`/c/${o}/${TOKEN_DEMO}`} className="btn-volver mt-3">
        Volver sin pagar
      </Link>
    </div>
  );
}
