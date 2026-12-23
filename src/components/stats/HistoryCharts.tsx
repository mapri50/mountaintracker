"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import type { computeHistory, YearSummary } from "@/lib/stats";
import { formatElevation, formatNumber } from "@/lib/utils";

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const MAX_PARTNERS = 10;

type History = ReturnType<typeof computeHistory>;

export function HistoryCharts({
  history,
  onPartnersChanged,
}: {
  history: History;
  /** Reloads the statistics after partners were merged. */
  onPartnersChanged?: () => Promise<void> | void;
}) {
  const { years, partners } = history;
  if (years.length === 0) return null;

  return (
    <>
      <MonthlyElevation years={years} />
      <YearTable years={years} />
      {partners.length > 0 && (
        <Partners partners={partners} onPartnersChanged={onPartnersChanged} />
      )}
    </>
  );
}

function niceStep(max: number) {
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * magnitude).find((n) => n >= rough)!;
}

function MonthlyElevation({ years }: { years: YearSummary[] }) {
  const [year, setYear] = useState(years[0].year);
  const [active, setActive] = useState<number | null>(null);
  const current = years.find((entry) => entry.year === year) ?? years[0];
  const previous = years.find((entry) => entry.year === current.year - 1);

  // One scale for all years, so switching the year keeps bars comparable
  const highest = Math.max(1, ...years.flatMap((entry) => entry.monthlyElevation));
  const step = niceStep(highest);
  const top = Math.ceil(highest / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  const series = [
    ...(previous ? [{ entry: previous, color: "bg-mountain-300" }] : []),
    { entry: current, color: "bg-primary-600" },
  ];

  return (
    <Card className="mb-8">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Elevation per month</h2>
        <select
          aria-label="Year"
          value={current.year}
          onChange={(event) => setYear(Number(event.target.value))}
          className="rounded-md border border-mountain-300 bg-white px-3 py-1.5 text-sm"
        >
          {years.map((entry) => (
            <option key={entry.year}>{entry.year}</option>
          ))}
        </select>
      </CardHeader>
      <CardContent>
        {series.length > 1 && (
          <div className="mb-4 flex gap-4 text-sm text-mountain-700">
            {series.map(({ entry, color }) => (
              <span key={entry.year} className="inline-flex items-center gap-1.5">
                <span className={`h-3 w-3 rounded-sm ${color}`} />
                {entry.year}
              </span>
            ))}
          </div>
        )}
        <div className="flex" role="group" aria-label={`Meters climbed per month in ${current.year}`}>
          <div className="relative h-56 w-14 shrink-0 text-xs tabular-nums text-mountain-500">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute right-2 translate-y-1/2 whitespace-nowrap"
                style={{ bottom: `${(tick / top) * 100}%` }}
              >
                {formatElevation(tick)}
              </span>
            ))}
          </div>
          <div className="relative h-56 flex-1">
            {ticks.map((tick) => (
              <div
                key={tick}
                className="absolute inset-x-0 border-t border-mountain-200"
                style={{ bottom: `${(tick / top) * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex">
              {MONTHS.map((month, index) => (
                <div
                  key={month}
                  tabIndex={0}
                  aria-label={series
                    .map(({ entry }) => `${month} ${entry.year}: ${formatElevation(entry.monthlyElevation[index])}`)
                    .join(", ")}
                  className="relative flex flex-1 items-end justify-center gap-0.5 rounded-sm outline-none hover:bg-mountain-100/60 focus-visible:ring-2 focus-visible:ring-primary-500"
                  onPointerEnter={() => setActive(index)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(index)}
                  onBlur={() => setActive(null)}
                >
                  {series.map(({ entry, color }) => (
                    <div
                      key={entry.year}
                      className={`w-2/5 max-w-6 rounded-t ${color}`}
                      style={{ height: `${(entry.monthlyElevation[index] / top) * 100}%` }}
                    />
                  ))}
                  {active === index && (
                    <div
                      className={`pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md bg-mountain-800 px-3 py-2 text-xs text-white shadow-lg ${
                        index < 2 ? "left-0" : index > 9 ? "right-0" : ""
                      }`}
                    >
                      <p className="font-medium">{month}</p>
                      {series.map(({ entry }) => (
                        <p key={entry.year} className="tabular-nums">
                          {entry.year}: {formatElevation(entry.monthlyElevation[index])}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-2 flex pl-14 text-xs text-mountain-500">
          {MONTHS.map((month) => (
            <span key={month} className="flex-1 text-center">
              <span className="sm:hidden">{month[0]}</span>
              <span className="hidden sm:inline">{month}</span>
            </span>
          ))}
        </div>
        <details className="mt-4 text-sm text-mountain-700">
          <summary className="cursor-pointer text-mountain-600">Show as table</summary>
          <table className="mt-2 text-right tabular-nums">
            <thead>
              <tr>
                <th />
                {series.map(({ entry }) => (
                  <th key={entry.year} className="px-4 font-medium">{entry.year}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MONTHS.map((month, index) => (
                <tr key={month}>
                  <th className="text-left font-normal">{month}</th>
                  {series.map(({ entry }) => (
                    <td key={entry.year} className="px-4">
                      {formatElevation(entry.monthlyElevation[index])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </CardContent>
    </Card>
  );
}

function YearTable({ years }: { years: YearSummary[] }) {
  return (
    <Card className="mb-8">
      <CardHeader>
        <h2 className="text-xl font-semibold">Year by year</h2>
      </CardHeader>
      <CardContent className="overflow-x-auto px-4 sm:px-6">
        <table className="w-full text-right text-sm tabular-nums sm:text-base">
          <thead className="text-sm text-mountain-600">
            <tr>
              <th className="py-2 text-left font-medium">Year</th>
              <th className="py-2 pl-2 sm:pl-4 font-medium">Ascents</th>
              <th className="py-2 pl-2 sm:pl-4 font-medium">Elevation</th>
              <th className="py-2 pl-2 sm:pl-4 font-medium">Distance</th>
              <th className="py-2 pl-2 sm:pl-4 font-medium">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-mountain-200">
            {years.map((entry) => (
              <tr key={entry.year}>
                <td className="py-2 text-left font-medium">{entry.year}</td>
                <td className="py-2 pl-2 sm:pl-4">{entry.ascents}</td>
                <td className="whitespace-nowrap py-2 pl-2 sm:pl-4">{formatElevation(entry.elevationGain)}</td>
                <td className="whitespace-nowrap py-2 pl-2 sm:pl-4">{formatNumber(entry.distance)} km</td>
                <td className="whitespace-nowrap py-2 pl-2 sm:pl-4">{formatNumber(entry.duration / 60)} h</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

function Partners({
  partners,
  onPartnersChanged,
}: {
  partners: History["partners"];
  onPartnersChanged?: () => Promise<void> | void;
}) {
  const [merging, setMerging] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [saving, setSaving] = useState(false);
  const shown = partners.slice(0, MAX_PARTNERS);

  const toggle = (name: string) => {
    const next = selected.includes(name)
      ? selected.filter((entry) => entry !== name)
      : [...selected, name];
    setSelected(next);
    // Suggest the most used selected name, unless a name of their own was typed in
    if (!target || selected.includes(target)) {
      setTarget(partners.find((partner) => next.includes(partner.name))?.name ?? "");
    }
  };

  const close = () => {
    setMerging(false);
    setSelected([]);
    setTarget("");
  };

  const merge = async () => {
    const into = target.trim();
    if (selected.length < 2 || !into) return;
    const others = selected.filter((name) => name !== into);
    if (
      !confirm(
        `Rename ${others.map((name) => `"${name}"`).join(", ")} to "${into}" on all your ascents?`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/partners/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: selected, into }),
      });
      if (!response.ok) throw new Error(`Error ${response.status}`);
      await onPartnersChanged?.();
      close();
    } catch (error) {
      console.error("Error merging partners:", error);
      alert("Failed to merge partners. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="mb-8">
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Who you climb with most</h2>
        {onPartnersChanged && partners.length > 1 && (
          <Button variant="ghost" size="sm" onClick={merging ? close : () => setMerging(true)}>
            {merging ? "Cancel" : "Merge partners"}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {merging ? (
          <>
            <p className="mb-3 text-sm text-mountain-600">
              Select the names that are the same person, then choose the name to keep.
              The ascents are changed, not only these statistics.
            </p>
            <ul className="mb-4 max-h-72 space-y-1 overflow-y-auto text-sm">
              {partners.map((partner) => (
                <li key={partner.name}>
                  <label className="flex cursor-pointer items-center gap-3 rounded px-2 py-1 hover:bg-mountain-100">
                    <input
                      type="checkbox"
                      checked={selected.includes(partner.name)}
                      onChange={() => toggle(partner.name)}
                      className="h-4 w-4 accent-primary-600"
                    />
                    <span className="flex-1 truncate">{partner.name}</span>
                    <span className="tabular-nums text-mountain-600">{partner.ascents}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-end gap-3">
              <div className="min-w-48 flex-1">
                <Input
                  label="Name to keep"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  list="partner-merge-names"
                  placeholder="Select at least two names"
                />
                <datalist id="partner-merge-names">
                  {selected.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
              <Button
                onClick={merge}
                disabled={saving || selected.length < 2 || !target.trim()}
              >
                {saving ? "Merging..." : `Merge ${selected.length || ""} partners`}
              </Button>
            </div>
          </>
        ) : (
          <>
            <ul className="space-y-2 text-sm">
              {shown.map((partner) => (
                <li key={partner.name} className="flex items-center gap-3">
                  <span className="w-32 shrink-0 truncate" title={partner.name}>
                    {partner.name}
                  </span>
                  <span className="flex flex-1 items-center gap-2">
                    <span
                      className="h-4 rounded-r bg-primary-600"
                      style={{ width: `${(partner.ascents / shown[0].ascents) * 85}%` }}
                    />
                    <span className="tabular-nums text-mountain-700">
                      {partner.ascents}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {partners.length > shown.length && (
              <p className="mt-3 text-sm text-mountain-600">
                and {partners.length - shown.length} more
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
