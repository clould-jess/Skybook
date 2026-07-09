import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TicketsService } from '../tickets/tickets.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BookingStatus, PaymentStatus } from '@prisma/client';
import Stripe from 'stripe';

@Injectable()
export class PaymentsService {
  private stripe: Stripe;

  constructor(
    private prisma: PrismaService,
    private ticketsService: TicketsService,
    private notificationsService: NotificationsService,
  ) {
    const stripeKey = process.env.STRIPE_SECRET_KEY || 'sk_test_mock';
    this.stripe = new Stripe(stripeKey, {
      apiVersion: '2025-01-15' as any, // use safe fallback or cast
    });
  }

  async createPaymentIntent(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        payments: {
          where: { status: PaymentStatus.PENDING },
        },
        user: true,
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const pendingPayment = booking.payments[0];
    if (!pendingPayment) {
      throw new BadRequestException('No pending payment found for this booking');
    }

    let clientSecret = '';
    let isMock = false;

    try {
      if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY.includes('Mock')) {
        throw new Error('Using mock Stripe key');
      }

      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(pendingPayment.amount * 100), // Stripe takes amounts in cents
        currency: pendingPayment.currency.toLowerCase(),
        metadata: { bookingId: booking.id },
      });
      
      clientSecret = paymentIntent.client_secret || '';
      
      // Update payment record with intent ID
      await this.prisma.payment.update({
        where: { id: pendingPayment.id },
        data: { stripePaymentIntentId: paymentIntent.id },
      });
    } catch (err) {
      console.log(`[STRIPE WARNING] ${err.message}. Falling back to Mock PaymentIntent.`);
      clientSecret = `mock_stripe_secret_for_booking_${booking.id}_payment_${pendingPayment.id}`;
      isMock = true;

      // Update payment record with mock intent ID
      await this.prisma.payment.update({
        where: { id: pendingPayment.id },
        data: { stripePaymentIntentId: `mock_pi_${booking.id}` },
      });
    }

    return {
      clientSecret,
      amount: pendingPayment.amount,
      currency: pendingPayment.currency,
      isMock,
      bookingRef: booking.bookingReference,
    };
  }

  async confirmPayment(bookingId: string, stripePaymentIntentId?: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        user: true,
        flight: {
          include: {
            departureAirport: true,
            arrivalAirport: true,
            airline: true,
          },
        },
        passengers: true,
        payments: {
          where: { status: PaymentStatus.PENDING },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status === BookingStatus.CONFIRMED) {
      return { message: 'Booking already confirmed', booking };
    }

    const pendingPayment = booking.payments[0];
    if (!pendingPayment) {
      throw new BadRequestException('No pending payment found to confirm');
    }

    // Run confirmations in transaction
    return this.prisma.$transaction(async (tx) => {
      // 1. Update Booking status to CONFIRMED
      const confirmedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: { status: BookingStatus.CONFIRMED },
      });

      // 2. Update Payment status to COMPLETED
      await tx.payment.update({
        where: { id: pendingPayment.id },
        data: {
          status: PaymentStatus.COMPLETED,
          stripePaymentIntentId: stripePaymentIntentId || pendingPayment.stripePaymentIntentId || `mock_pi_${bookingId}`,
        },
      });

      // 3. Generate tickets PDFs for all passengers
      const ticketUrls = [];
      for (const passenger of booking.passengers) {
        const ticketUrl = await this.ticketsService.generateTicketPdf(bookingId, passenger.id);
        ticketUrls.push({
          passengerName: passenger.fullName,
          url: ticketUrl,
        });
      }

      // 4. Send Confirmation Email with ticket links
      const ticketLinksHtml = ticketUrls.map(t => 
        `<div style="margin: 10px 0; padding: 10px; background: #f3f4f6; border-radius: 4px;">
           <span style="font-weight: bold;">${t.passengerName}</span> - 
           <a href="http://localhost:3001${t.url}" style="color: #3b82f6; text-decoration: underline;">Download PDF Ticket</a>
         </div>`
      ).join('');

      const emailHtml = `
        <h2 style="color: #1e3a8a;">Your Booking is Confirmed!</h2>
        <p>Dear ${booking.user.name},</p>
        <p>Thank you for booking with SkyBook. Your flight reservation is confirmed. Details below:</p>
        
        <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
          <tr style="background: #f8fafc;">
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: left;">Booking Reference</th>
            <td style="padding: 8px; border: 1px solid #e2e8f0;">${booking.bookingReference}</td>
          </tr>
          <tr>
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: left;">Flight Number</th>
            <td style="padding: 8px; border: 1px solid #e2e8f0;">${booking.flight.flightNumber} (${booking.flight.airline.name})</td>
          </tr>
          <tr style="background: #f8fafc;">
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: left;">Route</th>
            <td style="padding: 8px; border: 1px solid #e2e8f0;">${booking.flight.departureAirport.code} (${booking.flight.departureAirport.city}) &rarr; ${booking.flight.arrivalAirport.code} (${booking.flight.arrivalAirport.city})</td>
          </tr>
          <tr>
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: left;">Departure Time</th>
            <td style="padding: 8px; border: 1px solid #e2e8f0;">${new Date(booking.flight.departureTime).toLocaleString()}</td>
          </tr>
          <tr style="background: #f8fafc;">
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: left;">Total Paid</th>
            <td style="padding: 8px; border: 1px solid #e2e8f0;">$${pendingPayment.amount.toFixed(2)} USD</td>
          </tr>
        </table>

        <h3>E-Tickets & Boarding Passes</h3>
        <p>Please download your boarding passes before departure:</p>
        ${ticketLinksHtml}
        
        <p>Have a wonderful trip!</p>
        <p>Best regards,<br/>The SkyBook Team</p>
      `;

      await this.notificationsService.sendEmail(
        booking.user.email,
        `SkyBook Booking Confirmation - Ref: ${booking.bookingReference}`,
        emailHtml,
      );

      return {
        message: 'Payment confirmed and tickets generated successfully',
        booking: confirmedBooking,
        tickets: ticketUrls,
      };
    });
  }
}
