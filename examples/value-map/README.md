# Value map

Keys must be non-blank and cannot be `__proto__`. Renames keep entry order and reject duplicates.

Run after `bun run build`:

```bash
bun examples/value-map/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected number.","path":["small"]}]}
initial: {"ok":true,"value":{}}
add key: {"ok":true,"value":{"small":8,"large":24,"medium":16}}
rename key (order kept): {"ok":true,"value":{"tiny":8,"large":24}}
rejected rename (duplicate): {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Value-map key \"large\" already exists.","path":[]}}
rejected key: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Path segment \"__proto__\" is not allowed.","path":["__proto__"]}}
```
