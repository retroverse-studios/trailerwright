# Journal

Notes as Trailerwright is made, for a later making-of. The day's conversation is copied to `journal-raw/`, which stays out of git.

## 2026-12-21

**The idea.** Michael wanted movie-style trailers for his 2600 games: screenshots, live play, narration or words on screen, paintings, and music made for the trailer, all of it feeling epic. It should be free for others to use with their own ROM, and work from the command line so he can go through all his carts.

**The name.** Coming Attractions was the first suggestion, and the folder had that name for a few minutes. He chose Trailerwright, since with Cartwright and Panelwright it is nearly a brand.

**The voice.** The advice was to start with words on screen, because the radio's voices had sounded flat. He said a voice can be changed with a rerun, so the current ones went in. Lowered, compressed and given an echo, the same voice sounds much bigger.

**The live play.** The advice was for him to play and the tool to replay it. For the proof of concept he wanted something simpler: open on the title screen, see the choices change, start the game, play a bit, then build. So the first recorder plays from a script.

**The first trailer.** Last Spur, because a Western suits the form. Three music takes were measured for how they build. The third starts almost silent, brings in drums at 25 seconds, stops, and lands one hit at 44. The shots were cut to its beats, and the game's own gunshot goes off on that hit.

**Mistakes on the way.** The first recording was silent, because the emulator needs a setting to make sampled sound. The first painting of a telegraph sounder was a rotary telephone under an electric bulb, in a story set in 1879, so it was painted again as a telegraph key by a lantern. The first zooms cropped the game's captions.

**"I think we have the formula."** Michael watched it and called it pretty epic. The voice stays for now; he is working on his voice server for better ones.

**Where the trailer goes.** He asked whether the Last Spur page should get a "Watch the trailer" button or have its hero picture replaced. The hero turned out to be a moving horizon with an empty right side and six buttons already under it. So the trailer went in the empty space as a poster with a play button, the horizon stayed, and there is no seventh button. The same trailer is the demo on Trailerwright's own page, with its eighteen shots laid out under it.

**The front page is the app.** Michael looked at a landing page with the trailer on top and said no: Trailerwright is to be an app where people load their own ROM and it builds the trailer, so the front page should be that, with Last Spur as the example. The first site was never published. It became the lower half of the new one.

**Who wrote the narration?** He asked whether another model had. The model he was working with wrote it, from the game's manual and gazetteer. The page can now ask a model of the visitor's own to do the same.

**Protecting his models.** He was not sure how to share the app without sharing his own servers, and suggested a settings window or finding models in the environment. Both are in. The public page knows nothing about his servers. On his own computer a small server finds the tools and does the asking, so the page never sees a key.

**No AI needed.** A visitor may have no models at all, so the page performs a score of its own, written to the same clock as the shots. The default words are about the console: "In a world 160 pixels wide, one machine had 128 bytes of memory. It was enough."

**The robot player.** The page knows nothing about a game, so it presses what a curious person would: down, up, Select, Reset, Fire, then it wanders and shoots. On Last Spur it found the town and the saloon by itself. The first cuts included menus, blank screens and half-drawn stills, because County Seat draws alternate lines on alternate frames. Trying four different cartridges showed all of that, and playing by hand in a test found a crash on the very first frame.

**The site is on.** Michael tried the app and was happy with it, so https://trailerwright.retroverse.studio/ went live on 2026-12-21.

**Trailers for all the games.** He wants one for each of his 30 or so games, and to be able to change the voice, the words, the pictures or the gameplay and run it again. That became `tools/make.py` and one small file per game. Three very different games went first: Wake Diver, County Seat and Piton. The words came from each game's own manual or page, and the pictures from the paintings each game already had.

**What those three showed.** Wake Diver draws half its columns on each frame, so a plain recording strobes; the page and the command now notice that and join the two halves, as a television's glow does. Its 256K cartridge was not recognised either, and now is. The robot is a poor climber: in Piton it mostly falls in the pit, so those moments were picked by looking for the rope.

**The rest of the games.** Michael watched the first three and asked for the rest: 30 more, on 2026-12-21. Every game got its own words, music and three pictures. About half the games had paintings already; 45 pictures were painted for the others.

