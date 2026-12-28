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

## Order documents

With the API and Redis running, build the worker and start it as above. Enqueue a document bundle with

```powershell
npm run enqueue:order --workspace=@apparel/export-worker -- ORD-<uuid>
```

The worker downloads the quote, invoice and tech pack from `ORDER_API_URL` (default
`http://localhost:4000`) and writes them to the job's output directory. Both sample and order
jobs use three attempts with exponential backoff. Final failures are recorded in the
`garment-exports-dead-letter` BullMQ queue and in `exports/dead-letter.jsonl`.
Set `EXPORT_DEAD_LETTER_LOG` to change the log path.
