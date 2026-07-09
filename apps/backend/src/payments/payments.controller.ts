import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('payments')
@UseGuards(JwtAuthGuard)
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('create-intent')
  createIntent(@Body('bookingId') bookingId: string) {
    return this.paymentsService.createPaymentIntent(bookingId);
  }

  @Post('confirm')
  confirm(
    @Body('bookingId') bookingId: string,
    @Body('paymentIntentId') paymentIntentId?: string,
  ) {
    return this.paymentsService.confirmPayment(bookingId, paymentIntentId);
  }
}
