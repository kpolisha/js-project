import { IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'Некорректный email' })
  @MaxLength(255)
  email!: string;

  @IsString()
  @MinLength(6, { message: 'Пароль должен содержать минимум 6 символов' })
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsIn(['client', 'courier', 'admin'], {
    message: 'Роль может быть только client, courier или admin',
  })
  role?: 'client' | 'courier' | 'admin';
}
