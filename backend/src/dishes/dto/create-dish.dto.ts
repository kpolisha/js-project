import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateDishDto {
  @Transform(({ value }) => String(value))
  @IsNotEmpty({ message: 'Укажите ресторан' })
  @Matches(/^\d+$/, { message: 'Некорректный restaurantId' })
  restaurantId!: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите название блюда' })
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Некорректная цена блюда' })
  @IsPositive({ message: 'Цена блюда должна быть больше 0' })
  @Max(99999999.99)
  price!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Количество порций должно быть целым числом' })
  @Min(0, { message: 'Количество порций не может быть отрицательным' })
  @Max(2147483647)
  stock?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
