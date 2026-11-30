// Heures de test en heure LOCALE : attendus indépendants du fuseau de la machine.
const L = (local: string): string => new Date(local).toISOString();

import { screen, waitFor } from "@testing-library/dom";

import "../dev/bootstrap";

function mockFetch(status: number, body: unknown): void {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as unknown as typeof fetch;
}

describe("Widget integration", () => {
  beforeAll(async () => {
    document.body.innerHTML = `
        <div id="preview"></div>
        <div id="config"></div>
        `;
    await import("./index");
  });

  it("should show the dates of the hosting page", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    const page = document.createElement("div");
    page.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const widget = document.createElement("date-widget");
    page.appendChild(widget);
    document.body.appendChild(page);
    // contentLanguage du bootstrap de test = "fr_FR"
    expect(await screen.findByText("Publié le 17 nov. 2026")).toBeInTheDocument();
  });

  it("should show the dates when the widget is rendered inside a shadow root (new UX)", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    // Topologie réelle de la nouvelle UX : id sur <html>, widget dans une shadow root
    document.documentElement.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const widget = document.createElement("date-widget");
    shadow.appendChild(widget);
    document.body.appendChild(host);
    await waitFor(() => {
      expect(shadow.textContent).toContain("Publié le 17 nov. 2026");
    });
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should strip the platform widget-card decoration around the content", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    // Topologie de la nouvelle UX : id sur <html>, contenu enveloppé dans .widget-card
    document.documentElement.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const widget = document.createElement("date-widget");
    const card = document.createElement("div");
    card.className = "widget-card";
    widget.appendChild(card);
    document.body.appendChild(widget);
    await waitFor(() => expect(widget.textContent).toContain("Publié le 17 nov. 2026"));
    expect(card.style.boxShadow).toBe("none");
    expect(card.style.borderWidth).toBe("0px");
    expect(card.style.backgroundColor).toBe("transparent");
    expect(card.style.borderRadius).toBe("0px");
    expect(card.style.padding).toBe("0px");
    expect(card.style.margin).toBe("0px");
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should strip the designer-branding shadow from the block wrapper above the shadow root", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    // Topologie réelle observée dans l'app (dump Studio) : l'ombre « carte » vient du
    // wrapper du bloc en light DOM (au-dessus de <sb-custom-block> et de la shadow
    // root de la plateforme), via les classes designer-branding-*
    document.documentElement.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const wrapper = document.createElement("div");
    wrapper.className = "mb-6 overflow-hidden last:mb-0 designer-branding-border-radius designer-branding-shadow";
    const sbCustomBlock = document.createElement("sb-custom-block");
    const host = document.createElement("div");
    host.setAttribute("data-sb-custom-block-widget-host", "");
    const shadow = host.attachShadow({ mode: "open" });
    const widget = document.createElement("date-widget");
    shadow.appendChild(widget);
    sbCustomBlock.appendChild(host);
    wrapper.appendChild(sbCustomBlock);
    document.body.appendChild(wrapper);
    await waitFor(() => {
      expect(shadow.textContent).toContain("Publié le 17 nov. 2026");
    });
    expect(wrapper.style.boxShadow).toBe("none");
    expect(wrapper.style.borderRadius).toBe("0px");
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should not touch a block wrapper without designer branding", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    document.documentElement.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const wrapper = document.createElement("div");
    wrapper.className = "mb-6 overflow-hidden last:mb-0";
    const sbCustomBlock = document.createElement("sb-custom-block");
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const widget = document.createElement("date-widget");
    shadow.appendChild(widget);
    sbCustomBlock.appendChild(host);
    wrapper.appendChild(sbCustomBlock);
    document.body.appendChild(wrapper);
    await waitFor(() => {
      expect(shadow.textContent).toContain("Publié le 17 nov. 2026");
    });
    expect(wrapper.style.boxShadow).toBe("");
    expect(wrapper.style.borderRadius).toBe("");
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should show today's date outside a page (no data-installation-id) without fetching", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    const widget = document.createElement("date-widget");
    document.body.appendChild(widget);
    const now = new Date();
    const today = `${now.getDate()} ${["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."][now.getMonth()]} ${now.getFullYear()}`;
    await waitFor(() => expect(widget.textContent).toBe(`Publié le ${today}`));
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("should use the configured publication-datetime attribute and react to its changes", async () => {
    mockFetch(200, { id: "6afc78e4000e7511c05ac171", createdAt: L("2026-11-17T10:00"), publishedAt: L("2026-11-17T10:00") });
    document.documentElement.setAttribute("data-installation-id", "6afc78e4000e7511c05ac171");
    const widget = document.createElement("date-widget");
    widget.setAttribute("publication-datetime", "2026-01-05T09:30");
    document.body.appendChild(widget);
    await waitFor(() => expect(widget.textContent).toBe("Publié le 5 janv. 2026 - Mis à jour le 17 nov. 2026"));
    widget.setAttribute("publication-datetime", "2026-03-02T09:30");
    await waitFor(() => expect(widget.textContent).toBe("Publié le 2 mars 2026 - Mis à jour le 17 nov. 2026"));
    document.documentElement.removeAttribute("data-installation-id");
  });

  it("should keep rendering blocks configured with the legacy date, time and show-time attributes", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    const legacy = (attrs: Record<string, string>): HTMLElement => {
      const widget = document.createElement("date-widget");
      Object.entries(attrs).forEach(([k, v]) => widget.setAttribute(k, v));
      document.body.appendChild(widget);
      return widget;
    };
    // Attributs lus au rendu (plus observés : ils ne changent plus, le formulaire ne les propose plus)
    const dateOnly = legacy({ "publication-date": "2026-01-05", "publication-time": "09:30" });
    await waitFor(() => expect(dateOnly.textContent).toBe("Publié le 5 janv. 2026"));
    const withTime = legacy({ "publication-date": "2026-01-05", "publication-time": "09:30", "show-time": "true" });
    await waitFor(() => expect(withTime.textContent).toBe("Publié le 5 janv. 2026 à 9h30"));
  });

  it("should react to the date-time, display-format and language attributes", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    const widget = document.createElement("date-widget");
    widget.setAttribute("publication-datetime", "2026-01-05T09:30");
    document.body.appendChild(widget);
    // « Date uniquement » par défaut
    await waitFor(() => expect(widget.textContent).toBe("Publié le 5 janv. 2026"));
    widget.setAttribute("display-format", "datetime");
    await waitFor(() => expect(widget.textContent).toBe("Publié le 5 janv. 2026 à 9h30"));
    // Page en anglais : la langue du contenu change
    (widget as unknown as { contentLanguage: string }).contentLanguage = "en_US";
    widget.setAttribute("display-format", "datetime"); // nouveau rendu (content-language n'est pas observé)
    await waitFor(() => expect(widget.textContent).toBe("Published Jan 5, 2026 at 9:30 AM"));
    widget.setAttribute("display-format", "date");
    await waitFor(() => expect(widget.textContent).toBe("Published Jan 5, 2026"));
  });
});

describe("icon url", () => {
  it("should use the icon published next to an HTTPS bundle", async () => {
    const { resolveIconUrl } = await import("./index");
    expect(resolveIconUrl("https://pyrrah.github.io/date-widget/staffbase.date-widget.js", "data:embedded")).toBe(
      "https://pyrrah.github.io/date-widget/date-widget.svg",
    );
    expect(resolveIconUrl("https://cdn.example.com/widgets/v2/staffbase.date-widget.js?v=3", "data:embedded")).toBe(
      "https://cdn.example.com/widgets/v2/date-widget.svg",
    );
  });

  it("should keep the embedded icon for a local bundle, and fall back to the public URL otherwise", async () => {
    const { resolveIconUrl, DEFAULT_ICON_URL } = await import("./index");
    expect(resolveIconUrl("http://localhost:9000/staffbase.date-widget.js", "data:embedded")).toBe("data:embedded");
    expect(resolveIconUrl(undefined, "data:embedded")).toBe(DEFAULT_ICON_URL);
    expect(resolveIconUrl("not a url", "data:embedded")).toBe(DEFAULT_ICON_URL);
  });
});
