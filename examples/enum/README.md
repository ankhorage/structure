# Enum


Run after `bun run build`:

```bash
bun examples/enum/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Value is not a member of the enum.","path":[]}]}
initial (first member): {"ok":true,"value":"development"}
set root: {"ok":true,"value":"production"}
rejected: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Value is not a member of the enum.","path":[]}}
```
