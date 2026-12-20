import { defineConfig } from "wxt";

export default defineConfig({
  manifestVersion: 3,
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
              strict_min_version: "140.0",
              // Doppel no recopila ni transmite datos.
              data_collection_permissions: { required: ["none"] },
            },
          },
        }
      : {}),
  }),
});
