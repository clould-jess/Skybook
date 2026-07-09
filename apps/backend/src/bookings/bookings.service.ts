import { Injectable, NotFoundException, ConflictException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { BookingStatus, PaymentStatus, CabinClass, UserRole } from '@prisma/client';

@Injectable()
export class BookingsService {
  constructor(private prisma: PrismaService) {}

  async createBooking(userId: string, dto: CreateBookingDto) {
    const { flightId, cabinClass, passengers, paymentMethod } = dto;

    if (!passengers || passengers.length === 0) {
      throw new BadRequestException('At least one passenger is required');
    }

    // Run booking creation in a database transaction to prevent race conditions and overbooking
    return this.prisma.$transaction(async (tx) => {
      // 1. Fetch flight with seats (locked)
      const flight = await tx.flight.findUnique({
        where: { id: flightId },
        include: {
          departureAirport: true,
          arrivalAirport: true,
          airline: true,
        },
      });

      if (!flight) {
        throw new NotFoundException('Flight not found');
      }

      // 2. Fetch available seats for this flight in the requested class
      const availableSeats = await tx.seat.findMany({
        where: {
          flightId,
          cabinClass,
          availability: true,
        },
        orderBy: { seatNumber: 'asc' },
      });

      if (availableSeats.length < passengers.length) {
        throw new ConflictException(`Not enough available seats in ${cabinClass} class. Needed: ${passengers.length}, Available: ${availableSeats.length}`);
      }

      // 3. Determine price per passenger
      let pricePerPassenger = flight.priceEconomy;
      if (cabinClass === CabinClass.PREMIUM_ECONOMY && flight.pricePremiumEconomy !== null) {
        pricePerPassenger = flight.pricePremiumEconomy;
      } else if (cabinClass === CabinClass.BUSINESS && flight.priceBusiness !== null) {
        pricePerPassenger = flight.priceBusiness;
      } else if (cabinClass === CabinClass.FIRST_CLASS && flight.priceFirstClass !== null) {
        pricePerPassenger = flight.priceFirstClass;
      }
      const totalAmount = pricePerPassenger * passengers.length;

      // 4. Generate unique booking reference
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let uniqueRef = '';
      let isUnique = false;
      while (!isUnique) {
        let code = '';
        for (let i = 0; i < 6; i++) {
          code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        uniqueRef = `SKY-${new Date().getFullYear()}-${code}`;
        
        const existing = await tx.booking.findUnique({
          where: { bookingReference: uniqueRef },
        });
        if (!existing) {
          isUnique = true;
        }
      }

      // 5. Create Booking
      const booking = await tx.booking.create({
        data: {
          userId,
          flightId,
          bookingReference: uniqueRef,
          status: BookingStatus.PENDING,
        },
      });

      // 6. Allocate seats and create Passengers and Tickets
      const createdPassengers = [];
      for (let i = 0; i < passengers.length; i++) {
        const passengerDto = passengers[i];
        const seat = availableSeats[i];

        // Mark seat as unavailable
        await tx.seat.update({
          where: { id: seat.id },
          data: { availability: false },
        });

        // Create passenger
        const passenger = await tx.passenger.create({
          data: {
            bookingId: booking.id,
            fullName: passengerDto.fullName,
            passportNumber: passengerDto.passportNumber,
            nationality: passengerDto.nationality,
            seatId: seat.id,
          },
        });

        // Generate mock QR Code data
        const qrCodeData = `SKYBOOK|REF:${uniqueRef}|PASS:${passenger.fullName}|SEAT:${seat.seatNumber}|CLASS:${cabinClass}`;

        // Create ticket
        await tx.ticket.create({
          data: {
            bookingId: booking.id,
            passengerId: passenger.id,
            qrCode: qrCodeData,
          },
        });

        createdPassengers.push({
          ...passenger,
          seatNumber: seat.seatNumber,
          cabinClass: seat.cabinClass,
        });
      }

      // 7. Create Payment
      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          amount: totalAmount,
          currency: 'USD',
          paymentMethod,
          status: PaymentStatus.PENDING,
        },
      });

      return {
        bookingId: booking.id,
        bookingReference: uniqueRef,
        status: booking.status,
        totalAmount,
        paymentId: payment.id,
        passengers: createdPassengers,
        flight: {
          flightNumber: flight.flightNumber,
          departureAirport: flight.departureAirport.code,
          arrivalAirport: flight.arrivalAirport.code,
          departureTime: flight.departureTime,
          arrivalTime: flight.arrivalTime,
        },
      };
    });
  }

  async getMyBookings(userId: string) {
    return this.prisma.booking.findMany({
      where: { userId },
      include: {
        flight: {
          include: {
            departureAirport: true,
            arrivalAirport: true,
            airline: true,
          },
        },
        passengers: {
          include: {
            seat: true,
            ticket: true,
          },
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getBookingDetails(userId: string, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        flight: {
          include: {
            departureAirport: true,
            arrivalAirport: true,
            airline: true,
          },
        },
        passengers: {
          include: {
            seat: true,
            ticket: true,
          },
        },
        payments: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return booking;
  }

  async cancelBooking(userId: string, bookingId: string, userRole?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        passengers: true,
        payments: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId && userRole !== UserRole.ADMIN && userRole !== UserRole.AIRLINE_STAFF) {
      throw new ForbiddenException('Access denied');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Booking is already cancelled');
    }

    // Run cancellation inside transaction
    return this.prisma.$transaction(async (tx) => {
      // 1. Update Booking status to CANCELLED
      const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CANCELLED },
      });

      // 2. Set all associated seats back to available
      for (const passenger of booking.passengers) {
        if (passenger.seatId) {
          await tx.seat.update({
            where: { id: passenger.seatId },
            data: { availability: true },
          });
        }
      }

      // 3. Process refund (update payments to REFUNDED)
      for (const payment of booking.payments) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.REFUNDED },
        });
      }

      return {
        message: 'Booking cancelled and seats released successfully',
        booking: updatedBooking,
      };
    });
  }

  async modifyPassenger(userId: string, bookingId: string, passengerId: string, data: { fullName: string; passportNumber: string; nationality: string }) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Cannot modify passengers on a cancelled booking');
    }

    const passenger = await this.prisma.passenger.findUnique({
      where: { id: passengerId },
    });

    if (!passenger || passenger.bookingId !== bookingId) {
      throw new NotFoundException('Passenger not found');
    }

    const updated = await this.prisma.passenger.update({
      where: { id: passengerId },
      data: {
        fullName: data.fullName,
        passportNumber: data.passportNumber,
        nationality: data.nationality,
      },
    });

    return updated;
  }
}
