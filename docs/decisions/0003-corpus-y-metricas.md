# ADR 0003: corpus sintético y métricas en CI

Fecha: 2026-12-20 · Estado: aceptada

## Decisión

- `tools/eval/generate-corpus.ts` genera, con semilla fija, 200 correos
  legítimos (12 idiomas, marcas desde sus dominios oficiales, comercios con
  enlaces de seguimiento, empresas con dominios IDN) y 100 de phishing, en
  carpetas por técnica del modelo de amenazas. Se versionan como `.eml`.
- `tools/eval/evaluate.ts` lee los `.eml` (lector MIME mínimo propio), los
  pasa por el motor y publica detección por técnica, falsos positivos y p95 de
  tiempo. Un correo cuenta como detectado si el nivel no es «sin aviso».
- `corpus/metrics-baseline.json` es la línea base. En CI, `--check` falla si
  la detección baja o los falsos positivos suben en cualquier grupo. Mejorar
  una métrica exige actualizar la línea base en el mismo PR
  (`node tools/eval/evaluate.ts --update-baseline`).

## Límites

Un corpus sintético comprueba que el motor hace lo que se diseñó para hacer;
no mide su desempeño frente a phishing real. El siguiente paso es sumar
correos reales anonimizados, legítimos y de phishing.

`legit/tricky-brand-in-org-name` contiene, a propósito, dos legítimos que hoy
dan falso positivo (organizaciones cuyo nombre incluye una marca protegida,
como «Google Developer Group Medellín»).
