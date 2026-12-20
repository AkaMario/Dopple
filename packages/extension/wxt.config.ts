import { defineConfig } from "wxt";

export default defineConfig({
  manifest: {
    name: "Doppel",
    description: "Detecta sitios y correos que imitan a una marca con caracteres Unicode de apariencia idéntica.",
    // activeTab da acceso a la URL de la pestaña solo cuando el usuario abre el
    // popup. Sin host_permissions, sin <all_urls>, sin tabs, sin webRequest.
    permissions: ["activeTab"],
    content_security_policy: {
      extension_pages: "script-src 'self'; object-src 'none'; base-uri 'none'",
    },
  },
});
