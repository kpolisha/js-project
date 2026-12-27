jest.mock('@nestjs/passport', () => ({
  AuthGuard: () =>
    class {
      canActivate() {
        return true;
      }
    },
}));

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { DishesController } from './dishes/dishes.controller';
import { DishesService } from './dishes/dishes.service';

describe('HTTP API controllers', () => {
  let app: INestApplication;
  const ordersService = {
    quote: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    pay: jest.fn(),
    updateStatus: jest.fn(),
  };
  const dishesService = {
    findAllPublic: jest.fn(),
    findAllAdmin: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    updateStock: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleFixture = await Test.createTestingModule({
      controllers: [OrdersController, DishesController],
      providers: [
        { provide: OrdersService, useValue: ordersService },
        { provide: DishesService, useValue: dishesService },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('serves public dishes and forwards the restaurant filter', async () => {
    dishesService.findAllPublic.mockResolvedValue([
      { id: '1', title: 'Пицца', price: 300 },
    ]);

    const response = await request(app.getHttpServer())
      .get('/api/dishes?restaurantId=10')
      .expect(200);

    expect(dishesService.findAllPublic).toHaveBeenCalledWith('10');
    expect(response.body).toEqual([{ id: '1', title: 'Пицца', price: 300 }]);
  });

  it('validates the quote request body', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/orders/quote')
      .send({ items: [] })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining(['Заказ должен содержать хотя бы одно блюдо']),
    );
    expect(ordersService.quote).not.toHaveBeenCalled();
  });

  it('transforms and forwards a valid quote request', async () => {
    ordersService.quote.mockResolvedValue({
      subtotal: 600,
      discount: 60,
      deliveryFee: 199,
      total: 739,
    });

    const response = await request(app.getHttpServer())
      .post('/api/orders/quote')
      .send({
        items: [{ dishId: 1, quantity: '2' }],
        promoCode: 'SKIDKA10',
      })
      .expect(201);

    expect(ordersService.quote).toHaveBeenCalledWith({
      items: [{ dishId: '1', quantity: 2 }],
      promoCode: 'SKIDKA10',
    });
    expect(response.body).toEqual({
      subtotal: 600,
      discount: 60,
      deliveryFee: 199,
      total: 739,
    });
  });

  it('allows creating a guest order without a user', async () => {
    ordersService.create.mockResolvedValue({
      id: '1',
      status: 'paid',
      total: 499,
    });

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        items: [{ dishId: '1', quantity: 1 }],
        address: 'ул. Ленина, 10',
        payment: 'card',
      })
      .expect(201);

    expect(ordersService.create).toHaveBeenCalledWith(undefined, {
      items: [{ dishId: '1', quantity: 1 }],
      address: 'ул. Ленина, 10',
      payment: 'card',
    });
    expect(response.body).toEqual({ id: '1', status: 'paid', total: 499 });
  });

  it('rejects an order with an unsupported payment method', async () => {
    await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        items: [{ dishId: '1', quantity: 1 }],
        address: 'ул. Ленина, 10',
        payment: 'bitcoin',
      })
      .expect(400);

    expect(ordersService.create).not.toHaveBeenCalled();
  });

  it('rejects a non-numeric dish id', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/quote')
      .send({ items: [{ dishId: 'abc', quantity: 1 }] })
      .expect(400);

    expect(ordersService.quote).not.toHaveBeenCalled();
  });

  it('exposes an admin dish route with stock update validation', async () => {
    dishesService.updateStock.mockResolvedValue({ id: '1', stock: 3 });

    const response = await request(app.getHttpServer())
      .patch('/api/dishes/1/stock')
      .send({ stock: 3 })
      .expect(200);

    expect(dishesService.updateStock).toHaveBeenCalledWith('1', 3);
    expect(response.body).toEqual({ id: '1', stock: 3 });
  });

  it('rejects a negative stock value', async () => {
    await request(app.getHttpServer())
      .patch('/api/dishes/1/stock')
      .send({ stock: -1 })
      .expect(400);

    expect(dishesService.updateStock).not.toHaveBeenCalled();
  });
});
