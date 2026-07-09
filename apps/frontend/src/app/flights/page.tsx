'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/config';

interface Flight {
  id: string;
  flightNumber: string;
  airlineId: string;
  airline: {
    id: string;
    name: string;
    logo?: string;
  };
  departureAirport: {
    code: string;
    city: string;
  };
  arrivalAirport: {
    code: string;
    city: string;
  };
  departureTime: string;
  arrivalTime: string;
  aircraft: string;
  price: number;
  availableSeatsCount: number;
  durationMinutes: number;
}

function FlightsResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();

  const departure = searchParams.get('departure') || '';
  const destination = searchParams.get('destination') || '';
  const date = searchParams.get('date') || '';
  const cabinClass = searchParams.get('cabinClass') || 'ECONOMY';
  const passengers = searchParams.get('passengers') || '1';

  const [flights, setFlights] = useState<Flight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filters & Sorting state
  const [sortBy, setSortBy] = useState<'price' | 'duration'>('price');
  const [maxPrice, setMaxPrice] = useState(5000);
  const [selectedAirlineId, setSelectedAirlineId] = useState('ALL');

  useEffect(() => {
    if (!departure || !destination || !date) return;
    setLoading(true);
    setError('');

    const url = new URL(`${API_URL}/flights/search`);
    url.searchParams.append('departure', departure);
    url.searchParams.append('destination', destination);
    url.searchParams.append('date', date);
    url.searchParams.append('cabinClass', cabinClass);
    url.searchParams.append('passengers', passengers);

    fetch(url.toString())
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load flights');
        return res.json();
      })
      .then((data) => {
        setFlights(data);
        // Find max price to initialize slider
        if (data.length > 0) {
          const prices = data.map((f: Flight) => f.price);
          setMaxPrice(Math.max(...prices));
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [departure, destination, date, cabinClass, passengers]);

  // Unique airlines for filter dropdown
  const airlines = Array.from(new Set(flights.map(f => JSON.stringify(f.airline)))).map(s => JSON.parse(s));

  // Apply filters and sorting
  const filteredFlights = flights
    .filter((f) => f.price <= maxPrice)
    .filter((f) => selectedAirlineId === 'ALL' || f.airlineId === selectedAirlineId);

  const sortedFlights = [...filteredFlights].sort((a, b) => {
    if (sortBy === 'price') return a.price - b.price;
    if (sortBy === 'duration') return a.durationMinutes - b.durationMinutes;
    return 0;
  });

  const handleSelectFlight = (flight: Flight) => {
    sessionStorage.setItem('selected_flight', JSON.stringify(flight));
    sessionStorage.setItem('selected_cabin_class', cabinClass);
    sessionStorage.setItem('selected_passengers_count', passengers);

    if (!user) {
      router.push(`/login?redirect=/bookings/checkout`);
    } else {
      router.push('/bookings/checkout');
    }
  };

  const formatDuration = (mins: number) => {
    const hours = Math.floor(mins / 60);
    const minutes = mins % 60;
    return `${hours}h ${minutes}m`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow">
      {/* Active Search Summary Banner */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl mb-8 flex flex-wrap justify-between items-center">
        <div>
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Your Search</span>
          <h2 className="text-lg font-bold text-white flex items-center space-x-2 mt-1">
            <span>{departure}</span>
            <span className="text-slate-500 font-normal">&rarr;</span>
            <span>{destination}</span>
            <span className="text-slate-500 font-normal">|</span>
            <span className="text-slate-300 font-semibold">{new Date(date).toLocaleDateString()}</span>
            <span className="text-slate-500 font-normal">|</span>
            <span className="text-slate-300 font-semibold">{cabinClass}</span>
            <span className="text-slate-500 font-normal">|</span>
            <span className="text-slate-300 font-semibold">{passengers} Traveler(s)</span>
          </h2>
        </div>
        <button
          onClick={() => router.push('/')}
          className="mt-4 sm:mt-0 bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 border border-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Change Search
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Filters */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 border-b border-slate-800 pb-2">Filters</h3>
            
            {/* Airline Filter */}
            <div className="mb-6">
              <label className="block text-xs font-semibold text-slate-400 mb-2 uppercase">Airline</label>
              <select
                value={selectedAirlineId}
                onChange={(e) => setSelectedAirlineId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-xs"
              >
                <option value="ALL">All Airlines</option>
                {airlines.map((a: any) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>

            {/* Price Filter */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-slate-400 uppercase">Max Budget</label>
                <span className="text-xs font-bold text-white">${maxPrice}</span>
              </div>
              <input
                type="range"
                min={100}
                max={5000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Search Results */}
        <div className="lg:col-span-3 space-y-4">
          {/* Sorting Header */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs text-slate-400">Showing {sortedFlights.length} flights</span>
            <div className="flex items-center space-x-2 text-xs">
              <span className="text-slate-400">Sort by:</span>
              <button
                onClick={() => setSortBy('price')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer font-semibold ${sortBy === 'price' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
              >
                Price (Cheapest)
              </button>
              <button
                onClick={() => setSortBy('duration')}
                className={`px-3 py-1.5 rounded-lg cursor-pointer font-semibold ${sortBy === 'duration' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}
              >
                Duration (Fastest)
              </button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-20 text-slate-400">Searching for flights...</div>
          ) : error ? (
            <div className="text-center py-20 text-red-400">Error: {error}</div>
          ) : sortedFlights.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
              No matching flights found for the selected route, date, and filter settings.
            </div>
          ) : (
            sortedFlights.map((f) => (
              <div
                key={f.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row justify-between items-center hover:border-slate-700 transition-all shadow-md gap-6"
              >
                {/* Airline & Aircraft */}
                <div className="flex items-center space-x-4 w-full md:w-auto">
                  <div className="h-12 w-12 bg-slate-800 rounded-xl flex items-center justify-center border border-slate-700 text-xs font-bold text-slate-300">
                    ✈
                  </div>
                  <div>
                    <h4 className="font-bold text-white text-base">{f.airline.name}</h4>
                    <p className="text-xs text-slate-400">{f.flightNumber} &bull; {f.aircraft}</p>
                  </div>
                </div>

                {/* Journey times / codes */}
                <div className="flex items-center justify-between space-x-6 w-full md:w-auto text-center md:text-left">
                  {/* Depart */}
                  <div>
                    <h5 className="text-lg font-bold text-white">{new Date(f.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</h5>
                    <p className="text-sm font-semibold text-slate-300">{f.departureAirport.code}</p>
                  </div>

                  {/* Arrow and duration */}
                  <div className="flex flex-col items-center">
                    <span className="text-xs text-slate-400">{formatDuration(f.durationMinutes)}</span>
                    <span className="text-slate-500">&rarr;</span>
                    <span className="text-xs text-slate-500 uppercase tracking-widest font-bold">nonstop</span>
                  </div>

                  {/* Arrive */}
                  <div>
                    <h5 className="text-lg font-bold text-white">{new Date(f.arrivalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</h5>
                    <p className="text-sm font-semibold text-slate-300">{f.arrivalAirport.code}</p>
                  </div>
                </div>

                {/* Price and Action */}
                <div className="flex items-center justify-between md:justify-end md:space-x-8 w-full md:w-auto border-t md:border-t-0 border-slate-800 pt-4 md:pt-0">
                  <div className="text-left md:text-right">
                    <span className="text-xs text-slate-400 uppercase tracking-wider block">Price</span>
                    <span className="text-2xl font-black text-white">${f.price}</span>
                  </div>
                  <button
                    onClick={() => handleSelectFlight(f)}
                    className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md shadow-blue-500/15 cursor-pointer text-sm"
                  >
                    Select Flight
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default function FlightsResultsPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 text-slate-400">Loading flight results...</div>}>
      <FlightsResultsContent />
    </Suspense>
  );
}
