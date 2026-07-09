'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { API_URL } from '@/config';

interface Booking {
  id: string;
  bookingReference: string;
  status: string;
  flight: {
    flightNumber: string;
    departureAirport: { code: string; city: string };
    arrivalAirport: { code: string; city: string };
    departureTime: string;
    arrivalTime: string;
    airline: { name: string };
  };
  passengers: Array<{
    id: string;
    fullName: string;
    seat?: { seatNumber: string };
    ticket?: { pdfPath?: string; qrCode: string };
  }>;
  payments: Array<{ amount: number }>;
}

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { token } = useAuth();

  const ref = searchParams.get('ref') || '';
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      router.push('/login');
      return;
    }

    if (!ref) {
      router.push('/');
      return;
    }

    // Fetch traveler's bookings list and find the matching reference
    fetch(`${API_URL}/bookings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load bookings');
        return res.json();
      })
      .then((data: Booking[]) => {
        const found = data.find((b) => b.bookingReference === ref);
        if (!found) {
          throw new Error(`Booking reference ${ref} not found`);
        }
        setBooking(found);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [token, ref, router]);

  if (loading) {
    return <div className="text-center py-20 text-slate-400">Loading booking confirmation...</div>;
  }

  if (error || !booking) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="text-red-400 text-lg">Error: {error || 'Booking not found'}</div>
        <Link href="/" className="inline-block bg-blue-600 px-4 py-2 rounded-xl text-sm font-semibold">
          Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 bg-slate-950 flex-grow">
      {/* Success banner */}
      <div className="text-center space-y-4 mb-10">
        <div className="h-16 w-16 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center text-3xl mx-auto">
          ✓
        </div>
        <h2 className="text-3xl font-black text-white">Booking Confirmed!</h2>
        <p className="text-slate-400">
          Your flight reservation is complete. A confirmation email has been logged to the server logs.
        </p>
        <div className="inline-block bg-slate-900 border border-slate-800 rounded-2xl px-6 py-3">
          <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Booking Reference</span>
          <span className="text-xl font-black text-white tracking-widest">{booking.bookingReference}</span>
        </div>
      </div>

      {/* Flight & Passenger Cards */}
      <div className="space-y-6">
        {/* Flight summary */}
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Itinerary</h3>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <span className="text-xs text-slate-400 uppercase font-semibold">Carrier</span>
              <p className="text-sm font-bold text-white mt-0.5">{booking.flight.airline.name} &bull; {booking.flight.flightNumber}</p>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-semibold">Route</span>
              <p className="text-sm font-bold text-white mt-0.5">{booking.flight.departureAirport.city} ({booking.flight.departureAirport.code}) &rarr; {booking.flight.arrivalAirport.city} ({booking.flight.arrivalAirport.code})</p>
            </div>
            <div>
              <span className="text-xs text-slate-400 uppercase font-semibold">Departure Time</span>
              <p className="text-sm font-bold text-white mt-0.5">{new Date(booking.flight.departureTime).toLocaleString()}</p>
            </div>
          </div>
        </div>

        {/* Boarding passes / ticket list */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Boarding Passes & Tickets</h3>
          {booking.passengers.map((passenger) => (
            <div
              key={passenger.id}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col md:flex-row justify-between items-center gap-6"
            >
              <div className="flex items-center space-x-4 w-full md:w-auto">
                <div className="h-10 w-10 bg-blue-600/10 border border-blue-600/30 text-blue-400 rounded-full flex items-center justify-center font-bold text-sm">
                  {passenger.seat?.seatNumber || 'Seat'}
                </div>
                <div>
                  <h4 className="font-bold text-white text-base">{passenger.fullName}</h4>
                  <p className="text-xs text-slate-400">Seat {passenger.seat?.seatNumber || 'N/A'}</p>
                </div>
              </div>

              <div className="flex items-center space-x-4 w-full md:w-auto justify-end">
                {passenger.ticket?.pdfPath ? (
                  <a
                    href={`${API_URL}${passenger.ticket.pdfPath}`}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-blue-500/10"
                  >
                    Download PDF Ticket
                  </a>
                ) : (
                  <span className="text-xs text-slate-500">No PDF Generated</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-center pt-4">
          <Link
            href="/dashboard"
            className="bg-slate-900 border border-slate-800 hover:border-slate-700 text-white font-bold px-8 py-3.5 rounded-xl transition-all text-sm cursor-pointer"
          >
            Go to My Bookings Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-slate-400">Loading confirmation page...</div>}>
      <ConfirmationContent />
    </Suspense>
  );
}
