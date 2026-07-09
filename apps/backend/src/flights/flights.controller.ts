import { Controller, Get, Query } from '@nestjs/common';
import { FlightsService } from './flights.service';
import { CabinClass } from '@prisma/client';

@Controller('flights')
export class FlightsController {
  constructor(private flightsService: FlightsService) {}

  @Get('search')
  search(
    @Query('departure') departure: string,
    @Query('destination') destination: string,
    @Query('date') date: string,
    @Query('cabinClass') cabinClass: CabinClass,
    @Query('passengers') passengers: number,
    @Query('maxPrice') maxPrice?: number,
    @Query('airlineId') airlineId?: string,
  ) {
    return this.flightsService.searchFlights({
      departure,
      destination,
      date,
      cabinClass,
      passengers,
      maxPrice,
      airlineId,
    });
  }

  @Get('airports')
  getAirports() {
    return this.flightsService.getAllAirports();
  }

  @Get('airlines')
  getAirlines() {
    return this.flightsService.getAllAirlines();
  }
}
