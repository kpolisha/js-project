import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CartItemDto } from './cart-item.dto';

export class QuoteOrderDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Заказ должен содержать хотя бы одно блюдо' })
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items!: CartItemDto[];

  @IsOptional()
  @IsString()
  @MaxLength(50)
  promoCode?: string;
}
