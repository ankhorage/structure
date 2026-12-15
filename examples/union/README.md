# Union (discriminated and non-discriminated)

Discriminated unions need one required literal discriminator per object variant. Non-discriminated unions accept a value matching any variant.

Run after `bun run build`:

```bash
bun examples/union/index.ts
```

Output:

```text
discriminated valid: {"ok":true}
discriminated invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Unknown union discriminator \"kind\".","path":["kind"]}]}
discriminated initial (first variant): {"ok":true,"value":{"kind":"literal","value":""}}
edit active variant: {"ok":true,"value":{"kind":"literal","value":"bye"}}
rejected (not in active variant): {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Path segment \"path\" is not part of the structure.","path":["path"]}}
switch variant (shared field kept): {"ok":true,"value":{"kind":"state","path":"","value":"hello"}}
open valid null: {"ok":true}
open invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Value matches none of the union variants.","path":[]}]}
open initial (first variant): {"ok":true,"value":""}
```
