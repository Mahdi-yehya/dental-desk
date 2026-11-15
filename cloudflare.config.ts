import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    "name": "dental-desk",
    "compatibilityDate": "2026-11-13",
    "observability": {
      "enabled": true
    },
    "assets": {
      "notFoundHandling": "single-page-application"
    }
  }
});
