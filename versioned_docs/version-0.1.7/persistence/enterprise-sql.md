---
title: Custom Storage Connectors
description: "Connect ISH persistence to a database or service your application already operates."
sidebar_position: 4
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# Custom Storage Connectors (`StorageConnector`)

A storage connector lets an application keep ISH records in a database or service
it already operates. You provide one `StorageHandler` that answers a request for
each storage operation: reading, writing, searching, conditionally updating, and
deleting records. ISH applies the same persistence rules regardless of which
database stores those records. ISH does not bundle a driver for PostgreSQL, SQL
Server, Redis, or another external database.

The example below keeps the records in memory. A real connector answers the same
requests from its database. Rust sends each request with an `op` member
(`get`, `put`, `put_if`, `scan` or `query`, `delete`); dispatch on `op`.

<Tabs groupId="language" queryString>
  <TabItem value="python" label="Python" default>

```python
from ish import AgentHandlers, AgentRunRequest, ModelConfig, PersistenceFlushRequest, PersistenceOpenConnectorRequest, ProviderKind, StorageHandler, WalMode

records = {}


def handle(request, cancellation):
    key = (request.collection, getattr(request, "key", None))
    if request.op == "get":
        return records.get(key)
    if request.op == "put":
        records[key] = request.record
        return None
    if request.op == "put_if":
        current = records.get(key)
        if request.expected_revision is None and current is not None:
            return False
        if request.expected_revision is not None and (current is None or current.get("revision") != request.expected_revision):
            return False
        records[key] = request.record
        return True
    if request.op == "scan":
        return [record for (collection, _), record in sorted(records.items()) if collection == request.collection]
    return records.pop(key, None) is not None  # delete


store = client.open_persistence_connector(
    PersistenceOpenConnectorRequest(mode=WalMode(WalMode.DISK_SYNC), scan_mode=True),
    StorageHandler.blocking(handle),
)
response = client.agent_run(
    AgentRunRequest(
        agent_name="audited_assistant",
        model=ModelConfig(provider=ProviderKind(ProviderKind.OPENAI_CHAT), name="gpt-4o-mini"),
        persistence_handle=store.handle_id(),
        user_prompt="Summarize today's deployment checklist.",
    ),
    AgentHandlers(),
)
store.flush(PersistenceFlushRequest())
print(response.content, len(records))
store.close()
```

  </TabItem>
  <TabItem value="typescript" label="TypeScript">

```typescript
import { StorageHandler } from "ish-harness";

type Record_ = { op: string; collection: string; key: string; record: { revision?: number }; expected_revision?: number | null };
const records = new Map<string, { revision?: number }>();

const handler = StorageHandler.blocking((request) => {
  const r = request as unknown as Record_;
  const key = `${r.collection}/${r.key}`;
  switch (r.op) {
    case "get":
      return records.get(key) ?? null;
    case "put":
      records.set(key, r.record);
      return null;
    case "put_if": {
      const current = records.get(key);
      if (r.expected_revision == null ? current !== undefined : current?.revision !== r.expected_revision) return false;
      records.set(key, r.record);
      return true;
    }
    case "scan":
      return [...records].filter(([k]) => k.startsWith(`${r.collection}/`)).map(([, record]) => record);
    default:
      return records.delete(key);
  }
});

const store = client.openPersistenceConnector({ mode: "DiskSync", scan_mode: true }, handler);
const response = client.agentRun(
  {
    agent_name: "audited_assistant",
    model: { provider: "openai_chat", name: "gpt-4o-mini" },
    persistence_handle: store.handleId(),
    user_prompt: "Summarize today's deployment checklist.",
  },
  {},
);
store.flush({});
console.log(response.content, records.size);
store.close();
```

  </TabItem>
  <TabItem value="rust" label="Rust">

