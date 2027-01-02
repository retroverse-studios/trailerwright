# make GAME=last-spur ROM=path/to/game.bin [SYM=path/to/game.sym]
GAME ?= last-spur
ROM ?= ../last-spur/rom/build/lastspur.bin
SYM ?= ../last-spur/rom/build/lastspur.sym
T = trailers/$(GAME)

trailer: record
	python3 tools/trailer.py $(T)/trailer.json
draft: record
	python3 tools/trailer.py $(T)/trailer.json --draft
record: node_modules
	node tools/record.mjs $(ROM) $(T)/play.txt build/clips $(if $(SYM),--sym $(SYM)) --sheet
voice:
	python3 tools/voice.py $(T)/trailer.json build/voice
node_modules:
	npm install --no-audit --no-fund
# The Keepers games, built to start with a busy board, as their own sites do for pictures.
roms:
	mkdir -p build/roms
	cd ../keepers/games/02-junction && dasm src/line.asm -Isrc -I../../shared -f3 -DDEMO=1 -o../../../trailerwright/build/roms/02-junction.bin
	cd ../keepers/games/03-paddock && dasm src/park.asm -Isrc -I../../shared -f3 -DDEMO=1 -o../../../trailerwright/build/roms/03-paddock.bin
	cd ../keepers/games/04-roadside && dasm src/road.asm -Isrc -I../../shared -f3 -DDEMO=1 -o../../../trailerwright/build/roms/04-roadside.bin
	cd ../keepers/games/05-island && dasm src/island.asm -Isrc -I../../shared -f3 -DDEMO=1 -o../../../trailerwright/build/roms/05-island.bin
	cd ../keepers/games/06-airfield && dasm src/field.asm -Isrc -I../../shared -f3 -DDEMO=1 -o../../../trailerwright/build/roms/06-airfield.bin
# The open world with every clue heard, so the hidden door is there. Its own Makefile calls this testwire.
	cd ../dot-and-dash/open-world && dasm src/openworld.asm -Ibuild -Isrc -I$$(dirname $$(dirname $$(readlink -f $$(which dasm))))/machines/atari2600 -f3 -v0 -DTESTWIRE=1 -o../../trailerwright/build/roms/open-world-wire.bin
# Play the games that need playing well, and write down what was pressed. County Seat takes about five minutes.
BUNDLE = npx esbuild --bundle --platform=node --format=esm --log-level=warning --outdir=build/plans --out-extension:.js=.mjs '--banner:js=import{createRequire}from"module";const require=createRequire(import.meta.url);'
plans: node_modules
	$(BUNDLE) tools/plans/two-voices.mjs tools/plans/dot-and-dash-open-world.mjs
	node build/plans/two-voices.mjs ../two-voices/site/two-voices-christmas.bin > build/plans/two-voices.txt && mv build/plans/two-voices.txt trailers/two-voices/steps.txt
	node build/plans/dot-and-dash-open-world.mjs build/roms/open-world-wire.bin > build/plans/open-world.txt && mv build/plans/open-world.txt trailers/dot-and-dash-open-world/steps.txt
# Mawkin prints the runs it finds, one a line. The one used, 17, is written into its game.json by hand.
	$(BUNDLE) tools/plans/mawkin.mjs && node build/plans/mawkin.mjs ../mawkin/build/mawkin.bin ../mawkin/build/mawkin.sym 0 35 > build/plans/mawkin.txt
