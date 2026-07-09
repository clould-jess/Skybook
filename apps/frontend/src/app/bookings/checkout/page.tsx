'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { API_URL } from '@/config';

interface Flight {
  id: string;
  flightNumber: string;
  airline: { name: string };
  departureAirport: { code: string; city: string };
  arrivalAirport: { code: string; city: string };
  departureTime: string;
  arrivalTime: string;
  price: number;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { token, user } = useAuth();

  const [flight, setFlight] = useState<Flight | null>(null);
  const [cabinClass, setCabinClass] = useState('ECONOMY');
  const [passengersCount, setPassengersCount] = useState(1);
  const [passengerDetails, setPassengerDetails] = useState<Array<{ fullName: string; passportNumber: string; nationality: string }>>([]);

  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [nameOnCard, setNameOnCard] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Check authentication
    if (!token) {
      router.push('/login?redirect=/bookings/checkout');
      return;
    }

    // Retrieve selected flight info from sessionStorage
    const storedFlight = sessionStorage.getItem('selected_flight');
    const storedCabinClass = sessionStorage.getItem('selected_cabin_class') || 'ECONOMY';
    const storedPassengersCount = Number(sessionStorage.getItem('selected_passengers_count') || '1');

    if (!storedFlight) {
      router.push('/');
      return;
    }

    const parsedFlight = JSON.parse(storedFlight);
    setFlight(parsedFlight);
    setCabinClass(storedCabinClass);
    setPassengersCount(storedPassengersCount);

