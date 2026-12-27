import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return {
      name: 'Food Delivery API',
      version: '1.0',
      status: 'ok',
      endpoints: {
        docs: '/api/docs',
        health: '/api/health',
        auth: '/api/auth',
        restaurants: '/api/restaurants',
        dishes: '/api/dishes',
        orders: '/api/orders',
        courier: '/api/courier',
        addresses: '/api/addresses',
        reviews: '/api/reviews',
        users: '/api/users',
      },
    };
  }

  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
