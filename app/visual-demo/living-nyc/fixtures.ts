export type DemoSignal = {
  id: string;
  title: string;
  provider: string;
  borough: "Manhattan" | "Brooklyn" | "Queens" | "Bronx" | "Staten Island";
  neighborhood: string;
  coordinates: [number, number];
  kind: "Paid work" | "Free training";
  signal: "New" | "Closing soon" | "Recently updated";
  detail: string;
};

// All markers and opportunity claims below are fictional. Coordinates indicate
// illustrative neighborhood placement only, not a real service location.
export const demoSignals: DemoSignal[] = [
  {
    id: "d1",
    title: "Summer Studio Fellowship",
    provider: "Synthetic City Lab",
    borough: "Manhattan",
    neighborhood: "Civic Center",
    coordinates: [-73.999, 40.713],
    kind: "Paid work",
    signal: "New",
    detail: "A fictional paid creative-work placement for this interface demo.",
  },
  {
    id: "d2",
    title: "Digital Skills Workshop",
    provider: "Demo Learning Exchange",
    borough: "Brooklyn",
    neighborhood: "Downtown Brooklyn",
    coordinates: [-73.985, 40.692],
    kind: "Free training",
    signal: "Recently updated",
    detail:
      "A fictional no-cost digital skills workshop. Not an actual enrollment offer.",
  },
  {
    id: "d3",
    title: "Green Streets Crew",
    provider: "Example Youth Works",
    borough: "Queens",
    neighborhood: "Long Island City",
    coordinates: [-73.943, 40.744],
    kind: "Paid work",
    signal: "Closing soon",
    detail:
      "A fictional paid work signal used to demonstrate the timeline filter.",
  },
  {
    id: "d4",
    title: "Career Launch Lab",
    provider: "Synthetic Bronx Works",
    borough: "Bronx",
    neighborhood: "Mott Haven",
    coordinates: [-73.919, 40.808],
    kind: "Free training",
    signal: "New",
    detail:
      "A fictional career-training signal with no verified provider or deadline.",
  },
  {
    id: "d5",
    title: "Harbor Skills Studio",
    provider: "Demo Island Collective",
    borough: "Staten Island",
    neighborhood: "St. George",
    coordinates: [-74.076, 40.643],
    kind: "Free training",
    signal: "Recently updated",
    detail: "A fictional listing for demonstrating borough exploration.",
  },
];
