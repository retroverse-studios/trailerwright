# Trailerwright

[![The Last Spur trailer: the title over a painting of a rider in a red desert](site/poster.jpg)](https://trailerwright.retroverse.studio/)

**[Watch the first trailer](https://trailerwright.retroverse.studio/)** (54 seconds, for Last Spur)

Movie trailers for Atari 2600 games. Give it a cartridge, a short script of button presses and a list of shots, and it makes a video: real gameplay with the console's own sound, big title cards, paintings, a narrator and music that builds to a hit.

**Status: proof of concept.** The command line tools below made one 54-second trailer, for [Last Spur](https://last-spur.retroverse.studio/). A web page where anyone can load a ROM and make a trailer comes next. [`BRIEF.md`](BRIEF.md) has the plan.

## How it works

1. **Play.** `tools/record.mjs` plays the cartridge in an emulator with no window, following [a play script](trailers/last-spur/play.txt): `press down`, `hold up 170`, `wait until sh_state==2`. It saves named clips. The same script gives the same clips every time, so a changed game can be filmed again.
2. **Speak.** `tools/voice.py` voices the lines in [the shot list](trailers/last-spur/trailer.json) on a Voicebox server, then lowers them and puts them in a big room.
3. **Cut.** `tools/trailer.py` puts clips, paintings, cards, voice and music together. A moment marked in a clip, such as a gunshot, can be placed exactly on a beat of the music.

Paintings go in `build/art/` and music in `build/music/`. The first trailer's came from [Limn](https://github.com/michael-borck/limn) and [Canturía](https://github.com/michael-borck/canturia). Your own files work too.

## Try it

Needs Node, Python 3 with Pillow and NumPy, and ffmpeg. The title font comes from macOS for now, so other systems need the `FONT` line in `tools/trailer.py` changed.

```bash
make record ROM=game.bin SYM=game.sym GAME=my-game   # play and save clips
make voice GAME=my-game                              # needs VOICEBOX_URL
make draft ROM=game.bin SYM=game.sym GAME=my-game    # small and quick
make trailer ROM=game.bin SYM=game.sym GAME=my-game  # 1080p, 60 frames a second
```

Copy `trailers/last-spur/` to start a new one. The `.sym` file is optional; without it, use addresses such as `$CA` for game variables.

Use it with games you made, or have permission to show.

## Who made this, and how

Michael Borck had the idea and directs the work. Generative AI models wrote the code and the documents, and made the first trailer's paintings, music and voice. [`AI-USE.md`](AI-USE.md) says who did what and how it is checked.

## Licence

MIT; see [`LICENSE`](LICENSE). The emulator is [6502.ts](https://github.com/6502ts/6502.ts) by Christian Speckner and contributors, also MIT, installed by npm.
