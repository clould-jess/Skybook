import { IsArray, IsEnum, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CabinClass } from '@prisma/client';

export class PassengerDto {
  @IsString()
  fullName: string;

  @IsString()
  passportNumber: string;

  @IsString()
  nationality: string;
}

export class CreateBookingDto {
  @IsString()
  flightId: string;

  @IsEnum(CabinClass)
  cabinClass: CabinClass;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PassengerDto)
  passengers: PassengerDto[];

  @IsString()
  paymentMethod: string;
}
