// Les heures de test sont en heure LOCALE : les attendus ne dépendent pas du fuseau de la machine.
const L = (local: string): string => new Date(local).toISOString();

import React from "react";
import { screen, render, waitFor } from "@testing-library/react";

import {
  DateWidget,
  formatDay,
  formatFullDay,
  formatTime,
  parseManualDate,
  parseManualTime,
  resolveLanguage,
  resolveShowTime,
  resolveWithTime,
  parseManualDateTime,
} from "./date-widget";

const PROPS = { pageId: "p1", webUrl: "https://staffbase.showcase.com", displayFormat: "datetime" } as const;

/** Simule l'API Pages : `/api/pages/{id}` renvoie `page`. */
function mockApi(page: unknown): void {
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(page) }),
  ) as unknown as typeof fetch;
}

const MONTHS_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const todayFr = (): string => {
  const d = new Date();
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
};

afterEach(() => jest.restoreAllMocks());

describe("DateWidget — dates automatiques", () => {
  it("should use createdAt for « Publié le » and publishedAt (last publication) for « Mis à jour »", async () => {
    mockApi({ createdAt: L("2026-11-30T14:43"), updatedAt: L("2026-12-02T08:00"), publishedAt: L("2026-12-01T09:12") });
    render(<DateWidget {...PROPS} />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 30 nov. 2026 à 14h43 - Mis à jour le 1 déc. 2026 à 9h12"));
  });

  it("should show « Mis à jour à » for a publication the same day, one minute later or more", async () => {
    mockApi({ createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-11-30T15:04") });
    render(<DateWidget {...PROPS} />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 30 nov. 2026 à 15h03 - Mis à jour à 15h04"));
  });

  it("should ignore a publication less than one minute after creation", async () => {
    mockApi({ createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-11-30T15:03:30") });
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03")).toBeInTheDocument();
  });

  it("should fall back to publishedAt when createdAt is missing", async () => {
    mockApi({ publishedAt: L("2026-11-30T15:03") });
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03")).toBeInTheDocument();
  });

  it("should show the creation date of an unpublished page", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });

  it("should render nothing (no invented date) when the page has no usable date", async () => {
    mockApi({ createdAt: "nope", publishedAt: "pas-une-date" });
    render(<DateWidget {...PROPS} />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    await waitFor(() => expect(document.body.textContent).toBe(""));
    expect(screen.queryByText(/Publié le/)).not.toBeInTheDocument();
  });

  it("should render nothing and warn when the page API fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    global.fetch = jest.fn().mockRejectedValue(new Error("network")) as unknown as typeof fetch;
    render(<DateWidget {...PROPS} />);
    await waitFor(() => expect(warn).toHaveBeenCalled());
    expect(document.body.textContent).toBe("");
  });

  it("should still show the entered date when the page API fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    global.fetch = jest.fn().mockRejectedValue(new Error("network")) as unknown as typeof fetch;
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" />);
    expect(await screen.findByText("Publié le 10 mars 2024 à 9h30")).toBeInTheDocument();
  });

  it("should render nothing while the page dates are loading", () => {
    global.fetch = jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch;
    render(<DateWidget {...PROPS} />);
    expect(document.body.textContent).toBe("");
  });

  it("should refetch when pageId changes", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    const { rerender } = render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
    mockApi({ createdAt: L("2022-01-05T08:00") });
    rerender(<DateWidget {...PROPS} pageId="p2" />);
    expect(await screen.findByText("Publié le 5 janv. 2022 à 8h00")).toBeInTheDocument();
  });

  it("should show today and not fetch without pageId", () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    render(<DateWidget />);
    expect(screen.getByText(`Publié le ${todayFr()}`)).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe("DateWidget — champ « Date de publication »", () => {
  const PAGE = { createdAt: L("2021-06-23T08:07"), publishedAt: L("2026-11-18T09:21") };

  it("should use the entered date and time (ISO UTC, as saved by the picker)", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDateTime={L("2024-03-10T09:30")} />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21"));
  });

  it("should accept a local value without timezone", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21"));
  });

  it("should show only the date with « Date seule »", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" displayFormat="date" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 - Mis à jour le 18 nov. 2026"));
  });

  it("should take precedence over the legacy date field", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" publicationDate="2020-01-01" />);
    expect(await screen.findByText(/^Publié le 10 mars 2024 à 9h30/)).toBeInTheDocument();
  });

  it("should be ignored when invalid", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    render(<DateWidget {...PROPS} publicationDateTime="2026-02-30T10:00" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });
});

