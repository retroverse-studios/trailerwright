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
# One page with every trailer that has been made, to watch in a browser.
watch:
	python3 tools/watch.py && open build/watch.html
.PHONY: roms watch trailer draft record voice