```rust
use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};
use ish_harness::{AgentHandlers, AgentRunRequest, ModelConfig, PersistenceFlushRequest};
use ish_harness::{PersistenceOpenConnectorRequest, StorageHandler, StorageRequest};
use serde_json::{json, Value};

let records: Arc<Mutex<BTreeMap<(String, String), Value>>> = Arc::default();
let shared = records.clone();
let slot = |collection: Option<String>, key: Option<String>| (collection.unwrap_or_default(), key.unwrap_or_default());
let handler = StorageHandler::blocking(move |request, _cancel| {
    let mut records = shared.lock().unwrap();
    Ok(match request {
        StorageRequest::StorageGet(r) => records
            .get(&slot(r.collection, r.key))
            .cloned()
            .unwrap_or(Value::Null),
        StorageRequest::StoragePut(r) => {
            records.insert(slot(r.collection, r.key), json!(r.record));
            Value::Null
        }
        StorageRequest::StoragePutIf(r) => {
            let slot = slot(r.collection, r.key);
            let current = records.get(&slot).and_then(|record| record["revision"].as_i64());
            if records.contains_key(&slot) != r.expected_revision.is_some() || current != r.expected_revision {
                Value::Bool(false)
            } else {
                records.insert(slot, json!(r.record));
                Value::Bool(true)
            }
        }
        StorageRequest::StorageScan(r) => {
            let collection = r.collection.unwrap_or_default();
            Value::Array(
                records
                    .iter()
                    .filter(|((c, _), _)| *c == collection)
                    .map(|(_, record)| record.clone())
                    .collect(),
            )
        }
        StorageRequest::StorageDelete(r) => {
            Value::Bool(records.remove(&slot(r.collection, r.key)).is_some())
        }
        _ => Value::Null,
    })
});

let store = client.open_persistence_connector(
    PersistenceOpenConnectorRequest {
        mode: Some("DiskSync".into()),
        scan_mode: Some(true),
        ..Default::default()
    },
    handler,
    None,
)?;
let response = client.agent_run(
    AgentRunRequest {
        agent_name: Some("audited_assistant".into()),
        model: Some(ModelConfig {
            provider: Some("openai_chat".into()),
            name: Some("gpt-4o-mini".into()),
            ..Default::default()
        }),
        persistence_handle: Some(store.handle_id()?.to_string()),
        user_prompt: Some("Summarize today's deployment checklist.".into()),
        ..Default::default()
    },
    AgentHandlers::default(),
    None,
)?;
store.flush(PersistenceFlushRequest::default())?;
println!("{} {}", response.content.unwrap_or_default(), records.lock().unwrap().len());
store.close()?;
```

  </TabItem>
  <TabItem value="go" label="Go">

```go
var mu sync.Mutex
records := map[string]*ish.StorageRecord{}
text := func(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}
slot := func(collection, key *string) string { return text(collection) + "/" + text(key) }

handler := ish.StorageHandler{}.Blocking(func(request ish.StorageRequest, cancellation *ish.Cancellation) (any, error) {
	mu.Lock()
	defer mu.Unlock()
	switch r := request.(type) {
	case ish.StorageGet:
		if record, ok := records[slot(r.Collection, r.Key)]; ok {
			return record, nil
		}
		return nil, nil
	case ish.StoragePut:
		records[slot(r.Collection, r.Key)] = r.Record
		return nil, nil
	case ish.StoragePutIf:
		current, exists := records[slot(r.Collection, r.Key)]
		if r.ExpectedRevision == nil && exists {
			return false, nil
		}
		if r.ExpectedRevision != nil && (!exists || current.Revision == nil || *current.Revision != *r.ExpectedRevision) {
			return false, nil
		}
		records[slot(r.Collection, r.Key)] = r.Record
		return true, nil
	case ish.StorageScan:
		matches := []any{}
		for key, record := range records {
			if strings.HasPrefix(key, text(r.Collection)+"/") {
				matches = append(matches, record)
			}
		}
		return matches, nil
	case ish.StorageDelete:
		_, exists := records[slot(r.Collection, r.Key)]
		delete(records, slot(r.Collection, r.Key))
		return exists, nil
	}
	return nil, nil
})

store, err := client.OpenPersistenceConnector(ish.PersistenceOpenConnectorRequest{
	Mode:     new(ish.WalModeDiskSync),
	ScanMode: new(true),
}, handler, nil)
if err != nil {
	panic(err)
}
defer store.Close()
handle, err := store.HandleID()
if err != nil {
	panic(err)
}
response, err := client.AgentRun(ish.AgentRunRequest{
	AgentName:         new("audited_assistant"),
	Model:             &ish.ModelConfig{Provider: new(ish.ProviderKindOpenaiChat), Name: new("gpt-4o-mini")},
	PersistenceHandle: &handle,
	UserPrompt:        new("Summarize today's deployment checklist."),
}, ish.AgentHandlers{}, nil)
if err != nil {
	panic(err)
}
if _, err := store.Flush(ish.PersistenceFlushRequest{}); err != nil {
	panic(err)
}
fmt.Println(*response.Content, len(records))
```

  </TabItem>
  <TabItem value="csharp" label="C#">

