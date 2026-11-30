import { applyThemeTypography, stripBlockDecoration, TYPOGRAPHY } from "./platform-style";

afterEach(() => {
  document.body.innerHTML = "";
});

/** Topologie réelle : wrapper light DOM > sb-custom-block > hôte shadow > widget. */
const mountBlock = (regionAttr: boolean, wrapperClass = ""): { wrapper: HTMLElement; inner: HTMLElement; widget: HTMLElement } => {
  const wrapper = document.createElement("div");
  if (regionAttr) {
    wrapper.setAttribute("data-c13y-region", "custom-block");
  }
  wrapper.className = wrapperClass;
  wrapper.style.border = "1px solid red";
  const sbCustomBlock = document.createElement("sb-custom-block");
  const host = document.createElement("div");
  const shadow = host.attachShadow({ mode: "open" });
  const inner = document.createElement("div");
  inner.style.border = "1px solid blue";
  const widget = document.createElement("date-widget");
  inner.appendChild(widget);
  shadow.appendChild(inner);
  sbCustomBlock.appendChild(host);
  wrapper.appendChild(sbCustomBlock);
  document.body.appendChild(wrapper);
  return { wrapper, inner, widget };
};

describe("stripBlockDecoration", () => {
  it("should remove border, shadow and radius on every wrapper up to the block region", () => {
    const { wrapper, inner, widget } = mountBlock(true);
    const outside = wrapper.parentElement as HTMLElement;
    stripBlockDecoration(widget);
    for (const el of [wrapper, inner]) {
      expect(el.style.borderWidth).toBe("0px");
      expect(el.style.boxShadow).toBe("none");
      expect(el.style.borderRadius).toBe("0px");
    }
    expect(outside.style.border).toBe("");
  });

  it("should only touch designer-branding ancestors when the block region is unknown", () => {
    const { wrapper, inner, widget } = mountBlock(false, "designer-branding-border designer-branding-shadow");
    stripBlockDecoration(widget);
    expect(wrapper.style.borderWidth).toBe("0px");
    expect(inner.style.border).toBe("1px solid blue");
  });

  it("should not touch anything without region nor branding", () => {
    const { wrapper, widget } = mountBlock(false);
    stripBlockDecoration(widget);
    expect(wrapper.style.border).toBe("1px solid red");
  });
});

describe("theme typography", () => {
  it("should use the Staffbase theme variables, with the default values as fallback", () => {
    expect(TYPOGRAPHY).toEqual({
      color: "var(--sb-color-legacy-text-color, #000000)",
      "font-family": "var(--sb-typography-body-font-family, Avenir, sans-serif)",
      "font-size": "var(--sb-typography-body-font-size, 16px)",
      "font-weight": "var(--sb-typography-body-font-weight, 400)",
      "line-height": "var(--sb-typography-body-line-height, 26px)",
    });
  });

  it("should apply them inline on the widget container", () => {
    const target = document.createElement("div");
    applyThemeTypography(target);
    const style = target.getAttribute("style") ?? "";
    expect(style).toContain("--sb-color-legacy-text-color");
    expect(style).toContain("--sb-typography-body-font-family");
    expect(style).toContain("--sb-typography-body-line-height");
  });
});

describe("stripBlockDecoration — robustesse", () => {
  it("should set the reset styles as !important (beats platform !important rules)", () => {
    const { wrapper, widget } = mountBlock(true);
    stripBlockDecoration(widget);
    expect(wrapper.style.getPropertyPriority("box-shadow")).toBe("important");
    expect(wrapper.style.getPropertyPriority("border-radius")).toBe("important");
    expect(wrapper.style.getPropertyPriority("outline")).toBe("important");
  });

  it("should strip a data-c13y card ancestor even without the block region", () => {
    const { wrapper, widget } = mountBlock(false);
    wrapper.setAttribute("data-c13y-component", "card");
    stripBlockDecoration(widget);
    expect(wrapper.style.boxShadow).toBe("none");
    expect(wrapper.style.getPropertyPriority("box-shadow")).toBe("important");
  });
});

describe("stripBlockDecoration — structure réelle (relevée sur la page de staging)", () => {
  it("should reach the outer decorated wrapper above <sb-custom-block>, 13 levels up", () => {
    // Extérieur : wrapper décoré > sb-custom-block > hôte shadow
    const outer = document.createElement("div");
    outer.setAttribute("data-c13y-region", "custom-block");
    outer.className = "mb-6 overflow-hidden last:mb-0 designer-branding-border-radius designer-branding-shadow";
    const above = document.createElement("div");
    above.setAttribute("data-c13y-component", "column-block");
    above.appendChild(outer);
    document.body.appendChild(above);
    const sb = document.createElement("sb-custom-block");
    outer.appendChild(sb);
    const host = document.createElement("div");
    sb.appendChild(host);
    const shadow = host.attachShadow({ mode: "open" });
    // Page imbriquée : root > pages > container > root > page > section > container > column > wrapper intérieur > div > date-widget
    let parent: Element | ShadowRoot = shadow;
    for (const [attr, value] of [
      ["region", "root"], ["region", "pages"], ["component", "container"], ["region", "root"], ["region", "page"],
      ["component", "section-block"], ["component", "container-block"], ["component", "column-block"], ["region", "custom-block"],
    ]) {
      const el = document.createElement("div");
      el.setAttribute(`data-c13y-${attr}`, value);
      parent.appendChild(el);
      parent = el;
    }
    const inner = document.createElement("div");
    parent.appendChild(inner);
    const widget = document.createElement("date-widget");
    inner.appendChild(widget);

    stripBlockDecoration(widget);

    expect(outer.style.boxShadow).toBe("none");
    expect(outer.style.getPropertyPriority("box-shadow")).toBe("important");
    expect(outer.style.borderRadius).toBe("0px");
    // Au-dessus du bloc : la page n'est pas touchée
    expect(above.getAttribute("style")).toBeNull();
  });
});
