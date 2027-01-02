import { test, expect, type Page } from '@playwright/test';
import { mkdirSync } from 'fs';
import { join } from 'path';

// Oferta por pagar en 24 h (21-dic-2026). Contra los dos stubs
// (stub-malvinas :3000 y stub-mp :3002), nunca contra producción:
// MALVINAS_URL=http://localhost:3000 MP_API_URL=http://localhost:3002
// BASE_URL=http://localhost:3010 MP_ACCESS_TOKEN=x CHECKOUT_SECRET=x
const DIR = join(__dirname, '..', 'Docs', 'capturas-21dic-oferta');
mkdirSync(DIR, { recursive: true });
const T = 'aaaaaaaaaaaa';
const foto = async (page: Page, n: string) => {
  const w = page.viewportSize()!.width;
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(DIR, `${n}-${w}.png`), fullPage: true });
  const desborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(desborde).toBe(0);
};
const deMalvinas = async (page: Page, que: string) => (await page.request.get(`http://localhost:3000/debug/${que}`)).json();
const deMP = async (page: Page) => (await page.request.get('http://localhost:3002/debug/ultima-preferencia')).json();

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });

    test('Mercado Pago dentro de las 24 h: paga 80.000 y después carga la entrega', async ({ page }) => {
      await page.goto(`/c/170/${T}`);
      await expect(page.getByText('20% de descuento y envío gratis')).toBeVisible();
      await foto(page, '1-oferta');
      await page.getByRole('radio', { name: /Mercado Pago/ }).click();
      await page.getByRole('button', { name: 'Pagar $80.000' }).click();
      await expect(page.getByText('Recibimos tu pago de $80.000')).toBeVisible();
      await foto(page, '2-despues-de-mp');
      const pref = await deMP(page);
      expect(pref.items[0].unit_price).toBe(80000);
      expect(pref.expires).toBe(true);
      expect(pref.payment_methods.excluded_payment_types).toEqual([{ id: 'credit_card' }]);
      const pagada = await deMalvinas(page, 'ultima-pagada-externa');
      expect(pagada.body).toMatchObject({ monto: 80000, envioMonto: 0, oferta: '24h', entregaPendiente: true });

      await page.getByRole('radio', { name: /Lo retiro en una farmacia/ }).click();
      await page.getByRole('radio', { name: /Nueva Farmacia Badra/ }).click();
      await page.getByRole('button', { name: 'Siguiente' }).click();
      await page.fill('#celular', '3511234567');
      await foto(page, '3-datos');
      await page.getByRole('button', { name: 'Confirmar mis datos' }).click();
      await expect(page.getByText('¡Listo, Ana! Ya tenemos todo')).toBeVisible();
      await foto(page, '4-listo');
      const c = await deMalvinas(page, 'ultimo-contacto-externa');
      expect(c.body).toMatchObject({ celular: '3511234567', retiroModo: 'badra', oferta: true });
      expect(c.body.totalEsperado).toBeUndefined();
    });

    test('3 cuotas dentro de las 24 h: 95.000', async ({ page }) => {
      await page.goto(`/c/170/${T}`);
      await page.getByRole('radio', { name: /3 cuotas/ }).click();
      await page.getByRole('button', { name: 'Pagar 3 cuotas de $31.667' }).click();
      await page.waitForURL(/gracias/);
      expect((await deMP(page)).items[0].unit_price).toBe(95000);
    });

    test('transferencia: alias, datos y recién ahí el comprobante', async ({ page }) => {
      await page.goto(`/c/170/${T}`);
      await page.getByRole('button', { name: 'Pagar $80.000' }).click();
      await expect(page.getByText('Transferí $80.000 a este alias')).toBeVisible();
      await foto(page, '5-alias');
      await expect
        .poll(async () => (await deMalvinas(page, 'ultimo-contacto-externa')).body)
        .toMatchObject({ pagoIniciado: 'transferencia', totalEsperado: 80000, envioMonto: 0, ofertaVigente: true });
      await page.getByRole('button', { name: 'Ya transferí' }).click();
      await page.getByRole('radio', { name: /Envío a domicilio/ }).click();
      await page.fill('#envio-localidad', 'Rosario');
      await page.fill('#calle', 'Oroño 1200');
      await page.locator('#envio-provincia').selectOption('Santa Fe');
      await expect(page.getByText('Envío gratis')).toBeVisible();
      await expect(page.getByText(/17\.000/)).toHaveCount(0);
      await foto(page, '6-entrega-envio');
      await page.getByRole('button', { name: 'Siguiente' }).click();
      await page.fill('#celular', '3511234567');
      await page.getByRole('button', { name: 'Confirmar mis datos' }).click();
      await expect(page.getByRole('heading', { name: /mandanos el comprobante/ })).toBeVisible();
      await foto(page, '7-comprobante');
    });

    test('pasadas las 24 h: 10%, envío 8.000 solo si se lo mandan', async ({ page }) => {
      await page.goto(`/c/171/${T}`);
      await expect(page.getByText('10% de descuento')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Pagar $90.000' })).toBeDisabled();
      await page.getByRole('radio', { name: /Lo retiro/ }).click();
      await expect(page.getByRole('button', { name: 'Pagar $90.000' })).toBeEnabled();
      await page.getByRole('radio', { name: /Me lo mandan/ }).click();
      await page.getByRole('radio', { name: /Mercado Pago/ }).click();
      await foto(page, '8-vencida');
      await page.getByRole('button', { name: 'Pagar $98.000' }).click();
      await expect(page.getByText('Recibimos tu pago de $98.000')).toBeVisible();
      await expect(page.getByRole('radio', { name: /Lo retiro/ })).toHaveCount(0);
      await expect(page.getByRole('radio', { name: /Envío a domicilio/ })).toBeVisible();
      const pref = await deMP(page);
      expect(pref.metadata.envio_monto).toBe(8000);
      expect(pref.expires).toBeUndefined();
      await foto(page, '9-entrega-vencida');
    });
  });
}

