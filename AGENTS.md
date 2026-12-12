# Agent rules

## Checks measure the real path

Checks must measure the real draw path or real layout. Never assert a proxy in place of that measurement — not a color/size constant alone, not a font size times a scale factor, and not a helper called in isolation without exercising the code under test.
