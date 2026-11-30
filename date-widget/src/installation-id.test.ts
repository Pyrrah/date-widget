import { isObjectId, pageIdFromPath, resolveInstallationId, resolvePageId, resolvePageLanguage } from "./installation-id";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("resolveInstallationId", () => {
  it("should find the id on a light-DOM ancestor", () => {
    const page = document.createElement("div");
    page.setAttribute("data-installation-id", "page123");
    const widget = document.createElement("date-widget");
    page.appendChild(widget);
    document.body.appendChild(page);
    expect(resolveInstallationId(widget)).toBe("page123");
  });

  it("should find the id across a shadow root boundary (new UX: id on <html>, widget in shadow)", () => {
    document.documentElement.setAttribute("data-installation-id", "page456");
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const widget = document.createElement("date-widget");
    shadow.appendChild(widget);
    document.body.appendChild(host);
    expect(resolveInstallationId(widget)).toBe("page456");
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should return undefined when no ancestor carries the id", () => {
    const widget = document.createElement("date-widget");
    document.body.appendChild(widget);
    expect(resolveInstallationId(widget)).toBeUndefined();
  });
});

describe("pageIdFromPath", () => {
  const ID = "6afc78e4000e7511c05ac171";

  it("should read the id after /page/ or /pages/", () => {
    expect(pageIdFromPath(`/content/page/${ID}`)).toBe(ID);
    expect(pageIdFromPath(`/content/pages/${ID}/`)).toBe(ID);
  });

  it("should fall back to the last ObjectId-shaped segment", () => {
    expect(pageIdFromPath(`/content/news/aaaaaaaaaaaaaaaaaaaaaaaa/${ID}`)).toBe(ID);
  });

  it("should return undefined when the path has no ObjectId", () => {
    expect(pageIdFromPath("/")).toBeUndefined();
    expect(pageIdFromPath("/content/page/123")).toBeUndefined();
  });
});

describe("resolvePageId", () => {
  it("should prefer the DOM attribute over the URL", () => {
    document.documentElement.setAttribute("data-installation-id", "aaaaaaaaaaaaaaaaaaaaaaaa");
    const widget = document.createElement("date-widget");
    document.body.appendChild(widget);
    expect(resolvePageId(widget)).toBe("aaaaaaaaaaaaaaaaaaaaaaaa");
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should use the URL when the DOM attribute is missing", () => {
    window.history.pushState({}, "", "/content/page/6afc78e4000e7511c05ac171");
    const widget = document.createElement("date-widget");
    document.body.appendChild(widget);
    expect(resolvePageId(widget)).toBe("6afc78e4000e7511c05ac171");
    window.history.pushState({}, "", "/");
  });
});

describe("resolvePageLanguage", () => {
  afterEach(() => document.documentElement.removeAttribute("lang"));

  it("should prefer the content language set by the platform", () => {
    document.documentElement.setAttribute("lang", "de");
    const widget = Object.assign(document.createElement("date-widget"), { contentLanguage: "en_US" });
    expect(resolvePageLanguage(widget)).toBe("en_US");
  });

  it("should fall back to the content-language attribute, then to <html lang>", () => {
    const widget = document.createElement("date-widget");
    widget.setAttribute("content-language", "fr_FR");
    expect(resolvePageLanguage(widget)).toBe("fr_FR");
    const bare = document.createElement("date-widget");
    document.documentElement.setAttribute("lang", "en");
    expect(resolvePageLanguage(bare)).toBe("en");
  });

  it("should return an empty string when no language is known (French display)", () => {
    expect(resolvePageLanguage(document.createElement("date-widget"))).toBe("");
  });
});

describe("page id security", () => {
  afterEach(() => {
    document.documentElement.removeAttribute("data-installation-id");
    window.history.pushState({}, "", "/");
  });

  it.each(["../../admin", "abc?x=1", "6afc78e4000e7511c05ac171/../x", "", "zzzzzzzzzzzzzzzzzzzzzzzz"])(
    "should never use %p from the DOM as page id",
    (value) => {
      document.documentElement.setAttribute("data-installation-id", value);
      const widget = document.createElement("date-widget");
      document.body.appendChild(widget);
      expect(resolvePageId(widget)).toBeUndefined();
    },
  );

  it("should fall back to the URL when the DOM value is not an ObjectId", () => {
    document.documentElement.setAttribute("data-installation-id", "../../admin");
    window.history.pushState({}, "", "/content/page/6afc78e4000e7511c05ac171");
    const widget = document.createElement("date-widget");
    document.body.appendChild(widget);
    expect(resolvePageId(widget)).toBe("6afc78e4000e7511c05ac171");
  });

  it("should recognize ObjectIds", () => {
    expect(isObjectId("6afc78e4000e7511c05ac171")).toBe(true);
    expect(isObjectId("6AFC78E4000E7511C05AC171")).toBe(true);
    expect(isObjectId("6afc78e4000e7511c05ac17")).toBe(false);
    expect(isObjectId(undefined)).toBe(false);
  });
});
