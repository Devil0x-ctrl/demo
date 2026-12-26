import type { Metadata } from "next";

import { SkillsMapView } from "./_components/skills-map-view";

export const metadata: Metadata = { title: "Skills map" };

export default function Page() {
  return <SkillsMapView />;
}
