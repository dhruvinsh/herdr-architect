# CSV export of installation events

> Goal: Let an operator download the event history of one installation as a CSV file without slowing down the live event pipeline.

## Decisions

### D1: Where should the export run?
- (recommended) In a background job that writes the file to object storage
- Inline in the API request, streaming rows as they are read
The background job keeps long exports off the request threads; streaming is simpler but ties up a connection for minutes.

### D2: How long do we keep finished export files?
- (recommended) 7 days
- 30 days
- Until the operator deletes them

## Views

### What changes: Exports run as jobs beside the event pipeline, not inside it
The API only accepts the request; a new worker produces the file.

```d2
operator: Operator {class: person}
backend: Backend {
  api: Public API {class: [service; changed]}
  jobs: Export job queue {class: [queue; new]}
  worker: Export worker {class: [service; new]}
  db: Event store {class: store}
  api -> jobs: enqueues export {class: new}
  jobs -> worker: delivers job {class: new}
  worker -> db: reads events in pages {class: new}
}
files: File storage {class: [external; new]}
legacy: Nightly CSV mail {class: [service; removed]}
operator -> backend.api: requests export
backend.worker -> files: uploads CSV {class: new}
legacy -> backend.db: queries all events {class: removed}
```

### How it flows: The operator polls for a ready file instead of waiting on one request
```d2
shape: sequence-diagram
operator: Operator
api: Public API
worker: Export worker
files: File storage
operator -> api: POST export
api -> worker: enqueue job
api -> operator: 202 with export id
worker -> files: upload CSV
operator -> api: GET export status
api -> operator: download link
```

### What order: The queue and the worker land before the API exposes the export
```d2
direction: right
s1: 1. Export table {class: new}
s2: 2. Export worker {class: new}
s3: 3. File storage bucket {class: new}
s4: 4. API endpoints {class: changed}
s5: 5. Remove nightly mail {class: removed}
s1 -> s2: worker records progress
s3 -> s2: worker needs a bucket
s2 -> s4: API reads job state
s4 -> s5: users switch first
```

### What data: One export row tracks each request from queued to downloadable
```d2
export: export {
  shape: sql-table
  id: uuid {constraint: primary-key}
  installation_id: uuid {constraint: foreign-key}
  status: text
  file_key: text
  requested_at: timestamptz
}
installation: installation {
  shape: sql-table
  id: uuid {constraint: primary-key}
  name: text
}
export.installation_id -> installation.id: belongs to
```

## Steps

1. Add the export table
   - touches: export
   - pr: A
   Flyway migration plus the repository.
2. Build the export worker
   - depends: 1, 3
   - touches: backend.worker, backend.jobs
   - pr: A
   Reads events in pages of 1000 so the event store stays responsive.
3. Create the file storage bucket
   - touches: files
   - pr: B
4. Expose the export endpoints in the API
   - depends: 2
   - touches: backend.api
   - pr: C
5. Remove the nightly CSV mail
   - depends: 4
   - touches: legacy
   - pr: D

## Risks
- A large installation has millions of events, so the worker must page and never load them all at once.
- Operators who relied on the nightly mail lose it; announce the change before step 5.
