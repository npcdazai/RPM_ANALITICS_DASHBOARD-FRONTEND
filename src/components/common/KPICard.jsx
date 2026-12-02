import { memo } from "react";
import { Link } from "react-router-dom";
import "./KPICard.css";

/**
 * The one KPI card. It owns the DESIGN; the parent owns the DATA. Nothing
 * here knows about sign-ups, fees or any business value: every word, number
 * and icon arrives through props.
 *
 * Props (all optional):
 *   label           heading under the value
 *   value           main figure (string, number or node: format it in the parent)
 *   subtitle        supporting line; an array renders one line per item
 *   icon            component for the badge (e.g. a lucide icon); no badge when absent
 *   backgroundIcon  component for the faint bottom-right decoration; defaults to `icon`,
 *                   pass `null` to turn it off
 *   theme           blue | light-blue | navy | orange | sunset | amber | brown |
 *                   green | purple | red | neutral   (default "blue")
 *   accent, tint    any CSS colour: override the theme's two variables
 *   eyebrow         small text beside the icon badge
 *   valueSuffix     smaller text right after the value
 *   meta            small line between value and label
 *   badge           pill under the subtitle
 *   progress        0-100: thin bar in the theme colour (share, conversion, ...)
 *   children        extra content at the bottom (progress bar, list, ...)
 *   size            "md" (default) | "sm" (compact)
 *   dashed          dashed border (e.g. data not available yet)
 *   loading         skeleton instead of the value/text
 *   className       extra classes for the root
 *   onClick         makes the card a keyboard-accessible button
 *   to              makes the card a real link (<a href>, react-router); preferred
 *                   over onClick for navigation: keyboard, middle-click, tests
 *   testId          data-testid on the root
 *   title           native tooltip
 */
const THEMES = new Set([
  "blue", "light-blue", "navy", "orange", "sunset", "amber", "brown", "green", "purple", "red", "neutral",
]);

function Lines({ value, className }) {
  if (value === null || value === undefined || value === false || value === "") return null;
  const items = Array.isArray(value) ? value.filter((v) => v !== null && v !== undefined && v !== false && v !== "") : [value];
  return items.map((item, i) => (
    <div key={i} className={className}>{item}</div>
  ));
}

function KPICard({
  label,
  value,
  subtitle,
  icon: Icon,
  backgroundIcon,
  theme = "blue",
  accent,
  tint,
  eyebrow,
  valueSuffix,
  meta,
  badge,
  progress,
  children,
  size = "md",
  dashed = false,
  loading = false,
  className = "",
  onClick,
  to,
  testId,
  title,
}) {
  const Deco = backgroundIcon === undefined ? Icon : backgroundIcon;
  const clickable = typeof onClick === "function" || Boolean(to);
  const classes = [
    "kpi-card",
    `kpi-card--${THEMES.has(theme) ? theme : "blue"}`,
    size === "sm" ? "kpi-card--sm" : "",
    dashed ? "kpi-card--dashed" : "",
    clickable ? "kpi-card--clickable" : "",
    to ? "kpi-card--link" : "",
    className,
  ].filter(Boolean).join(" ");

  const style = {};
  if (accent) style["--kpi-accent"] = accent;
  if (tint) style["--kpi-tint"] = tint;

  const a11y = clickable && !to
    ? {
        role: "button",
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick(e);
          }
        },
      }
    : {};

  const showValue = value !== null && value !== undefined && value !== "";

  const rootProps = { className: classes, style, title, "aria-busy": loading || undefined, "data-testid": testId };
  const body = (
    <>
      {Deco && <Deco className="kpi-card__deco" aria-hidden="true" />}

      {(Icon || eyebrow) && (
        <div className="kpi-card__head">
          {Icon && (
            <span className="kpi-card__icon">
              <Icon aria-hidden="true" />
            </span>
          )}
          {eyebrow && <span className="kpi-card__eyebrow">{eyebrow}</span>}
        </div>
      )}

      <div className="kpi-card__body">
        {loading ? (
          <div aria-label="Loading">
            <span className="kpi-card__skeleton kpi-card__skeleton--value" />
            <span className="kpi-card__skeleton kpi-card__skeleton--line" />
          </div>
        ) : (
          <>
            <div className="kpi-card__value">
              {showValue ? value : "—"}
              {valueSuffix && <span className="kpi-card__suffix">{valueSuffix}</span>}
            </div>
            <Lines value={meta} className="kpi-card__meta" />
          </>
        )}
        {label && <div className="kpi-card__label">{label}</div>}
        {!loading && (
          <>
            <Lines value={subtitle} className="kpi-card__subtitle" />
            {badge && <div className="kpi-card__badge">{badge}</div>}
            {Number.isFinite(progress) && (
              <div className="kpi-card__progress" role="progressbar" aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={Math.round(Math.min(Math.max(progress, 0), 100))}>
                <span style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }} />
              </div>
            )}
            {children && <div className="kpi-card__extra">{children}</div>}
          </>
        )}
      </div>
    </>
  );
  if (to) return <Link to={to} {...rootProps} onClick={onClick}>{body}</Link>;
  return <div {...rootProps} {...a11y}>{body}</div>;
}

export default memo(KPICard);
