# Integer


Run after `bun run build`:

```bash
bun examples/integer/index.ts
```

Output:

```text
valid: {"ok":true}
invalid (fraction): {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected integer.","path":[]}]}
initial: {"ok":true,"value":0}
rejected: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Expected integer.","path":[]}}
```
