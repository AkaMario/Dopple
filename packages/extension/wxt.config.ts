import { defineConfig } from "wxt";

export default defineConfig({
  manifestVersion: 3,
  zip: {
    artifactTemplate: "doppel-{{version}}-{{browser}}.zip",
    sourcesTemplate: "doppel-{{version}}-sources.zip",
    // Firefox Add-ons pide el código fuente completo para reproducir el build:
    // eso incluye el motor (packages/core), no solo la extensión.
    sourcesRoot: "../..",
    excludeSources: ["corpus/**", "docs/img/**", "**/.output/**", "**/.wxt/**", "**/test-results/**", "**/.unicode-cache/**"],
  },
  manifest: ({ browser }) => ({
    name: "__MSG_extName__",
    description: "__MSG_extDescription__",
    default_locale: "es",
    // activeTab: la URL de la pestaña solo cuando el usuario abre el popup.
    // storage: preferencias. El content script solo corre en mail.google.com.
    // Sin <all_urls>, sin tabs, sin webRequest.
    permissions: ["activeTab", "storage"],
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none'",
    },
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "doppel@doppel-extension",
              strict_min_version: "142.0",
              // Doppel no recopila ni transmite datos.
              data_collection_permissions: { required: ["none"] },
            },
          },
        }
      : {}),
  }),
});
