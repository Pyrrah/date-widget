// Les heures de test sont en heure LOCALE : les attendus ne dépendent pas du fuseau de la machine.
const L = (local: string): string => new Date(local).toISOString();

import React from "react";
import { screen, render } from "@testing-library/react";

import {
  DateWidget,
  formatDay,
  formatTime,
  parseManualDate,
  parseManualTime,
  resolveLanguage,
  resolveShowTime,
  resolveWithTime,
  parseManualDateTime,
} from "./date-widget";

const PROPS = { pageId: "p1", webUrl: "https://staffbase.showcase.com", displayFormat: "datetime" } as const;

/**
 * Simule l'API : `/api/pages/{id}` renvoie `page`, `/api/pages/{id}/versions`
 * renvoie `versions` (ou une erreur 404 si `versions` est undefined).
 */
function mockApi(page: unknown, versions?: unknown): void {
  global.fetch = jest.fn((url: string) => {
    const isVersions = url.endsWith("/versions");
    const body = isVersions ? versions : page;
    const ok = !(isVersions && versions === undefined);
    return Promise.resolve({ ok, status: ok ? 200 : 404, json: () => Promise.resolve(body) });
  }) as unknown as typeof fetch;
}

const MONTHS_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const todayFr = (): string => {
  const d = new Date();
  return `${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
};

afterEach(() => jest.restoreAllMocks());

describe("DateWidget — dates automatiques", () => {
  it("should use the first publication (versions) and show the last one as update, with times", async () => {
    mockApi(
      { createdAt: L("2026-11-30T14:43"), publishedAt: L("2026-12-01T09:12") },
      [
        { version: 99999, isDraft: true, createdAt: L("2026-12-02T08:00") },
        { version: 2, publishedAt: L("2026-12-01T09:12") },
        { version: 1, publishedAt: L("2026-11-30T15:03") },
      ],
    );
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03 - Mis à jour le 1 déc. 2026 à 9h12")).toBeInTheDocument();
  });

  it("should not show a fake update for a page published only once", async () => {
    mockApi(
      { createdAt: L("2026-11-30T14:43"), publishedAt: L("2026-11-30T15:03") },
      [{ version: 1, publishedAt: L("2026-11-30T15:03") }],
    );
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03")).toBeInTheDocument();
  });

  it("should show « Mis à jour à » for a republication the same day, one minute later or more", async () => {
    mockApi(
      { createdAt: L("2026-11-30T14:43"), publishedAt: L("2026-11-30T15:04") },
      { data: [{ publishedAt: L("2026-11-30T15:03") }, { publishedAt: L("2026-11-30T15:04") }] },
    );
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03 - Mis à jour à 15h04")).toBeInTheDocument();
  });

  it("should ignore a republication less than one minute later", async () => {
    mockApi(
      { publishedAt: L("2026-11-30T15:03:30") },
      [{ publishedAt: L("2026-11-30T15:03") }, { publishedAt: L("2026-11-30T15:03:30") }],
    );
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 15h03")).toBeInTheDocument();
  });

  it("should fall back to createdAt when the versions endpoint fails", async () => {
    mockApi({ createdAt: L("2026-11-30T14:43"), publishedAt: L("2026-11-30T15:03") });
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 30 nov. 2026 à 14h43 - Mis à jour à 15h03")).toBeInTheDocument();
  });

  it("should show the creation date of an unpublished page", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") }, []);
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });

  it("should fall back to today, without time, when the page has no usable date", async () => {
    mockApi({ createdAt: "nope", publishedAt: "pas-une-date" }, []);
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText(`Publié le ${todayFr()}`)).toBeInTheDocument();
    expect(screen.queryByText(/Invalid Date/)).not.toBeInTheDocument();
  });

  it("should fall back to today and warn when the page API fails", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    global.fetch = jest.fn().mockRejectedValue(new Error("network")) as unknown as typeof fetch;
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText(`Publié le ${todayFr()}`)).toBeInTheDocument();
    expect(warn).toHaveBeenCalled();
  });

  it("should render nothing while the page dates are loading", () => {
    global.fetch = jest.fn(() => new Promise(() => undefined)) as unknown as typeof fetch;
    render(<DateWidget {...PROPS} />);
    expect(document.body.textContent).toBe("");
  });

  it("should refetch when pageId changes", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") }, []);
    const { rerender } = render(<DateWidget {...PROPS} />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
    mockApi({ createdAt: L("2022-01-05T08:00") }, []);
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
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDateTime={L("2024-03-10T09:30")} />);
    expect(await screen.findByText("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21")).toBeInTheDocument();
  });

  it("should accept a local value without timezone", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" />);
    expect(await screen.findByText("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21")).toBeInTheDocument();
  });

  it("should show only the date with « Date uniquement »", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" displayFormat="date" />);
    expect(await screen.findByText("Publié le 10 mars 2024 - Mis à jour le 18 nov. 2026")).toBeInTheDocument();
  });

  it("should take precedence over the legacy date field", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" publicationDate="2020-01-01" />);
    expect(await screen.findByText(/^Publié le 10 mars 2024 à 9h30/)).toBeInTheDocument();
  });

  it("should be ignored when invalid", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") }, []);
    render(<DateWidget {...PROPS} publicationDateTime="2026-02-30T10:00" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });
});

describe("DateWidget — anciens champs date / heure (blocs déjà configurés)", () => {
  const PAGE = { createdAt: L("2021-06-23T08:07"), publishedAt: L("2026-11-18T09:21") };

  it("should take precedence, without time when no time is entered", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDate="2024-03-10" />);
    expect(await screen.findByText("Publié le 10 mars 2024 - Mis à jour le 18 nov. 2026 à 9h21")).toBeInTheDocument();
  });

  it("should use the entered time with the entered date", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDate="2024-03-10" publicationTime="09:30" />);
    expect(await screen.findByText("Publié le 10 mars 2024 à 9h30 - Mis à jour le 18 nov. 2026 à 9h21")).toBeInTheDocument();
  });

  it("should ignore an entered time without an entered date", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") }, []);
    render(<DateWidget {...PROPS} publicationTime="09:30" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });

  it("should hide « Mis à jour » when the last publication is not after the entered date", async () => {
    mockApi(PAGE, []);
    render(<DateWidget {...PROPS} publicationDate="2026-12-01" />);
    expect(await screen.findByText("Publié le 1 déc. 2026")).toBeInTheDocument();
  });

  it("should be ignored when invalid", async () => {
    mockApi({ createdAt: L("2021-06-23T08:07") }, []);
    render(<DateWidget {...PROPS} publicationDate="2026-02-30" />);
    expect(await screen.findByText("Publié le 23 juin 2021 à 8h07")).toBeInTheDocument();
  });
});

describe("DateWidget — options d'affichage", () => {
  const PAGE = { publishedAt: L("2026-12-01T14:12") };
  const VERSIONS = [{ publishedAt: L("2026-11-30T15:03") }, { publishedAt: L("2026-12-01T14:12") }];

  it("should display in English", async () => {
    mockApi(PAGE, VERSIONS);
    render(<DateWidget {...PROPS} pageLanguage="en" />);
    expect(await screen.findByText("Published Nov 30, 2026 at 3:03 PM - Updated Dec 1, 2026 at 2:12 PM")).toBeInTheDocument();
  });

  it("should hide the time with « Date uniquement »", async () => {
    mockApi(PAGE, VERSIONS);
    render(<DateWidget {...PROPS} displayFormat="date" />);
    expect(await screen.findByText("Publié le 30 nov. 2026 - Mis à jour le 1 déc. 2026")).toBeInTheDocument();
  });

  it("should hide a same-day update when the time is hidden", async () => {
    mockApi({ publishedAt: L("2026-11-30T16:00") }, [{ publishedAt: L("2026-11-30T15:03") }, { publishedAt: L("2026-11-30T16:00") }]);
    render(<DateWidget {...PROPS} displayFormat="date" pageLanguage="en" />);
    expect(await screen.findByText("Published Nov 30, 2026")).toBeInTheDocument();
  });

  it("should show a same-day update in English", async () => {
    mockApi({ publishedAt: L("2026-11-30T16:00") }, [{ publishedAt: L("2026-11-30T15:03") }, { publishedAt: L("2026-11-30T16:00") }]);
    render(<DateWidget {...PROPS} pageLanguage="en" />);
    expect(await screen.findByText("Published Nov 30, 2026 at 3:03 PM - Updated at 4:00 PM")).toBeInTheDocument();
  });
});

describe("formatage sans Intl", () => {
  it("should format days", () => {
    expect(formatDay(new Date(2026, 10, 30), "fr")).toBe("30 nov. 2026");
    expect(formatDay(new Date(2024, 1, 5), "fr")).toBe("5 févr. 2024");
    expect(formatDay(new Date(2026, 10, 30), "en")).toBe("Nov 30, 2026");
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
  it("should skip the versions call when a publication date is entered", async () => {
    mockApi({ publishedAt: L("2026-11-18T09:21") }, []);
    render(<DateWidget {...PROPS} publicationDateTime="2024-03-10T09:30" />);
    expect(await screen.findByText(/^Publié le 10 mars 2024/)).toBeInTheDocument();
    const urls = (global.fetch as jest.Mock).mock.calls.map(([url]) => url as string);
    expect(urls).toEqual([`${PROPS.webUrl}/api/pages/${PROPS.pageId}`]);
  });

  it("should call the versions endpoint when the date is automatic", async () => {
    mockApi({ publishedAt: L("2026-11-18T09:21") }, []);
    render(<DateWidget {...PROPS} />);
    expect(await screen.findByText(/^Publié le 18 nov\. 2026/)).toBeInTheDocument();
    const urls = (global.fetch as jest.Mock).mock.calls.map(([url]) => url as string);
    expect(urls).toContain(`${PROPS.webUrl}/api/pages/${PROPS.pageId}/versions`);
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
    const style = screen.getByText(/^Publié le 10 mars 2024/).getAttribute("style") ?? "";
    expect(style).toContain("--sb-color-legacy-text-color");
    expect(style).toContain("--sb-typography-body-font-family");
    expect(style).toContain("--sb-typography-body-font-size");
    expect(style).toContain("--sb-typography-body-font-weight");
    expect(style).toContain("--sb-typography-body-line-height");
  });
});