test('vence con la pantalla abierta: baja al 10% sola', async ({ page }) => {
  await page.goto(`/c/172/${T}`);
  await expect(page.getByText('20% de descuento y envío gratis')).toBeVisible();
  await expect(page.getByText('10% de descuento', { exact: true })).toBeVisible({ timeout: 9000 });
});

test('el servidor no cobra el precio de 24 h si ya venció', async ({ page }) => {
  const r = await page.request.post('/api/preferencia', { data: { c: '171', t: T, tipo: 'contado', montoMostrado: 80000 } });
  expect(r.status()).toBe(409);
  expect((await r.json()).vencida).toBe(true);
});

test('pagó y cerró sin cargar los datos: el link se los vuelve a pedir', async ({ page }) => {
  await page.goto(`/c/173/${T}`);
  await expect(page.getByText('Recibimos tu pago', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Lo retiro/ })).toBeVisible();
});

test('sin oferta (links ya mandados) todo sigue igual: 15%', async ({ page }) => {
  await page.goto(`/c/168/${T}`);
  await expect(page.getByText(/15% de descuento/)).toBeVisible();
  await expect(page.getByRole('button', { name: /continuar con mi tratamiento/i })).toBeVisible();
});

test('transfirió y cerró: al reabrir puede cargar la entrega sin pagar de nuevo', async ({ page }) => {
  await page.goto(`/c/174/${T}`);
  await page.getByRole('button', { name: 'Cargar los datos de entrega' }).click();
  await expect(page.getByRole('heading', { name: '¿Cómo querés recibirlo?' })).toBeVisible();
});

// Modo de prueba (/prueba): con CHECKOUT_DEMO=1 en .env.local.
test('modo de prueba: se recorre entero sin Malvinas ni Mercado Pago', async ({ page }) => {
  test.skip(process.env.CHECKOUT_DEMO !== '1', 'requiere CHECKOUT_DEMO=1');
  await page.goto('/prueba');
  await page.screenshot({ path: join(DIR, 'prueba-390.png') });
  await page.getByRole('link', { name: /Pasaron las 24 h/ }).click();
  await page.getByRole('radio', { name: /Me lo mandan/ }).click();
  await page.getByRole('radio', { name: /Mercado Pago/ }).click();
  await page.getByRole('button', { name: 'Pagar $98.000' }).click();
  await page.getByRole('link', { name: 'Hacer como que pagué' }).click();
  await expect(page.getByText('Recibimos tu pago de $98.000')).toBeVisible();
  await page.fill('#envio-localidad', 'Rosario');
  await page.fill('#calle', 'Oroño 1200');
  await page.locator('#envio-provincia').selectOption('Santa Fe');
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await page.fill('#celular', '3511234567');
  await page.getByRole('button', { name: 'Confirmar mis datos' }).click();
  await expect(page.getByText('¡Listo, Ana! Ya tenemos todo')).toBeVisible();
});
