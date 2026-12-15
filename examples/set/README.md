# Set

A set is serialized as `{ member: true }`, so uniqueness is inherent.

Run after `bun run build`:

```bash
bun examples/set/index.ts
```

Output:

```text
valid: {"ok":true}
invalid: {"ok":false,"diagnostics":[{"code":"invalid-value","message":"Set members must be marked true.","path":["camera"]},{"code":"invalid-value","message":"Set member \"usb\" is not allowed.","path":["usb"]}]}
initial: {"ok":true,"value":{}}
add member: {"ok":true,"value":{"camera":true,"microphone":true}}
remove member: {"ok":true,"value":{}}
rejected member: {"ok":false,"diagnostic":{"code":"mutation-rejected","message":"Set member \"usb\" is not allowed.","path":["usb"]}}
```
