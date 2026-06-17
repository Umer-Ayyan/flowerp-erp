"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function FleetPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/fleet/vehicles"); }, [router]);
  return null;
}
