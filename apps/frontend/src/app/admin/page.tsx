'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/config';

interface Airport {
  id: string;
  code: string;
  name: string;
  city: string;
  country: string;
  timeZone: string;
}

interface Airline {
  id: string;
  name: string;
  logo?: string;
  country: string;
  status: string;
}

interface Flight {
  id: string;
  flightNumber: string;
  airline: { name: string };
  departureAirport: { code: string; city: string };
  arrivalAirport: { code: string; city: string };
  departureTime: string;
  arrivalTime: string;
  aircraft: string;
  priceEconomy: number;
}

interface Booking {
  id: string;
  bookingReference: string;
  status: string;
  createdAt: string;
  user: { name: string; email: string };
  flight: { flightNumber: string };
  passengers: Array<{ fullName: string }>;
  payments: Array<{ amount: number; status: string }>;
}

interface ChartItem {
  name: string;
  value: number;
}

export default function AdminPortal() {
  const { token, user } = useAuth();
  const router = useRouter();

  // Navigation tab state
  const [activeTab, setActiveTab] = useState<'metrics' | 'flights' | 'airports' | 'airlines' | 'bookings'>('metrics');

  // API Data states
  const [stats, setStats] = useState({
    totalBookings: 0,
    dailySales: 0,
    activeUsers: 0,
    totalRevenue: 0,
    flightsCount: 0,
    paymentsCount: 0,
    refundRequests: 0,
  });

  const [reports, setReports] = useState<{
    monthlyRevenue: ChartItem[];
    popularDestinations: ChartItem[];
    classDistribution: ChartItem[];
  }>({
    monthlyRevenue: [],
    popularDestinations: [],
    classDistribution: [],
  });

  const [airports, setAirports] = useState<Airport[]>([]);
  const [airlines, setAirlines] = useState<Airline[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  // Forms inputs
  const [airportForm, setAirportForm] = useState({ code: '', name: '', city: '', country: '', timeZone: 'GMT' });
  const [airlineForm, setAirlineForm] = useState({ name: '', logo: '', country: '', status: 'ACTIVE' });
  const [flightForm, setFlightForm] = useState({
    airlineId: '',
    flightNumber: '',
    departureAirportId: '',
    arrivalAirportId: '',
    departureTime: '',
    arrivalTime: '',
    aircraft: '',
    priceEconomy: 200,
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    // Gate access to ADMIN and AIRLINE_STAFF
    if (!token || !user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'ADMIN' && user.role !== 'AIRLINE_STAFF') {
      router.push('/');
      return;
    }

    loadAdminData();
  }, [token, user]);

  const loadAdminData = async () => {
    if (!token) return;
    setLoading(true);
    try {
      // 1. Fetch dashboard stats
      const statsRes = await fetch(`${API_URL}/admin/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const statsData = await statsRes.json();
      setStats(statsData);

      // 2. Fetch reports
      const reportsRes = await fetch(`${API_URL}/admin/reports`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const reportsData = await reportsRes.json();
      setReports(reportsData);

      // 3. Fetch list tables
      const airportsRes = await fetch(`${API_URL}/admin/airports`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAirports(await airportsRes.json());

      const airlinesRes = await fetch(`${API_URL}/admin/airlines`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const airlinesData = await airlinesRes.json();
      setAirlines(airlinesData);
      if (airlinesData.length > 0) {
        setFlightForm(prev => ({ ...prev, airlineId: airlinesData[0].id }));
      }

      const flightsRes = await fetch(`${API_URL}/admin/flights`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setFlights(await flightsRes.json());

      const bookingsRes = await fetch(`${API_URL}/admin/bookings`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setBookings(await bookingsRes.json());

      setLoading(false);
    } catch (err) {
      console.error('Failed to load admin portal details', err);
      setLoading(false);
    }
  };

  const handleCreateAirport = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/airports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(airportForm),
      });
      if (!res.ok) throw new Error('Failed to create airport');
      alert('Airport created successfully!');
      setAirportForm({ code: '', name: '', city: '', country: '', timeZone: 'GMT' });
      loadAdminData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateAirline = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/airlines`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(airlineForm),
      });
      if (!res.ok) throw new Error('Failed to create airline');
      alert('Airline created successfully!');
      setAirlineForm({ name: '', logo: '', country: '', status: 'ACTIVE' });
      loadAdminData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flightForm.departureAirportId || !flightForm.arrivalAirportId) {
      alert('Please select both Departure and Arrival airports');
      return;
    }
    if (flightForm.departureAirportId === flightForm.arrivalAirportId) {
      alert('Departure and Arrival airports cannot be the same');
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/admin/flights`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(flightForm),
      });
      if (!res.ok) throw new Error('Failed to create flight');
      alert('Flight created successfully with automatic seats allocated!');
      loadAdminData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleApproveRefund = async (bookingId: string) => {
    if (!window.confirm('Are you sure you want to approve this refund? This will release the seats and cancel the reservation.')) {
      return;
    }
    try {
      const res = await fetch(`${API_URL}/admin/bookings/${bookingId}/refund-process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ approve: true }),
      });
      if (!res.ok) throw new Error('Refund processing failed');
      alert('Refund approved and completed!');
      loadAdminData();
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-slate-400">Loading Admin Dashboard...</div>;
  }

  // Find max value in charts to scale bars
  const maxRevenue = reports.monthlyRevenue.length > 0 ? Math.max(...reports.monthlyRevenue.map(r => r.value)) : 1;
  const maxDestination = reports.popularDestinations.length > 0 ? Math.max(...reports.popularDestinations.map(r => r.value)) : 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow bg-slate-950">
      <div className="border-b border-slate-800 pb-4 mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-white">Admin Management Portal</h2>
          <p className="text-sm text-slate-400 mt-1">Platform operations, analytics, flight configuration, and bookings.</p>
        </div>

        {/* Tab Headers */}
        <div className="flex bg-slate-900 border border-slate-800 p-1.5 rounded-xl space-x-1 text-xs">
          <button
            onClick={() => setActiveTab('metrics')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer transition-all ${activeTab === 'metrics' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Analytics & KPIs
          </button>
          <button
            onClick={() => setActiveTab('flights')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer transition-all ${activeTab === 'flights' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Flights
          </button>
          <button
            onClick={() => setActiveTab('airports')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer transition-all ${activeTab === 'airports' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Airports
          </button>
          <button
            onClick={() => setActiveTab('airlines')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer transition-all ${activeTab === 'airlines' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Airlines
          </button>
          <button
            onClick={() => setActiveTab('bookings')}
            className={`px-4 py-2 rounded-lg font-bold cursor-pointer transition-all ${activeTab === 'bookings' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Bookings List
          </button>
        </div>
      </div>

      {/* METRICS & REPORTS TAB */}
      {activeTab === 'metrics' && (
        <div className="space-y-8">
          {/* KPI Widget Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Total Revenue</span>
              <span className="text-2xl font-black text-white mt-1 block">${stats.totalRevenue.toLocaleString()} USD</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Total Bookings</span>
              <span className="text-2xl font-black text-white mt-1 block">{stats.totalBookings}</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Active Accounts</span>
              <span className="text-2xl font-black text-white mt-1 block">{stats.activeUsers}</span>
            </div>
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">Refunded Bookings</span>
              <span className="text-2xl font-black text-white mt-1 block">{stats.refundRequests}</span>
            </div>
          </div>

          {/* SVG Data Charts */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Monthly Revenue Chart */}
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6">Revenue Growth</h3>
              {reports.monthlyRevenue.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs">No revenue data generated yet</div>
              ) : (
                <div className="space-y-4">
                  {reports.monthlyRevenue.map((r, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-300">{r.name}</span>
                        <span className="text-white font-bold">${r.value.toLocaleString()}</span>
                      </div>
                      <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${Math.max(5, (r.value / maxRevenue) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Popular Destinations Chart */}
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl">
              <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6">Popular Destinations (Arrivals)</h3>
              {reports.popularDestinations.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-xs">No bookings completed yet</div>
              ) : (
                <div className="space-y-4">
                  {reports.popularDestinations.map((r, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-300">{r.name}</span>
                        <span className="text-white font-bold">{r.value} Passenger(s)</span>
                      </div>
                      <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.max(5, (r.value / maxDestination) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FLIGHTS CRUD TAB */}
      {activeTab === 'flights' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Create Flight Form */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 h-fit">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Add New Flight</h3>
            <form onSubmit={handleCreateFlight} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Airline</label>
                <select
                  value={flightForm.airlineId}
                  onChange={(e) => setFlightForm({ ...flightForm, airlineId: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-xs"
                >
                  <option value="">Select Airline</option>
                  {airlines.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Flight Number</label>
                <input
                  type="text"
                  required
                  value={flightForm.flightNumber}
                  onChange={(e) => setFlightForm({ ...flightForm, flightNumber: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="SA-999"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Origin</label>
                  <select
                    value={flightForm.departureAirportId}
                    onChange={(e) => setFlightForm({ ...flightForm, departureAirportId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-xs"
                  >
                    <option value="">Select</option>
                    {airports.map((ap) => (
                      <option key={ap.id} value={ap.id}>{ap.code}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Destination</label>
                  <select
                    value={flightForm.arrivalAirportId}
                    onChange={(e) => setFlightForm({ ...flightForm, arrivalAirportId: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500 cursor-pointer text-xs"
                  >
                    <option value="">Select</option>
                    {airports.map((ap) => (
                      <option key={ap.id} value={ap.id}>{ap.code}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Depart Date/Time</label>
                <input
                  type="datetime-local"
                  required
                  value={flightForm.departureTime}
                  onChange={(e) => setFlightForm({ ...flightForm, departureTime: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Arrival Date/Time</label>
                <input
                  type="datetime-local"
                  required
                  value={flightForm.arrivalTime}
                  onChange={(e) => setFlightForm({ ...flightForm, arrivalTime: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Aircraft</label>
                <input
                  type="text"
                  required
                  value={flightForm.aircraft}
                  onChange={(e) => setFlightForm({ ...flightForm, aircraft: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="Boeing 737"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Economy Base Price ($)</label>
                <input
                  type="number"
                  required
                  value={flightForm.priceEconomy}
                  onChange={(e) => setFlightForm({ ...flightForm, priceEconomy: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded-lg text-xs transition-colors cursor-pointer mt-2"
              >
                {actionLoading ? 'Creating...' : 'Create Flight Schedule'}
              </button>
            </form>
          </div>

          {/* Flights list */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Active Flights</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-bold">Flight</th>
                    <th className="py-2.5 font-bold">Carrier</th>
                    <th className="py-2.5 font-bold">Route</th>
                    <th className="py-2.5 font-bold">Depart</th>
                    <th className="py-2.5 font-bold">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {flights.map((f) => (
                    <tr key={f.id} className="border-b border-slate-800/60 text-slate-200">
                      <td className="py-2.5 font-semibold text-white">{f.flightNumber}</td>
                      <td className="py-2.5">{f.airline.name}</td>
                      <td className="py-2.5">{f.departureAirport.code} &rarr; {f.arrivalAirport.code}</td>
                      <td className="py-2.5">{new Date(f.departureTime).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td className="py-2.5 font-black">${f.priceEconomy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* AIRPORTS CRUD TAB */}
      {activeTab === 'airports' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Create Airport Form */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 h-fit">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Add New Airport</h3>
            <form onSubmit={handleCreateAirport} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Airport Code (IATA)</label>
                <input
                  type="text"
                  required
                  maxLength={3}
                  value={airportForm.code}
                  onChange={(e) => setAirportForm({ ...airportForm, code: e.target.value.toUpperCase() })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 uppercase font-mono"
                  placeholder="JFK"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Airport Name</label>
                <input
                  type="text"
                  required
                  value={airportForm.name}
                  onChange={(e) => setAirportForm({ ...airportForm, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="Kennedy International"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">City</label>
                <input
                  type="text"
                  required
                  value={airportForm.city}
                  onChange={(e) => setAirportForm({ ...airportForm, city: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="New York"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Country</label>
                <input
                  type="text"
                  required
                  value={airportForm.country}
                  onChange={(e) => setAirportForm({ ...airportForm, country: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="United States"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Time Zone</label>
                <input
                  type="text"
                  required
                  value={airportForm.timeZone}
                  onChange={(e) => setAirportForm({ ...airportForm, timeZone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="EST"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded-lg text-xs transition-colors cursor-pointer mt-2"
              >
                {actionLoading ? 'Creating...' : 'Create Airport'}
              </button>
            </form>
          </div>

          {/* Airports List */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Configured Airports</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-bold">Code</th>
                    <th className="py-2.5 font-bold">Airport Name</th>
                    <th className="py-2.5 font-bold">City / Country</th>
                    <th className="py-2.5 font-bold">Timezone</th>
                  </tr>
                </thead>
                <tbody>
                  {airports.map((ap) => (
                    <tr key={ap.id} className="border-b border-slate-800/60 text-slate-200">
                      <td className="py-2.5 font-mono font-bold text-white">{ap.code}</td>
                      <td className="py-2.5">{ap.name}</td>
                      <td className="py-2.5">{ap.city}, {ap.country}</td>
                      <td className="py-2.5">{ap.timeZone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* AIRLINES CRUD TAB */}
      {activeTab === 'airlines' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Create Airline Form */}
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 h-fit">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Add New Airline</h3>
            <form onSubmit={handleCreateAirline} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Airline Name</label>
                <input
                  type="text"
                  required
                  value={airlineForm.name}
                  onChange={(e) => setAirlineForm({ ...airlineForm, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="Sky Airways"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">Country</label>
                <input
                  type="text"
                  required
                  value={airlineForm.country}
                  onChange={(e) => setAirlineForm({ ...airlineForm, country: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="United States"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-2 rounded-lg text-xs transition-colors cursor-pointer mt-2"
              >
                {actionLoading ? 'Creating...' : 'Create Airline'}
              </button>
            </form>
          </div>

          {/* Airlines List */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Registered Carriers</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 font-bold">Carrier Name</th>
                    <th className="py-2.5 font-bold">Country</th>
                    <th className="py-2.5 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {airlines.map((a) => (
                    <tr key={a.id} className="border-b border-slate-800/60 text-slate-200">
                      <td className="py-2.5 font-semibold text-white">{a.name}</td>
                      <td className="py-2.5">{a.country}</td>
                      <td className="py-2.5">
                        <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-900/30 font-bold">
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* BOOKINGS MANAGEMENT TAB */}
      {activeTab === 'bookings' && (
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Manage Platform Bookings</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 font-bold">Ref</th>
                  <th className="py-2.5 font-bold">User</th>
                  <th className="py-2.5 font-bold">Flight</th>
                  <th className="py-2.5 font-bold">Passengers</th>
                  <th className="py-2.5 font-bold">Amount</th>
                  <th className="py-2.5 font-bold">Status</th>
                  <th className="py-2.5 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.id} className="border-b border-slate-800/60 text-slate-200">
                    <td className="py-2.5 font-mono font-bold text-white">{b.bookingReference}</td>
                    <td className="py-2.5">
                      <span className="block font-bold">{b.user.name}</span>
                      <span className="text-slate-400 text-[10px]">{b.user.email}</span>
                    </td>
                    <td className="py-2.5 font-semibold text-slate-300">{b.flight.flightNumber}</td>
                    <td className="py-2.5">{b.passengers.length} passenger(s)</td>
                    <td className="py-2.5 font-black">${b.payments[0]?.amount || 0}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          b.status === 'CONFIRMED'
                            ? 'bg-emerald-950 text-emerald-400 border border-emerald-900/30'
                            : b.status === 'PENDING'
                            ? 'bg-amber-950 text-amber-400 border border-amber-900/30'
                            : 'bg-red-950 text-red-400 border border-red-900/30'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {b.status === 'CONFIRMED' && (
                        <button
                          onClick={() => handleApproveRefund(b.id)}
                          className="bg-red-950 hover:bg-red-900 border border-red-800 text-red-400 px-2 py-1 rounded text-[10px] font-bold transition-all cursor-pointer"
                        >
                          Process Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