```csharp
using System.Text.Json;
using Ish.Harness;

var records = new Dictionary<string, StorageRecord?>();
var gate = new object();

var handler = StorageHandler.Blocking((request, cancellationToken) =>
{
    lock (gate)
    {
        switch (request)
        {
            case StorageGet get:
                return JsonSerializer.SerializeToElement(records.GetValueOrDefault($"{get.Collection}/{get.Key}"));
            case StoragePut put:
                records[$"{put.Collection}/{put.Key}"] = put.Record;
                return JsonSerializer.SerializeToElement<object?>(null);
            case StoragePutIf putIf:
            {
                var slot = $"{putIf.Collection}/{putIf.Key}";
                var exists = records.TryGetValue(slot, out var current);
                var stale = putIf.ExpectedRevision is null
                    ? exists
                    : !exists || current!.Revision != putIf.ExpectedRevision;
                if (!stale) records[slot] = putIf.Record;
                return JsonSerializer.SerializeToElement(!stale);
            }
            case StorageScan scan:
                return JsonSerializer.SerializeToElement(records
                    .Where(entry => entry.Key.StartsWith($"{scan.Collection}/"))
                    .Select(entry => entry.Value));
            case StorageDelete delete:
                return JsonSerializer.SerializeToElement(records.Remove($"{delete.Collection}/{delete.Key}"));
            default:
                return JsonSerializer.SerializeToElement<object?>(null);
        }
    }
});

using var store = client.OpenPersistenceConnector(
    new PersistenceOpenConnectorRequest { Mode = WalMode.DiskSync, ScanMode = true },
    handler);
var response = client.AgentRun(new AgentRunRequest
{
    AgentName = "audited_assistant",
    Model = new ModelConfig { Provider = ProviderKind.OpenaiChat, Name = "gpt-4o-mini" },
    PersistenceHandle = store.HandleId(),
    UserPrompt = "Summarize today's deployment checklist.",
}, new AgentHandlers());
store.Flush(new PersistenceFlushRequest());
Console.WriteLine($"{response.Content} {records.Count}");
```

  </TabItem>
  <TabItem value="java" label="Java">