**The robot needed directing.** Left alone it played about 18 games well enough. In the Keepers games it got stuck in menus, in Phosphor Deep it never found the stairs, and in the labs it sat in one room. So a game's file can now hold stage directions: which buttons, for how many frames. Arcade buys four machines, Downclimb takes the ladders, and the labs tour seven rooms each. Keepers already had builds that start with a busy board, made for pictures. Phosphor Deep already had a program that finds a way through its dungeons, so its trailer follows that route from the first floor to the dragon.

**"Overall fantastic."** Michael watched them all and asked for three changes, and for the process to be written down, which is `MAKING-TRAILERS.md`.

**County Seat: why five minutes?** "You have five minutes" sounded like a limit. The point is that it is a real-time strategy game, and thinking too long costs you. So the words became "Twelve years go by in five minutes. Stop to think, and you lose ground." The robot had been a poor mayor, so the game's own computer players were tried on the first stick until two towns came out nearly level. The film now has the empty land, the crowded border, the clock turning red and the last count: 41 people to 38.

**Dot & Dash: what is the town hiding?** He asked for a hint of the endings. The old wire under the town is only in the open world, so that trailer was made again around it: two clerks, a wire, bricked-up doors. It ends on the cartridge's own words, A SHUT DOOR, and says there are three ways to end it without saying what they are.

**Two Voices: show the falling bars.** The first trailer only sang. The emulator had the left difficulty switch at B, which puts every note in one lane, so the switch became a setting. A program that watches the bars and presses fire hit all 97 notes.

**Found on the way.** Dot & Dash draws a few lines lower than the other games, so the open world's street names were cut in half at the bottom, and the arcade game's score at the top. Both are fixed.

**Piton: show the swing.** Michael said it was hard to see the game: throw, swing, let go, throw again, and cross by swinging. The robot mostly fell in the pit, and the shots were too short to follow. The game has a physics model that matches the cartridge frame by frame, so a search on it found 26 swings in a row across ten chambers, and the cartridge followed it exactly. The end of the trailer is now one unbroken shot of eleven seconds.

**On the games' pages.** On 2026-12-21 Michael asked for the trailer to be the hero on every game's page, and for one page on the 2600 site with all of them. He will put one a week on YouTube. The first try used each trailer's title card as the poster, in a card floating on the page's painting. It was dim, and it covered the games' names. So the posters became the paintings, and a page that already has a painting across the top got a big play button on it and nothing else.

**Two Voices again.** Its cartridge changed on the same day, with an options screen and bars that change colour as the streak grows, so its trailer was filmed again. The same planner played the new cartridge and hit all 97 notes.

**Ready for YouTube.** Michael asked for the titles, descriptions and thumbnails. `make youtube` now makes a folder for each of the 34 weeks with everything an upload needs. Two Voices goes first, because it is carols and Christmas is four days away. The first thumbnails split Downclimb and Cloudbase into two words, which is not their name, and put letters across two faces, so those were laid out again. Checking the words against the games' pages found three that had moved on: Please Go On has four books now, Stake & Claim is won by taking the other side's home square, and Collateral's news is still to come.

**The channel.** The YouTube channel is RetroVerse 2600, opened on 2026-12-21. Its banner is a painted desert at dusk with real games on a row of old televisions. The first version cut the moon in half at the top edge, so the painting was enlarged to leave it out. The profile picture and watermark are the joystick from the 2600 site's icon.

## 2026-12-22

**Two that are not games.** Michael asked if the book, Cartwright and Cartridge Worlds should have trailers. The advice was yes for the last two, and to leave the book until its facts have been checked. He pointed out that Cartwright opens with a demo game, and asked for its sprite, playfield and music screens to be shown. So the trailer makes that game from an empty grid, one real click at a time.

**A cartridge that would not be painted.** Cartridge Worlds needed a shelf of old cartridges. Several tries gave cassette tapes, video recorders and boxes with nonsense on them. In the end the shelf was drawn by a program, each plain black cartridge carrying a strip of one world's painting. Drawn that way they could also change places on the words "Now play them in a new order".

**The order.** He asked for them to go at the end of the YouTube list unless they belonged somewhere else. The end of the list is eight months away, so Cartwright went to week 6 and Cartridge Worlds to week 11.

**On their pages.** He watched both and asked for them on their pages. They have no painted hero to put a play button on, so the button sits with the others and the film takes the place of the carousel or the map.

**On the trailers page.** He counted them as 2600 enough for the page of trailers, and asked for filter pills. They are in a group of their own, Make and explore, the same name as their YouTube playlist, and each group has a pill.

