import { scaffoldCheck } from "@inboxlens/core";

const app = document.getElementById("app");
if (app) {
  app.textContent = `InboxLens web — ${scaffoldCheck().package}`;
}