```java
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ishharness.AgentHandlers;
import io.github.ishharness.AgentRunRequest;
import io.github.ishharness.ModelConfig;
import io.github.ishharness.ProviderKind;
import io.github.ishharness.PersistenceFlushRequest;
import io.github.ishharness.PersistenceOpenConnectorRequest;
import io.github.ishharness.WalMode;
import io.github.ishharness.StorageDelete;
import io.github.ishharness.StorageGet;
import io.github.ishharness.StorageHandler;
import io.github.ishharness.StoragePut;
import io.github.ishharness.StoragePutIf;
import io.github.ishharness.StorageScan;
import io.github.ishharness.StorageRecord;
import java.util.ArrayList;
import java.util.Map;
import java.util.TreeMap;

var mapper = new ObjectMapper();
Map<String, StorageRecord> records = new TreeMap<>();

var handler = StorageHandler.blocking((request, cancel) -> {
  synchronized (records) {
    if (request instanceof StorageGet get) {
      var record = records.get(get.getCollection() + "/" + get.getKey());
      return record == null ? mapper.nullNode() : mapper.valueToTree(record);
    }
    if (request instanceof StoragePut put) {
      records.put(put.getCollection() + "/" + put.getKey(), put.getRecord());
      return mapper.nullNode();
    }
    if (request instanceof StoragePutIf putIf) {
      var slot = putIf.getCollection() + "/" + putIf.getKey();
      var current = records.get(slot);
      boolean stale = putIf.getExpectedRevision() == null
          ? current != null
          : current == null || !putIf.getExpectedRevision().equals(current.getRevision());
      if (!stale) {
        records.put(slot, putIf.getRecord());
      }
      return mapper.valueToTree(!stale);
    }
    if (request instanceof StorageScan scan) {
      var matches = new ArrayList<StorageRecord>();
      records.forEach((slot, record) -> {
        if (slot.startsWith(scan.getCollection() + "/")) {
          matches.add(record);
        }
      });
      return mapper.valueToTree(matches);
    }
    if (request instanceof StorageDelete delete) {
      return mapper.valueToTree(records.remove(delete.getCollection() + "/" + delete.getKey()) != null);
    }
    return mapper.nullNode();
  }
});

try (var store = client.openPersistenceConnector(
    new PersistenceOpenConnectorRequest().withMode(WalMode.DISK_SYNC).withScanMode(true),
    handler)) {
  var response = client.agentRun(new AgentRunRequest()
      .withAgentName("audited_assistant")
      .withModel(new ModelConfig().withProvider(ProviderKind.OPENAI_CHAT).withName("gpt-4o-mini"))
      .withPersistenceHandle(store.handleId())
      .withUserPrompt("Summarize today's deployment checklist."), new AgentHandlers(), null);
  store.flush(new PersistenceFlushRequest());
  System.out.println(response.getContent() + " " + records.size());
}
```

  </TabItem>
</Tabs>

## Connector contract

Answer the storage operations for the logical collections used by the runtime.
Records are JSON objects and keys are opaque strings. Rust sends one request per
operation, and your handler returns the response as plain JSON:

| `op` | Request members | Return |
| --- | --- | --- |
| `get` | `collection`, `key` | The record, or null when absent |
| `put` | `collection`, `key`, `record` | Any JSON value (ignored) |
| `put_if` | `collection`, `key`, `record`, `expected_revision` | `true` when written, `false` on a conflict |
| `scan` | `collection` | Every record of the collection, as an array |
| `query` | `collection`, `filters`, `order_by`, `descending`, `limit` | The matching records, as an array |
| `delete` | `collection`, `key` | `true` when a record was removed |

Open the connector with `scan_mode` set (as above) when it only implements `scan`:
Rust then never sends `query` and applies the filters, ordering, and limit to the
records your `scan` returns. Without `scan_mode`, implement `query` as well.
`connector_methods` lets the host declare which operations it implements
(`get`, `put`, `put_if`, `delete`, and `query` or `scan`); Rust then chooses scan
mode itself and refuses a connector that lacks a required operation with the
same error in every SDK.

`put_if` must be atomic:

- With no expected revision, insert only if the key is absent. Return `false` if another record already uses the key.
- With an expected revision, replace the record only if its current revision matches. Return `false` if another writer changed it first.
- `query` applies exact field filters, optional field ordering, direction, and
  limit. Preserve deterministic ordering when values compare equally by using
  the key as a tie-breaker. (`scan` returns every record in the collection.)

Use a transaction or the database's compare-and-set primitive. Do not implement `put_if` as a separate read followed by a write.

## Register a connector

