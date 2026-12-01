import type { Metadata } from "next";
import LivingNycExperience from "./LivingNycExperience";

export const metadata: Metadata = {
  title: "Living NYC — Opportunity Map demo",
  description:
    "An experimental, synthetic-data map prototype exploring NYC through opportunity signals.",
};

export default function LivingNycDemoPage() {
  return <LivingNycExperience />;
}
