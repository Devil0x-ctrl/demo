import type { Metadata } from "next";

import { RecruitmentView } from "./_components/recruitment-view";

export const metadata: Metadata = { title: "Recruitment" };

export default function Page() {
  return <RecruitmentView />;
}
