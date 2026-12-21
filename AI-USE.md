# How AI is used to make Trailerwright

## What generative AI models did

- **Code:** wrote the recorder, the voice step and the trailer maker in `tools/`.
- **Trailers:** wrote the first trailer's play script, narration and shot list in `trailers/last-spur/`.
- **Pictures:** painted the pictures shown between the gameplay clips, through Limn.
- **Music:** made the music, through Canturía.
- **Voice:** the narrator is a text-to-speech model on Michael's own Voicebox server.
- **Site:** designed and wrote the page in `site/`.
- **Documents:** wrote the brief, the journal, the README and this file, from conversations with Michael Borck.

The gameplay in a trailer is not generated. It is recorded from the real cartridge, and the button presses are listed in the play script. A trailer's last card says which parts are which.

## What Michael did

Had the idea: trailers that mix screenshots, live play, narration, paintings and music and feel epic. Chose the name. Decided it should be free for anyone to use with their own game, with a web page and a command line. Set the shape of the first trailer: open on the title screen, show the choices changing, start the game, play a little, then build.

## What AI did not make

The emulator is 6502.ts, by Christian Speckner and contributors. ffmpeg joins the video and sound, and Pillow draws the pictures. The Atari 2600 belongs to the people who made it.

## How the work is checked

Michael checks a trailer by watching it, and has watched and approved the first one. He does not review the code line by line; the checks below do that job.

The recorder stops with a message if a game stops drawing, and says so if a moment it waits for never comes. The trailer maker says so if a shot is longer than its clip. There are no automated tests yet.

Mistakes may remain. If you find one, please open an issue or send a pull request: https://github.com/retroverse-studios/trailerwright/issues

## History

Commits made with an AI model's help carry a `Co-Authored-By` line. A commit without one is not marked either way.
