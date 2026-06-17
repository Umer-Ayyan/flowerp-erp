"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
// Redirects to /shipments — the modal opens there
export default function NewShipmentPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/shipments?new=1"); }, [router]);
  return null;
}
