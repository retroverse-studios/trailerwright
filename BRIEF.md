# Trailerwright: brief

Make a movie trailer for an Atari 2600 game, and make it feel epic.

## Who it is for

First, RetroVerse Studios: a trailer for every cartridge, made from the command line. Then anyone with a ROM of their own, on a web page.

## Parts

1. **Command line** (made). One folder per game in `trailers/`: a play script and a shot list.
2. **Web page** (first version made). The front page is the tool. Load a ROM; the page plays it, picks the moments, performs a score and saves an MP4. Words, pictures, music and the play itself can be changed. No server, and the ROM is not uploaded.
3. **On your own computer** (made). `npm start` serves the same page and finds the owner's own models for words, pictures, voice and music.
4. **Desktop app** (maybe). The same thing without a terminal.

## Keeping models and keys private

- The public page holds no address and no key of ours. It never offers our models to visitors.
- On your own computer, the server does the asking. The page is told only the names of what was found.
- A visitor can type an address and a key for their own service. They stay in that browser, for as long as the tab is open unless "Remember" is ticked.

## Decided

- The name is Trailerwright, beside Cartwright and Panelwright. MIT licence.
- The music is made for the trailer and is not the game's own. The game's own sounds can be heard under it.
- Gameplay is always the real cartridge. Paintings and cards sit around it.
- The current voices are good enough for the proof of concept. A new voice later is a rerun.
- The last card says what was made with AI and carries any credit the music needs.

## To do

- Save what a person plays on the page as a play script for the command line.
- Use the page's free title font (Cinzel) in the command line too.
- Drag a chosen moment to a different one, shot by shot.
- A narrator that runs inside the browser, so a voice needs no server.
- Shorter and upright versions for phones.