    // Initialize passenger details array
    setPassengerDetails(
      Array.from({ length: storedPassengersCount }, () => ({
        fullName: '',
        passportNumber: '',
        nationality: '',
      }))
    );
  }, [token, router]);

  if (!flight) {
    return <div className="text-center py-20 text-slate-400">Loading checkout details...</div>;
  }

  const handlePassengerChange = (index: number, field: string, value: string) => {
    const updated = [...passengerDetails];
    updated[index] = { ...updated[index], [field]: value };
    setPassengerDetails(updated);
  };

  const handleBookAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validate passenger details
    for (const p of passengerDetails) {
      if (!p.fullName.trim() || !p.passportNumber.trim() || !p.nationality.trim()) {
        setError('Please fill in all passenger details.');
        setLoading(false);
        return;
      }
    }

    // Validate card details (Stripe test-card simulation)
    const cleanCard = cardNumber.replace(/\s/g, '');
    if (cleanCard !== '4242424242424242') {
      setError('Stripe Test Mode: Please use the test card 4242 4242 4242 4242.');
      setLoading(false);
      return;
    }

    try {
      // 1. Create booking in backend (locks seats)
      const bookingRes = await fetch(`${API_URL}/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          flightId: flight.id,
          cabinClass,
          passengers: passengerDetails,
          paymentMethod: 'CREDIT_CARD',
        }),
      });

      const bookingData = await bookingRes.json();
      if (!bookingRes.ok) {
        throw new Error(bookingData.message || 'Failed to create booking (seats might have filled up)');
      }

      // 2. Create Stripe Payment Intent in backend
      const intentRes = await fetch(`${API_URL}/payments/create-intent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ bookingId: bookingData.bookingId }),
      });

      const intentData = await intentRes.json();
      if (!intentRes.ok) {
        throw new Error(intentData.message || 'Failed to create payment intent');
      }

      // 3. Confirm Stripe Payment on backend
      const confirmRes = await fetch(`${API_URL}/payments/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookingId: bookingData.bookingId,
          paymentIntentId: intentData.clientSecret, // send client secret as token
        }),
      });

      const confirmData = await confirmRes.json();
      if (!confirmRes.ok) {
        throw new Error(confirmData.message || 'Payment confirmation failed');
      }

      // Clear selection
      sessionStorage.removeItem('selected_flight');
      sessionStorage.removeItem('selected_cabin_class');
      sessionStorage.removeItem('selected_passengers_count');

      // Redirect to confirmation page
      router.push(`/bookings/confirmation?ref=${bookingData.bookingReference}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const totalAmount = flight.price * passengersCount;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow bg-slate-950">
      <h2 className="text-3xl font-extrabold text-white mb-8">Checkout & Purchase</h2>

      {error && (
        <div className="bg-red-900/30 border border-red-800 text-red-300 p-4 rounded-xl text-sm mb-6">
          {error}
        </div>
      )}

      <form onSubmit={handleBookAndPay} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Passengers forms */}
        <div className="lg:col-span-2 space-y-6">
          {passengerDetails.map((passenger, index) => (
            <div key={index} className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
              <h3 className="text-md font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <span className="bg-blue-600/30 text-blue-400 h-6 w-6 rounded-full flex items-center justify-center text-xs font-black">
                  {index + 1}
                </span>
                <span>Passenger Details</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Full Name</label>
                  <input
                    type="text"
                    required
                    value={passenger.fullName}
                    onChange={(e) => handlePassengerChange(index, 'fullName', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                    placeholder="Alice Smith"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Passport Number</label>
                  <input
                    type="text"
                    required
                    value={passenger.passportNumber}
                    onChange={(e) => handlePassengerChange(index, 'passportNumber', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                    placeholder="US1234567"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Nationality</label>
                  <input
                    type="text"
                    required
                    value={passenger.nationality}
                    onChange={(e) => handlePassengerChange(index, 'nationality', e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                    placeholder="United States"
                  />
                </div>
              </div>
            </div>
          ))}

          {/* Payment form */}
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
            <h3 className="text-md font-bold text-white uppercase tracking-wider flex items-center space-x-2">
              <svg className="h-5 w-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <span>Stripe Secure Payment</span>
            </h3>
            <p className="text-xs text-slate-400">
              Your transaction is encrypted and secured by Stripe. Use test card number <span className="font-mono font-bold text-white bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">4242 4242 4242 4242</span> with any valid future date.
            </p>
            
            <div className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Name on Card</label>
                <input
                  type="text"
                  required
                  value={nameOnCard}
                  onChange={(e) => setNameOnCard(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm"
                  placeholder="John Doe"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Card Number</label>
                <input
                  type="text"
                  required
                  maxLength={19}
                  value={cardNumber}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim();
                    setCardNumber(val);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm font-mono"
                  placeholder="4242 4242 4242 4242"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Expiry Date</label>
                  <input
                    type="text"
                    required
                    maxLength={5}
                    value={expiry}
                    onChange={(e) => {
                      let val = e.target.value.replace(/\D/g, '');
                      if (val.length > 2) val = `${val.substring(0, 2)}/${val.substring(2, 4)}`;
                      setExpiry(val);
                    }}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm font-mono"
                    placeholder="MM/YY"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">CVC</label>
                  <input
                    type="password"
                    required
                    maxLength={3}
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:border-blue-500 text-sm font-mono"
                    placeholder="123"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-6 sticky top-24">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider border-b border-slate-800 pb-2">Order Summary</h3>

            {/* Flight detail review */}
            <div className="space-y-4">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Flight number:</span>
                <span className="text-white font-bold">{flight.flightNumber}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Carrier:</span>
                <span className="text-white font-bold">{flight.airline.name}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Route:</span>
                <span className="text-white font-bold">{flight.departureAirport.code} &rarr; {flight.arrivalAirport.code}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Cabin Class:</span>
                <span className="text-white font-bold uppercase">{cabinClass}</span>
              </div>
              <div className="flex justify-between items-center text-xs border-b border-slate-800 pb-4">
                <span className="text-slate-400">Date:</span>
                <span className="text-white font-bold">{new Date(flight.departureTime).toLocaleDateString()}</span>
              </div>

              {/* Price aggregation */}
              <div className="flex justify-between items-center text-xs pt-2">
                <span className="text-slate-400">Price per passenger:</span>
                <span className="text-white">${flight.price}</span>
              </div>
              <div className="flex justify-between items-center text-xs border-b border-slate-800 pb-4">
                <span className="text-slate-400">Passengers:</span>
                <span className="text-white">x {passengersCount}</span>
              </div>

              <div className="flex justify-between items-center pt-2">
                <span className="text-sm font-bold text-white">Total Amount</span>
                <span className="text-2xl font-black text-white">${totalAmount} USD</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-500/25 transition-all text-sm disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Processing Transaction...' : `Pay $${totalAmount} USD`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
