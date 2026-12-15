# Number


Run after `bun run build`:

```bash
bun examples/number/index.ts
```

Output:

```text
valid: {"ok":true}
invalid (not finite): {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected number.","path":[]}]}
initial: {"ok":true,"value":0}
set root: {"ok":true,"value":2.25}
```