# Pick & Mix was played on its first early build, of five games. That cartridge is kept beside its steps.txt, because the title has changed since.
# The two open worlds. The numbers at the end are the starts to try: 8 and 0 are the ones used.
	$(BUNDLE) tools/plans/twenty-seven-fields.mjs tools/plans/mind-the-walls.mjs
	node build/plans/twenty-seven-fields.mjs ../twenty-seven-fields/site/twenty-seven-fields.bin ../twenty-seven-fields/open-world/build/world.sym 8 8 > build/plans/twenty-seven-fields.txt && mv build/plans/twenty-seven-fields.txt trailers/twenty-seven-fields/steps.txt
	node build/plans/mind-the-walls.mjs ../mind-the-walls/site/nine-rooms.bin ../mind-the-walls/nine-rooms/build/nine.sym 0 0 > build/plans/mind-the-walls.txt && mv build/plans/mind-the-walls.txt trailers/mind-the-walls/steps.txt
	$(BUNDLE) tools/plans/arcanon.mjs && node build/plans/arcanon.mjs ../arcanon-2600/site/arcanon.bin ../arcanon-2600/build/arcanon.sym > build/plans/arcanon.txt && mv build/plans/arcanon.txt trailers/arcanon/steps.txt
	$(BUNDLE) tools/plans/hexon.mjs && node build/plans/hexon.mjs ../hexon-2600/site/hexon.bin ../hexon-2600/build/hexon.sym > build/plans/hexon.txt && mv build/plans/hexon.txt trailers/hexon/steps.txt
	$(BUNDLE) tools/plans/esperon.mjs && node build/plans/esperon.mjs ../esperon-2600/site/esperon.bin ../esperon-2600/build/esperon.sym > build/plans/esperon.txt && mv build/plans/esperon.txt trailers/esperon/steps.txt
	$(BUNDLE) tools/plans/fortune-machines.mjs && node build/plans/fortune-machines.mjs arcanon ../arcanon-2600/site/arcanon.bin ../arcanon-2600/build/arcanon.sym > build/plans/fm-arcanon.txt && mv build/plans/fm-arcanon.txt trailers/fortune-machines/arcanon.txt
	node build/plans/fortune-machines.mjs bioron ../bioron-2600/build/bioron.bin ../bioron-2600/build/bioron.sym > build/plans/fm-bioron.txt && mv build/plans/fm-bioron.txt trailers/fortune-machines/bioron.txt
	$(BUNDLE) tools/plans/sablon.mjs && node build/plans/sablon.mjs ../sablon-2600/site/sablon.bin ../sablon-2600/build/sablon.sym > build/plans/sablon.txt && mv build/plans/sablon.txt trailers/sablon/steps.txt
	$(BUNDLE) tools/plans/bioron.mjs && node build/plans/bioron.mjs ../bioron-2600/build/bioron.bin ../bioron-2600/build/bioron.sym > build/plans/bioron.txt && mv build/plans/bioron.txt trailers/bioron/steps.txt
	$(BUNDLE) tools/plans/bestion.mjs && node build/plans/bestion.mjs ../bestion-2600/build/bestion.bin ../bestion-2600/build/bestion.sym > build/plans/bestion.txt && mv build/plans/bestion.txt trailers/bestion/steps.txt
	node build/plans/bestion.mjs ../bestion-2600/build/bestion.bin ../bestion-2600/build/bestion.sym biscuit > build/plans/fm-bestion.txt && mv build/plans/fm-bestion.txt trailers/fortune-machines/bestion.txt
	$(BUNDLE) tools/plans/runon.mjs && node build/plans/runon.mjs ../runon-2600/site/runon.bin ../runon-2600/build/runon.sym > build/plans/runon.txt && mv build/plans/runon.txt trailers/runon/steps.txt
	$(BUNDLE) tools/plans/points-and-crossings.mjs && node build/plans/points-and-crossings.mjs ../points-and-crossings/build/points.bin ../points-and-crossings/build/points.sym 5 5 > build/plans/points-and-crossings.txt && mv build/plans/points-and-crossings.txt trailers/points-and-crossings/steps.txt
	python3 -B tools/plans/please-go-on.py > build/plans/please-go-on.txt && mv build/plans/please-go-on.txt trailers/please-go-on/steps.txt
	python3 -B tools/plans/last-lamp-down.py > build/plans/last-lamp-down.txt && mv build/plans/last-lamp-down.txt trailers/last-lamp-down/steps.txt
	python3 -B tools/plans/piton.py 26 > build/plans/piton.txt && mv build/plans/piton.txt trailers/piton/steps.txt
	python3 -B tools/plans/county-seat.py bank normal > build/plans/county-seat.txt && mv build/plans/county-seat.txt trailers/county-seat/steps.txt
# Cartwright filmed as its starter game is made in it, and the cartridges it saves. About two minutes.
cartwright-film:
	node tools/plans/cartwright.mjs roms
	node tools/plans/cartwright.mjs first player ghost walls rules music press
# The web pages filmed as they run, and the cartridge Picture Cart saves. Each scene can be run alone: node tools/plans/switchbox.mjs radio
page-films: node_modules
	node tools/plans/picture-cart.mjs rom add slide dress
	node tools/plans/goggles.mjs
	node tools/plans/switchbox.mjs
# The Cartridge Worlds pictures, from the paintings in ../cartridge-world.
worlds-pictures:
	python3 tools/plans/cartridge-worlds.py
# One page with every trailer that has been made, to watch in a browser.
watch:
	python3 tools/watch.py && open build/watch.html
# A folder for each trailer, for YouTube: film, captions, thumbnail, title and description.
youtube:
	python3 tools/youtube.py && open build/youtube/index.html
# The banner, profile picture and watermark for the channel itself.
youtube-channel:
	python3 tools/channel.py
.PHONY: page-films cartwright-film worlds-pictures youtube youtube-channel roms plans watch trailer draft record voice pages tv test-pages
# The trailers on the games' own pages, and the page of all of them on the 2600 site. Commits nothing.
pages:
	python3 tools/web.py
	python3 tools/place.py
	python3 tools/gallery.py
# The list that channel 10 in Switchbox plays from. Run it once the games' pages are online with their trailers, then push this repo.
tv:
	python3 tools/tv.py
test-pages: node_modules
	node tools/test-pages.mjs live
	node tools/test-gallery.mjs
