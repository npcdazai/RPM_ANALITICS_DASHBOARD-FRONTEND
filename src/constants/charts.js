/**
 * Shared Recharts styling.
 *
 * Extracted verbatim from the 20 pages that each declared an identical local
 * copy. Values are unchanged — pages import it instead of redeclaring it.
 */
export const TOOLTIP_STYLE = {
  contentStyle: { background: "#fff", border: "1px solid #DCEBF8", borderRadius: 12, fontSize: 13, boxShadow: "0 4px 12px rgba(0,69,127,0.08)" },
};

/**
 * Categorical series colours derived from the "Electric Sunset" brand palette
 * (navy #00457F, blue #2F8EE0, amber #FFA723, orange #EC6206). Blue and orange
 * families alternate so neighbouring slices stay distinguishable. 12 entries
 * because some charts index it without wrapping.
 */
export const CHART_COLORS = [
  "#2F8EE0", "#EC6206", "#00457F", "#FFA723", "#7FB8EA", "#9A3D08",
  "#1A70BE", "#FFD493", "#003663", "#F68A12", "#AFD3F1", "#C24D05",
];
