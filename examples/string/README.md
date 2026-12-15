# String


Run after `bun run build`:

```bash
bun examples/string/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected string.","path":[]}]}
initial: {"ok":true,"value":""}
set root: {"ok":true,"value":"new"}
rejected: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Expected string.","path":[]}}
```
