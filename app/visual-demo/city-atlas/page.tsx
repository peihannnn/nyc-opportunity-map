import type { Metadata } from "next";
import CityAtlasExperience from "./CityAtlasExperience";

export const metadata: Metadata = {
  title: "City Atlas — Opportunity Map demo",
  description:
    "An interactive, synthetic-data prototype for exploring event activity across New York City, San Francisco and Las Vegas.",
};

export default function CityAtlasPage() {
  return <CityAtlasExperience />;
}
