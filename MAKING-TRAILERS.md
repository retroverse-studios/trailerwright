# Making the trailers

How the trailers for the RetroVerse games are made, with the settings, so that any of them can be made again or changed. The Last Spur trailer came first and was cut by hand. Another 47 follow the formula below and are made by one command. Cartwright and Cartridge Worlds are not games, so each has its own shot list; see [Trailers that are not for a game](#trailers-that-are-not-for-a-game).

## In short

```bash
python3 tools/make.py county-seat            # makes build/county-seat.mp4 and county-seat.vtt
make watch                                   # every finished trailer on one page
```

Each game has one file, `trailers/GAME/game.json`. It holds the words, the pictures, the music and the directions for the gameplay. Change it and run the command again. Only the parts that changed are made again.

| To change | Do this |
| --- | --- |
| The words | Edit `story` (three lines) or `cards` (three short ones). Only the changed lines are voiced again |
| The voice, once | `python3 tools/make.py county-seat --voice bm_lewis` |
| The voice, for good | Add `"voice": "bm_lewis"` to the game's file |
| A picture | Point `art` at another file, or change the description in `paint`. The same description with another `"seed"` gives another try |
| The music | `python3 tools/make.py county-seat --new music`, or change `about` |
| The gameplay | `--moments` makes a sheet of the play with times under it. Put the times you like in `moments`, and the big one in `hit` |
| How it is played | `play`: directions for the robot. See Gameplay below |

A small, quick version comes from adding `--draft`.

## The formula

Every trailer lasts 52.5 seconds and is cut to the same clock. The music's biggest hit is moved to land at 41.25 seconds.

| Seconds | What is on screen | What is said |
| --- | --- | --- |
| 0 | RETROVERSE STUDIOS PRESENTS | |
| 2.5 | The cartridge's own title screen | |
| 7.5 | Picture 1 | Story line 1, the setting |
| 12.5 | The game, quietly | |
| 15 | Picture 2 | Story line 2 |
| 18.75 | Picture 3 | Story line 3, the trouble |
| 22.5 | Card 1 | Two or three words |
| 23.75 | The game | |
| 26.25 | Card 2 | Two or three words |
| 27.5 | The game, two shots | |
| 30 | Card 3 | Two to five words |
| 31.25 | The game, three shots, then four very short ones | |
| 37.5 | One long shot closing in | |
| 41.25 | The big moment | |
| 42.5 | The title, over picture 1 | The game's name |
| 47.5 | Play it now in your browser, the address, the credits | |

## The words

- They come from the game's own manual, page or story. Nothing is promised that the cartridge does not do.
- Three story lines: where we are, what happened, what is at stake. A line has to be said in the time it has: about five seconds for the first, three for the others.
- The cards are what the player does. Short words are best, because a card is up for 1.25 seconds.
- Say why a rule matters, not only what it is. County Seat first said "You have five minutes," which sounds like a limit. It now says "Twelve years go by in five minutes. Stop to think, and you lose ground," because the point is that the game does not wait for you.
- A secret is hinted at and not given away. The Dot & Dash open-world trailer stops at the shut door.
- `sub` changes the line under the title. County Seat's is "Real-time strategy for the Atari 2600".

## The voice

| Setting | Value |
| --- | --- |
| Where | A Voicebox server of our own. Its address and key are read from the environment or `.env`, which git ignores |
| Voice | `am_adam` for every trailer, on the server's `kokoro` engine |
| Pitch | Played at 86% speed, which lowers it by about two and a half semitones, then sped up 4% |
| Tone | Low end up 6 dB at 130 Hz, high end up 2 dB above 4.5 kHz, compressed 4 to 1 |
| Room | Three echoes, at 55, 110 and 190 thousandths of a second |
| Loudness | Each line is brought to −15 LUFS |

The treatment matters more than the voice. Without it `am_adam` sounds like a radio announcer. It is one line, `BIG`, at the top of [`tools/voice.py`](tools/voice.py). To use another engine on the server, change `"engine"` in the same file, and every trailer is voiced again the next time it is made.

A name that reads badly aloud can be spelled another way for the voice: `"say_title": "Dot and Dash"`.

## The music

| Setting | Value |
| --- | --- |
| Made with | [Canturía](https://github.com/michael-borck/canturia), using its `stable-audio` engine (`MUSIC_ENGINE` changes it) |
| Length | 56 seconds, with no singing |
| Asked for | `genre`, such as "cinematic orchestral deep sea trailer", and `about`, which says how it opens |
| Added to every one | "Low drums join and build. Then huge orchestral hits, choir and brass at full power, ending on one final massive hit that rings out" |

It is never the music from the cartridge. The program looks for the biggest rise after 36 seconds and slides the music so that it lands on the big moment. `"hit"` inside `music` sets that by hand when it picks the wrong one. If the music starts late or dies away before the last card, its own quiet opening is played again under the gap.

## The pictures

Three for each game. About half the games had paintings already, and those are used first. The rest are painted by [Limn](https://github.com/michael-borck/limn) at 1344 by 768 from the description in the game's file. Every description ends with the same words, so the trailers look like one family:

> Painted 1980s video game box art, gouache on board, dramatic cinematic light, rich colour, wide view, no text, no letters, no logos.

Look at every picture before using it. Things that went wrong: a rotary telephone in 1879, a television in 1871, and a yellow van that came out with something like a real courier firm's badge on it.

## Gameplay

The footage is always the cartridge running in an emulator. Nothing in it is generated. There are three ways to play it:

1. **The robot by itself.** It tries the title's choices, starts the game, then wanders and fires. This was enough for about 18 of the games.
2. **The robot with directions.** `"play": {"steps": "_120 F6 _90 (R40 F6)*3", "wander": "LRF"}`. U, D, L and R are the stick, F is fire, S is Select, X is Reset and _ is nothing, each with a number of frames. There are 60 frames in a second.
3. **A planned run.** For games that need to be played well, a small program in [`tools/plans/`](tools/plans/) plays the game first and writes down what it pressed, in `trailers/GAME/steps.txt`. `make plans` runs them all.

| Plan | How it plays |
| --- | --- |
| County Seat | The game's own computer player takes the first stick against the cartridge's rival, for the whole five minutes. Three players were tried at the same level. The one used stayed close to the rival all the way, and won by 41 people to 38 |
| Piton | It searches the game's own physics model for the run that is best to watch: 26 swings in a row across ten chambers, each let go going forward, with the next piton thrown in mid-air |
| Two Voices | It steps the title through SING, PLAY and LISTEN, sings a little of Jingle Bells, then plays it with STICK set to HOLD: it watches the screen, and when a bar comes down to the line it points the stick at that lane and presses fire. It hits 97 notes out of 97. Then LISTEN, on the house in the snow. `SNAP=folder` saves a picture at each step |
| Mawkin | It starts a game at each of 36 different moments, which gives 36 different fields, turns to face the mawkin, then shuts and opens its eyes until it is beside the player. The one used comes straight up, three squares in six seconds. A second game follows it for the shorter shots, written by hand |
| Pick & Mix | One round of each of its five games, on the left stick, against the cartridge's own computer player. It reads the console's memory: it lets go of *Hold it* a quarter of a second late, taps the right count, passes the potato, presses on the bell and shoots ahead of its ducks. The times drawn depend on when the first button is pressed, and three starts were tried |
| Twenty-Seven Fields | One whole round of the test cartridge: it wins South Field, looks at the wreck, wins Cross Field, takes the mender to the ford, waits on the far bank, and is crossing the quiet field when the bell rings. Twelve starts were tried, and the one used is never hit |
| Mind the Walls | The kitchen, the kitchen again after a step next door, a robot that stops for a quiet guest, the pantry until the watchman comes, then the workshop, where he is led through the cupboard wall |
| ARCANON | Three readings of five cards. The shuffle is left fair: after each one the plan reads which six cards are on the table, and if they would not make good shots it presses RESET and shuffles again, and the trailer leaves those out. The Fool comes last in the first reading, and Death last in the third |
| HEXON | Three readings that lead into each other: thunder under the mountain becomes fire over the lake, that becomes heaven, and the earth turns to fire. The coins are left alone. How they land depends on the frame the button is let go, so the plan works that out from the console's random number and lets go at the right one. A person can only do it by luck |
| ESPERON | Three fortunes, then twelve throws of the dice game. The shuffle is the cartridge's own. Where the cards end up depends on the frame the button is let go, so while they shuffle the plan works out how they would lie if it let go now, and waits for a deal the story needs: the ship by the moon, the letter by the heart, the letter by the fox |
| SABLON | Two readings. Only the number of marks in each row counts, so the plan pokes the rows that make the figures the story needs, as a person who cheated and counted could. The first is the reading in the game's book for beginners. In the second the answer is no |
| BIORON | Two charts for the Atari 2600 itself, born 11 September 1977. The plan reads the date off the console's memory and moves the stick until it is right. The first chart is alone and then with Pac-Man as a friend. The second starts at 1 November 2035 and runs the paper down to the 18th, day 21,252, when all three waves start again together. That day is worked out, not chosen |
| RUNON | Four readings, one from the bone bag, one from the wood and two from the stone. Which stone comes out depends on the frame the button is let go, so while the bag shakes the plan works out which it would be now, and lets go for the one the story needs. A person can only do it by luck |
| BESTION | Three birthdays. The first is the Atari 2600's own, 11 September 1977, a Snake. The second is Pac-Man's, 22 May 1980, a Monkey, and the cartridge calls them a fine pair. The third is 5 February 1985, a Rat that many lists call an Ox. Each time the wheel is left to slow down and stop by itself. Nothing is drawn by chance, so the same birthdays always give the same film |
| Last Lamp Down | One whole game of 36 minutes, by the careful player from the game's own strategy guide. It lights all five furnaces and falls once. Nothing is topped up. Only 161 seconds are kept, with `keeps`. The cartridge throws its first dice by the console's timer, and the plan's console and the film's start that timer differently, so the plan begins with the film's number. Without that the two games drift apart, and the steps press buttons in the wrong rooms |
| Points & Crossings | One run of 104 seconds through all four places and into a second lap, without a crash. It reads what is on the track from the console's memory, goes for coins, bolts and ramps, and steps off a train's track as late as it dares. Twelve starts were tried, and the one used has six bolts and three stars |
| Dot & Dash, the open world | It drives by the van's place in the console's memory: some streets, the chapel, the hidden door, and the passage as far as the shut door |

Some cartridges are not quite the ones on the games' pages. `make roms` builds them from the same source:

| Trailer | The difference |
| --- | --- |
| Keepers: Junction, Paddock, Roadside, Island, Airfield | They start with a busy board |
| Dot & Dash, the open world | Every clue has already been heard, so the hidden door is there from the start, and the van is not stopped by cars or people |

Most trailers cut quickly near the end. A game whose moves take time to see can have `"unbroken": true`, which shows the last eleven seconds before the title in one shot, with no zoom. Piton uses it, because a swing cannot be read in a one-second shot.

Other settings: `skip` and `keep` leave out the middle of a long game, `"left": "A"` sets the left difficulty switch (Two Voices needs it for three lanes), `focus` chooses the part of the picture to keep, and `lines` shows a game that draws lower on the screen than most. `linger` holds the big moment for longer, when its words take time to read, and the title waits for it. BESTION uses 1.5 seconds.

## Trailers that are not for a game

`shots` in a `game.json` replaces the formula with a shot list of its own, `say` holds the spoken lines and their times, and `also` plays more cartridges. The voice, the music, the captions and the big moment at 41.25 seconds work as before. The extra cartridges read their `steps` files from the trailer's own folder. Three extra kinds of thing can go in the list: `film` is a full-screen recording of a program, `hear` puts another clip's sound under a shot, and a `blip` is one short note.

**Cartwright** (`make cartwright-film`) shows the app's own starter game made from an empty project. [`tools/plans/cartwright.mjs`](tools/plans/cartwright.mjs) opens the live app in a Chrome with no window and clicks the real grids, menus and buttons. It takes one picture of the page for every frame of film, so the pointer is smooth and the words stay sharp when the camera goes in close. The pointer is drawn on, because that Chrome has none. The cartridges come from the app's own Download ROM button. In the music shot a note is clicked every 14 frames, which is the speed of the tune, so what you hear is what is being drawn. Three more games made with the app's settings are in `tools/plans/cartwright.json`.

The first run at the big moment had the ghost catch the player one second after Play. So 72 short runs were tried, and the one used keeps the ghost close behind for three seconds and is caught on the cut.

**Cartridge Worlds** (`make worlds-pictures`) has no game footage, because that project shows no other maker's screens, boxes or labels. [`tools/plans/cartridge-worlds.py`](tools/plans/cartridge-worlds.py) puts its pictures together from the project's own paintings: a shelf of plain cartridges, the worlds three at a time, and the map at twice its size on the page. The narration names the worlds and none of the games.

**The twelve worlds** have a trailer each, and all twelve share one shape, in [`tools/world.py`](tools/world.py). A `game.json` with `"world"` in it has `beats` in place of the story and the cards: a painting and a line, one after another, each held for as long as its line takes to say. Then come eleven quick pictures, one slow push, and the big moment at 41.25 seconds without the black bars. The paintings are the ones from the worlds' pages, and one new one for each, of the thing that links its chapters. They name no game and show no screen, box or label. `crop` says which part of a tall painting to keep, so look at the heads. They go on the worlds' own pages and not on YouTube, where the series has one trailer.

**The Deep Six** is one film for six games, in story order, and its script is in [`trailers/deep-six/SCRIPT.md`](trailers/deep-six/SCRIPT.md). It goes down in the dark for forty seconds, falls silent, and comes out into blue sky on the biggest hit.

- **The play.** [`tools/plans/deep-six.py`](tools/plans/deep-six.py) plays three of the games on their own models, which match the cartridges frame by frame. Downclimb hangs a rope and climbs down three levels of it. Rail Ghost takes two knocks early on, which bring the ghost up behind the cart, and then rides clean. Cloudbase flies from the gorge to just under the cloud and stops, because the film does not show what is up there. Piton uses the run from its own trailer, and the robot plays Soundings and Undercut.
- **Two things in turn.** Rail Ghost draws the cart in one frame and the ghost in the next. `"halves": true` joins each pair of frames, or a viewer at 30 frames a second would see only one of them.
- **The score.** [`tools/plans/deep-six-score.py`](tools/plans/deep-six-score.py) joins two pieces. The first grows for 36 seconds and is cut dead at 40.5. The second is raised a tone, so that the note the first one was built on becomes the home of a major key. `"fill": false` keeps the silence empty. The pings are the sound the Soundings cartridge makes when it is switched on, and the last one is lower and further off.

If the cartridges change, run the plans again before filming: `python3 -B tools/plans/deep-six.py rail-ghost > trailers/deep-six/rail-ghost.txt`, and the same for `downclimb` and `cloudbase`.

**The Fortune Machines** is one film for nine cartridges, and its script is in [`trailers/fortune-machines/SCRIPT.md`](trailers/fortune-machines/SCRIPT.md). The voice and the music are solemn, and the advice is about sandwiches and coats.

- **The play.** [`tools/plans/fortune-machines.mjs`](tools/plans/fortune-machines.mjs) shuffles ARCANON until the Tower and the Fool are both on the table, and takes BIORON to a day whose reading has a coat in it. BESTION's is a Snake with a friend who owes it a biscuit. The other six use the plans from their own trailers. HEXON's is held longer on one page, in `hexon.txt`.
- **The words.** Each answer is shown twice, first on its page and then alone, large, with `strip`. A `strip` is measured on the 192 lines the film keeps, not on the 212 in the recording.
- **The row.** [`tools/plans/fortune-machines.py`](tools/plans/fortune-machines.py) stands the arcade's nine painted cabinets in a line, and its painted dust sheets on the same spots.
- **The score.** [`tools/plans/fortune-machines-score.py`](tools/plans/fortune-machines-score.py) joins an organ piece in G minor to a fairground piece in G major, and makes the switch, the hum and the coin.

Neither Cartwright's page nor Cartridge Worlds' has a painting at the top, so each gets a "Watch the trailer" button in its row of buttons, and the film plays in place of the big picture below: the tab carousel on Cartwright's page, the map on the Cartridge Worlds hub. The hub is written by `tools/build.py` in that repo, which makes the button itself from `"trailer"` in `worlds/hub.json`; `place.py` only copies the files there. The line under the film says there is no cartridge footage in them.

**The Hands-on Labs** is one film for four cartridges, and its script is in [`trailers/hands-on-labs/SCRIPT.md`](trailers/hands-on-labs/SCRIPT.md). It asks you to guess, waits, and then shows the answer.

- **The play.** The CA, Security and AI Labs are played as in their own trailers. The Algorithms Lab sets its shelf to NEARLY SORTED, where quicksort comes last. The AI Lab goes through 41 titles to reach KWIBBLE, which was a real game.
- **The score.** [`tools/plans/hands-on-labs-score.py`](tools/plans/hands-on-labs-score.py) joins two pieces and makes a clock from noise and sine waves. The music drops away at two of the answers. The last sound is the ant's feet, which are the clock again, smaller and quicker.

**Keepers** is one film for six cartridges, and its script is in [`trailers/keepers/SCRIPT.md`](trailers/keepers/SCRIPT.md). The same small figure is in all six games, and the film is about that person.

- **The camera.** `"follow": [66, 72, 200]` keeps whatever is that colour in the middle of a clip, as far as the picture goes. It is the blue of the keeper's trousers. With `"zoom": [1, 4]` and `"glide": true` a shot starts on the whole place and ends on the person.
- **The cartridges.** Run `make roms` first. Five of the six are built with a busy board, so there is something to look after.
- **The score.** [`tools/plans/keepers-score.py`](tools/plans/keepers-score.py) joins two pieces, with a light switch in the silence between them and a shop bell before the last words.

## The mix

The voice pushes the music down while it speaks. The game's own sound is kept, quietly, and comes up at the big moment. Low booms sit under the first card, the big moment and the title, with wind under the opening. The whole mix is brought to −15 LUFS with one steady gain, so the quiet parts stay quiet. The film is 1920 by 1080 at 60 frames a second.

## Checking one

1. `--moments` first: is the game being played, and is there something to see?
2. Look at stills from the finished film. Are words in the game cut off at the edge? Is the big moment worth it?
3. The length, the size and the loudness every two and a half seconds are measured by program.
4. Listen to it. No program here can tell whether a word is said oddly.

## Putting them on the web pages

```sh
make pages                # web copies, posters, every game's page, and the page of all the trailers
make test-pages           # tries every one in a real browser, at desktop and phone width
```

| Step | What it does |
| --- | --- |
| `tools/web.py` | Makes the smaller films (6 to 11 MB, still 1080p), the posters and the captions, in `build/web/`. The full-size films in `build/` are the ones for YouTube |
| `tools/place.py` | Copies them to a `trailer/` folder beside each game's page and puts the trailer in the page's hero. `trailers/pages.json` says where. Run it again after remaking a trailer; it changes only the part it added |
| `tools/gallery.py` | Writes [the page of every trailer](https://2600.retroverse.studio/trailers.html) from `trailers/gallery.json`, with a pill for each group that shows only that group. The films play from the games' own sites, so there is one copy of each |

The poster is one of the trailer's three paintings. `"poster": 1` in `game.json` picks the second one. A title card made a poor poster: it is dim, and the play button sits on the words.

On a page with a painting across the top, the painting is the poster and gets a large play button. On a page with words on one side and a picture on the other, the trailer takes the picture's place, or sits above it. A click plays the film where the hero was, with sound, and there is a button for full screen. When it ends the hero comes back. With scripts off, the link opens the film.

These commands change files in the games' own repos and commit nothing.

## Putting them on television

```sh
make tv                   # site/trailers.json, the list for channel 10 in Switchbox
```

Channel 10 of the television in [Switchbox](https://switchbox.retroverse.studio/) plays every trailer in turn, in a new order each time round. It reads its list from this project's site. After adding or remaking a trailer:

1. Put the trailer in `trailers/gallery.json`, run `make pages`, and push the game's own repo.
2. When the game's page is online, run `make tv`. It looks at every film where it is published, and names any it cannot find. Those are left out until the next time.
3. Push this repo. Switchbox picks up the new list within the hour, and needs no change of its own.

The films are the smaller ones from `tools/web.py`, played from the games' own sites, so there is still one copy of each. To try a list before it is published, copy it to `site/` in Switchbox, which uses it on `localhost` only.

## Putting them on YouTube

```sh
make youtube              # build/youtube/, one folder for each trailer, and a page to copy the words from
```

`trailers/youtube.json` holds the title, the description, the tags and the thumbnail's settings for each trailer. Its order is the order of release, so move an entry and run it again to change the plan. Each trailer's folder then has the full-size film, the captions, the thumbnail and the words. The page lists them with their dates, copies the words with a click, and has the steps for the channel and for each upload.

- **The dates.** Two a week, on Tuesdays and Fridays, from 5 January 2027 to 13 July 2027. An entry that has gone out has `"posted": "2026-12-22"`, and one waiting in YouTube Studio has `"scheduled"` with its date. The rest take the next free days from `START` in `tools/youtube.py`, so after a missed week, move `START` and run it again.
- **The order.** Two Voices went first because it is Christmas carols. Some of the strongest games come next, one of each kind. To a new viewer every game is new, so when a game was made does not count. Each series is spread out, and the same playlist never comes up twice in a row, except that a series trailer goes out just before one of its own games: The Deep Six before Soundings, The Fortune Machines before ASTRON, the Hands-on Labs before the AI Lab, and Keepers before Junction. The first Dot & Dash trailer says another is coming, so The Open World goes after it. Long Haul is last.
- **The playlists.** Their titles and descriptions are in `trailers/playlists.json`, and the page has buttons to copy them. They match the groups on the 2600 site, and each title says what is inside, because somebody searching has not heard of the series.
- **The first line.** YouTube shows only the start of a description, so it opens with one sentence about the game and then the link to play it.
- **The thumbnail.** One of the trailer's paintings, the name in the trailer's own lettering, and a frame of the real game on a small television. The bottom right corner stays clear, because YouTube puts the length there. Look at them at 168 pixels wide, which is the size most people see.
- **Not a game.** An entry can have its own `play`, `made` and `fine` lines, and `show` puts three paintings on the thumbnail in place of the television.
- **Early builds.** Some descriptions say a game is an early build. The page has a reminder on those trailers, because it may no longer be true by then.
- **AI.** Every description says the paintings, music and voice were made with generative AI models, credits the music, and links to that game's `AI-USE.md`. YouTube also asks, and the answer is yes.

`make youtube-channel` makes the pictures for the channel itself, in `build/youtube-channel/`: the banner, the profile picture and the watermark. YouTube shows the whole banner only on a television. A phone shows the middle 1544 by 422, so the name has to fit in that, and the tool stops if it does not.

The tool stops if a title is too long, a trailer has no entry, or a description has something YouTube refuses.

## Notes on the games

| Trailer | Notes |
| --- | --- |
| Last Spur | Has its own play script and shot list in `trailers/last-spur/`, and its own music |
| Wake Diver, County Seat, Piton | The first three made with the formula. Their music is a chosen take, `take1.mp3`, so `--new music` does nothing until `music` is changed to a `genre` and an `about` |
| Phosphor Deep | Follows a route found by that game's own test program, from the first floor to the dragon. Filmed again on 2026-12-28 when the game got its colours: the same presses, but it now opens on the world map, and the big moment is the hit that turns the bottom line red. `steady` keeps the zooms small, so the words along the top and bottom stay in the picture |
| Keepers: Arcade | Starts empty and buys four machines |
| Hands-on labs | A tour of the rooms: seven in AI, nine in Algorithms, eight in CA, five in Security. Each goes through the station's list on the map, so a new room changes how far down the others are. Made again on 2026-12-28 when the labs got colour, and the cards now show what they name: a sort, a shuffle, a flock |
| Dot & Dash | The arcade game and the open world have a trailer each. The old wire is only in the open world, so only that trailer hints at it |
| Two Voices | One trailer for the series, filmed on the Christmas cartridge that is on its page |
| NUMERON | Tells the fortune of 14 July 1987, which comes to 1, spells ADA, then matches with a friend. The big moment is the number arriving |
| ASTRON | Looks up the sky of 13 July 1987, reads about Mars and Jupiter, then puts a friend on the same wheel. The big moment is the whole sky lighting up in every colour. The cartridge has to be given as `"cart": "3E"`, because at 64K it is taken for another type |
| ARCANON | The three story lines are three of the cards, painted, and then the same three turn up on the cartridge. The big moment is Death turning over. The Fool is the painting from its own page. Like ASTRON, it needs `"cart": "3E"` |
| HEXON | The three story lines are three landscapes, painted, and all three come up on the cartridge. The big moment is four lines changing at once, and brown earth turning to fire. It needs `"cart": "3E"`. The paintings are in the game's own repo, with their words |
| ESPERON | The ship, the letter and the fox are painted, and all three come up on the cartridge. The big moment is the letter lying next to the fox: "A letter, and not quite honest." It needs `"cart": "3E"`, and `"lines": 220` with `focus` near the top, because its cards start at the top of the picture and its words end near the bottom. The paintings are in the game's own repo, with their words |
| SABLON | A jerboa pokes the sand, told as an epic. The Judge is a line in the game's chart, and in the painting a stone owl. The big moment is the cartridge's answer: "No. Sorry about that." It is the last of thirteen lines on its page, so `hit_look` shows only that `strip` of the screen, large. `steady` is 1.02, because the chart reaches both sides. It needs `"cart": "3E"`. The paintings are in the game's own repo, with their words |
| BIORON | A pram on a beach, a very sure computer, and a sea in three colours. The closing shot is the paper running down until the waves meet, and the big moment is the page that says "THE COMPUTER HAS NEVER BEEN SO HAPPY." An image model cannot keep three waves in three colours, so `tools/art.py` in the game's own repo colours them. It needs `"cart": "3E"` |
| RUNON | A tree as tall as the sky, one squirrel with all the messages, and a very long shake of the bag. The big moment is what the message says: "Nobody knows what it means. Really." That is the true answer for the rune PERTHO. `hit_look` shows only those two lines, large. No rune is shown without its name beside it, and the ones that hate groups misuse are left out |
| BESTION | The race across the river: tracks going down to the water, the Ox with the Rat on its head in a captain's cap, and the Rat jumping for the bank. The captain's cap is from the painting on the box. The closing shot is the wheel slowing down to the Rat, and the big moment is the Rat's advice about the Ox, 13 words long, so `linger` holds it for 2.75 seconds. An image model asked only for a jump sends the Rat back towards the Ox. Say "from left to right" |
| Last Lamp Down | The closing shot is Wren feeding a furnace while the eye over it opens and the arm comes down, and the big moment is the fire catching. It is the third fire of five, so nothing of the ending is shown. It needs `"cart": "3E"`. The paintings are in the game's own repo, with their words |
| Mawkin | The screen really is black for part of it, because the player's eyes are shut and the sound is the game. So `"hush"` stops the music there, and `"loud"` brings the cartridge's own sound up. The capture is not shown. Its paintings are put together in the game's own repo |
| Pick & Mix | A joke told straight: a sweet shop after closing time, with the full epic voice and score. The big moment is a bang in *Hot potato*, when the screen flashes yellow. Its four paintings are in the game's own repo, with their words |
| Points & Crossings | "It is not always a train" is said over a painting of an elephant, and the big moment is that elephant, on the cartridge, going past the runner who has just stepped off its track. It needs `"cart": "64k_EF"`. The paintings are in the game's own repo, with their words |
| Twenty-Seven Fields, Mind the Walls | For the open worlds, not the patches of *Combat* and *Berzerk*. Both are filmed from the test cartridges on their pages, which have no title screen, so the trailer opens on the first room. The last card says "Still being built. Play the first test now". Run `make plans` and look at `moments` again when a cartridge changes. Mind the Walls stops as the cupboard breaks and does not show the room behind it. `look` on its robots keeps their hats out of the black bar |
| Switchbox, Picture Cart, 2600 Goggles | Filmed from the real pages with `make page-films`. `tools/film.mjs` gives the page a clock of its own and takes one picture at a time, so a slow scene still plays smoothly. The music stops for the song: `"hush": [[20, 29]]` in the music |

Not made: Stella's Journey and Stella Was Aware, which are not finished; Tanks and Robots, which are patches of other people's games; and Spell Caster.
