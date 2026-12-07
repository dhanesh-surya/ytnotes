"use client";

import { useTheme, ACCENTS } from "@/components/theme-provider";

export function ThemeToggle() {
  const { mode, accent, setMode, setAccent } = useTheme();
  const activePalette = ACCENTS.find((a) => a.key === accent) ?? ACCENTS[0];

  return (
    <div className="dropdown">
      <button
        className="btn btn-outline-custom btn-sm d-inline-flex align-items-center gap-2 rounded-pill px-2 px-sm-3"
        type="button"
        data-bs-toggle="dropdown"
        data-bs-auto-close="outside"
        aria-expanded="false"
        aria-label="Theme and color palette settings"
      >
        <span
          className="d-inline-block rounded-circle flex-shrink-0"
          style={{
            width: "0.875rem",
            height: "0.875rem",
            background: `linear-gradient(135deg, ${activePalette.color} 50%, ${activePalette.secondary} 50%)`,
          }}
        />
        <i className="fa-solid fa-palette" style={{ fontSize: "0.875rem" }} />
        <span className="d-none d-lg-inline" style={{ fontSize: "0.75rem" }}>
          {activePalette.label}
        </span>
      </button>

      <div className="dropdown-menu dropdown-menu-end shadow-lg p-3" style={{ minWidth: "17.5rem" }}>
        <div
          className="text-uppercase text-muted fw-semibold mb-2"
          style={{ fontSize: "0.65rem", letterSpacing: "0.06em" }}
        >
          Appearance
        </div>
        <div className="btn-group w-100 mb-3" role="group" aria-label="Color mode">
          <button
            type="button"
            className={`btn btn-sm ${mode === "light" ? "btn-primary" : "btn-outline-custom"}`}
            onClick={() => setMode("light")}
          >
            <i className="fa-solid fa-sun me-1" /> Light
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === "dark" ? "btn-primary" : "btn-outline-custom"}`}
            onClick={() => setMode("dark")}
          >
            <i className="fa-solid fa-moon me-1" /> Dark
          </button>
        </div>

        <div
          className="text-uppercase text-muted fw-semibold mb-2"
          style={{ fontSize: "0.65rem", letterSpacing: "0.06em" }}
        >
          Color Palette Combinations
        </div>
        <div className="row g-2">
          {ACCENTS.map((a) => {
            const active = accent === a.key;
            return (
              <div key={a.key} className="col-6">
                <button
                  type="button"
                  title={a.pair}
                  onClick={() => setAccent(a.key)}
                  className={`btn btn-sm w-100 d-flex align-items-center gap-2 text-start px-2 py-1 ${
                    active ? "btn-primary" : "btn-outline-custom"
                  }`}
                  style={{ fontSize: "0.75rem" }}
                >
                  <span
                    className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0 border border-white border-opacity-50"
                    style={{
                      width: "1.125rem",
                      height: "1.125rem",
                      background: `linear-gradient(135deg, ${a.color} 50%, ${a.secondary} 50%)`,
                    }}
                  >
                    {active && (
                      <i className="fa-solid fa-check text-white" style={{ fontSize: "0.55rem" }} />
                    )}
                  </span>
                  <span className="text-truncate">{a.label}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
