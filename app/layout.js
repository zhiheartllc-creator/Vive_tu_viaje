import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Lumívi — Viaja sin peso en la mente",
  description: "Tu espacio de calma en movimiento. Planifica, organiza y vive tu viaje con inteligencia serena.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/favicon-16.png",
    shortcut: "/favicon-16.png",
    apple: "/icon_512.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lumívi",
  },
};

export const viewport = {
  themeColor: "#FCFBF9",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
