import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEMO_VENCIDA, DEMO_VIGENTE, TOKEN_DEMO, hayDemo } from '@/lib/demo';

export const dynamic = 'force-dynamic';

// Solo en el preview de Vercel (ver src/lib/demo.ts).
export default function Prueba() {
  if (!hayDemo()) notFound();
  const casos = [
    { id: DEMO_VIGENTE, titulo: 'Paga en las 24 h', detalle: '20% de descuento y envío gratis' },
    { id: DEMO_VENCIDA, titulo: 'Pasaron las 24 h', detalle: '10% de descuento y $8.000 si se lo mandan' },
  ];
  return (
    <div className="tarjeta">
      <h1 className="text-[28px] font-bold leading-tight text-tinta">Probar el checkout</h1>
      <p className="mt-2 text-[16px] leading-relaxed text-[#475569]">
        Paciente inventada, precio original de $100.000. No se cobra nada ni se guarda nada en Malvinas.
      </p>
      <div className="mt-5 space-y-3">
        {casos.map((c) => (
          <Link key={c.id} href={`/c/${c.id}/${TOKEN_DEMO}`} className="opcion border-slate-200 bg-white hover:border-[#3d8ee7]">
            <span>
              <span className="block text-[19px] font-bold text-tinta">{c.titulo}</span>
              <span className="block text-[16px] text-[#475569]">{c.detalle}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
