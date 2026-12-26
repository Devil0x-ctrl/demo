import type { Metadata } from "next";

import { ExpensesView } from "./_components/expenses-view";

export const metadata: Metadata = { title: "Expenses" };

export default function Page() {
  return <ExpensesView />;
}