**Two Voices again.** The cartridge gained a title that picks one of three modes, SING, PLAY and LISTEN, each with its own start screen, and snow at the Christmas house. Its trailer was to be the channel's first upload, so it was filmed again. The cards are now Sing along, Sit back and listen, and Then play it, and the big moment lands on the 100% score. The lower line of words was being cut off, so the trailer now shows 206 lines of the picture, not 192.

## 2026-12-23

**Trailers for pages.** Michael asked whether the newer projects needed trailers, or whether they should be called promotional videos. They are called trailers, like the rest. Four were made: Switchbox, Picture Cart, NUMERON and 2600 Goggles. Switchbox covers the radio and the picture house, and Goggles covers the four converters, so those have none of their own.

**Filming a web page.** A screen recording of a 3D room dropped frames. So the page was given a clock of its own that moves on a sixtieth of a second for each picture taken. A scene takes a minute to film and plays at full speed.

**The song.** Switchbox plays an internet radio station, so its trailer stops its own music and plays Pole Ten. He is still working on the radio's hosts, so the trailer shows songs only.

**Mistakes on the way.** Picture Cart lets no outside script in, which stopped the recorder's clock and turned the first takes black. The first cake painting was wallpaper. The first cartridge painting had a brand name on it, so it became a present with a ribbon. The sound mixer padded with endless silence and, with enough sounds, never stopped; it now pads to the length of the film.

**On the pages.** NUMERON and 2600 Goggles play the trailer in the page. Picture Cart allows no outside scripts, because people open their own photos in it, so it has a plain link to the page of trailers. So does Switchbox.

**ASTRON.** Michael thought it was ready for a card like NUMERON's, and perhaps a trailer. Its web page was being made in another session at the same time, so the trailer and the card were made here and put on the page once it was up. The emulator took the 64K cartridge for the wrong type and crashed it, until it was told. The first paintings had a second pair of legs in the telescope, and planets like marbles on a rail, so both were painted again.

**Mawkin.** Michael asked for a trailer the day the game got its name. The game goes black when you shut your eyes, so the trailer does too: the music stops, and for a moment there are only footsteps. A program tried 36 fields to find one where the mawkin comes straight up to you. In the first cut the footsteps were as loud as the big moment, and the caption hid the end of the key. The game's own sound now has a setting, `loud`. The capture is left out of the film.

**Pick & Mix.** Michael asked for a trailer when the early build went on its page. It is a party game about sweets, so the joke is to tell it like an epic. The robot has one joystick and the game wants two players, but the cartridge gives an empty seat to its own computer player after five seconds. A program plays one round of each game against it. The second card first said "Count the stars", and there was only one star in the shot, so it became "Count what falls".

**Two open worlds.** Michael asked for trailers for Twenty-Seven Fields and Mind the Walls, still in development but playable, to be updated later if needed. Both are filmed from their public test cartridges, and the last card says they are still being built. Programs played both. In the first, the tank kept catching on the edge of a gap in a hedge, and a rival waited at the end of the new bridge, so the plan now wins that field on the way out and is crossing it when the bell brings the rival back. In the second, the watchman caught the guest in the pantry until the guest waited nearer the door. The first cut of Twenty-Seven Fields lost the words under the picture, "THE BELL" among them, because that cartridge draws eleven lines lower than most. Several paintings were done again: a hay cart with no horse, a horse towing a tank, and robots with gibberish on their chests. He watched both, said they looked good, and asked for them on the home pages.

**ARCANON.** Michael asked for a trailer the day its page went up. The story is three of the cards, painted: the Fool, the Tower and Death, who has a rose on the cartridge too. The first painting of the Tower was on fire with no lightning, and was done again. While the trailer was being cut, another session put a new version of the cartridge on the page, with a QR code at the end of a reading. The same button presses then dealt other cards, and the big moment was the Lovers. The plan was run again on the new version. He watched it and asked for it on the landing page and in the release schedule, where it is week 45.

**The Hands-on labs again.** The four labs were filmed when their pictures were all green. They now have a colour for every row, so Michael asked for the trailers to be made again. The paintings, voices and music are the same. The first AI and Algorithms films took the first seven rooms A to Z, so "Sort it" never showed a sort and "Loose a flock" never showed the flock. The new ones go to the rooms the cards name. Security now plugs two gaps before the attacks start, and stays in Crack Time until the word is cracked.

