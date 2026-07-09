import { Body, Controller, Get, Param, Post, Put, UseGuards, Request } from '@nestjs/common';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('bookings')
@UseGuards(JwtAuthGuard)
export class BookingsController {
  constructor(private bookingsService: BookingsService) {}

  @Post()
  create(@Request() req: any, @Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(req.user.sub, dto);
  }

  @Get()
  getMyBookings(@Request() req: any) {
    return this.bookingsService.getMyBookings(req.user.sub);
  }

  @Get(':id')
  getBookingDetails(@Request() req: any, @Param('id') bookingId: string) {
    return this.bookingsService.getBookingDetails(req.user.sub, bookingId);
  }

  @Post(':id/cancel')
  cancelBooking(@Request() req: any, @Param('id') bookingId: string) {
    return this.bookingsService.cancelBooking(req.user.sub, bookingId, req.user.role);
  }

  @Post(':id/refund')
  requestRefund(@Request() req: any, @Param('id') bookingId: string) {
    // For traveler user, requesting a refund cancels the booking and refunds it.
    return this.bookingsService.cancelBooking(req.user.sub, bookingId, req.user.role);
  }

  @Put(':id/passengers/:passengerId')
  modifyPassenger(
    @Request() req: any,
    @Param('id') bookingId: string,
    @Param('passengerId') passengerId: string,
    @Body() body: { fullName: string; passportNumber: string; nationality: string },
  ) {
    return this.bookingsService.modifyPassenger(req.user.sub, bookingId, passengerId, body);
  }
}
