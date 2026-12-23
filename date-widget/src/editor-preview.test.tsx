import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";

import { EditorPreview } from "./editor-preview";

afterEach(() => jest.restoreAllMocks());

describe("EditorPreview", () => {
  it("should show the real rendering and invite to edit, for an automatic date", () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    render(<EditorPreview />);
    expect(screen.getByText(/^Publié le /)).toBeInTheDocument();
    expect(screen.getByText(/Date automatique : création de la page\./)).toBeInTheDocument();
    expect(screen.getByText(/Mise à jour automatique : dernière publication de la page\./)).toBeInTheDocument();
    expect(screen.getByText(/Pour configurer le widget, sélectionnez-le et cliquez sur Modifier./)).toBeInTheDocument();
  });

  it("should say when the date was entered manually, and follow the display options", () => {
    render(<EditorPreview publicationDateTime="2024-03-10T09:30" displayFormat="datetime" pageLanguage="en" />);
    expect(screen.getByText("Published Mar 10, 2024 at 9:30 AM")).toBeInTheDocument();
    expect(screen.getByText(/Date saisie manuellement\./)).toBeInTheDocument();
  });

  it("should say when the update date was entered manually", () => {
    render(<EditorPreview publicationDateTime="2024-03-10T09:30" updateDateTime="2024-04-02T11:00" />);
    expect(screen.getByText("Publié le 10 mars 2024")).toBeInTheDocument();
    expect(screen.getByText("Mis à jour le 2 avr. 2024")).toBeInTheDocument();
    expect(screen.getByText(/Mise à jour saisie manuellement\./)).toBeInTheDocument();
  });
});

describe("DateWidgetBlock.renderBlockInEditor", () => {
  beforeAll(async () => {
    // L'hôte simulé monte l'aperçu de configuration dans #config
    document.body.innerHTML = `<div id="preview"></div><div id="config"></div>`;
    await import("../dev/bootstrap");
    await import("./index");
  });

  it("should render the editor preview into the given container", async () => {
    global.fetch = jest.fn() as unknown as typeof fetch;
    const widget = document.createElement("date-widget") as HTMLElement & { renderBlockInEditor: (c: HTMLElement) => void };
    widget.setAttribute("publication-datetime", "2024-03-10T09:30");
    const container = document.createElement("div");
    document.body.appendChild(container);
    act(() => widget.renderBlockInEditor(container));
    await waitFor(() => expect(container.textContent).toContain("Publié le 10 mars 2024"));
    expect(container.textContent).toContain("Date saisie manuellement.");
  });
});
