import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { DishesService } from './dishes.service';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('api')
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  @Public()
  @Get('dishes')
  findAll(@Query('restaurantId') restaurantId?: string) {
    return this.dishesService.findAllPublic(restaurantId);
  }

  @Public()
  @Get('restaurants/:restaurantId/dishes')
  findByRestaurant(@Param('restaurantId') restaurantId: string) {
    return this.dishesService.findAllPublic(restaurantId);
  }

  @Roles('admin')
  @Get('dishes/admin/all')
  findAllAdmin() {
    return this.dishesService.findAllAdmin();
  }

  @Public()
  @Get('dishes/:id')
  findOne(@Param('id') id: string) {
    return this.dishesService.findOne(id);
  }

  @Roles('admin')
  @Post('dishes')
  create(@Body() dto: CreateDishDto) {
    return this.dishesService.create(dto);
  }

  @Roles('admin')
  @Put('dishes/:id')
  replace(@Param('id') id: string, @Body() dto: UpdateDishDto) {
    return this.dishesService.update(id, dto);
  }

  @Roles('admin')
  @Patch('dishes/:id')
  update(@Param('id') id: string, @Body() dto: UpdateDishDto) {
    return this.dishesService.update(id, dto);
  }

  @Roles('admin')
  @Patch('dishes/:id/stock')
  updateStock(@Param('id') id: string, @Body() dto: UpdateStockDto) {
    return this.dishesService.updateStock(id, dto.stock);
  }

  @Roles('admin')
  @Delete('dishes/:id')
  remove(@Param('id') id: string) {
    return this.dishesService.remove(id);
  }
}
