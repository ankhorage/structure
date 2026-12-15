# Object (required, optional, nested mutation)

Unknown fields are rejected; optional fields may be absent, but an absent field is not `null`.

Run after `bun run build`:

```bash
bun examples/object/index.ts
```

Output:

```text
valid (optional field absent): {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Unknown field \"extra\".","path":["extra"]},{"code":"invalid-value","message":"Missing required field \"active\".","path":["active"]},{"code":"invalid-value","message":"Missing required field \"environment\".","path":["environment"]}]}
initial (required fields only): {"ok":true,"value":{"name":"","active":false,"environment":"development"}}
set active: {"ok":true,"value":{"name":"My App","active":false,"environment":"production"}}
input untouched: {"name":"My App","active":true,"environment":"production"}
unset required: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Missing required field \"name\".","path":["name"]}}
set optional to null: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Mutation result is invalid: Expected string.","path":["nickname"]}}
```
