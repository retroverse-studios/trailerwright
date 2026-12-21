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
.PHONY: trailer draft record voice
