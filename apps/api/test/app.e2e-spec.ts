/**
 * End-to-end tests against a seeded database (`pnpm db:seed`).
 * Mail goes to the configured SMTP (Mailpit locally); failures are logged, not thrown.
 */
process.env.JOBS_ENABLED = 'false';

import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Mermok API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staffCookie: string[];
  const email = `e2e+${Date.now()}@example.de`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
    const login = await request(app.getHttpServer())
      .post('/auth/staff/login')
      .send({ email: process.env.SEED_ADMIN_EMAIL ?? 'admin@mermok.de', password: process.env.SEED_ADMIN_PASSWORD ?? 'Mermok!2026' })
      .expect(200);
    staffCookie = ([] as string[]).concat(login.get('set-cookie') ?? []);
  });

  afterAll(async () => {
    await prisma.orderRequest.deleteMany({ where: { email } });
    await prisma.withdrawal.deleteMany({ where: { email } });
    await app.close();
  });

  it('GET /health', () => request(app.getHttpServer()).get('/health').expect(200));

  it('lists localized products and categories', async () => {
    const de = await request(app.getHttpServer()).get('/products?locale=de&pageSize=4').expect(200);
    expect(de.body.items.length).toBeGreaterThan(0);
    expect(de.body.total).toBeGreaterThanOrEqual(de.body.items.length);
    const ar = await request(app.getHttpServer()).get('/categories?locale=ar').expect(200);
    expect(ar.body.find((c: { key: string }) => c.key === 'candleholders').name).toBe('حوامل الشموع');
  });

  it('filters by category, finish and height and sorts by price', async () => {
    const res = await request(app.getHttpServer())
      .get('/products?locale=en&category=candleholders&finish=natural&height=20to35&sort=price_asc')
      .expect(200);
    const prices = res.body.items.map((p: { priceCents: number }) => p.priceCents);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    for (const p of res.body.items) expect(p.category.key).toBe('candleholders');
  });

  it('returns product detail with variants, slugs per locale and related items', async () => {
    const res = await request(app.getHttpServer()).get('/products/copper-candelabra?locale=en').expect(200);
    expect(res.body.name).toBe('Luxury Copper Candelabra');
    expect(res.body.slugs.de).toBe('kupfer-kandelaber');
    expect(res.body.variants.length).toBeGreaterThan(0);
    expect(res.body.related.length).toBeGreaterThan(0);
  });

  it('runs the order-request flow end to end', async () => {
    const agent = request.agent(app.getHttpServer());
    const product = (await agent.get('/products/copper-candelabra?locale=de')).body;
    const size = product.variants.find((v: { option: string; priceDeltaCents: number }) => v.option === 'size' && v.priceDeltaCents > 0);
    const finish = product.variants.find((v: { option: string; priceDeltaCents: number }) => v.option === 'finish' && v.priceDeltaCents === 0);
    const stockBefore = (await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock;

    // a product with options needs one choice per option (finish AND size), like the product page sends it
    await agent
      .post('/cart/items?locale=de')
      .send({ productId: product.id, variantIds: [size.id], quantity: 1 })
      .expect(400);

    const cart = await agent
      .post('/cart/items?locale=de')
      .send({ productId: product.id, variantIds: [finish.id, size.id], quantity: 1 })
      .expect(201);
    expect(cart.body.lines[0].unitPriceCents).toBe(product.priceCents + size.priceDeltaCents);
    expect(cart.body.totals.shippingCents).toBe(0); // €109 ≥ €100 threshold

    await agent.patch('/cart?locale=de').send({ deliveryMethod: 'DHL_EXPRESS', giftWrap: true }).expect(200);
    const options = await agent.get('/cart/delivery-options?locale=de').expect(200);
    expect(options.body).toHaveLength(2);

    await agent
      .post('/checkout/request')
      .send({ email, locale: 'de', shippingAddress: { firstName: 'A', lastName: 'B', street: 'Hauptstraße', houseNumber: '1', postalCode: '123', city: 'Berlin', country: 'DE' }, billingSameAsShipping: true, deliveryMethod: 'DHL_EXPRESS', acceptTerms: true })
      .expect(400);

    const order = await agent
      .post('/checkout/request')
      .send({
        email,
        locale: 'de',
        shippingAddress: { firstName: 'Anna', lastName: 'Schmidt', street: 'Hauptstraße', houseNumber: '1', postalCode: '10115', city: 'Berlin', country: 'DE' },
        billingSameAsShipping: true,
        deliveryMethod: 'DHL_EXPRESS',
        giftWrap: true,
        acceptTerms: true,
      })
      .expect(201);
    expect(order.body.number).toMatch(/^MRK-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(order.body.status).toBe('NEW');
    expect(order.body.totalCents).toBe(product.priceCents + size.priceDeltaCents + 1290 + 490);
    expect((await agent.get('/cart')).body.lines).toHaveLength(0);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(stockBefore - 1);

    await request(app.getHttpServer()).get(`/orders/confirmation/${order.body.id}`).expect(200);

    // admin workflow: NEW -> SHIPPED is not allowed, NEW -> CONFIRMED is
    await request(app.getHttpServer())
      .patch(`/admin/orders/${order.body.id}/status`)
      .set('Cookie', staffCookie)
      .send({ status: 'SHIPPED' })
      .expect(400);
    const confirmed = await request(app.getHttpServer())
      .patch(`/admin/orders/${order.body.id}/status`)
      .set('Cookie', staffCookie)
      .send({ status: 'CONFIRMED', note: 'in stock' })
      .expect(200);
    expect(confirmed.body.status).toBe('CONFIRMED');
    expect(confirmed.body.events).toHaveLength(2);

    // cancelling releases the reserved stock
    await request(app.getHttpServer())
      .patch(`/admin/orders/${order.body.id}/status`)
      .set('Cookie', staffCookie)
      .send({ status: 'CANCELLED', notify: false })
      .expect(200);
    expect((await prisma.product.findUniqueOrThrow({ where: { id: product.id } })).stock).toBe(stockBefore);

    // withdrawal (§356a) is accepted and matched to the order
    const w = await request(app.getHttpServer())
      .post('/withdrawals')
      .send({ orderNumber: order.body.number, email, name: 'Anna Schmidt', locale: 'de' })
      .expect(201);
    expect(w.body.orderMatched).toBe(true);
  });

  it('protects admin endpoints by role', async () => {
    await request(app.getHttpServer()).get('/admin/orders').expect(401);
    const res = await request(app.getHttpServer()).get('/admin/orders?_start=0&_end=5').set('Cookie', staffCookie).expect(200);
    expect(res.headers['x-total-count']).toBeDefined();
  });

  it('refuses to publish a product with missing translations', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/products?locale=en')
      .set('Cookie', staffCookie)
      .send({ sku: `E2E-${Date.now()}`, priceCents: 1000, stock: 1, status: 'PUBLISHED', translations: [{ locale: 'de', name: 'Test', description: 'Test' }] })
      .expect(400);
    expect(res.body.missingLocales).toEqual(['en', 'ar']);
  });
});
