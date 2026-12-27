/* eslint-disable @typescript-eslint/no-unsafe-declaration-merging, @typescript-eslint/no-empty-object-type */
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PrismaClient as PrismaClientType } from '../generated/prisma-cjs/client';

export interface PrismaService extends PrismaClientType {}

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly client: PrismaClientType;

  constructor() {
    const { PrismaClient } = require('../generated/prisma-cjs/client') as {
      PrismaClient: new (options: {
        adapter: PrismaPg;
      }) => PrismaClientType;
    };
    const connectionString =
      process.env.DATABASE_URL ??
      'postgresql://postgres:postgres@localhost:5432/postgres';
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });

    this.client = client;

    return new Proxy(this, {
      get: (target, property, receiver) => {
        if (property in target) {
          return Reflect.get(target, property, receiver);
        }

        const value = Reflect.get(client, property, client);

        return typeof value === 'function' ? value.bind(client) : value;
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.client.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
