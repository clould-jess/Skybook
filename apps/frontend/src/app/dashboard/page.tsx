'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/config';

interface Passenger {
  id: string;
  fullName: string;
  passportNumber: string;
  nationality: string;
  seat?: { seatNumber: string };
  ticket?: { pdfPath?: string };
}

interface Booking {
  id: string;
  bookingReference: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
  flight: {
    flightNumber: string;
    departureAirport: { code: string; city: string; country: string };
    arrivalAirport: { code: string; city: string; country: string };
    departureTime: string;
    arrivalTime: string;
    airline: { name: string };
  };
  passengers: Passenger[];
  payments: Array<{ status: string; amount: number; paymentMethod: string }>;
}

export default function TravelerDashboard() {
  const { token, user } = useAuth();
  const router = useRouter();

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editing passenger state
  const [editingPassengerId, setEditingPassengerId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPassport, setEditPassport] = useState('');
  const [editNationality, setEditNationality] = useState('');
  const [editingBookingId, setEditingBookingId] = useState<string | null>(null);

  const fetchBookings = () => {
    if (!token) return;
    setLoading(true);
    fetch(`${API_URL}/bookings`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load bookings');
        return res.json();
      })
      .then((data) => {
        setBookings(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (!token) {
      router.push('/login');
      return;
    }
    fetchBookings();
  }, [token]);

  const handleCancelBooking = async (bookingId: string) => {
    if (!window.confirm('Are you sure you want to cancel this booking and request a refund? This action is irreversible.')) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/bookings/${bookingId}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Cancellation failed');
      }
      alert('Booking cancelled successfully and seats released. Refund processed.');
      fetchBookings();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  const handleEditClick = (bookingId: string, p: Passenger) => {
    setEditingBookingId(bookingId);
    setEditingPassengerId(p.id);
    setEditName(p.fullName);
    setEditPassport(p.passportNumber);
    setEditNationality(p.nationality);
  };

  const handleSavePassenger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBookingId || !editingPassengerId) return;

    try {
      const res = await fetch(`${API_URL}/bookings/${editingBookingId}/passengers/${editingPassengerId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: editName,
          passportNumber: editPassport,
          nationality: editNationality,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Failed to update passenger details');
      }

      setEditingPassengerId(null);
      setEditingBookingId(null);
      fetchBookings();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow bg-slate-950">
      <div className="border-b border-slate-800 pb-4 mb-8">
        <h2 className="text-3xl font-extrabold text-white">Traveler Dashboard</h2>
        <p className="text-sm text-slate-400 mt-1">View, manage, and edit your flight reservations.</p>
      </div>

      {error && (
        <div className="bg-red-900/30 border border-red-800 text-red-300 p-4 rounded-xl text-sm mb-6">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-20 text-slate-400">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-4">
          <p>You haven&apos;t booked any flights yet.</p>
          <button
            onClick={() => router.push('/')}
            className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-xl text-sm font-bold shadow-md shadow-blue-500/25 transition-all cursor-pointer"
          >
            Search & Book Flights Now
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {bookings.map((b) => (
            <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              {/* Header card info */}
              <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex flex-wrap justify-between items-center gap-4">
                <div className="flex items-center space-x-4">
                  <div>
                    <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Booking Reference</span>
                    <span className="text-base font-black text-white tracking-wider">{b.bookingReference}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider block">Booked On</span>
                    <span className="text-sm font-semibold text-slate-300">{new Date(b.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  {/* Status pills */}
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      b.status === 'CONFIRMED'
                        ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/40'
                        : b.status === 'PENDING'
                        ? 'bg-amber-950 text-amber-400 border border-amber-800/40'
                        : 'bg-red-950 text-red-400 border border-red-800/40'
                    }`}
                  >
                    {b.status}
                  </span>

                  {/* Cancel button */}
                  {b.status !== 'CANCELLED' && (
                    <button
                      onClick={() => handleCancelBooking(b.id)}
                      className="bg-red-950 hover:bg-red-900 border border-red-800/60 text-red-400 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Cancel & Refund
                    </button>
                  )}
                </div>
              </div>

              {/* Itinerary grid */}
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 border-b border-slate-800/80">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Departure</span>
                  <h4 className="text-lg font-bold text-white">{b.flight.departureAirport.code}</h4>
                  <p className="text-sm text-slate-300">{b.flight.departureAirport.city}, {b.flight.departureAirport.country}</p>
                  <p className="text-xs font-bold text-blue-400">{new Date(b.flight.departureTime).toLocaleString()}</p>
                </div>
                
                <div className="flex flex-col justify-center items-center text-center space-y-1">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{b.flight.airline.name}</span>
                  <span className="text-base font-black text-white">{b.flight.flightNumber}</span>
                  <span className="text-xs text-slate-400">&rarr;</span>
                </div>

                <div className="space-y-1 text-left md:text-right">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Arrival</span>
                  <h4 className="text-lg font-bold text-white">{b.flight.arrivalAirport.code}</h4>
                  <p className="text-sm text-slate-300">{b.flight.arrivalAirport.city}, {b.flight.arrivalAirport.country}</p>
                  <p className="text-xs font-bold text-blue-400">{new Date(b.flight.arrivalTime).toLocaleString()}</p>
                </div>
              </div>

              {/* Passenger list & tickets */}
              <div className="p-6 space-y-4">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Passengers & Boarding Passes</h4>
                
                <div className="grid grid-cols-1 gap-4">
                  {b.passengers.map((p) => (
                    <div key={p.id} className="bg-slate-950 border border-slate-800/80 p-4 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      {editingPassengerId === p.id ? (
                        <form onSubmit={handleSavePassenger} className="grid grid-cols-1 sm:grid-cols-4 gap-2 w-full">
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                            placeholder="Name"
                          />
                          <input
                            type="text"
                            required
                            value={editPassport}
                            onChange={(e) => setEditPassport(e.target.value)}
                            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                            placeholder="Passport"
                          />
                          <input
                            type="text"
                            required
                            value={editNationality}
                            onChange={(e) => setEditNationality(e.target.value)}
                            className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                            placeholder="Nationality"
                          />
                          <div className="flex space-x-2">
                            <button
                              type="submit"
                              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPassengerId(null)}
                              className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <>
                          <div>
                            <p className="text-sm font-bold text-white">{p.fullName}</p>
                            <p className="text-xs text-slate-400">Passport: {p.passportNumber} &bull; Nationality: {p.nationality}</p>
                            <p className="text-xs text-blue-400 font-semibold mt-1">Seat: {p.seat?.seatNumber || 'N/A'}</p>
                          </div>

                          <div className="flex items-center space-x-2">
                            {b.status !== 'CANCELLED' && (
                              <button
                                onClick={() => handleEditClick(b.id, p)}
                                className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                              >
                                Edit Details
                              </button>
                            )}

                            {p.ticket?.pdfPath && b.status === 'CONFIRMED' ? (
                              <a
                                href={`${API_URL}${p.ticket.pdfPath}`}
                                target="_blank"
                                rel="noreferrer"
                                className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
                              >
                                Download Ticket
                              </a>
                            ) : b.status === 'PENDING' ? (
                              <span className="text-xs text-amber-500 font-semibold">Awaiting Payment</span>
                            ) : null}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
