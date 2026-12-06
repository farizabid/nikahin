import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/features/onboarding/OnboardingFlow";

export const metadata: Metadata = {
  title: "Start — Nikahin",
  description:
    "Isi nama pasangan dan rencana tanggal pernikahan untuk langsung membuka ruang tenang Nikahin.",
};

export default function StartPage() {
  return <OnboardingFlow />;
}
