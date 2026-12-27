import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '../src/generated/prisma/client';
import { Pool } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const { Decimal } = Prisma;
const prisma = new PrismaClient({ adapter });

async function main() {
  const admin = await prisma.user.upsert({
    create: {
      email: 'admin@test.com',
      passwordHash: '$2b$10$L..o..o..o..o..o..o..o..o..o',
      role: 'admin',
    },
    update: { passwordHash: '$2b$10$L..o..o..o..o..o..o..o..o..o' },
    where: { email: 'admin@test.com' },
  });

  const client = await prisma.user.upsert({
    create: {
      email: 'client@test.com',
      passwordHash: '$2b$10$C..c..c..c..c..c..c..c..c..c',
      role: 'client',
    },
    update: { passwordHash: '$2b$10$C..c..c..c..c..c..c..c..c..c' },
    where: { email: 'client@test.com' },
  });

  const courier = await prisma.user.upsert({
    create: {
      email: 'courier@test.com',
      passwordHash: '$2b$10$K..k..k..k..k..k..k..k..k..k',
      role: 'courier',
    },
    update: { passwordHash: '$2b$10$K..k..k..k..k..k..k..k..k..k' },
    where: { email: 'courier@test.com' },
  });

  const restaurant = await prisma.restaurant.upsert({
    create: {
      name: 'Test Restaurant',
      address: 'Main Street, 1',
      phone: '+1234567890',
      isActive: true,
      ratingAvg: new Decimal('4.5'),
      ratingCount: 10,
    },
    update: {},
    where: { name: 'Test Restaurant' },
  });

  const pizza = await prisma.dish.upsert({
    create: {
      restaurantId: restaurant.id,
      name: 'Pizza',
      description: 'Delicious cheese pizza with fresh ingredients',
      price: new Decimal('15.00'),
      stock: 10,
      isActive: true,
    },
    update: { stock: 10 },
    where: { restaurantId_name: { restaurantId: restaurant.id, name: 'Pizza' } },
  });

  const burger = await prisma.dish.upsert({
    create: {
      restaurantId: restaurant.id,
      name: 'Burger',
      description: 'Juicy beef burger with lettuce and tomato',
      price: new Decimal('25.00'),
      stock: 5,
      isActive: true,
    },
    update: { stock: 5 },
    where: { restaurantId_name: { restaurantId: restaurant.id, name: 'Burger' } },
  });

  const deliveryAddress = await prisma.deliveryAddress.upsert({
    create: {
      userId: client.id,
      street: 'Test Street',
      houseNumber: '10',
      entrance: '2',
      floor: '3',
      apartment: '45',
      city: 'Moscow',
      country: 'Russia',
    },
    update: {},
    where: { userId_street_houseNumber: { userId: client.id, street: 'Test Street', houseNumber: '10' } },
  });

  const order = await prisma.order.create({
    data: {
      orderNumber: 'ORD-' + Date.now().toString().slice(-8),
      restaurantId: restaurant.id,
      userId: client.id,
      deliveryAddressId: deliveryAddress.id,
      assignedCourierId: courier.id,
      status: 'paid',
      totalPrice: new Decimal('55.00'),
    },
  });

  await prisma.orderItem.createMany({
    data: [
      {
        orderId: order.id,
        dishId: pizza.id,
        quantity: 2,
        priceAtOrder: new Decimal('15.00'),
      },
      {
        orderId: order.id,
        dishId: burger.id,
        quantity: 1,
        priceAtOrder: new Decimal('25.00'),
      },
    ],
  });

  await prisma.review.upsert({
    create: {
      userId: client.id,
      restaurantId: restaurant.id,
      orderId: order.id,
      rating: 5,
      comment: 'Excellent service and delicious food! Highly recommended.',
    },
    update: { rating: 5, comment: 'Excellent service and delicious food! Highly recommended.' },
    where: { orderId: order.id },
  });

  console.log('Seed completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });