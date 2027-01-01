# Limit chat attachment storage

Use this optional Node server module to control uploads to a private Cloudflare R2 bucket. Text chat works independently. The module is off by default.

## 1. Configure the server

Copy [the environment template](storage.env.example) into your server settings. Use the existing PostgreSQL connection or set `DATABASE_URL` on your server. Keep credentials out of browser settings, client builds and source control.

- Set `ASSISTANT_STORAGE_APP` to a stable app identifier.
- Set the R2 endpoint to the HTTPS S3 endpoint shown for the bucket. Supply the bucket, region, key pair and a folder prefix ending in a slash. Restrict the credentials to this private bucket.
- Set the account, bucket and app limits. Share one database and consistent account limits across all replicas and apps that share an R2 account.
- Restart the server after changing the settings. Missing or invalid required values prevent startup when storage is enabled.

| Switch | Effect |
| --- | --- |
| `ASSISTANT_STORAGE_ENABLED=false` or absent | Returns `null`. No R2 client or ledger requests. |
| `ASSISTANT_STORAGE_ENABLED=true` | Enables the manager. Configure both switches below. |
| `ASSISTANT_STORAGE_QUOTA_ENABLED=true` | Rejects requests that would exceed a quota. |
| `ASSISTANT_STORAGE_QUOTA_ENABLED=false` | Tracks usage without enforcing cumulative limits. The file size limit and upload switch still apply. |
| `ASSISTANT_STORAGE_UPLOADS_ENABLED=false` | Stops uploads. Reads remain subject to their own limits. Removal still works. |

The example uses decimal bytes. It allows 8 GB total, 10 MB per file, 10 MB per guest and 50 MB per user. Zero blocks the corresponding usage. The smallest remaining allowance applies. Use `ASSISTANT_STORAGE_USER_OVERRIDES={"user-123":100000000}` for an individual user. Account, app and bucket caps still apply.

## 2. Connect once on the server

Install `pg` and `minio` in the host app. Apply the exported `STORAGE_SCHEMA` SQL once through your database migration process. For example, run `await pool.query(STORAGE_SCHEMA)` during setup. The manager never creates tables on import.

```ts
import { Pool } from 'pg';
import { Client } from 'minio';
import { createStorageQuotaManager } from '@jugaaadi/assistant/server';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const storage = createStorageQuotaManager({
  pool,
  Client,
  onAlert: alert => console.warn('Attachment usage', alert),
});
```

Connect `onAlert` to your email or monitoring service. The callback runs after a reservation crosses a configured warning, critical or full threshold. When several thresholds are crossed at once, the highest one is reported. Delivery is best effort.

## 3. Route file operations through the manager

Derive the identity from an authenticated session or a server-issued guest identifier. Validate the file type and bound the request body before buffering it. Keep the original filename and returned key with the message. Deduplicate retries by chat, message and attachment slot in your application.

```ts
import { StorageQuotaError, type StorageOwner } from '@jugaaadi/assistant/server';
import { storage } from './storage';

export async function saveFile(owner: StorageOwner, bytes: Buffer, mime: string) {
  if (!storage) return { saved: false, reason: 'storage_disabled' };
  try {
    const key = await storage.put(owner, bytes, mime);
    return { saved: true, key };
  } catch (error) {
    if (error instanceof StorageQuotaError) {
      return { saved: false, reason: error.code, scope: error.scope, metric: error.metric };
    }
    throw error;
  }
}
```

Save the text independently and show the attachment status. Avoid retrying quota refusals in a loop. Use `storage.get(owner, key)` for a private download stream and `storage.remove(owner, key)` for deletion. If your application cannot save the message reference after an upload, remove the uploaded object.

## 4. Monitor usage

- Call `storage.status()` from an authorised admin route for the current UTC month, shared counters, limits, warning thresholds and optional estimate. Pass an owner to `storage.status(owner)` to include their usage. Upload and read counts reset each calendar month. Reserved and stored bytes carry over. A deletion releases bytes after R2 confirms it.
- Put pricing in `ASSISTANT_STORAGE_PRICING` as JSON. Leave it empty to omit estimates. Example units are GB per month and millions of operations. Replace these illustrative figures with your rates in one currency.

  ```json
  {"currency":"INR","freeGB":10,"freeUploads":1000000,"freeReads":10000000,"gbMonth":1.67,"millionUploads":405,"millionReads":32.4}
  ```
- Guest cleanup is off when `ASSISTANT_STORAGE_GUEST_RETENTION_DAYS=0`. To opt in, set a positive number of days and schedule `storage.purgeExpiredGuests()` in your server job runner. Each call removes at most `ASSISTANT_STORAGE_CLEANUP_BATCH` expired guest files. Use the returned keys to update references in your app. Registered users' files are excluded.

If a deletion fails, cleanup still attempts the remaining files in the batch. Catch `StorageCleanupError` and update references for the keys in `error.removed`. The next run retries failed files. Keep these keys on the server.

## What the limits cover

PostgreSQL serialises reservations per R2 account before network calls. An unavailable ledger blocks new uploads. Failed calls consume an attempt. An interrupted upload or unconfirmed cleanup can leave reserved bytes. Reconcile old pending rows in `assistant_storage_files` with R2 before releasing any capacity.

Only traffic through this manager is tracked. Start with an empty dedicated bucket or deduct existing usage from your limits. Other clients, previously stored data, SDK retries and multipart operations can affect your bill. The estimate assumes a full month at the current size plus counted operations so far. Keep provider billing alerts enabled.
