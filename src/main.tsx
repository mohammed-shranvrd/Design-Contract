import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "./styles.css";
import { AuthProvider } from "./lib/auth";
import { App } from "./App";

// Inject @font-face for the 9 Lahzeh weights so the same font used in the PDF is
// used on screen. Paths are resolved relative to the deployed base URL.
const WEIGHTS: { file: string; weight: number }[] = [
  { file: "Thin100", weight: 100 },
  { file: "ExtraLight200", weight: 200 },
  { file: "Light300", weight: 300 },
  { file: "Regular", weight: 400 },
  { file: "Medium500", weight: 500 },
  { file: "SemiBold650", weight: 600 },
  { file: "Bold750", weight: 700 },
  { file: "ExtraBold850", weight: 800 },
  { file: "Black900", weight: 900 },
];
const base = import.meta.env.BASE_URL;
const css = WEIGHTS.map(
  (w) =>
    `@font-face{font-family:'Lahzeh';font-style:normal;font-weight:${w.weight};src:url('${base}fonts/Lahzeh-${w.file}.woff2') format('woff2');font-display:swap;}`,
).join("\n");
const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
);
