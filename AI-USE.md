# How AI is used to make Trailerwright

## What generative AI models did

- **Code:** wrote the page in `app/`, the recorder, the voice step, the trailer maker and the local server in `tools/`.
- **Built-in score:** composed the music the page performs. It is code that plays notes and noise, not a recording.
- **Trailers:** wrote the first trailer's play script, narration and shot list, from the game's own manual and gazetteer, in `trailers/last-spur/`.
- **Pictures:** painted the pictures shown between the gameplay clips, through Limn.
- **Music:** made the music, through Canturía.
- **Voice:** the narrator is a text-to-speech model on Michael's own Voicebox server.
- **YouTube:** wrote the titles, descriptions and tags, and the programs that put the thumbnails and the channel's banner together from paintings and the recorded games. The banner's background was painted for it.
- **Site:** designed and wrote the page in `site/`.
- **Documents:** wrote the brief, the journal, the README and this file, from conversations with Michael Borck.

The trailers for the other games were made the same way. Their words come from each game's own manual or page. Some of their paintings were already made for those games, and the rest were painted for the trailer. A program plays each game, following short directions written by the model. Five of the Keepers trailers use a build of the game that starts with a busy board, and the Phosphor Deep trailer follows a route found by that game's own test program. In the County Seat trailer the game's own computer player holds the stick, in Piton a program finds a long run of swings on the game's own physics model, in Two Voices a program watches the falling bars, and the Dot & Dash open-world trailer uses a build in which every clue has been heard.

Five trailers are not for a game. In the Cartwright trailer a program clicks through the real app to draw the app's own starter game, and the drawing is sped up. A model designed the three other games seen for a moment near the end, and they were built in Cartwright. The Cartridge Worlds trailer has no game footage; a program puts its pictures together from that project's paintings. The twelve worlds have a trailer each too, made of paintings, with no game footage and no game named.

In the Switchbox, Picture Cart and 2600 Goggles trailers a program works the real web pages and records them one picture at a time. The photos in the Picture Cart album are paintings made for the trailer, and the cartridge was saved by the page. The song in the Switchbox trailer is Pole Ten, by Third Voice, which was made with generative AI models too.

The page works without any AI model. It can use models that belong to the person using it, and the trailer's last card then says which parts they made.

The gameplay in a trailer is not generated. It is recorded from the real cartridge, and the button presses are listed in the play script. On the page, the program or the visitor plays. A trailer's last card says which parts are which.

## What Michael did

Had the idea: trailers that mix screenshots, live play, narration, paintings and music and feel epic. Chose the name. Decided it should be free for anyone to use with their own game, that the front page should be the tool itself with Last Spur as the example, and that people should connect their own AI models through a settings window. Set the shape of the first trailer: open on the title screen, show the choices changing, start the game, play a little, then build.

## What AI did not make

The emulator is 6502.ts, by Christian Speckner and contributors. ffmpeg joins the video and sound, and Pillow draws the pictures. The Atari 2600 belongs to the people who made it.

## How the work is checked

Michael checks a trailer by watching it, approved the first one, and after watching the full set asked for changes to four. He does not review the code line by line; the checks below do that job.

The recorder stops with a message if a game stops drawing, and says so if a moment it waits for never comes. The trailer maker says so if a shot is longer than its clip. Automated tests load cartridges into the page in a real Chrome, save the video and check the file. They also try playing by hand, the settings window, and that the local server refuses other websites.

Mistakes may remain. If you find one, please open an issue or send a pull request: https://github.com/retroverse-studios/trailerwright/issues

## History

Commits made with an AI model's help carry a `Co-Authored-By` line. A commit without one is not marked either way.
