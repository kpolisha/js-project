import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class UpdateStockDto {
  @Type(() => Number)
  @IsInt({ message: 'Количество порций должно быть целым числом' })
  @Min(0, { message: 'Количество порций не может быть отрицательным' })
  @Max(2147483647)
  stock!: number;
}
