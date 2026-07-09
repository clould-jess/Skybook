import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole, BookingStatus } from '@prisma/client';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.AIRLINE_STAFF)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('dashboard-stats')
  getDashboardStats() {
    return this.adminService.getDashboardStats();
  }

  @Get('reports')
  getReports() {
    return this.adminService.getReports();
  }

  // --- Airports CRUD ---
  @Get('airports')
  getAirports() {
    return this.adminService.getAirports();
  }

  @Post('airports')
  createAirport(@Body() body: { code: string; name: string; city: string; country: string; timeZone: string }) {
    return this.adminService.createAirport(body);
  }

  @Put('airports/:id')
  updateAirport(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateAirport(id, body);
  }

  @Delete('airports/:id')
  deleteAirport(@Param('id') id: string) {
    return this.adminService.deleteAirport(id);
  }

  // --- Airlines CRUD ---
  @Get('airlines')
  getAirlines() {
    return this.adminService.getAirlines();
  }

  @Post('airlines')
  createAirline(@Body() body: { name: string; logo?: string; country: string; status?: string }) {
    return this.adminService.createAirline(body);
  }

  @Put('airlines/:id')
  updateAirline(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateAirline(id, body);
  }

  @Delete('airlines/:id')
  deleteAirline(@Param('id') id: string) {
    return this.adminService.deleteAirline(id);
  }

  // --- Flights CRUD ---
  @Get('flights')
  getFlights() {
    return this.adminService.getFlights();
  }

  @Post('flights')
  createFlight(
    @Body()
    body: {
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
    },
  ) {
    return this.adminService.createFlight(body);
  }

  @Put('flights/:id')
  updateFlight(@Param('id') id: string, @Body() body: any) {
    return this.adminService.updateFlight(id, body);
  }

  @Delete('flights/:id')
  deleteFlight(@Param('id') id: string) {
    return this.adminService.deleteFlight(id);
  }

  // --- Bookings Management ---
  @Get('bookings')
  getBookings() {
    return this.adminService.getBookings();
  }

  @Put('bookings/:id/status')
  updateBookingStatus(@Param('id') id: string, @Body('status') status: BookingStatus) {
    return this.adminService.updateBookingStatus(id, status);
  }

  @Post('bookings/:id/refund-process')
  processRefund(@Param('id') id: string, @Body('approve') approve: boolean) {
    return this.adminService.processRefund(id, approve);
  }
}
