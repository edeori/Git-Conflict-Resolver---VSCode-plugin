import { bootstrap } from "./MergeApp";

function start(): void {
  const root = document.getElementById("app-root");
  if (root) {
    bootstrap(root);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
