import L from "leaflet";
import "leaflet/dist/leaflet.css";

globalThis.L = L;

async function loadCourseApp() {
  await import("leaflet-rotate");
  await import("./app-main.js");
}

loadCourseApp().catch((error) => {
  console.error("Could not initialize the course map.", error);
  const root = document.querySelector("#app");
  if (root) {
    root.textContent = "The course map could not start. Refresh the page to try again.";
  }
});