describe("DateWidget — champ « Date de mise à jour »", () => {
  const PAGE = { createdAt: L("2021-06-23T08:07"), publishedAt: L("2026-11-18T09:21") };

  it("should replace the last publication in « Mis à jour le », with the automatic creation date", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} updateDateTime="2024-04-02T11:00" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 23 juin 2021 à 8h07 - Mis à jour le 2 avr. 2024 à 11h00"));
  });

  it("should accept an ISO UTC value, as saved by the picker", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} updateDateTime={L("2024-04-02T11:00")} />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 23 juin 2021 à 8h07 - Mis à jour le 2 avr. 2024 à 11h00"));
  });

  it("should hide « Mis à jour » when the entered update is before the publication", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} updateDateTime="2020-01-01T10:00" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });

  it("should hide « Mis à jour » when the entered update is less than one minute after the publication", async () => {
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" updateDateTime="2024-03-10T09:30" />);
    expect(await screen.findByText("Publié le 10 mars 2024 à 9h30")).toBeInTheDocument();
  });

  it("should show a same-day entered update with its time", async () => {
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" updateDateTime="2024-03-10T17:45" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 à 9h30 - Mis à jour à 17h45"));
  });

  it("should be ignored when invalid", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} updateDateTime="2024-02-30T10:00" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 23 juin 2021 à 8h07 - Mis à jour le 18 nov. 2026 à 9h21"));
  });

  it("should not call the API when both dates are entered", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" updateDateTime="2024-04-02T11:00" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 à 9h30 - Mis à jour le 2 avr. 2024 à 11h00"));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("should still call the API when only the update date is entered", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} updateDateTime="2024-04-02T11:00" />);
    expect(await screen.findByText(/^Publié le 23 juin 2021/)).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
});

describe("DateWidget — anciens champs date / heure (blocs déjà configurés)", () => {
  const PAGE = { createdAt: L("2021-06-23T08:07"), publishedAt: L("2026-11-18T09:21") };

  it("should take precedence, without time when no time is entered", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDate="2024-03-10" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 - Mis à jour le 18 nov. 2026 à 9h21"));
  });

  it("should use the entered time with the entered date", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDate="2024-03-10" publicationTime="09:30" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21"));
  });

  it("should ignore an entered time without an entered date", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    render(<DateWidget {...PROPS} publicationTime="09:30" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });

  it("should hide « Mis à jour » when the last publication is not after the entered date", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} publicationDate="2026-12-01" />);
    expect(await screen.findByText("Publié le 1 déc. 2026")).toBeInTheDocument();
  });

  it("should be ignored when invalid", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    render(<DateWidget {...PROPS} publicationDate="2026-02-30" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });
});

describe("DateWidget — options d'affichage", () => {
  const PAGE = { createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-12-01T14:12") };
  const SAME_DAY = { createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-11-30T16:00") };

  it("should display in English", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} pageLanguage="en" />);
    await waitFor(() => expect(document.body.textContent).toBe("Published Nov 30, 2026 at 3:03 PM - Updated Dec 1, 2026 at 2:12 PM"));
  });

  it("should hide the time with « Date seule »", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} displayFormat="date" />);
    await waitFor(() => expect(document.body.textContent).toBe("Publié le 30 nov. 2026 - Mis à jour le 1 déc. 2026"));
  });

  it("should hide a same-day update when the time is hidden", async () => {
    mockApi(SAME_DAY);
    render(<DateWidget {...PROPS} displayFormat="date" pageLanguage="en" />);
    expect(await screen.findByText("Published Nov 30, 2026")).toBeInTheDocument();
  });

  it("should show a same-day update in English", async () => {
    mockApi(SAME_DAY);
    render(<DateWidget {...PROPS} pageLanguage="en" />);
    await waitFor(() => expect(document.body.textContent).toBe("Published Nov 30, 2026 at 3:03 PM - Updated at 4:00 PM"));
  });
});

