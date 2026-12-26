import type { Metadata } from "next";

import { AttendanceView } from "./_components/attendance-view";

export const metadata: Metadata = { title: "Attendance" };

export default function Page() {
  return <AttendanceView />;
}
