# Boolean


Run after `bun run build`:

```bash
bun examples/boolean/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected boolean.","path":[]}]}
initial: {"ok":true,"value":false}
toggle: {"ok":true,"value":false}
```
