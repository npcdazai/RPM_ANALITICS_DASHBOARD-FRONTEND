import { describe, expect, it } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import KPICard from "./KPICard";

const Icon = (props) => h("svg", { ...props, "data-icon": "fg" });
const Deco = (props) => h("svg", { ...props, "data-icon": "bg" });
const html = (props) => renderToStaticMarkup(h(KPICard, props));

describe("KPICard", () => {
  it("renders only what the parent passes", () => {
    const out = html({ label: "Any label", value: "1,234", subtitle: "any note", icon: Icon, theme: "orange" });
    expect(out).toContain("Any label");
    expect(out).toContain("1,234");
    expect(out).toContain("any note");
    expect(out).toContain("kpi-card--orange");
    expect(out).toContain('class="kpi-card__icon"');
  });

  it("falls back to the blue theme, an em dash value and no icon badge", () => {
    const out = html({ theme: "not-a-theme" });
    expect(out).toContain("kpi-card--blue");
    expect(out).toContain("—");
    expect(out).not.toContain("kpi-card__icon");
    expect(out).not.toContain("kpi-card__deco");
  });

  it("uses the icon as decoration unless told otherwise", () => {
    expect(html({ icon: Icon })).toMatch(/kpi-card__deco[^>]*data-icon="fg"|data-icon="fg"[^>]*kpi-card__deco/);
    expect(html({ icon: Icon, backgroundIcon: Deco })).toContain('data-icon="bg"');
    expect(html({ icon: Icon, backgroundIcon: null })).not.toContain("kpi-card__deco");
  });

  it("renders one line per subtitle item and skips empty ones", () => {
    const out = html({ subtitle: ["first", null, "", "second"] });
    expect(out.match(/kpi-card__subtitle/g)).toHaveLength(2);
  });

  it("shows a skeleton while loading, keeping the label", () => {
    const out = html({ label: "L", value: "999", subtitle: "s", loading: true });
    expect(out).toContain("kpi-card__skeleton");
    expect(out).not.toContain("999");
    expect(out).toContain(">L<");
  });

  it("clamps progress, applies accent overrides and becomes a button with onClick", () => {
    const out = html({ progress: 140, accent: "#123456", onClick: () => {} });
    expect(out).toContain("width:100%");
    expect(out).toContain("--kpi-accent:#123456");
    expect(out).toContain('role="button"');
    expect(out).toContain('tabindex="0"');
  });

  it("renders a real link with `to`, plus data-testid", () => {
    const out = renderToStaticMarkup(h(MemoryRouter, null,
      h(KPICard, { label: "Fees", to: "/kpi/fees?date_from=2026-12-02&date_to=2026-12-02", testId: "kpi-card-fees" })));
    expect(out).toMatch(/^<a [^>]*href="\/kpi\/fees\?date_from=2026-12-02&amp;date_to=2026-12-02"/);
    expect(out).toContain('data-testid="kpi-card-fees"');
    expect(out).toContain("kpi-card--link");
    expect(out).not.toContain('role="button"');
  });
});
