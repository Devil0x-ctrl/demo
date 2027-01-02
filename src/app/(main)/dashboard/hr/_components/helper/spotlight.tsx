"use client";

import { useEffect, useState } from "react";

import { createPortal } from "react-dom";

const GAP = 6;
/** Keeps the lit part clear of the bar at the top of the page. */
const TOP = 88;

/** Dims the page except for one part of it, and follows that part when the page moves. */
export function Spotlight({ target }: Readonly<{ target: string }>) {
  const [box, setBox] = useState<DOMRect | null>(null);

  useEffect(() => {
    const element = document.querySelector(`main ${target}`);
    if (!element) return;
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: window.scrollY + element.getBoundingClientRect().top - TOP,
      behavior: isCalm ? "auto" : "smooth",
    });
    const measure = () => setBox(element.getBoundingClientRect());
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [target]);

  if (!box) return null;
  return createPortal(
    <div
      aria-hidden="true"
      data-help="spotlight"
      className="pointer-events-none fixed z-40 rounded-xl ring-2 ring-white transition-[top,left,width,height] duration-200 motion-reduce:transition-none print:hidden"
      style={{
        top: box.top - GAP,
        left: box.left - GAP,
        width: box.width + GAP * 2,
        height: box.height + GAP * 2,
        boxShadow: "0 0 0 200vmax rgb(0 0 0 / 0.5)",
      }}
    />,
    document.body,
  );
}
