# zx

A ZX Spectrum emulator for OllieOS.

## Installation

```
pkg add zx
```

## Usage

```
zx <48|128> [file]
```

With no file, it starts up in BASIC (for the 48k) or the menu (for 128k), just like turning on a real Spectrum. Give it a file to go straight into a game:

| File           | What happens                                                |
|----------------|-------------------------------------------------------------|
| `.tap`, `.tzx` | Types `LOAD ""` for you and loads the tape almost instantly |
| `.sna`         | Carries on from where the snapshot was saved                |

Ttapes that use their own loading routine instead of the ROM's do not currently work as we rely on tape traps rather than genuine tape playback.

### Keys

Letters, numbers, Enter and Space are where you'd expect. The rest are:

| Key                        | Spectrum key                    |
|----------------------------|---------------------------------|
| Left Shift                 | Caps Shift                      |
| Right Shift or Ctrl        | Symbol Shift                    |
| Backspace                  | Delete                          |
| Escape                     | Break                           |
| Caps Lock                  | Caps Lock                       |
| Arrow keys                 | Cursor keys (Caps Shift + 5-8)  |
| `'`                        | `"`                             |
| `,` `.` `;` `-` `=` `/`    | The same symbols                |

In BASIC, the flashing cursor shows what the next key will do. At a `K`, each letter types a whole command, so `P` gives you `PRINT`. At an `L`, you get normal letters.

To try it out, type this, pressing Enter after each line:

```
10 PRINT "HELLO"
20 GO TO 10
RUN
```

`PRINT` is `P`, `GO TO` is `G` and `RUN` is `R`. Press Escape to stop it.

### Joystick

Press `F2` to turn on the Kempston joystick, then pick Kempston in the game's menu:

| Keys       | Joystick   |
|------------|------------|
| Arrow keys | Directions |
| Space, Tab | Fire       |

While it's on, those keys only control the joystick. Press `F2` again to turn them back into normal keys.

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
