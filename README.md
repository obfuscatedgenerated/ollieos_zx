# zx

A ZX Spectrum emulator for OllieOS.

## Development

```
npm install
npm run build
npm run dev
```

## CPU tests

The Z80 core is tested against [SingleStepTests/z80](https://github.com/SingleStepTests/z80). `test/cpu.ts` connects the core to the tests.

The full test data is about 1 GB, so download only the opcodes you need:

```
npm run test:fetch -- 80-bf
npm test -- 80-bf
```

| Selector          | Matches                                     |
|-------------------|---------------------------------------------|
| `80`              | One opcode                                  |
| `80-bf`           | A range of opcodes                          |
| `cb`              | Everything with that prefix                 |
| `"ed 40-7f"`      | A range with a prefix (needs the quotes)    |
| `"dd cb"`         | IX bit instructions                         |
| `all`             | Everything                                  |

`npm test` without a selector runs everything that has been downloaded.
