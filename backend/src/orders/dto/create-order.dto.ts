import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { QuoteOrderDto } from './quote-order.dto';

export class CreateOrderDto extends QuoteOrderDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Адрес доставки не может быть пустым' })
  @MaxLength(1000)
  address?: string;

  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null ? value : String(value),
  )
  @Matches(/^\d+$/, { message: 'Некорректный deliveryAddressId' })
  deliveryAddressId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @IsIn(['card', 'cash'], {
    message: 'Способ оплаты должен быть card или cash',
  })
  payment!: 'card' | 'cash';
}
