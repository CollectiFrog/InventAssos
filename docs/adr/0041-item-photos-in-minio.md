---
title: "0041: Item photos in a private MinIO, served by the app"
description: One photo per item, re-encoded without metadata, kept in a MinIO bucket next to the app, served through signed app URLs.
---

| Status   | Date       | Deciders   |
|----------|------------|------------|
| Accepted | 2026-12-14 | @tritriper |

Settles the store left open by the roadmap (photos, now V0.12, US-0.12.1) and the "object store · photos" box
of the architecture overview. Part of the [target data model](../../dev/architecture/data-model-target/).

## Context

US-0.12.1: the owner or the manager of its location adds or replaces an item's photo, also from a
phone; JPEG, PNG or WebP, a size limit, resized, metadata (GPS included) stripped, deleted with the
item. Photos of kits and condition reports may come later; they are not needed now.

The platform is sized for about 100,000 items, 1,000 people and 200 collectifs: up to 100,000
photos. A phone photo carries GPS coordinates, which would reveal a storage room's exact address,
while exact addresses never leave their owner. Photos follow the item's visibility (ADR 0021). The
app runs as several pods in Kubernetes, so a pod's disk cannot hold them (ADR 0017).

## Decision

- **Store.** A MinIO deployment next to the app, in the same cluster, with one private bucket. The
  app is its only client (access key in a Kubernetes secret); MinIO is not exposed outside the
  cluster.
- **One photo per item for now**: table `item_photos`, created empty by the V0.11 migration, with a
  unique key on `item_id`; allowing several photos later means dropping that key and using
  `position`. Each row holds the object key, size and author. A replaced photo gets a new key, so a
  cached copy is never stale.
- **Upload.** Through a route that declares its limits with `uploadFor` (10 MB, decided on 2026-12-14). The server decodes
  the image (the extension is not trusted), applies the phone's orientation, drops every metadata
  field, and re-encodes two WebP variants: 1600 px for the item page, 320 px for lists. Uploads are
  rate-limited with the existing `rate_limits` counters. Image processing uses `sharp`.
- **Serving.** A page that shows an item has already checked that the reader may see it; it renders
  photo URLs to an app route (`/photos/<key>/<size>?exp=…&sig=…`) signed with an HMAC secret and
  valid one hour. The route checks the signature and streams the file from MinIO, with
  `Cache-Control: private, max-age=3600`. No database query per image, no MinIO URL in the browser;
  the CSP keeps `img-src 'self'`.
- **Deletion.** Replacing or deleting a photo, or deleting its item, queues the old key in
  `storage_garbage` (database trigger); a job empties the queue every few minutes. A weekly job
  lists the bucket and deletes objects older than a day that no row references (interrupted uploads).
- **Backups.** The bucket is mirrored, encrypted, off the server, with the database backups and the
  same retention (GDPR checklist).

## Alternatives

| Option                              | Pros                                | Cons                                                        | Why not                                     |
|-------------------------------------|-------------------------------------|-------------------------------------------------------------|---------------------------------------------|
| Photos in PostgreSQL (`bytea`)      | one backup, nothing to run          | about 25 GB in the database and in every dump               | the database stays small and fast to restore |
| Pod volume                          | simple                              | not shared between pods, lost with the pod                  | ADR 0017                                    |
| Hosted S3 (French provider)         | backups and durability handled      | one more processor to list and contract with                | MinIO next to the app is acceptable to run  |
| MinIO presigned URLs in the browser | no bytes through the app            | MinIO exposed publicly, a second host in the CSP            | the app streams 15–250 KB files easily      |
| Permission check on every image     | an image URL never outlives a right | one query per thumbnail, 50 on a list page                  | the page render already checked; URLs last an hour |

## Consequences

- New dependency family: `sharp` (native image library), and an S3 client, preferably the one
  Remix 3 ships for file storage (to confirm in its documentation).
- The infrastructure repository gains a MinIO deployment, its secret and its backup job.
- Storage: about 250 KB per photo (both variants), about 25 GB at 100,000 photos.
- A signed URL copied elsewhere works for up to an hour after its rights are lost; accepted, as
  for a page left open.
- New audit actions: `photo.added`, `photo.replaced`, `photo.removed` (IDs only, ADR 0010).
- Open point: the HEIC format some iPhones send depends on the browser; to test on devices.
