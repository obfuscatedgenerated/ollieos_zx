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

Choose which opcodes to run. Any test data they need is downloaded the first time:

```
npm test -- 80-bf
```

| Selector          | Matches                                     |
|-------------------|---------------------------------------------|
| `80`              | One opcode                                  |
| `80-bf`           | A range of opcodes                          |
| `cb`              | Everything with that prefix                 |
| `"ed 40-7f"`      | A range with a prefix (needs the quotes)    |
| `"dd cb"`         | IX bit instructions                         |
| `interrupts`      | The interrupt tests                         |
| `downloaded`      | Everything already downloaded, and interrupts |
| `all`             | Everything, and interrupts (about 1 GB)     |

Run `downloaded` after changing a shared helper, to check nothing else broke.

## Licence

The emulator's own code is under the [MIT licence](LICENSE).

The ZX Spectrum ROM isn't covered by it. Amstrad have kindly given their permission for the redistribution of their copyrighted material but retain that copyright. See [their statement](https://github.com/maziac/DeZog/blob/main/documentation/amstrad-rom-permissions.txt).

This project isn't affiliated with or endorsed by Amstrad, Sinclair or Sky. ZX Spectrum is a trademark of its owner.
