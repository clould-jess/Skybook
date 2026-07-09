import { PrismaClient, UserRole, UserStatus, CabinClass, FlightStatus } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';
import 'dotenv/config';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Clearing existing data...');
  await prisma.ticket.deleteMany({});
  await prisma.passenger.deleteMany({});
  await prisma.payment.deleteMany({});
  await prisma.booking.deleteMany({});
  await prisma.seat.deleteMany({});
  await prisma.flight.deleteMany({});
  await prisma.airport.deleteMany({});
  await prisma.airline.deleteMany({});
  await prisma.user.deleteMany({});

  console.log('Seeding users...');
  const saltRounds = 10;
  
  const adminPassword = await bcrypt.hash('admin123', saltRounds);
  const staffPassword = await bcrypt.hash('staff123', saltRounds);
  const agencyPassword = await bcrypt.hash('agency123', saltRounds);
  const travelerPassword = await bcrypt.hash('traveler123', saltRounds);

  const admin = await prisma.user.create({
    data: {
      name: 'System Admin',
      email: 'admin@skybook.com',
      password: adminPassword,
      phone: '+1234567890',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });

  const staff = await prisma.user.create({
    data: {
      name: 'Airline Staff User',
      email: 'staff@skybook.com',
      password: staffPassword,
      phone: '+1987654321',
      role: UserRole.AIRLINE_STAFF,
      status: UserStatus.ACTIVE,
    },
  });

  const agency = await prisma.user.create({
    data: {
      name: 'Global Travel Agency',
      email: 'agency@skybook.com',
      password: agencyPassword,
      phone: '+1555666777',
      role: UserRole.AGENCY,
      status: UserStatus.ACTIVE,
    },
  });

  const traveler = await prisma.user.create({
    data: {
      name: 'John Doe',
      email: 'traveler@skybook.com',
      password: travelerPassword,
      phone: '+1222333444',
      role: UserRole.TRAVELER,
      status: UserStatus.ACTIVE,
    },
  });

  console.log('Seeding airports...');
  const jfk = await prisma.airport.create({
    data: {
      code: 'JFK',
      name: 'John F. Kennedy International Airport',
      city: 'New York',
      country: 'United States',
      timeZone: 'EST',
    },
  });

  const lax = await prisma.airport.create({
    data: {
      code: 'LAX',
      name: 'Los Angeles International Airport',
      city: 'Los Angeles',
      country: 'United States',
      timeZone: 'PST',
    },
  });

  const lhr = await prisma.airport.create({
    data: {
      code: 'LHR',
      name: 'London Heathrow Airport',
      city: 'London',
      country: 'United Kingdom',
      timeZone: 'GMT',
    },
  });

  const cdg = await prisma.airport.create({
    data: {
      code: 'CDG',
      name: 'Charles de Gaulle Airport',
      city: 'Paris',
      country: 'France',
      timeZone: 'CET',
    },
  });

  console.log('Seeding airlines...');
  const skyAirways = await prisma.airline.create({
    data: {
      name: 'Sky Airways',
      logo: '/logos/sky_airways.png',
      country: 'United States',
      status: 'ACTIVE',
    },
  });

  const blueJet = await prisma.airline.create({
    data: {
      name: 'Blue Jet',
      logo: '/logos/blue_jet.png',
      country: 'United Kingdom',
      status: 'ACTIVE',
    },
  });

  const transGlobal = await prisma.airline.create({
    data: {
      name: 'TransGlobal',
      logo: '/logos/trans_global.png',
      country: 'France',
      status: 'ACTIVE',
    },
  });

  console.log('Seeding flights and seats...');
  const baseDate = new Date();
  
  // Helper to add days to current date
  const addDays = (date: Date, days: number) => {
    const copy = new Date(date);
    copy.setDate(copy.getDate() + days);
    return copy;
  };

  const flightData = [
    {
      airlineId: skyAirways.id,
      flightNumber: 'SA-101',
      departureAirportId: jfk.id,
      arrivalAirportId: lax.id,
      departureTime: addDays(baseDate, 1),
      arrivalTime: addDays(baseDate, 1),
      aircraft: 'Boeing 737-800',
      priceEconomy: 250,
      pricePremiumEconomy: 400,
      priceBusiness: 800,
      priceFirstClass: 1500,
    },
    {
      airlineId: skyAirways.id,
      flightNumber: 'SA-102',
      departureAirportId: lax.id,
      arrivalAirportId: jfk.id,
      departureTime: addDays(baseDate, 2),
      arrivalTime: addDays(baseDate, 2),
      aircraft: 'Boeing 737-800',
      priceEconomy: 270,
      pricePremiumEconomy: 420,
      priceBusiness: 850,
      priceFirstClass: 1600,
    },
    {
      airlineId: blueJet.id,
      flightNumber: 'BJ-202',
      departureAirportId: jfk.id,
      arrivalAirportId: lhr.id,
      departureTime: addDays(baseDate, 3),
      arrivalTime: addDays(baseDate, 3),
      aircraft: 'Boeing 777-300ER',
      priceEconomy: 450,
      pricePremiumEconomy: 700,
      priceBusiness: 1500,
      priceFirstClass: 3000,
    },
    {
      airlineId: transGlobal.id,
      flightNumber: 'TG-303',
      departureAirportId: lhr.id,
      arrivalAirportId: cdg.id,
      departureTime: addDays(baseDate, 4),
      arrivalTime: addDays(baseDate, 4),
      aircraft: 'Airbus A320neo',
      priceEconomy: 120,
      pricePremiumEconomy: 180,
      priceBusiness: 350,
      priceFirstClass: null,
    },
    {
      airlineId: transGlobal.id,
      flightNumber: 'TG-404',
      departureAirportId: cdg.id,
      arrivalAirportId: jfk.id,
      departureTime: addDays(baseDate, 5),
      arrivalTime: addDays(baseDate, 5),
      aircraft: 'Airbus A350-900',
      priceEconomy: 500,
      pricePremiumEconomy: 780,
      priceBusiness: 1800,
      priceFirstClass: 3500,
    },
  ];

  for (const f of flightData) {
    // Set arrival time 6 hours after departure for US-Europe, or 2 hours for LHR-CDG
    const arrival = new Date(f.departureTime);
    if (f.flightNumber === 'TG-303') {
      arrival.setHours(arrival.getHours() + 2);
    } else {
      arrival.setHours(arrival.getHours() + 6);
    }

    const flight = await prisma.flight.create({
      data: {
        airlineId: f.airlineId,
        flightNumber: f.flightNumber,
        departureAirportId: f.departureAirportId,
        arrivalAirportId: f.arrivalAirportId,
        departureTime: f.departureTime,
        arrivalTime: arrival,
        aircraft: f.aircraft,
        priceEconomy: f.priceEconomy,
        pricePremiumEconomy: f.pricePremiumEconomy,
        priceBusiness: f.priceBusiness,
        priceFirstClass: f.priceFirstClass,
        status: FlightStatus.SCHEDULED,
      },
    });

    // Create seats for this flight
    // Let's create:
    // Business: 1A, 1B, 2A, 2B
    // Economy: 3A, 3B, 3C, 3D, 4A, 4B, 4C, 4D, 5A, 5B, 5C, 5D, 6A, 6B, 6C, 6D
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

    await prisma.seat.createMany({
      data: seats.map((s) => ({
        flightId: flight.id,
        seatNumber: s.seatNumber,
        cabinClass: s.cabinClass,
        availability: true,
      })),
    });
  }

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
