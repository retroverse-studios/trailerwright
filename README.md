# Trailerwright

[![The Last Spur trailer: the title over a painting of a rider in a red desert](site/poster.jpg)](https://trailerwright.retroverse.studio/)

**[Watch the first trailer](https://trailerwright.retroverse.studio/)** (54 seconds, for Last Spur)

Load an Atari 2600 ROM and get a movie trailer for it: real gameplay, big title cards, and music that builds to a hit. It all happens in your browser, and the ROM is not uploaded.

There are two ways to make one:

- **The page** ([`app/`](app/), built into [`site/`](site/)) plays the cartridge by itself, picks the best moments, performs its own score and saves an MP4. You can change the words, add pictures and music, or play the game yourself.
- **The command line** follows a play script and a shot list you write, for full control. The [Last Spur](https://last-spur.retroverse.studio/) trailer was made this way.

## Run the page on your computer, with your own AI models

The page needs no AI. If you have models of your own, this lets it use them:

```bash
npm install
npm start        # http://localhost:2600
```

The server looks for helpers on your computer and tells the page only their names. Addresses and keys stay in the server, and it answers only to your computer.

| Helper | Where it looks |
| --- | --- |
| Words | Ollama if it is running, or `WORDS_URL`, `WORDS_KEY` and `WORDS_MODEL` for any OpenAI-style address |
| Pictures | the [`limn`](https://github.com/michael-borck/limn) command and its own settings (`PICTURE_MODEL` to choose a model) |
| Narrator | `VOICEBOX_URL` and `VOICE_TOKEN`; `NARRATOR` is the voice |
| Music | the [`canturia`](https://github.com/michael-borck/canturia) command and its own settings (`MUSIC_ENGINE` to choose an engine) |

Set these in the environment or in a `.env` file, which git ignores.

On the public page, Settings takes the address of any OpenAI-style service for words, pictures and voice. It is kept in your browser, and requests go straight from your browser to that address.

`npm run build` rebuilds the page. `npm test` and `node tools/test-settings.mjs` try it in a real Chrome.

## One command for a whole trailer

Each game has one small file, `trailers/GAME/game.json`: its words, three pictures, the voice and the music.

```bash
python3 tools/make.py wake-diver              # makes build/wake-diver.mp4 and its captions
python3 tools/make.py wake-diver --draft      # small and quick
python3 tools/make.py wake-diver --moments    # a sheet of the robot's play, with times to pick from
python3 tools/make.py wake-diver --voice bm_lewis
python3 tools/make.py wake-diver --new music  # throw the music away and compose it again (or play, or voice)
python3 tools/make.py wake-diver county-seat piton
```

If the robot plays a game badly, direct it. `"play": {"steps": "_120 F6 _90 (R40 F6)*3", "wander": "LRF"}` holds the buttons for so many frames, then wanders with the ones you allow. A picture can be a file, or `{"paint": "a lighthouse in a storm"}` to have one painted.

`make watch` puts every finished trailer on one page. `make roms` builds the five Keepers cartridges that start with a busy board; the other cartridges are read from their own folders beside this one.

`make pages` puts them on the games' own pages and on [one page of all the trailers](https://2600.retroverse.studio/trailers.html). `make tv` lists the ones that are online for channel 10 of the television in [Switchbox](https://switchbox.retroverse.studio/). `make youtube` makes a folder for each trailer with everything a YouTube upload needs.

**[Making the trailers](MAKING-TRAILERS.md)** has the whole recipe: the clock every trailer is cut to, the voice and its settings, the music, the pictures, the gameplay and notes on each game.

Change the file and run it again. Only the parts that changed are remade. The top of [`tools/make.py`](tools/make.py) lists everything the file can hold. The Last Spur trailer has its own shot list instead, which is the way to make one by hand:

## How the command line works

1. **Play.** `tools/record.mjs` plays the cartridge in an emulator with no window, following [a play script](trailers/last-spur/play.txt): `press down`, `hold up 170`, `wait until sh_state==2`. It saves named clips. The same script gives the same clips every time, so a changed game can be filmed again.
2. **Speak.** `tools/voice.py` voices the lines in [the shot list](trailers/last-spur/trailer.json) on a Voicebox server, then lowers them and puts them in a big room.
3. **Cut.** `tools/trailer.py` puts clips, paintings, cards, voice and music together. A moment marked in a clip, such as a gunshot, can be placed exactly on a beat of the music.

Paintings go in `build/art/` and music in `build/music/`. The first trailer's came from [Limn](https://github.com/michael-borck/limn) and [Canturía](https://github.com/michael-borck/canturia). Your own files work too.

## Try the command line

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

Michael Borck had the idea and directs the work. Generative AI models wrote the code and the documents, and composed the page's built-in score, and made the first trailer's paintings, music and voice. [`AI-USE.md`](AI-USE.md) says who did what and how it is checked.

## Licence

MIT; see [`LICENSE`](LICENSE). The emulator is [6502.ts](https://github.com/6502ts/6502.ts) by Christian Speckner and contributors, also MIT, installed by npm.
