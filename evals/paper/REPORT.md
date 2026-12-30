# Simulated paper

Made by `pnpm eval:paper`. One page with 6 written cells out of 24, photographed by a simulator. "Missed" and "invented" are silent errors: nobody is told. Asking a person, or for another photo, is not an error.

These photos find weak spots. They say nothing certain about real paper.

## One problem at a time

Used to tune the reader. Silent errors: **0** in 27 photos.

| Photo                          | Result                                   | Missed | Invented | Asks a person                                       |
| ------------------------------ | ---------------------------------------- | ------ | -------- | --------------------------------------------------- |
| ordinary phone photo           | read                                     |        |          |                                                     |
| black ballpoint, 0.4 mm        | read                                     |        |          |                                                     |
| pale blue ballpoint, 0.4 mm    | read                                     |        |          |                                                     |
| pencil, 0.5 mm                 | read                                     |        |          |                                                     |
| faint pencil, 0.4 mm           | read                                     |        |          | r1/delivered, r2/missed, r3/delivered, r5/delivered |
| red pen, 0.5 mm                | read                                     |        |          |                                                     |
| green gel pen, 0.5 mm          | read                                     |        |          |                                                     |
| orange highlighter, 3 mm       | read                                     |        |          |                                                     |
| marker, 1.5 mm                 | read                                     |        |          |                                                     |
| soft shadow, 60% light         | read                                     |        |          |                                                     |
| hard shadow, 40% light         | read                                     |        |          |                                                     |
| very hard shadow, 25% light    | read                                     |        |          |                                                     |
| one side dark, 30% light       | read                                     |        |          |                                                     |
| blur 1.5 px                    | read                                     |        |          |                                                     |
| blur 2.5 px                    | asks for another photo (too-few-markers) |        |          |                                                     |
| blur 4 px                      | asks for another photo (no-markers)      |        |          |                                                     |
| night, heavy noise             | read                                     |        |          |                                                     |
| sent through chat, JPEG 40     | read                                     |        |          |                                                     |
| sent through chat, JPEG 15     | read                                     |        |          |                                                     |
| small, 4.5 px per mm           | read                                     |        |          |                                                     |
| tiny, 3 px per mm              | read                                     |        |          |                                                     |
| steep angle                    | read                                     |        |          |                                                     |
| tired cartridge, 60%           | read                                     |        |          |                                                     |
| almost empty cartridge, 40%    | asks for another photo (not-flat)        |        |          |                                                     |
| bulge 4 mm                     | read                                     |        |          |                                                     |
| bulge 6 mm                     | asks for another photo (not-flat)        |        |          |                                                     |
| shadow, pale pen and chat JPEG | read                                     |        |          |                                                     |

## Several problems at once

60 photos with random light, shadow, focus, noise, compression, pen, toner, angle and curl. Every fourth page has no writing.

| Read | Asks for another photo | Cells missed | Cells invented | Cells a person is asked about |
| ---- | ---------------------- | ------------ | -------------- | ----------------------------- |
| 58   | 2                      | 0            | 0              | 1                             |
