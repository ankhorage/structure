# Entity registry

The identity field must equal the record key and cannot be mutated.

Run after `bun run build`:

```bash
bun examples/entity-registry/index.ts
```

Output:

```text
valid: {"ok":true}
invalid (identity differs from key): {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Identity field \"id\" must equal the key.","path":["home","id"]}]}
initial: {"ok":true,"value":{}}
new entry (identity from key): {"ok":true,"value":{"id":"about","title":""}}
add entry: {"ok":true,"value":{"home":{"id":"home","title":"Home"},"about":{"id":"about","title":""}}}
edit field: {"ok":true,"value":{"home":{"id":"home","title":"Start"}}}
rejected (identity immutable): {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Entity-registry identity fields are immutable.","path":["home","id"]}}
```
