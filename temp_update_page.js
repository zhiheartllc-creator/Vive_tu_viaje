const fs = require('fs');
const path = require('path');

const pageContent = `import TripDetailClient from "./TripDetailClient";
import { redirect } from "next/navigation";

export function generateStaticParams() {
  return [{ id: 'placeholder' }];
}

export default async function ProjectPage({ params }) {
  // Ideally, use Firebase Admin SDK to fetch the project status securely
  // on the server without exposing client keys or needing client auth context
  // immediately. 
  
  // Since we don't have the admin SDK configured or a dedicated API route in this
  // limited context, we will add the groundwork but let the client component
  // (TripDetailClient) handle the forceful immediate redirect for now, 
  // as setting up Admin SDK requires service accounts.

  // The client will handle:
  // if (trip.status === 'live' || trip.status === 'active') { router.push('/dashboard') }

  return <TripDetailClient />;
}`;

fs.writeFileSync('c:/APP_yo/Zhi/Vive_tu_viaje/app/project/detail/page.js', pageContent, 'utf8');
console.log('Successfully updated page.js');