`open_persistence_connector(request, storage_handler, close_handler)`
(`openPersistenceConnector`, `OpenPersistenceConnector`) takes a
`PersistenceOpenConnectorRequest` (`mode`, `capacity`, `overflow_policy`,
`scan_mode`, `connector_methods`, `workflow_adapter`), your storage handler, and an optional
`StorageCloseHandler`. It returns a `PersistenceStore`, whose handle agents,
durable workflows, approval snapshots, and saved run progress use through the
same persistence rules as SQLite.

The connector must be safe for concurrent calls. Build the handler with
`StorageHandler.blocking(...)` for a blocking connector or
`StorageHandler.asynchronous(...)` for one that awaits a database driver (use the
`_async` form of the call with asynchronous handlers). Close the persistence
store when its users are finished; this releases the native callback
registration and invokes the close handler once.

## PostgreSQL with `pg`

The following pattern uses a JSONB record table with a unique `(collection, record_key)` key. `put_if` uses one statement so insert and revision checks remain atomic.

```sql
CREATE TABLE ish_records (
  collection text NOT NULL,
  record_key text NOT NULL,
  revision bigint NOT NULL DEFAULT 0,
  record jsonb NOT NULL,
  PRIMARY KEY (collection, record_key)
);
```

{/* ish:no-run: needs a PostgreSQL server and a connection pool */}
```typescript
import { StorageHandler } from "ish-harness";

// The shape of the `pg` Pool used here; a `pg` Pool satisfies it.
interface Pool {
  query(text: string, values?: unknown[]): Promise<{ rows: { record: Record<string, unknown> }[]; rowCount: number | null }>;
}

type Request = {
  op: string;
  collection: string;
  key: string;
  record: Record<string, unknown>;
  expected_revision?: number | null;
  filters?: Record<string, unknown>;
  order_by?: string | null;
  descending?: boolean;
  limit?: number | null;
};

export function postgresHandler(pool: Pool): StorageHandler {
  return StorageHandler.asynchronous(async (request) => {
    const r = request as unknown as Request;
    switch (r.op) {
      case "get": {
        const result = await pool.query(
          "SELECT record FROM ish_records WHERE collection=$1 AND record_key=$2",
          [r.collection, r.key]);
        return result.rows[0]?.record ?? null;
      }
      case "put":
        await pool.query(`INSERT INTO ish_records(collection,record_key,revision,record)
          VALUES($1,$2,COALESCE(($3::jsonb->>'revision')::bigint,0),$3::jsonb)
          ON CONFLICT(collection,record_key) DO UPDATE SET
          revision=EXCLUDED.revision, record=EXCLUDED.record`, [r.collection, r.key, JSON.stringify(r.record)]);
        return null;
      case "put_if": {
        if (r.expected_revision == null) {
          const inserted = await pool.query(`INSERT INTO ish_records(collection,record_key,revision,record)
            VALUES($1,$2,COALESCE(($3::jsonb->>'revision')::bigint,0),$3::jsonb)
            ON CONFLICT DO NOTHING RETURNING 1`, [r.collection, r.key, JSON.stringify(r.record)]);
          return inserted.rowCount === 1;
        }
        const updated = await pool.query(`UPDATE ish_records SET revision=COALESCE(($4::jsonb->>'revision')::bigint,revision+1), record=$4::jsonb
          WHERE collection=$1 AND record_key=$2 AND revision=$3`,
          [r.collection, r.key, r.expected_revision, JSON.stringify(r.record)]);
        return updated.rowCount === 1;
      }
      case "query": {
        const params: unknown[] = [r.collection];
        const predicates = Object.entries(r.filters ?? {}).map(([path, value]) => {
          params.push(path, JSON.stringify(value));
          const pathParam = `$${params.length - 1}`;
          const valueParam = `$${params.length}`;
          return `jsonb_extract_path(record, VARIADIC string_to_array(${pathParam}::text, '.')) = ${valueParam}::jsonb`;
        });
        let sql = "SELECT record_key, record FROM ish_records WHERE collection=$1";
        if (predicates.length) sql += ` AND ${predicates.join(" AND ")}`;
        if (r.order_by) {
          params.push(r.order_by);
          const pathParam = `$${params.length}`;
          sql += ` ORDER BY jsonb_extract_path(record, VARIADIC string_to_array(${pathParam}::text, '.')) ${r.descending ? "DESC" : "ASC"} NULLS FIRST, record_key ASC`;
        } else {
          sql += " ORDER BY record_key ASC";
        }
        if (r.limit != null) {
          params.push(r.limit);
          sql += ` LIMIT $${params.length}`;
        }
        return (await pool.query(sql, params)).rows.map((row) => row.record);
      }
      case "scan":
        return (await pool.query("SELECT record FROM ish_records WHERE collection=$1 ORDER BY record_key", [r.collection]))
          .rows.map((row) => row.record);
      default: {
        const deleted = await pool.query("DELETE FROM ish_records WHERE collection=$1 AND record_key=$2", [r.collection, r.key]);
        return deleted.rowCount === 1;
      }
    }
  });
}
```

