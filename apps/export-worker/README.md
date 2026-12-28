# Sample export worker

Build from the repository root with `npm run build --workspace=@apparel/export-worker`.

Run the sample directly with `npm run sample --workspace=@apparel/export-worker`.
It writes `sample.pdf`, `sample.svg`, and `report.json` under the worker's `exports/sample` directory.
The garment and layers are read from `src/templates/garment.json` and `src/templates/layers.json`.

For queued execution, start Redis, then run `npm run worker --workspace=@apparel/export-worker`.
In another terminal run `npm run enqueue --workspace=@apparel/export-worker`.
Queued outputs go to `exports/<job-id>` in the worker directory. `REDIS_URL` defaults to `redis://127.0.0.1:6379`.
`EXPORT_OUTPUT_DIR` overrides the output directory.

Set `AI_TEMPLATE_PATH` and/or `CDR_TEMPLATE_PATH` to existing native files to include unchanged template copies.
These copies do not contain the generated artwork. Place the SVG or PDF artwork into the native template using the appropriate application.
Without templates, the report marks those formats as unavailable. The sample uses RGB and a standard PDF font, with Pantone references retained as metadata only.
