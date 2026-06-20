"use client";
import { SupportChat } from "@/components/SupportChat";

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <SupportChat />
    </>
  );
}
