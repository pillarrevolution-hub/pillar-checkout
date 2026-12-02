import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';

// C3 (14-nov) + recorrido de camionetas (02-dic): textos del camino Interior
// (Colegio). Corre contra el stub de Malvinas (scripts/stub-malvinas.mjs en
// :3000) — NUNCA contra Malvinas real. `?hoy=` hace de reloj falso y solo
// funciona fuera de producción (resolverHoy, src/lib/colegioFechas.ts).
// La cotización 164 del stub no trae lista de localidades, así que la
// localidad va como texto libre (mismo cálculo que con la lista).

const DIR_CAPTURAS = join(__dirname, '..', 'Docs', 'capturas-02dic-recorrido');
mkdirSync(DIR_CAPTURAS, { recursive: true });

async function abrirColegio(page: Page, localidad: string, hoy?: string) {
  const query = hoy ? `?hoy=${hoy}` : '';
  await page.goto(`/c/164/aaaaaaaaaaaa${query}`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /continuar con mi tratamiento/i }).click();
  await page.getByRole('radio', { name: /lo retiro en una farmacia/i }).click();
  await page.getByRole('radio', { name: /interior de córdoba/i }).click();
  await page.fill('#colegio-localidad', localidad);
  await page.locator('#colegio-localidad').blur();
}

async function capturar(page: Page, nombre: string) {
  for (const ancho of [390, 1440]) {
    await page.setViewportSize({ width: ancho, height: ancho === 390 ? 844 : 900 });
    await page.locator('#panel-colegio').scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(DIR_CAPTURAS, `${nombre}-${ancho}.png`), fullPage: true });
  }
}

test.describe('Colegio — fecha por recorrido de las camionetas', () => {
  test('localidad en el recorrido (Villa Dolores, Dante día 1): llega el viernes 11/12', async ({ page }) => {
    // ?hoy=2026-12-01 → viaje jue 10/12 → día 1 = vie 11/12.
    await abrirColegio(page, 'Villa Dolores', '2026-12-01');
    await expect(page.getByText('Llega a la farmacia de tu localidad el viernes 11 de diciembre.')).toBeVisible();
    await expect(page.getByText(/sale con el reparto del colegio el jueves 10 de diciembre/i)).toBeVisible();
    await expect(page.getByText(/unos días antes te avisamos por whatsapp/i)).toBeVisible();
    await expect(page.getByText(/fecha estimada/i)).toHaveCount(0);
    await capturar(page, 'recorrido-villa-dolores');
  });

  test('localidad repetida (Alta Gracia, Luciano día 2) con viaje 25/11: llega el viernes 27/11', async ({ page }) => {
    await abrirColegio(page, 'Alta Gracia', '2026-11-20');
    await expect(page.getByText('Llega a la farmacia de tu localidad el viernes 27 de noviembre.')).toBeVisible();
  });

  test('localidad fuera del recorrido (Achiras): a más tardar el día 3, como antes', async ({ page }) => {
    await abrirColegio(page, 'Achiras', '2026-12-01');
    await expect(page.getByText('Llega a la farmacia de tu localidad a más tardar el martes 15 de diciembre.')).toBeVisible();
    await expect(page.getByText(/fecha estimada/i)).toHaveCount(0);
    await capturar(page, 'fuera-del-recorrido-achiras');
  });

  test('viaje estimado (?hoy=2026-12-24 → 12/1/2027): "(fecha estimada)" + confirmación por WhatsApp', async ({ page }) => {
    await abrirColegio(page, 'Villa Dolores', '2026-12-24');
    await expect(page.getByText('Llega a la farmacia de tu localidad el miércoles 13 de enero (fecha estimada).')).toBeVisible();
    await expect(page.getByText('Te confirmamos la fecha exacta por WhatsApp.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^siguiente$/i })).toBeEnabled();
    await capturar(page, 'estimada-villa-dolores');
  });

  test('sin ningún viaje (después de fin de 2027): texto de WhatsApp, sin bloquear', async ({ page }) => {
    await abrirColegio(page, 'Villa Dolores', '2028-01-10');
    await expect(page.getByText('Te confirmamos la fecha de llegada por WhatsApp.')).toBeVisible();
    await expect(page.getByRole('button', { name: /^siguiente$/i })).toBeEnabled();
  });

  test('la nota interna para Atención lleva camioneta y día', async ({ page, request }) => {
    await abrirColegio(page, 'Villa Dolores', '2026-12-24');
    // El blur de la localidad guarda el contacto en el stub.
    await expect
      .poll(async () => {
        const r = await request.get('http://localhost:3000/debug/ultimo-contacto-externa');
        return r.ok() ? JSON.stringify(await r.json()) : '';
      })
      .toContain('camioneta Dante, día 1');
    const r = await request.get('http://localhost:3000/debug/ultimo-contacto-externa');
    const body = await r.json();
    expect(body.body.direccion).toBe(
      'Llega por Colegio: sale con el reparto del martes 12 de enero (fecha estimada) · camioneta Dante, día 1 · llega a la farmacia el miércoles 13 de enero',
    );
  });
});
