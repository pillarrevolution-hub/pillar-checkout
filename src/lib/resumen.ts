// 📦 Resumen del tratamiento (16-dic-2026, Tomi: «por ahí ven el precio
// caro pero no saben que es por 90 días»). Lo manda Malvinas en
// checkout-data (`resumen`); acá se arma el texto con la MISMA regla que
// Malvinas (src/lib/resumenTratamiento.ts del repo malvinasv4): si se
// cambia allá, cambiarla acá. Sin `resumen` (Malvinas viejo, link viejo)
// no se muestra nada.

export type ResumenTratamiento = { capsulas: number; dias: number | null; activos: number; formulas: number };

// 30 → «1 mes», 60 → «2 meses», 45 → «45 días».
export function duracionTexto(dias: number): string {
  if (dias > 0 && dias % 30 === 0) {
    const meses = dias / 30;
    return `${meses} ${meses === 1 ? 'mes' : 'meses'}`;
  }
  return `${dias} ${dias === 1 ? 'día' : 'días'}`;
}

// «Son 90 cápsulas, para 3 meses de tratamiento, con 14 activos.»
// «Son 180 cápsulas en 2 fórmulas, para 3 meses de tratamiento, con 9 activos.»
// Sin días no se inventa duración. null si no hay resumen o cápsulas.
export function textoResumen(r: ResumenTratamiento | null | undefined): string | null {
  if (!r || !(r.capsulas > 0)) return null;
  let t = r.capsulas === 1 ? 'Es 1 cápsula' : `Son ${r.capsulas} cápsulas`;
  if (r.formulas > 1) t += ` en ${r.formulas} fórmulas`;
  if (r.dias != null && r.dias > 0) t += `, para ${duracionTexto(r.dias)} de tratamiento`;
  if (r.activos > 0) t += `, con ${r.activos} ${r.activos === 1 ? 'activo' : 'activos'}`;
  return `${t}.`;
}
