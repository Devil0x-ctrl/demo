import { useEffect, useState } from "react";

import { type BankHoliday, type BankHolidays, isUkRegion } from "@/lib/hr/bank-holidays";

import { callApi } from "./call-api";
import { useHr } from "./hr-provider";

let saved: Promise<BankHolidays | null> | null = null;

/** The list is the same on every page, so it is fetched once. A failure is forgotten, so the next page tries again. */
const loadHolidays = () => {
  saved ??= callApi<BankHolidays>("/api/hr/bank-holidays", "GET").then((result) => {
    if (result.ok) return result.data;
    saved = null;
    return null;
  });
  return saved;
};

export function useBankHolidays(): { isOn: boolean; holidays: BankHoliday[]; ready: boolean } {
  const { data } = useHr();
  const region = data.integrations.find((row) => row.kind === "bank_holidays")?.settings.region;
  const isOn = isUkRegion(region);
  const [list, setList] = useState<BankHolidays | null>(null);

  useEffect(() => {
    if (!isOn) return;
    let current = true;
    void loadHolidays().then((result) => {
      if (current) setList(result);
    });
    return () => {
      current = false;
    };
  }, [isOn]);

  return { isOn, holidays: isOn && list ? list[region] : [], ready: isOn && list !== null };
}
