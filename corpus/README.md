# Corpus de evaluación

Generado por `tools/eval/generate-corpus.ts` (semilla fija). **Todo es
sintético**: los legítimos imitan correos reales de personas, marcas y
comercios en varios idiomas, pero ninguno es un correo real.

- `legit/`: 200 correos legítimos (español, inglés, ruso, ucraniano, griego, portugués, alemán, árabe, japonés, coreano, chino, hindi).
- `phishing/`: 100 correos de phishing, una carpeta por técnica del modelo de amenazas.

Cada archivo lleva las cabeceras `X-Doppel-Label` y `X-Doppel-Technique`.
`legit/tricky-brand-in-org-name` son legítimos que hoy generan falso positivo,
a propósito, para medir ese límite.

Un corpus sintético mide si el motor hace lo que se diseñó para hacer, no su
desempeño frente a phishing real. Agregar correos reales (anonimizados) es el
siguiente paso para que las métricas valgan fuera del laboratorio.
