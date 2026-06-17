"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
export default function CustomsPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/customs/declarations"); }, [router]);
  return null;
}