The `query` case binds field paths and values as parameters, applies exact JSONB field matches, and returns deterministic key order when no field order is requested. Production adapters should still add indexes suited to their collection filters and define the table's revision column consistently with the serialized record.

## SQL Server / MSSQL

Use a primary key on `(collection, record_key)`. An insert-if-absent can use a serializable transaction or a key-range locked insert; revision updates use a conditional `UPDATE`.

{/* ish:no-run: needs a SQL Server database and an open connection */}
```csharp
using System.Data.Common;

// With an open connection (for example Microsoft.Data.SqlClient's SqlConnection) and transaction.
static class SqlServerRecords
{
    public static async Task<bool> PutIfAsync(DbConnection connection, DbTransaction transaction, string collection, string key,
        string json, long expectedRevision, long nextRevision)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "UPDATE IshRecords SET Revision=@next, RecordJson=@json " +
                              "WHERE Collection=@collection AND RecordKey=@key AND Revision=@expected";
        void Bind(string name, object value)
        {
            var parameter = command.CreateParameter();
            parameter.ParameterName = name;
            parameter.Value = value;
            command.Parameters.Add(parameter);
        }
        Bind("@next", nextRevision);
        Bind("@json", json);
        Bind("@collection", collection);
        Bind("@key", key);
        Bind("@expected", expectedRevision);
        var updated = await command.ExecuteNonQueryAsync();
        return updated == 1; // false means stale/missing revision
    }
}
```

When inserting without an expected version, use one database operation that fails cleanly if the key already exists; report that conflict as `false` and pass connection or schema errors back to the caller. Bind values as parameters and return decoded JSON records. Do not build SQL by concatenating collection names or filter values.

## Redis

Store each record as JSON under a namespaced key. `SET ... NX` implements insert-if-absent. Use a Lua script to make revision comparison and replacement one atomic Redis operation.

```lua
-- KEYS[1] is the record key; ARGV[1] expected revision; ARGV[2] next JSON.
local current = redis.call('GET', KEYS[1])
if not current then return 0 end
local decoded = cjson.decode(current)
if tonumber(decoded.revision or -1) ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1
```

For insertion, use `SET key json NX` and map a nil reply to `false`. Implement `query` with a collection index (for example, a Redis Set of record keys) rather than scanning unrelated keys. Ensure writes to the record and collection index are transactional, such as with Lua or `MULTI/EXEC` and watched keys.

## Choosing SQLite or a connector

The built-in SQLite backend (`PersistenceStore.create` in every SDK) does not select PostgreSQL or MySQL drivers. Use a
storage connector when an existing external database or connection pool should
own persistence records.

See [SQLite storage](./sqlite-wal) for local durability settings and
[Approval snapshots](./state-snapshots) for pausing and safely resuming a run.
