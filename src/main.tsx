import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { initWebTelemetry } from "@/lib/telemetry";

initWebTelemetry();

createRoot(document.getElementById("root")!).render(<App />);
