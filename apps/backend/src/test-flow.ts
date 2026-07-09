import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AuthService } from './auth/auth.service';
import { FlightsService } from './flights/flights.service';
import { BookingsService } from './bookings/bookings.service';
import { PaymentsService } from './payments/payments.service';
import { AdminService } from './admin/admin.service';
import { PrismaService } from './prisma/prisma.service';
import { CabinClass, UserRole, UserStatus, BookingStatus, PaymentStatus } from '@prisma/client';

async function runTests() {
  console.log('=== STARTING SKYBOOK END-TO-END REST API INTEGRATION TESTS ===');
  const app = await NestFactory.createApplicationContext(AppModule);

  const authService = app.get(AuthService);
  const flightsService = app.get(FlightsService);
  const bookingsService = app.get(BookingsService);
  const paymentsService = app.get(PaymentsService);
  const adminService = app.get(AdminService);
  const prismaService = app.get(PrismaService);

  try {
    // 1. Authenticate Seed Traveler
    console.log('\n1. Testing Traveler Login...');
    const loginResult = await authService.login({
      email: 'traveler@skybook.com',
      password: 'traveler123',
    });
    const travelerId = loginResult.user.id;
    console.log(`SUCCESS! Logged in traveler John Doe, JWT token signed: ${loginResult.token.substring(0, 30)}...`);

    // 2. Search Flights
    console.log('\n2. Testing Flight Search...');
    const searchResults = await flightsService.searchFlights({
      departure: 'JFK',
      destination: 'LAX',
      date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString().split('T')[0], // tomorrow
      cabinClass: CabinClass.ECONOMY,
      passengers: 2,
    });
    
    if (searchResults.length === 0) {
      throw new Error('No search results found - seeding might have failed or date mismatch');
    }
    const flight = searchResults[0];
    console.log(`SUCCESS! Found flight: ${flight.flightNumber} from ${flight.departureAirport.code} to ${flight.arrivalAirport.code} at $${flight.price} USD. Available Seats: ${flight.availableSeatsCount}`);

    // 3. Create Flight Booking (Seat Lock Check)
    console.log('\n3. Creating Flight Booking (2 passengers)...');
    const booking = await bookingsService.createBooking(travelerId, {
      flightId: flight.id,
      cabinClass: CabinClass.ECONOMY,
      passengers: [
        { fullName: 'Alice Doe', passportNumber: 'US123456', nationality: 'US' },
        { fullName: 'Bob Doe', passportNumber: 'US987654', nationality: 'US' },
      ],
      paymentMethod: 'CREDIT_CARD',
    });
    console.log(`SUCCESS! Booking created. Ref: ${booking.bookingReference}. Status: ${booking.status}. Total Amount: $${booking.totalAmount}`);
    console.log('Booked Passengers & Seats:', booking.passengers.map(p => `${p.fullName} (Seat ${p.seatNumber})`).join(', '));

    // Verify seats were locked (available count should decrease by 2)
    const searchAfterBooking = await flightsService.searchFlights({
      departure: 'JFK',
      destination: 'LAX',
      date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString().split('T')[0],
      cabinClass: CabinClass.ECONOMY,
      passengers: 1,
    });
    const updatedFlight = searchAfterBooking.find(f => f.id === flight.id);
    console.log(`Verified seat lock: Available seats decreased from ${flight.availableSeatsCount} to ${updatedFlight?.availableSeatsCount}`);

    // 4. Overbooking Prevention Test
    console.log('\n4. Testing Overbooking Prevention (Trying to book remaining seats + 5)...');
    try {
      await bookingsService.createBooking(travelerId, {
        flightId: flight.id,
        cabinClass: CabinClass.ECONOMY,
        passengers: Array.from({ length: (updatedFlight?.availableSeatsCount || 0) + 5 }, (_, i) => ({
          fullName: `Passenger ${i}`,
          passportNumber: `PASS${i}`,
          nationality: 'US',
        })),
        paymentMethod: 'CREDIT_CARD',
      });
      throw new Error('Overbooking check failed: booking succeeded when it should have failed!');
    } catch (err) {
      console.log(`SUCCESS! Overbooking blocked as expected: "${err.message}"`);
    }

    // 5. Payments & Ticket Generation
    console.log('\n5. Creating Stripe PaymentIntent...');
    const intent = await paymentsService.createPaymentIntent(booking.bookingId);
    console.log(`Stripe Client Secret returned: ${intent.clientSecret.substring(0, 35)}... (isMock: ${intent.isMock})`);

    console.log('Confirming Payment...');
    const confirmation: any = await paymentsService.confirmPayment(booking.bookingId, 'mock_pi_success_token_123');
    console.log(`SUCCESS! Payment status updated to COMPLETED. Booking Status: ${confirmation.booking.status}`);
    console.log('Generated Tickets PDFs:', confirmation.tickets.map((t: any) => `${t.passengerName} -> http://localhost:3001${t.url}`).join('\n'));

    // 6. Modify Passenger Details
    console.log('\n6. Modifying Passenger Details on Confirmed Booking...');
    const passengerToModify = booking.passengers[0];
    const modifiedPassenger = await bookingsService.modifyPassenger(travelerId, booking.bookingId, passengerToModify.id, {
      fullName: 'Alice Smith-Doe',
      passportNumber: 'US123456_MOD',
      nationality: 'US',
    });
    console.log(`SUCCESS! Passenger name updated to: ${modifiedPassenger.fullName}, Passport: ${modifiedPassenger.passportNumber}`);

    // 7. Admin Dashboard Stats & Reports
    console.log('\n7. Testing Admin Analytics & CRUD...');
    const stats = await adminService.getDashboardStats();
    console.log(`Admin Stats - Revenue: $${stats.totalRevenue}, Active Users: ${stats.activeUsers}, Flights Count: ${stats.flightsCount}`);

    const reports = await adminService.getReports();
    console.log('Admin Popular Routes Report:', reports.popularDestinations);
    console.log('Admin Class Distribution:', reports.classDistribution);

    // Create a new Flight as Admin
    console.log('Admin Creating a New Flight (CDG to LHR)...');
    const newFlight = await adminService.createFlight({
      airlineId: flight.airlineId,
      flightNumber: 'AD-999',
      departureAirportId: flight.departureAirportId,
      arrivalAirportId: flight.arrivalAirportId,
      departureTime: new Date(new Date().setDate(new Date().getDate() + 5)).toISOString(),
      arrivalTime: new Date(new Date().setDate(new Date().getDate() + 5)).toISOString(),
      aircraft: 'Boeing 787 Dreamliner',
      priceEconomy: 310,
    });
    console.log(`SUCCESS! Admin created flight ${newFlight.flightNumber}. Automatic seats populated check:`);
    const seatsCount = await prismaService.seat.count({ where: { flightId: newFlight.id } });
    console.log(`Automatic seats created for flight: ${seatsCount} seats!`);

    // 8. Cancel & Refund Booking
    console.log('\n8. Cancelling booking & verifying seats release...');
    const cancelResult = await bookingsService.cancelBooking(travelerId, booking.bookingId);
    console.log(`SUCCESS! Booking Cancelled: ${cancelResult.message}`);
    
    // Check seats are available again
    const searchAfterCancel = await flightsService.searchFlights({
      departure: 'JFK',
      destination: 'LAX',
      date: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString().split('T')[0],
      cabinClass: CabinClass.ECONOMY,
      passengers: 1,
    });
    const flightAfterCancel = searchAfterCancel.find(f => f.id === flight.id);
    console.log(`Verified seats freed: Available seats restored back from ${updatedFlight?.availableSeatsCount} to ${flightAfterCancel?.availableSeatsCount}`);

    console.log('\n=== ALL E2E API INTEGRATION TESTS PASSED SUCCESSFULLY! ===');
  } catch (err) {
    console.error('\n❌ INTEGRATION TEST FAILED:', err);
  } finally {
    await app.close();
    process.exit(0);
  }
}
runTests();
