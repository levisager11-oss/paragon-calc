// Server entry used only at build time by scripts/prerender.js: renders the
// calculator in its default state to an HTML string that is placed inside
// #root, so the page has real content before (and without) the bundle.
import { renderToStaticMarkup } from "react-dom/server";
import App from "./App.jsx";

export function render() {
  return renderToStaticMarkup(<App />);
}
