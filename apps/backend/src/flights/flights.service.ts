import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CabinClass, FlightStatus } from '@prisma/client';

@Injectable()
export class FlightsService {
  constructor(private prisma: PrismaService) {}

  async searchFlights(query: {
    departure: string;
    destination: string;
    date: string;
    cabinClass: CabinClass;
    passengers: number;
    maxPrice?: number;
    airlineId?: string;
  }) {
    const { departure, destination, date, cabinClass, passengers, maxPrice, airlineId } = query;

    if (!departure || !destination || !date || !cabinClass || !passengers) {
      throw new BadRequestException('Missing required search parameters');
    }

    const passengerCount = Number(passengers);
    if (isNaN(passengerCount) || passengerCount <= 0) {
      throw new BadRequestException('Passengers must be a positive number');
    }

    // Parse date range (start of day to end of day)
    const searchDate = new Date(date);
    if (isNaN(searchDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    const startOfDay = new Date(searchDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(searchDate.setHours(23, 59, 59, 999));

    // Construct Prisma where clause
    const where: any = {
      status: FlightStatus.SCHEDULED,
      departureTime: {
        gte: startOfDay,
        lte: endOfDay,
      },
      departureAirport: {
        OR: [
          { code: { equals: departure, mode: 'insensitive' } },
          { city: { equals: departure, mode: 'insensitive' } },
        ],
      },
      arrivalAirport: {
        OR: [
          { code: { equals: destination, mode: 'insensitive' } },
          { city: { equals: destination, mode: 'insensitive' } },
        ],
      },
    };

    if (airlineId) {
      where.airlineId = airlineId;
    }

    // Filter by price according to cabin class
    if (maxPrice) {
      const priceNum = Number(maxPrice);
      if (cabinClass === CabinClass.ECONOMY) {
        where.priceEconomy = { lte: priceNum };
      } else if (cabinClass === CabinClass.PREMIUM_ECONOMY) {
        where.pricePremiumEconomy = { lte: priceNum };
      } else if (cabinClass === CabinClass.BUSINESS) {
        where.priceBusiness = { lte: priceNum };
      } else if (cabinClass === CabinClass.FIRST_CLASS) {
        where.priceFirstClass = { lte: priceNum };
      }
    }

    // Run query including airports, airline, and seats
    const flights = await this.prisma.flight.findMany({
      where,
      include: {
        departureAirport: true,
        arrivalAirport: true,
        airline: true,
        seats: {
          where: {
            cabinClass: cabinClass,
            availability: true,
          },
        },
      },
    });

    // Filter out flights that don't have enough available seats
    const matchingFlights = flights.filter((f) => f.seats.length >= passengerCount);

    // Map output to simplify structure
    return matchingFlights.map((f) => {
      // Determine the price for the requested cabin class
      let price = f.priceEconomy;
      if (cabinClass === CabinClass.PREMIUM_ECONOMY && f.pricePremiumEconomy !== null) {
        price = f.pricePremiumEconomy;
      } else if (cabinClass === CabinClass.BUSINESS && f.priceBusiness !== null) {
        price = f.priceBusiness;
      } else if (cabinClass === CabinClass.FIRST_CLASS && f.priceFirstClass !== null) {
        price = f.priceFirstClass;
      }

      // Calculate duration in minutes
      const durationMs = f.arrivalTime.getTime() - f.departureTime.getTime();
      const durationMinutes = Math.floor(durationMs / 1000 / 60);

      // Return flight data
      const { seats, ...flightInfo } = f;
      return {
        ...flightInfo,
        price,
        availableSeatsCount: seats.length,
        durationMinutes,
      };
    });
  }

  async getAllAirports() {
    return this.prisma.airport.findMany();
  }

  async getAllAirlines() {
    return this.prisma.airline.findMany();
  }
}
