import { firstPublicationFrom, getPageDates } from "./page-dates";

const WEB_URL = "https://staffbase.showcase.com";
const PAGE_ID = "6afc78e4000e7511c05ac171";

function mockFetch(status: number, body: unknown): void {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as typeof fetch;
}

afterEach(() => jest.restoreAllMocks());

describe("getPageDates", () => {
  it("should return createdAt and publishedAt from the Pages API (updatedAt ignored)", async () => {
    mockFetch(200, {
      id: PAGE_ID,
      createdAt: "2021-06-23T08:07:13.178Z",
      updatedAt: "2021-09-03T11:37:01.760Z",
      publishedAt: "2026-11-18T09:21:17Z",
    });
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: "2021-06-23T08:07:13.178Z", publishedAt: "2026-11-18T09:21:17Z" , firstPublishedAt: null });
    expect(global.fetch).toHaveBeenCalledWith(
      `${WEB_URL}/api/pages/${PAGE_ID}`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("should normalize a trailing slash in webUrl", async () => {
    mockFetch(200, { id: PAGE_ID, createdAt: "2021-06-23T08:07:13.178Z", publishedAt: "2026-11-18T09:21:17Z" });
    await getPageDates(`${WEB_URL}/`, PAGE_ID);
    expect(global.fetch).toHaveBeenCalledWith(
      `${WEB_URL}/api/pages/${PAGE_ID}`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("should map a missing publishedAt to null (unpublished page)", async () => {
    mockFetch(200, { id: PAGE_ID, createdAt: "2021-06-23T08:07:13.178Z" });
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: "2021-06-23T08:07:13.178Z", publishedAt: null , firstPublishedAt: null });
  });

  it("should map a malformed publishedAt to null (never « Invalid Date » downstream)", async () => {
    mockFetch(200, { id: PAGE_ID, createdAt: "2021-06-23T08:07:13.178Z", publishedAt: "pas-une-date" });
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: "2021-06-23T08:07:13.178Z", publishedAt: null , firstPublishedAt: null });
  });

  it("should map a non-string publishedAt to null", async () => {
    mockFetch(200, { id: PAGE_ID, createdAt: "2021-06-23T08:07:13.178Z", publishedAt: 1234567890 });
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: "2021-06-23T08:07:13.178Z", publishedAt: null , firstPublishedAt: null });
  });

  it("should map a missing or malformed createdAt to null", async () => {
    mockFetch(200, { id: PAGE_ID, publishedAt: "2026-11-18T09:21:17Z" });
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: null, publishedAt: "2026-11-18T09:21:17Z" , firstPublishedAt: null });
    mockFetch(200, { id: PAGE_ID, createdAt: "pas-une-date", publishedAt: "2026-11-18T09:21:17Z" });
    const dates2 = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates2).toEqual({ createdAt: null, publishedAt: "2026-11-18T09:21:17Z" , firstPublishedAt: null });
  });

  it("should reject on non-2xx with the HTTP status (401 and 404)", async () => {
    mockFetch(401, {});
    await expect(getPageDates(WEB_URL, PAGE_ID)).rejects.toThrow(/401/);
    mockFetch(404, {});
    await expect(getPageDates(WEB_URL, PAGE_ID)).rejects.toThrow(/404/);
  });
});

describe("first publication (versions)", () => {
  it("should fetch the versions and return the oldest published version, ignoring the draft", async () => {
    global.fetch = jest.fn((url: string) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve(
            url.endsWith("/versions")
              ? [
                  { version: 99999, isDraft: true, createdAt: "2020-01-01T00:00:00Z" },
                  { version: 2, publishedAt: "2026-12-01T09:12:00Z" },
                  { version: 1, publishedAt: "2026-11-30T15:03:00Z" },
                ]
              : { createdAt: "2026-11-30T14:43:00Z", publishedAt: "2026-12-01T09:12:00Z" },
          ),
      }),
    ) as unknown as typeof fetch;
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates.firstPublishedAt).toBe("2026-11-30T15:03:00Z");
    expect(global.fetch).toHaveBeenCalledWith(`${WEB_URL}/api/pages/${PAGE_ID}/versions`, expect.anything());
  });

  it("should not fail when the versions endpoint fails", async () => {
    global.fetch = jest.fn((url: string) =>
      Promise.resolve(
        url.endsWith("/versions")
          ? { ok: false, status: 404, json: () => Promise.resolve({}) }
          : { ok: true, status: 200, json: () => Promise.resolve({ publishedAt: "2026-12-01T09:12:00Z" }) },
      ),
    ) as unknown as typeof fetch;
    const dates = await getPageDates(WEB_URL, PAGE_ID);
    expect(dates).toEqual({ createdAt: null, publishedAt: "2026-12-01T09:12:00Z", firstPublishedAt: null });
  });

  it.each([
    ["a bare array", [{ publishedAt: "2026-11-30T15:03:00Z" }]],
    ["a data wrapper", { data: [{ publishedAt: "2026-11-30T15:03:00Z" }] }],
    ["a versions wrapper", { versions: [{ publishedAt: "2026-11-30T15:03:00Z" }] }],
    ["createdAt only", [{ createdAt: "2026-11-30T15:03:00Z" }]],
  ])("should read %s", (_label, data) => {
    expect(firstPublicationFrom(data)).toBe("2026-11-30T15:03:00Z");
  });

  it.each([null, {}, [], [{ isDraft: true, publishedAt: "2026-11-30T15:03:00Z" }], [{ publishedAt: "nope" }], "text"])(
    "should return null for %p",
    (data) => {
      expect(firstPublicationFrom(data)).toBeNull();
    },
  );
});
