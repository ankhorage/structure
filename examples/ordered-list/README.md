# Ordered list

Ordering and duplicates are preserved. Path segments are decimal indices; `set` at the current length appends.

Run after `bun run build`:

```bash
bun examples/ordered-list/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Expected string.","path":["1"]}]}
initial: {"ok":true,"value":[]}
replace index 1: {"ok":true,"value":["home","blog","home"]}
append at length: {"ok":true,"value":["home","about","home","contact"]}
remove index 0: {"ok":true,"value":["about","home"]}
rejected (gap): {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"List index \"9\" is out of range.","path":["9"]}}
```
