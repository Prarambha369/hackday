import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const root = document.getElementById("root")!;
const app = <App />;

// Prerendered pages (/ and /cod) ship real HTML: hydrate it. Any other path
// gets the empty SPA shell (no 404.html), so render from scratch.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
