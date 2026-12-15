# Null

`undefined` means missing and is never accepted as `null`.

Run after `bun run build`:

```bash
bun examples/null/index.ts
```

Output:

```text
valid: {"ok":true}
invalid (missing): {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected null.","path":[]}]}
initial: {"ok":true,"value":null}
rejected: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Expected null.","path":[]}}
```
