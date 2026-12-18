import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { iconCacheStats } from "./clipboard";
import { searchCacheStats } from "./searchCache";
import "./index.css";

// Dev only: type iconCaches() in the browser console to see how full the in-memory caches are.
if (import.meta.env.DEV) {
  Object.assign(window, { iconCaches: () => console.log(`${iconCacheStats()}\n${searchCacheStats()}`) });
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