describe("DateWidget — infobulles de survol (title), une par date", () => {
  const PAGE = { createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-12-01T14:12") };

  it("should give each date its own tooltip, without any label", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByTitle("30 novembre 2026 à 15h03")).toBeInTheDocument();
    expect(screen.getByTitle("1 décembre 2026 à 14h12")).toBeInTheDocument();
    // Aucun libellé (« Publié le », « Mis à jour ») dans les infobulles.
    expect(screen.queryAllByTitle(/^Publié/)).toHaveLength(0);
    expect(screen.queryAllByTitle(/^Mis à jour/)).toHaveLength(0);
  });

  it("should reveal the exact time in « Date seule » mode", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} displayFormat="date" />);
    expect(await screen.findByTitle("30 novembre 2026 à 15h03")).toBeInTheDocument();
    expect(screen.getByTitle("1 décembre 2026 à 14h12")).toBeInTheDocument();
  });

  it("should not invent a time for a date-only entry", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") });
    render(<DateWidget {...PROPS} publicationDate="2024-03-10" />);
    expect(await screen.findByTitle("10 mars 2024")).toBeInTheDocument();
  });

  it("should expand months in English", async () => {
    mockApi(PAGE);
    render(<DateWidget {...PROPS} pageLanguage="en" />);
    expect(await screen.findByTitle("November 30, 2026 at 3:03 PM")).toBeInTheDocument();
    expect(screen.getByTitle("December 1, 2026 at 2:12 PM")).toBeInTheDocument();
  });

  it("should tooltip the same-day update with its full date", async () => {
    mockApi({ createdAt: L("2026-11-30T15:03"), publishedAt: L("2026-11-30T15:04") });
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByTitle("30 novembre 2026 à 15h03")).toBeInTheDocument();
    expect(screen.getByTitle("30 novembre 2026 à 15h04")).toBeInTheDocument();
  });
});

describe("formatage sans Intl", () => {
  it("should format days", () => {
    expect(formatDay(new Date(2026, 10, 30), "fr")).toBe("30 nov. 2026");
    expect(formatDay(new Date(2024, 1, 5), "fr")).toBe("5 févr. 2024");
    expect(formatDay(new Date(2026, 10, 30), "en")).toBe("Nov 30, 2026");
  });

  it("should format full days for the tooltip", () => {
    expect(formatFullDay(new Date(2026, 10, 30), "fr")).toBe("30 novembre 2026");
    expect(formatFullDay(new Date(2024, 1, 5), "fr")).toBe("5 février 2024");
    expect(formatFullDay(new Date(2026, 10, 30), "en")).toBe("November 30, 2026");
    expect(formatFullDay(new Date(2024, 4, 1), "en")).toBe("May 1, 2024");
  });

  it("should format times", () => {
    expect(formatTime(new Date(2026, 0, 1, 9, 5), "fr")).toBe("9h05");
    expect(formatTime(new Date(2026, 0, 1, 0, 5), "en")).toBe("12:05 AM");
    expect(formatTime(new Date(2026, 0, 1, 12, 30), "en")).toBe("12:30 PM");
    expect(formatTime(new Date(2026, 0, 1, 15, 3), "en")).toBe("3:03 PM");
  });

  it("should never call Intl (Staffbase polyfill throws in production)", async () => {
    const throwing = (): never => {
      throw new RangeError("Invalid language tag: ");
    };
    jest.spyOn(Date.prototype, "toLocaleDateString").mockImplementation(throwing);
    jest.spyOn(Date.prototype, "toLocaleTimeString").mockImplementation(throwing);
    jest.spyOn(Intl, "DateTimeFormat").mockImplementation(throwing);
    render(<DateWidget publicationDate="2024-03-10" publicationTime="09:30" showTime="true" />);
    expect(screen.getByText("Publié le 10 mars 2024 à 9h30")).toBeInTheDocument();
  });
});

