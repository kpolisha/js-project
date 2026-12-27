import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CartItemDto {
  @Transform(({ value }) =>
    value === undefined || value === null ? value : String(value),
  )
  @IsNotEmpty({ message: 'Укажите блюдо' })
  @Matches(/^\d+$/, { message: 'Некорректный dishId' })
  dishId!: string;

  @Type(() => Number)
  @IsInt({ message: 'Количество должно быть целым числом' })
  @Min(1, { message: 'Количество должно быть больше 0' })
  @Max(1000)
  quantity!: number;
}
