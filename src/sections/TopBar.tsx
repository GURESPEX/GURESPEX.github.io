import { useEffect, useRef, useState } from "react";
import { nav, person, stops } from "../content";
import { useStore } from "../lib/store";

/** The navigation is a short tube with the capsule under the current section. */
export function TopBar() {
  const stop = useStore((s) => s.stop);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const current = nav.findLast((item) => stops.indexOf(item.stop) <= stop);

  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="bar">
      <a className="bar-name" href="#top">
        {person.name}
      </a>
      <button
        ref={button}
        className="bar-menu"
        type="button"
        aria-expanded={open}
        aria-controls="rail"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close" : "Menu"}
      </button>
      <nav id="rail" className="rail" data-open={open} aria-label="Sections">
        {nav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={item === current ? "location" : undefined}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