**ESPERON.** Michael asked for it the day the dust sheet came off its page. The story is told with three of its cards: a ship comes in, it has brought a letter, and a fox has already read it. The cartridge has a sentence for the letter beside the fox, "A letter, and not quite honest", so that is the big moment. A person would have to shuffle many times to be dealt it. The plan holds the button and lets go on a frame that deals it. The first paintings of the letter were small and dark, with the seal lying next to it, so it was painted again from close up. The first cut lost the top card and then the last line of words, until more of the picture was shown.

The same day he said yes, so it is on ESPERON's page and the page of trailers, and in the YouTube list.

**Phosphor Deep again.** The game now colours its map by depth, with white for what happened and yellow for what the stick and fire do, so Michael asked for its trailer to be recorded again in the same style. The paintings, voice, music and button presses are the same. It opens on the world map instead of the first floor, because the map shows four colours at once. The big moment moved to the dragon's last hit, when the bottom line turns red. The zooms used to cut off the top line of words in the dragon fight, which matters more now that the words have a meaning, so a game's file can ask for small zooms with `steady`. Going through the film a frame at a time also found a fault in the game: on the stairs, the old floor changed colour before the new one was drawn. That was mended in the game and the trailer filmed from the mended cartridge.

**Please Go On again.** The game is in colour now: you are white, the witness has the book's own colour, news is green, and what the stick and fire do is yellow. The old trailer let the robot press words at random, and it asked Abel "SAW SAW SAW". So this one has a plan (`tools/plans/please-go-on.py`) that works out each press on the game's own test console: along the shelf, into 1871, then two real questions to Abel and one to Tom. Abel remembers a storm and Tom says there was only fog, which is the case in one step, and no ending is shown. The first plan pressed fire too soon after the list came up and never reached Tom, so it now waits a little longer. The story, paintings, voice and music are the same. Michael watched it and was happy with it.

**SABLON.** Michael said yes to a trailer the day its beginner's book went up. The game is poking marks in sand and adding them up, so the trailer takes it far too seriously: a desert, a very small animal, and a Judge who will see you now. The music builds for forty seconds to the cartridge's answer, which is "No. Sorry about that." The Judge was painted first as a stone man with a beard. He looked like somebody out of a real religion, so he became an owl. The answer is one line at the bottom of a page of words, and nobody would have found it in a second, so the cutter can now show one strip of the screen by itself.

The first cut of SABLON's trailer did a second job. Michael watched it, saw a plain brown title and asked for colour. The cartridge got a sunset and was filmed again. Only one frame of the joystick steps had moved, so the cut stayed as it was. He said yes to that one, and it is on SABLON's page, the trailers page and the YouTube list.

**BIORON.** Michael asked for it with the box and the poster. The cartridge does sums on your birthday, and the story takes the sums at their word: three waves set out on the day you were born, a machine has been counting ever since, and now they meet again. The day they meet is real, by the machine's own sums. The console went on sale on 11 September 1977, by the date usually given, and all three of its waves start again on 18 November 2035. The first cut hid the paper in the machine's mouth behind the words, and showed the coin too late, so both were moved. Michael said yes to it the same day, so it is on BIORON's page, the trailers page and the YouTube list.

**RUNON.** Michael said yes to a trailer the day the last dust sheet came off. In the Norse stories the squirrel Ratatoskr runs up and down the great tree with messages, and it is on the cartridge's title, so the trailer is about one message. The music builds for forty seconds, the bag shakes, a stone comes out, and it says "Nobody knows what it means. Really." That is not a joke made for the trailer. It is what scholars say about the name of that rune. The first plan drew three hands. A fourth was put in for a better line about a turnip. The first score fell almost silent in the middle, so two more were composed, with a drum that never stops, and the one with a single long climb was used. Captions now spell a game's name as it is written, not as the voice needs it. Michael said yes to it the same day, so it is on RUNON's page, the trailers page and the YouTube list.

**Two a week.** By 31 December there were 52 trailers and one on YouTube, and the newest sat at the end of a list that ran to December 2027. Michael asked for a new order and whether two a week was better. It is now Tuesdays and Fridays, ending on 25 June 2027, with the newer games mixed in, since they are all new to somebody who has just found the channel. Checking the words against the games again found six descriptions that had fallen behind. ARCANON has 78 cards and not 22, Pick & Mix takes four players, and Collateral is finished.

