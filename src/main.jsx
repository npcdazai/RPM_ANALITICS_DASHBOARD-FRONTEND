import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/app/App";
import "@/index.css";
import { reloadForNewBuild } from "@/lib/chunkReload";

// A chunk preload failed (typically: this tab is older than the last deploy).
// Reload once to pick up the new build instead of showing an error.
window.addEventListener("vite:preloadError", (event) => {
  if (reloadForNewBuild()) event.preventDefault();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
