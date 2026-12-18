import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";

if ("serviceWorker" in navigator) {
  console.info("[push] Registering service worker at /sw.js");
  navigator.serviceWorker.register("/sw.js")
    .then((registration) => {
      console.info("[push] Service worker registered", registration.scope);
    })
    .catch((error) => {
      console.error("[push] Service worker registration failed", error);
    });
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
