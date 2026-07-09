import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CabinClass, FlightStatus, BookingStatus, PaymentStatus, UserStatus } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async getDashboardStats() {
    const totalBookings = await this.prisma.booking.count();
    
    // Daily sales (payments completed today)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dailyCompletedPayments = await this.prisma.payment.findMany({
      where: {
        status: PaymentStatus.COMPLETED,
        updatedAt: { gte: today },
      },
    });
    const dailySales = dailyCompletedPayments.reduce((sum, p) => sum + p.amount, 0);

    const activeUsers = await this.prisma.user.count({
      where: { status: UserStatus.ACTIVE },
    });

    const completedPayments = await this.prisma.payment.findMany({
      where: { status: PaymentStatus.COMPLETED },
    });
    const totalRevenue = completedPayments.reduce((sum, p) => sum + p.amount, 0);

    const flightsCount = await this.prisma.flight.count();
    const paymentsCount = await this.prisma.payment.count();
    const refundRequests = await this.prisma.payment.count({
      where: { status: PaymentStatus.REFUNDED },
    });

    return {
      totalBookings,
      dailySales,
      activeUsers,
      totalRevenue,
      flightsCount,
      paymentsCount,
      refundRequests,
    };
  }

  async getReports() {
    const completedPayments = await this.prisma.payment.findMany({
      where: { status: PaymentStatus.COMPLETED },
      orderBy: { createdAt: 'asc' },
    });

    // 1. Monthly Revenue
    const monthlyRevenueMap: Record<string, number> = {};
    for (const p of completedPayments) {
      const monthStr = p.createdAt.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyRevenueMap[monthStr] = (monthlyRevenueMap[monthStr] || 0) + p.amount;
    }
    const monthlyRevenue = Object.entries(monthlyRevenueMap).map(([name, value]) => ({ name, value }));

    // 2. Popular Destinations
    const bookings = await this.prisma.booking.findMany({
      where: { status: BookingStatus.CONFIRMED },
      include: {
        flight: {
          include: {
            arrivalAirport: true,
          },
        },
        passengers: true,
      },
    });

    const destinationMap: Record<string, number> = {};
    for (const b of bookings) {
      const code = b.flight.arrivalAirport.code;
      const passCount = b.passengers.length;
      destinationMap[code] = (destinationMap[code] || 0) + passCount;
    }
    const popularDestinations = Object.entries(destinationMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // 3. Booking Trends (by cabin class)
    const passengers = await this.prisma.passenger.findMany({
      where: {
        booking: { status: BookingStatus.CONFIRMED },
      },
      include: {
        seat: true,
      },
    });

    const classMap: Record<string, number> = {};
    for (const p of passengers) {
      const className = p.seat?.cabinClass || 'ECONOMY';
      classMap[className] = (classMap[className] || 0) + 1;
    }
    const classDistribution = Object.entries(classMap).map(([name, value]) => ({ name, value }));

    return {
      monthlyRevenue,
      popularDestinations,
      classDistribution,
    };
  }

  // --- Airport CRUD ---
  async getAirports() {
    return this.prisma.airport.findMany({ orderBy: { code: 'asc' } });
  }

  async createAirport(data: { code: string; name: string; city: string; country: string; timeZone: string }) {
    return this.prisma.airport.create({ data });
  }

  async updateAirport(id: string, data: any) {
    return this.prisma.airport.update({ where: { id }, data });
  }

  async deleteAirport(id: string) {
    return this.prisma.airport.delete({ where: { id } });
  }

  // --- Airline CRUD ---
  async getAirlines() {
    return this.prisma.airline.findMany({ orderBy: { name: 'asc' } });
  }

  async createAirline(data: { name: string; logo?: string; country: string; status?: string }) {
    return this.prisma.airline.create({ data });
  }

  async updateAirline(id: string, data: any) {
    return this.prisma.airline.update({ where: { id }, data });
  }

  async deleteAirline(id: string) {
    return this.prisma.airline.delete({ where: { id } });
  }

  // --- Flight CRUD ---
  async getFlights() {
    return this.prisma.flight.findMany({
      include: {
        departureAirport: true,
        arrivalAirport: true,
        airline: true,
      },
      orderBy: { departureTime: 'desc' },
    });
  }

  async createFlight(data: {
    airlineId: string;
    flightNumber: string;
    departureAirportId: string;
    arrivalAirportId: string;
    departureTime: string;
    arrivalTime: string;
    aircraft: string;
    priceEconomy: number;
    pricePremiumEconomy?: number;
    priceBusiness?: number;
    priceFirstClass?: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const flight = await tx.flight.create({
        data: {
          airlineId: data.airlineId,
          flightNumber: data.flightNumber,
          departureAirportId: data.departureAirportId,
          arrivalAirportId: data.arrivalAirportId,
          departureTime: new Date(data.departureTime),
          arrivalTime: new Date(data.arrivalTime),
          aircraft: data.aircraft,
          priceEconomy: Number(data.priceEconomy),
          pricePremiumEconomy: data.pricePremiumEconomy ? Number(data.pricePremiumEconomy) : null,
          priceBusiness: data.priceBusiness ? Number(data.priceBusiness) : null,
          priceFirstClass: data.priceFirstClass ? Number(data.priceFirstClass) : null,
          status: FlightStatus.SCHEDULED,
        },
      });

      // Automatically create seats for this flight
      const seats = [
        { seatNumber: '1A', cabinClass: CabinClass.BUSINESS },
        { seatNumber: '1B', cabinClass: CabinClass.BUSINESS },
        { seatNumber: '2A', cabinClass: CabinClass.BUSINESS },
        { seatNumber: '2B', cabinClass: CabinClass.BUSINESS },
        ...['3', '4', '5', '6'].flatMap((row) =>
          ['A', 'B', 'C', 'D'].map((letter) => ({
            seatNumber: `${row}${letter}`,
            cabinClass: CabinClass.ECONOMY,
          }))
        ),
      ];

      await tx.seat.createMany({
        data: seats.map((s) => ({
          flightId: flight.id,
          seatNumber: s.seatNumber,
          cabinClass: s.cabinClass,
          availability: true,
        })),
      });

      return flight;
    });
  }

  async updateFlight(id: string, data: any) {
    const mapped: any = { ...data };
    if (data.departureTime) mapped.departureTime = new Date(data.departureTime);
    if (data.arrivalTime) mapped.arrivalTime = new Date(data.arrivalTime);
    if (data.priceEconomy) mapped.priceEconomy = Number(data.priceEconomy);
    if (data.pricePremiumEconomy) mapped.pricePremiumEconomy = Number(data.pricePremiumEconomy);
    if (data.priceBusiness) mapped.priceBusiness = Number(data.priceBusiness);
    if (data.priceFirstClass) mapped.priceFirstClass = Number(data.priceFirstClass);

    return this.prisma.flight.update({
      where: { id },
      data: mapped,
    });
  }

  async deleteFlight(id: string) {
    return this.prisma.flight.delete({ where: { id } });
  }

  // --- Booking Management ---
  async getBookings() {
    return this.prisma.booking.findMany({
      include: {
        user: true,
        flight: {
          include: {
            departureAirport: true,
            arrivalAirport: true,
            airline: true,
          },
        },
        passengers: {
          include: { seat: true },
        },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateBookingStatus(id: string, status: BookingStatus) {
    return this.prisma.booking.update({
      where: { id },
      data: { status },
    });
  }

  async processRefund(id: string, approve: boolean) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: {
        passengers: true,
        payments: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (!approve) {
      // Rejecting refund just keeps status as is or changes to PENDING/CONFIRMED
      return this.prisma.booking.update({
        where: { id },
        data: { status: BookingStatus.CONFIRMED },
      });
    }

    // Process approval
    return this.prisma.$transaction(async (tx) => {
      // 1. Set Booking status to CANCELLED
      const updatedBooking = await tx.booking.update({
        where: { id },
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

      // 3. Update payment status to REFUNDED
      for (const payment of booking.payments) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.REFUNDED },
        });
      }

      return {
        message: 'Refund approved. Booking cancelled and seats released.',
        booking: updatedBooking,
      };
    });
  }
}
