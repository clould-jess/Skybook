import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";


export const metadata: Metadata = {
  title: "SkyBook - Flight Booking Platform",
  description: "A modern, cloud-based flight booking platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-slate-950 font-sans text-slate-100 antialiased">
        <AuthProvider>
          <Navbar />
          <main className="flex-grow flex flex-col">{children}</main>
          <footer className="bg-slate-900 border-t border-slate-800/80 py-8 text-center text-sm text-slate-500">
            <p>&copy; {new Date().getFullYear()} SkyBook Inc. All rights reserved.</p>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
