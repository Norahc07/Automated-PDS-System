"use client";

import { useEffect, useId, useRef, useState } from "react";

export interface PlaceChoice {
  label: string;
  province: string;
  city: string;
  barangay: string;
}

const fieldClass = (highlight?: boolean) =>
  `w-full rounded-md border px-2.5 py-2 text-base text-slate-900 outline-none ring-[#0c2340]/30 placeholder:text-stone-400 focus:ring-2 sm:text-sm ${highlight ? "border-amber-400 bg-amber-50" : "border-stone-300 bg-white"}`;

export function PlaceField({
  label,
  value,
  kind,
  province,
  city,
  highlight,
  onSelect,
  onBlurValue,
}: {
  label: string;
  value: string;
  kind: "province" | "city" | "barangay";
  province: string;
  city: string;
  highlight?: boolean;
  onSelect: (place: PlaceChoice) => void;
  onBlurValue: (value: string) => void;
}) {
  const listId = useId();
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState<PlaceChoice[]>([]);
  const [active, setActive] = useState(0);
  const request = useRef(0);

  useEffect(() => setQuery(value), [value]);

  useEffect(() => {
    if (!open) return;
    const current = ++request.current;
    const handle = window.setTimeout(async () => {
      const params = new URLSearchParams({ kind, q: query, province, city });
      const response = await fetch(`/api/addresses?${params}`);
      if (current !== request.current || !response.ok) return;
      const body = (await response.json()) as { places?: PlaceChoice[] };
      setPlaces(body.places || []);
      setActive(0);
    }, 160);
    return () => window.clearTimeout(handle);
  }, [open, query, kind, province, city]);

  function choose(place: PlaceChoice) {
    setOpen(false);
    setQuery(kind === "province" ? place.province : kind === "city" ? place.city : place.barangay);
    onSelect(place);
  }

  return (
    <label className="relative block min-w-0">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <input
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        placeholder={`Search ${label.toLowerCase()}`}
        value={query}
        autoCapitalize="characters"
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
          const next = query.trim().toLocaleUpperCase("en-PH");
          if (next !== value) onBlurValue(next);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((current) => Math.min(places.length - 1, current + 1));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((current) => Math.max(0, current - 1));
          } else if (event.key === "Enter" && open && places[active]) {
            event.preventDefault();
            choose(places[active]);
          } else if (event.key === "Escape") {
            setOpen(false);
          }
        }}
        className={fieldClass(highlight)}
      />
      {open && places.length ? (
        <ul id={listId} role="listbox" className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-stone-200 bg-white py-1 shadow-lg">
          {places.map((place, index) => (
            <li key={`${place.label}-${index}`}>
              <button
                type="button"
                role="option"
                aria-selected={index === active}
                className={`block w-full px-3 py-2 text-left text-sm ${index === active ? "bg-[#0c2340] text-white" : "text-slate-800 hover:bg-stone-100"}`}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(place)}
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </label>
  );
}
