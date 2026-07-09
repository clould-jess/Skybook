'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/config';

interface Airport {
  id: string;
  code: string;
  name: string;
  city: string;
  country: string;
}

export default function SearchPage() {
  const router = useRouter();

  const [airports, setAirports] = useState<Airport[]>([]);
  const [departure, setDeparture] = useState('');
  const [destination, setDestination] = useState('');
  const [date, setDate] = useState('');
  const [cabinClass, setCabinClass] = useState('ECONOMY');
  const [passengers, setPassengers] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/flights/airports`)
      .then((res) => res.json())
      .then((data) => {
        setAirports(data);
        if (data.length >= 2) {
          setDeparture(data[0].code);
          setDestination(data[1].code);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load airports', err);
        setLoading(false);
      });

    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setDate(tomorrow.toISOString().split('T')[0]);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (departure === destination) {
      alert('Departure and Destination airports cannot be the same!');
      return;
    }
    const params = new URLSearchParams({
      departure,
      destination,
      date,
      cabinClass,
      passengers: passengers.toString(),
    });
    router.push(`/flights?${params.toString()}`);
  };

  return (
    <div className="relative min-h-[85vh] flex flex-col justify-center items-center px-4 bg-slate-950 overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl -z-10 animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl -z-10"></div>

      <div className="max-w-4xl w-full text-center space-y-6 mb-12">
        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-none">
          Explore the World with{' '}
          <span className="bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent">
            SkyBook
          </span>
        </h1>
        <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-400">
          Book flight tickets from top global airlines. Real-time availability, secure payments, and instant electronic boarding passes.
        </p>
      </div>

      <div className="max-w-4xl w-full bg-slate-900/80 backdrop-blur-md p-6 sm:p-8 rounded-3xl border border-slate-800 shadow-2xl">
        {loading ? (
          <div className="text-center text-slate-400 py-8">Loading flight locations...</div>
        ) : (
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Origin */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">From</label>
                <select
                  value={departure}
                  onChange={(e) => setDeparture(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-sm"
                >
                  {airports.map((ap) => (
                    <option key={ap.id} value={ap.code}>
                      {ap.city} ({ap.code}) - {ap.name.substring(0, 20)}...
                    </option>
                  ))}
                </select>
              </div>

              {/* Destination */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">To</label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-3 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-sm"
                >
                  {airports.map((ap) => (
                    <option key={ap.id} value={ap.code}>
                      {ap.city} ({ap.code}) - {ap.name.substring(0, 20)}...
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Depart Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                />
              </div>

              {/* Cabin Class & Passengers */}
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Class</label>
                  <select
                    value={cabinClass}
                    onChange={(e) => setCabinClass(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-3 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-xs"
                  >
                    <option value="ECONOMY">Economy</option>
                    <option value="PREMIUM_ECONOMY">Premium Eco</option>
                    <option value="BUSINESS">Business</option>
                    <option value="FIRST_CLASS">First Class</option>
                  </select>
                </div>

                <div className="flex flex-col">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Travellers</label>
                  <input
                    type="number"
                    min={1}
                    max={9}
                    value={passengers}
                    onChange={(e) => setPassengers(Math.max(1, Number(e.target.value)))}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-8 py-3.5 rounded-xl shadow-lg shadow-blue-500/25 transition-all text-sm w-full md:w-auto cursor-pointer"
              >
                Search Flights
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