describe("parsers", () => {
  it("should parse YYYY-MM-DD as local midnight", () => {
    const d = parseManualDate("2024-03-10");
    expect([d?.getFullYear(), d?.getMonth(), d?.getDate(), d?.getHours()]).toEqual([2024, 2, 10, 0]);
  });

  it.each([undefined, "", "10/03/2024", "2024-3-10", "2026-02-30", "2024-13-01"])("should reject date %p", (value) => {
    expect(parseManualDate(value)).toBeNull();
  });

  it("should parse HH:MM and HH:MM:SS", () => {
    expect(parseManualTime("09:30")).toEqual([9, 30]);
    expect(parseManualTime("23:59:00")).toEqual([23, 59]);
  });

  it.each([undefined, "", "9:30", "24:00", "12:60", "midi"])("should reject time %p", (value) => {
    expect(parseManualTime(value)).toBeNull();
  });

  it("should resolve language and show-time with safe defaults", () => {
    expect(resolveLanguage(undefined)).toBe("fr");
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("")).toBe("fr");
    expect(resolveLanguage(null)).toBe("fr");
    expect(resolveLanguage("fr_FR")).toBe("fr");
    expect(resolveLanguage("fr")).toBe("fr");
    expect(resolveLanguage("en_US")).toBe("en");
    expect(resolveLanguage("de_DE")).toBe("en");
    expect(resolveShowTime(undefined)).toBe(false);
    expect(resolveShowTime("")).toBe(false);
    expect(resolveShowTime(true)).toBe(true);
    expect(resolveShowTime("true")).toBe(true);
    expect(resolveShowTime("false")).toBe(false);
    expect(resolveShowTime(false)).toBe(false);
  });

  it("should resolve the display format, legacy checkbox as fallback", () => {
    expect(resolveWithTime(undefined)).toBe(false);
    expect(resolveWithTime("date")).toBe(false);
    expect(resolveWithTime("datetime")).toBe(true);
    expect(resolveWithTime(undefined, "true")).toBe(true);
    expect(resolveWithTime("date", "true")).toBe(false);
  });

  it("should parse date-times with or without timezone", () => {
    const local = parseManualDateTime("2024-03-10T09:30");
    expect([local?.getFullYear(), local?.getMonth(), local?.getDate(), local?.getHours(), local?.getMinutes()]).toEqual([2024, 2, 10, 9, 30]);
    expect(parseManualDateTime("2024-03-10T09:30:00.000Z")?.toISOString()).toBe("2024-03-10T09:30:00.000Z");
    expect(parseManualDateTime("2024-03-10T09:30:00+01:00")?.toISOString()).toBe("2024-03-10T08:30:00.000Z");
  });

  it.each([undefined, "", "2024-03-10", "2024-02-30T10:00", "2024-03-10T24:00", "10/03/2024 09:30"])("should reject date-time %p", (value) => {
    expect(parseManualDateTime(value)).toBeNull();
  });
});

describe("DateWidget — appels réseau", () => {
  it.each([
    ["automatic date", {}],
    ["entered date", { publicationDateTime: "2024-03-10T09:30" }],
  ])("should call only the documented page endpoint (%s)", async (_label, extra) => {
    mockApi({ createdAt: L("2026-11-18T09:21") });
    render(<DateWidget {...PROPS} {...extra} />);
    expect(await screen.findByText(/^Publié le/)).toBeInTheDocument();
    const urls = (global.fetch as jest.Mock).mock.calls.map(([url]) => url as string);
    expect(urls).toEqual([`${PROPS.webUrl}/api/pages/${PROPS.pageId}`]);
  });

  it("should abort pending calls when unmounted", () => {
    const signals: AbortSignal[] = [];
    global.fetch = jest.fn((_url: string, init?: RequestInit) => {
      if (init?.signal) {
        signals.push(init.signal);
      }
      return new Promise(() => undefined);
    }) as unknown as typeof fetch;
    const { unmount } = render(<DateWidget {...PROPS} />);
    expect(signals.length).toBeGreaterThan(0);
    unmount();
    expect(signals.every((s) => s.aborted)).toBe(true);
  });
});

describe("DateWidget — typographie du thème", () => {
  it("should put the theme typography directly on the text element", () => {
    render(<DateWidget publicationDateTime="2024-03-10T09:30" />);
    const style = screen.getByText(/^Publié le 10 mars 2024/).parentElement?.getAttribute("style") ?? "";
    expect(style).toContain("--sb-color-legacy-text-color");
    expect(style).toContain("--sb-typography-body-font-family");
    expect(style).toContain("--sb-typography-body-font-size");
    expect(style).toContain("--sb-typography-body-font-weight");
    expect(style).toContain("--sb-typography-body-line-height");
  });
});