**The Deep Six.** Michael was about to upload Piton's trailer and asked whether the series should have one of its own. It got a script first, which he read and said yes to. The idea is one trip that is never explained: down and down in the dark, then daylight. The robot's play was not good enough for two of the games. It wandered along Downclimb's ledges and never hung a rope, and it reached Cloudbase's blue sky just as the filming stopped. The games' own test programs already knew how to play them, so the plan borrows those. In Rail Ghost a perfect ride leaves the ghost far behind, so the plan crashes twice on purpose to bring it close. The score is two pieces of music with three quarters of a second of silence between them. The six cartridges had new title screens the same evening, and this was filmed on those. Michael watched it and said yes the same evening, so it is on the series' front page, the trailers page and the YouTube list.

**The Fortune Machines.** The second series trailer, agreed as a script first. The eight machines have more than a thousand lines of advice between them, and looking through it turned up three that tell you to take a coat, in three different machines. That became the joke, so the film is as solemn as it can be about it, and nobody points it out. Every answer is on a cartridge, word for word. Most of the pictures were there already: the arcade's cabinets and dust sheets were painted one at a time, and a program stands them in a row. The coin is new. It was painted eight times and came with somebody's face on it or the wrong machine round it, so a program smoothed one of the faces off. Six of the cartridges had changed since their own trailers, and ARCANON had gained a title screen that its old plan did not know about, so it has a new one. Michael watched it and said yes the same evening, so it is on the arcade's front page, the trailers page and the YouTube list.

**The Hands-on Labs.** The third series trailer, agreed as a script first. The labs' manuals tell a teacher to ask the class to guess before pressing the button, so the film does that. It keeps going back to one ant, which makes a mess for ten thousand steps and then builds a road. While it was being finished Michael saw that the four labs had no page of their own to put it on. They have one now, hands-on-labs.retroverse.studio, and the film's last card was changed to say so.

**Keepers.** The fourth, and the only one that went straight to a film. Laying the six games side by side showed the same small person in all of them, in the same white shirt and blue trousers, from 1720 to 1981. That was the idea. The cutter learned to follow one colour, so each shot starts on the whole place and closes in on the keeper, and at the big moment the places change round a person who does not. The arcade had been retuned the day before, so it was filmed again. Michael watched both films and said yes, so they are on the labs' new page, the Keepers site, the trailers page and the YouTube list.

**BESTION.** Michael read the script first and said yes. The story is the race for the twelve years, told up to the moment the Rat jumps, and the cartridge has the last word. The studio's server ran out of memory and froze halfway through, so the play was filmed and cut first, with plain cards where the paintings would go. That showed the big moment had thirteen words and a second and a quarter to read them in. A game's file can now hold that shot for longer. Michael watched the film and thought the QR code looked out of place, one white square among the dark screens, so it came out.

It goes out on 5 February 2027, the day before the Chinese New Year. B3/S23 had that day and moved to the end of the list, so no other date changed.

**The Fortune Machines again.** BESTION made nine, so the series trailer was cut again before it goes out. The score did not have to change: the machines are called a little faster, and there is a fifth answer, "They owe you a biscuit." It follows the sandwich.

**On television, 2027-01-02.** The trailers go out on YouTube two a week, and Michael wanted them somewhere they all play now. He thought of the television in Switchbox, with a channel that plays them at random. `make tv` writes the list that channel reads, from the same file as the page of all the trailers, and checks that each film is online.

**Twelve worlds and a lamp, 2027-01-02.** Michael asked which pages still had no trailer. Then he asked for one for each of the twelve Cartridge Worlds, kept off the YouTube list, and one for Last Lamp Down, which he had finished. He also wanted each of the two Stella trailers on its own game's page as well as the front one. The worlds share one shape and have their own words, music and one new painting each. The first cuts took the heads off several people, because the paintings are taller than the screen. So every picture now says which part of it to keep.

Last Lamp Down is too long a game to film by wandering, so its plan plays the whole of it. The first run looked right for two and a half minutes and was checked no further. Checked to the end, the film's console had gone its own way and was showing a QR code where a cavern should be. The cartridge's dice start from the console's timer, and two emulators start that timer differently. With the same first number, both play the same 36 minutes.

Michael said yes the same day, so each film is on its own page, and all thirteen are on the trailers page, where the worlds have a group to themselves.
