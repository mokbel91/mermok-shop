import { Body, Controller, Delete, Get, Header, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { Locale } from '@mermok/shared';
import type { Env } from '../../config/env';
import {
  CurrentCustomer,
  OptionalCustomer,
  type CustomerPrincipal,
} from '../../common/decorators/auth.decorators';
import { ReqLocale } from '../../common/decorators/locale.decorator';
import { baseCookie, COOKIES } from '../auth/cookies';
import { OrdersService } from '../orders/orders.service';
import { NewsletterService } from '../inquiries/newsletter.service';
import { AddItemDto, CheckoutRequestDto, UpdateCartDto, UpdateItemDto } from './cart.dto';
import { CartService } from './cart.service';

/**
 * Server-side cart, identified by the httpOnly `mk_cart` cookie (FR-24).
 * All prices, shipping and VAT are computed here.
 */
@ApiTags('cart')
@Controller()
@OptionalCustomer()
export class CartController {
  constructor(
    private readonly cart: CartService,
    private readonly orders: OrdersService,
    private readonly newsletter: NewsletterService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  private cartId(req: Request) {
    return req.cookies?.[COOKIES.cart] as string | undefined;
  }

  private async ensure(req: Request, res: Response, customer?: CustomerPrincipal) {
    const cart = await this.cart.ensure(this.cartId(req), customer?.id);
    if (cart.id !== this.cartId(req)) {
      const env = {
        COOKIE_DOMAIN: this.config.get('COOKIE_DOMAIN', { infer: true }),
        COOKIE_SECURE: this.config.get('COOKIE_SECURE', { infer: true }),
      } as Env;
      res.cookie(COOKIES.cart, cart.id, { ...baseCookie(env), maxAge: 60 * 24 * 3600 * 1000 });
    }
    return cart;
  }

  @Get('cart')
  async get(@Req() req: Request, @ReqLocale() locale: Locale) {
    return this.cart.toDto(await this.cart.load(this.cartId(req)), locale);
  }

  @Post('cart/items')
  async add(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: AddItemDto,
    @ReqLocale() locale: Locale,
    @CurrentCustomer() customer?: CustomerPrincipal,
  ) {
    const cart = await this.ensure(req, res, customer);
    await this.cart.addItem(cart.id, dto.productId, dto.variantIds, dto.quantity);
    return this.cart.toDto(await this.cart.load(cart.id), locale);
  }

  @Patch('cart/items/:id')
  async updateItem(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateItemDto,
    @ReqLocale() locale: Locale,
  ) {
    const cartId = this.cartId(req) ?? '';
    await this.cart.updateItem(cartId, id, dto.quantity);
    return this.cart.toDto(await this.cart.load(cartId), locale);
  }

  @Delete('cart/items/:id')
  async removeItem(@Req() req: Request, @Param('id') id: string, @ReqLocale() locale: Locale) {
    const cartId = this.cartId(req) ?? '';
    await this.cart.removeItem(cartId, id);
    return this.cart.toDto(await this.cart.load(cartId), locale);
  }

  @Patch('cart')
  async update(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: UpdateCartDto,
    @ReqLocale() locale: Locale,
    @CurrentCustomer() customer?: CustomerPrincipal,
  ) {
    const cart = await this.ensure(req, res, customer);
    await this.cart.update(cart.id, dto);
    return this.cart.toDto(await this.cart.load(cart.id), locale);
  }

  @Get('cart/delivery-options')
  async deliveryOptions(@Req() req: Request, @ReqLocale() locale: Locale) {
    return this.cart.deliveryOptions(await this.cart.load(this.cartId(req)), locale);
  }

  /** Step 3 "Bestellanfrage senden" – creates the order request (FR-30). */
  @Post('checkout/request')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async checkout(
    @Req() req: Request,
    @Body() dto: CheckoutRequestDto,
    @CurrentCustomer() customer?: CustomerPrincipal,
  ) {
    const cart = await this.cart.load(this.cartId(req));
    const order = await this.orders.createFromCart(cart, dto, customer?.id);
    if (dto.newsletter) await this.newsletter.subscribe(dto.email, order.locale);
    return order;
  }

  /** Confirmation page data (FR-32). The id is an unguessable cuid. */
  @Get('orders/confirmation/:id')
  @Header('Cache-Control', 'no-store') // the status changes in the admin – never serve a cached copy
  confirmation(@Param('id') id: string) {
    return this.orders.byIdPublic(id);
  }
}
