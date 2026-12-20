import { strict as assert } from "node:assert";
import { test } from "node:test";
import { isHostingOrg, orgKey, sameOrg } from "../evidence.ts";

test("misma organización con distinta forma societaria, tildes y mayúsculas", () => {
  assert.ok(sameOrg("BANCOLOMBIA S.A.", "Bancolombia S.A."));
  assert.ok(sameOrg("Itaú Colombia S A", "ITAU COLOMBIA S.A."));
  assert.equal(orgKey("Compañía de Medicina Prepagada Colsanitas S.A."), "compania medicina prepagada colsanitas");
});

test("organizaciones distintas no coinciden", () => {
  assert.ok(!sameOrg("Banco de Bogotá S.A.", "Banco de Occidente S.A."));
  assert.ok(!sameOrg("Bancolombia S.A.", undefined));
  assert.ok(!sameOrg("S.A.", "S.A.S."));
});

test("un CDN nunca prueba la propiedad de un dominio", () => {
  assert.ok(isHostingOrg("Microsoft Corporation"));
  assert.ok(isHostingOrg("Cloudflare, Inc."));
  assert.ok(!sameOrg("Microsoft Corporation", "Microsoft Corporation"));
  assert.ok(!isHostingOrg("Banco Davivienda S.A."));
});
