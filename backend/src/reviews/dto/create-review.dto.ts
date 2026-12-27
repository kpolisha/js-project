import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReviewDto {
  @Transform(({ value }) =>
    value === undefined || value === null ? value : String(value),
  )
  @IsNotEmpty({ message: 'Укажите заказ' })
  @Matches(/^\d+$/, { message: 'Некорректный orderId' })
  orderId!: string;

  @Type(() => Number)
  @IsInt({ message: 'Рейтинг должен быть целым числом' })
  @Min(1, { message: 'Рейтинг должен быть от 1 до 5' })
  @Max(5, { message: 'Рейтинг должен быть от 1 до 5' })
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;
}
