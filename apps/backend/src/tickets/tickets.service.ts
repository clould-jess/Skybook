import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import * as QRCode from 'qrcode';

@Injectable()
export class TicketsService {
  private ticketsDir = path.join(__dirname, '..', '..', 'static', 'tickets');

  constructor(private prisma: PrismaService) {
    if (!fs.existsSync(this.ticketsDir)) {
      fs.mkdirSync(this.ticketsDir, { recursive: true });
    }
  }

  async generateTicketPdf(bookingId: string, passengerId: string): Promise<string> {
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
          where: { id: passengerId },
          include: {
            seat: true,
            ticket: true,
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const passenger = booking.passengers[0];
    if (!passenger) {
      throw new NotFoundException('Passenger not found on this booking');
    }

    const ticket = passenger.ticket;
    if (!ticket) {
      throw new NotFoundException('Ticket not found for this passenger');
    }

    const pdfFilename = `ticket-${booking.bookingReference}-${passenger.id}.pdf`;
    const outputPath = path.join(this.ticketsDir, pdfFilename);
    const relativeUrl = `/static/tickets/${pdfFilename}`;

    // Generate QR Code image buffer
    const qrCodeBase64 = await QRCode.toDataURL(ticket.qrCode);
    const qrCodeBuffer = Buffer.from(qrCodeBase64.replace(/^data:image\/png;base64,/, ''), 'base64');

    // Create PDF Document using PDFKit
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    // --- Header ---
    doc.rect(0, 0, 595, 120).fill('#1e3a8a'); // Dark Blue banner
    doc.fillColor('#ffffff').fontSize(26).font('Helvetica-Bold').text('SKYBOOK', 40, 35);
    doc.fontSize(10).font('Helvetica').text('BOARDING PASS / ELECTRONIC TICKET', 40, 70);
    doc.fontSize(12).font('Helvetica-Bold').text(`REF: ${booking.bookingReference}`, 420, 45, { align: 'right', width: 135 });
    doc.fontSize(10).font('Helvetica').text(`Issued: ${new Date(ticket.issueDate).toLocaleDateString()}`, 420, 65, { align: 'right', width: 135 });

    // --- Ticket Content Grid ---
    doc.fillColor('#1f2937'); // Dark text

    // Left Column: Passenger Info
    doc.fontSize(12).font('Helvetica-Bold').text('PASSENGER DETAILS', 40, 150);
    doc.moveTo(40, 165).lineTo(280, 165).stroke('#d1d5db');
    
    doc.fontSize(10).font('Helvetica-Bold').text('Name:', 40, 180).font('Helvetica').text(passenger.fullName, 120, 180);
    doc.font('Helvetica-Bold').text('Passport:', 40, 200).font('Helvetica').text(passenger.passportNumber, 120, 200);
    doc.font('Helvetica-Bold').text('Nationality:', 40, 220).font('Helvetica').text(passenger.nationality, 120, 220);
    doc.font('Helvetica-Bold').text('Class:', 40, 240).font('Helvetica').text(passenger.seat?.cabinClass || 'ECONOMY', 120, 240);
    doc.font('Helvetica-Bold').text('Seat:', 40, 260).font('Helvetica').text(passenger.seat?.seatNumber || 'N/A', 120, 260);

    // Right Column: Flight Info
    doc.fontSize(12).font('Helvetica-Bold').text('FLIGHT DETAILS', 315, 150);
    doc.moveTo(315, 165).lineTo(555, 165).stroke('#d1d5db');

    const f = booking.flight;
    doc.fontSize(10).font('Helvetica-Bold').text('Flight No:', 315, 180).font('Helvetica').text(f.flightNumber, 395, 180);
    doc.font('Helvetica-Bold').text('Airline:', 315, 200).font('Helvetica').text(f.airline.name, 395, 200);
    doc.font('Helvetica-Bold').text('Aircraft:', 315, 220).font('Helvetica').text(f.aircraft, 395, 220);
    doc.font('Helvetica-Bold').text('Status:', 315, 240).font('Helvetica').text(f.status, 395, 240);

    // --- Itinerary / Journey ---
    doc.rect(40, 310, 515, 80).fill('#f3f4f6');
    doc.fillColor('#111827');
    
    // Departure Details
    doc.fontSize(10).font('Helvetica-Bold').text('DEPARTURE', 50, 320);
    doc.fontSize(12).text(f.departureAirport.code, 50, 335);
    doc.fontSize(9).font('Helvetica').text(`${f.departureAirport.city}, ${f.departureAirport.country}`, 50, 350);
    doc.fontSize(9).text(new Date(f.departureTime).toLocaleString(), 50, 365);

    // Arrow in middle
    doc.fontSize(16).font('Helvetica-Bold').text('>>', 280, 335);

    // Arrival Details
    doc.fontSize(10).font('Helvetica-Bold').text('ARRIVAL', 380, 320);
    doc.fontSize(12).text(f.arrivalAirport.code, 380, 335);
    doc.fontSize(9).font('Helvetica').text(`${f.arrivalAirport.city}, ${f.arrivalAirport.country}`, 380, 350);
    doc.fontSize(9).text(new Date(f.arrivalTime).toLocaleString(), 380, 365);

    // --- Embed QR Code ---
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#1f2937').text('SCAN FOR SECURITY / MOBILE GATE ENTRY', 40, 420);
    doc.image(qrCodeBuffer, 40, 440, { width: 100 });

    // --- Terms ---
    doc.fontSize(8).font('Helvetica').fillColor('#6b7280')
      .text('1. Please arrive at the airport 3 hours before international departures and 2 hours for domestic flights.', 160, 450, { width: 395 })
      .text('2. Ensure passport is valid for at least 6 months from travel date and carry valid visas.', 160, 470, { width: 395 })
      .text('3. This ticket is non-transferable. Passenger name must match passport documentation exactly.', 160, 490, { width: 395 })
      .text('4. SkyBook services are subject to general airline carriage conditions and policies.', 160, 510, { width: 395 });

    // --- Footer ---
    doc.moveTo(40, 560).lineTo(555, 560).stroke('#e5e7eb');
    doc.fontSize(8).text('Thank you for booking with SkyBook! Have a safe and pleasant journey.', 40, 570, { align: 'center', width: 515 });

    doc.end();

    // Wait for the stream write to finish
    await new Promise<void>((resolve, reject) => {
      stream.on('finish', () => resolve());
      stream.on('error', reject);
    });

    // Update Ticket with PDF path
    await this.prisma.ticket.update({
      where: { id: ticket.id },
      data: { pdfPath: relativeUrl },
    });

    return relativeUrl;
  }
}
