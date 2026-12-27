import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAddressDto {
  @IsString()
  @IsNotEmpty({ message: 'Укажите улицу' })
  @MaxLength(255)
  street!: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите номер дома' })
  @MaxLength(50)
  houseNumber!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  entrance?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  floor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  apartment?: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите город' })
  @MaxLength(100)
  city!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;
}
