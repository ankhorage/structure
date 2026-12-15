# Reference

Local, recursive and package-qualified references. Foreign owners are supplied through a resolver; an unknown owner is a diagnostic, never a guess.

Run after `bun run build`:

```bash
bun examples/ref/index.ts
```

Output:

```text
resolved root kind: object
missing root: {"ok":false,"diagnostic":{"code":"unresolved-reference","message":"Structure root \"nope\" does not exist.","path":[]}}
valid: {"ok":true}
invalid nested: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Value is not a member of the enum.","path":["children","0","color"]}]}
unresolved foreign package: {"ok":false,"diagnostics":[{"code":"unresolved-reference","message":"Reference \"@example/shared#Color\" cannot be resolved.","path":["color"]},{"code":"unresolved-reference","message":"Reference \"@example/shared#Color\" cannot be resolved.","path":["children","0","color"]}]}
initial: {"ok":true,"value":{"label":"","color":"red"}}
```
