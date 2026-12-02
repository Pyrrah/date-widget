import React from "react";
import { render, screen } from "@testing-library/react";
import Form from "@rjsf/mui";
import validator from "@rjsf/validator-ajv8";

import { configurationSchema, uiSchema } from "./configuration-schema";

describe("configuration form", () => {
  it("should render the publication and update date-time fields and the display format, without language field", () => {
    const { container } = render(<Form schema={configurationSchema} uiSchema={uiSchema} validator={validator} />);
    expect(screen.getByLabelText(/^Date de publication/)).toHaveAttribute("type", "datetime-local");
    expect(screen.getByLabelText(/^Date de mise à jour/)).toHaveAttribute("type", "datetime-local");
    expect(screen.getByText(/^Remplace la date affichée dans « Mis à jour le »/)).toBeInTheDocument();
    expect(screen.getAllByText("Affichage").length).toBeGreaterThan(0);
    expect(screen.getByText(/^Définit le style d'affichage des dates de publication et de mise à jour/)).toBeInTheDocument();
    expect(screen.getByText(/^Remplace la date affichée dans « Publié le »/)).toBeInTheDocument();
    expect(screen.queryByText("Langue d'affichage")).toBeNull();
    // Plus de champs date / heure séparés ni de case à cocher
    expect(container.querySelector('input[type="time"]')).toBeNull();
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  });

  it("should accept an empty form, an ISO or a local date-time, and the two display formats", () => {
    const ok = (data: Record<string, string>) => validator.validateFormData(data, configurationSchema).errors;
    expect(ok({})).toHaveLength(0);
    expect(ok({ "publication-datetime": "2024-03-10T09:30:00.000Z" })).toHaveLength(0);
    expect(ok({ "publication-datetime": "2024-03-10T09:30" })).toHaveLength(0);
    expect(ok({ "update-datetime": "2024-04-02T11:00:00.000Z" })).toHaveLength(0);
    expect(ok({ "display-format": "date" })).toHaveLength(0);
    expect(ok({ "display-format": "datetime" })).toHaveLength(0);
    expect(ok({ "display-format": "heure" }).length).toBeGreaterThan(0);
  });
});

describe("declared attributes", () => {
  it("should not declare any language attribute (language follows the page)", async () => {
    const { WIDGET_ATTRIBUTES } = await import("./configuration-schema");
    expect(WIDGET_ATTRIBUTES).not.toContain("content-language");
    expect(WIDGET_ATTRIBUTES).not.toContain("display-language");
    expect(Object.keys(configurationSchema.properties ?? {})).toEqual(["publication-datetime", "update-datetime", "display-format"]);
    // Doc Staffbase : chaque attribut déclaré figure dans le formulaire
    expect(WIDGET_ATTRIBUTES).toEqual(Object.keys(configurationSchema.properties ?? {}));
  });
});
