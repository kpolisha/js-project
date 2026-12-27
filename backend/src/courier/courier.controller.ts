import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CourierService } from './courier.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

@Roles('courier')
@Controller('api/courier')
export class CourierController {
  constructor(private readonly courierService: CourierService) {}

  @Get('orders/available')
  findAvailable() {
    return this.courierService.findAvailable();
  }

  @Get('orders/my')
  findMy(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    return this.courierService.findMy(user.id, status);
  }

  @Post('orders/:id/accept')
  accept(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.courierService.accept(user, id);
  }

  @Post('orders/:id/deliver')
  deliver(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.courierService.deliver(user, id);
  }
}
