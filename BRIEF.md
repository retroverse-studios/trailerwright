# Trailerwright: brief

Make a movie trailer for an Atari 2600 game, and make it feel epic.

## Who it is for

First, RetroVerse Studios: a trailer for every cartridge, made from the command line. Then anyone with a ROM of their own, on a web page.

## Parts

1. **Command line** (started). One folder per game in `trailers/`: a play script and a shot list.
2. **Web page** (next). Load a ROM, play it while the page notes the button presses, pick the best moments, type the cards, add your own music and pictures, save a video. Everything stays in the browser and the ROM is never uploaded. A visitor has no art, music or voice server, so the page works without them.
3. **Desktop app** (maybe). The page plus the visitor's own Limn, Canturía and Voicebox servers.

## Decided

- The name is Trailerwright, beside Cartwright and Panelwright. MIT licence.
- The music is made for the trailer and is not the game's own. The game's own sounds can be heard under it.
- Gameplay is always the real cartridge. Paintings and cards sit around it.
- The current voices are good enough for the proof of concept. A new voice later is a rerun.
- The last card says what was made with AI and carries any credit the music needs.

## To do

- Record a person's play in the browser and turn it into a play script.
- A free title font in the repo, so it runs the same on any computer.
- Find the hits in the music and suggest where to cut.
- Shorter and upright versions for phones.
- Automated tests.
