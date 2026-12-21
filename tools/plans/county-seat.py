"""Plan a whole game of County Seat for its trailer.

    python3 -B tools/plans/county-seat.py [spread|hold|bank|careless] [easy|normal|hard] > trailers/county-seat/steps.txt

One of the game's own computer players (county-seat/model) takes the first stick against
the cartridge's rival, from the title to the last second, on the land the title offers.
What it held, and for how long, is the plan. Nothing in the game's folder is changed.
"""
import os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, "../../../county-seat/game")
sys.path[:0] = [HERE, os.path.join(GAME, "tests")]
import test_game as T
from written import written

lab, held = T.Cart(T.ROM, T.SYM), []
plain = lab.frame


def frame(stick="", fire=False, **more):
    held.append("".join(c for c, w in zip("UDLR", ("up", "down", "left", "right")) if w in stick or c in stick) + ("F" if fire else ""))
    return plain(stick=stick, fire=fire, **more)


lab.frame = frame
lab.opt = 1                                      # one player against the rival, NORMAL
lab.settle_menu()
for _ in range(240 - len(held)):                 # the title, long enough to read
    frame()
for _ in range(4):
    frame(fire=True)
lab.settle()
print("land", lab.z("LANDN"), "options", lab.z("OPT"), file=sys.stderr)
lab.opt = lab.z("OPT")
g = T.G.Game(lab.z("LANDN"))
lab.follow(g)
me, it = T.gen.sides(g)
player = T.rivals.make(*(sys.argv[1:2] or ["spread"]), 1, *sys.argv[2:3])
while g.winner is None:
    move = player.choose(g, me)
    if move not in (None, "F"):
        g.act(me, move)
    g.tick += 1
    for stick, fire in T.SCRIPT[move]:
        frame(stick=stick, fire=fire)
    if g.month % 25 == 0 and getattr(g, "told", -1) != g.month:
        g.told = g.month
        print("month", g.month, "frame", len(held), "people", g.people(me), g.people(it), "lots", g.owner.count(me), g.owner.count(it), file=sys.stderr)
for _ in range(480):                             # the words that say who won
    frame()
print("ended by", g.how, "winner is the player:", g.winner == me, "frames", len(held), "out of step", lab.bad, file=sys.stderr)
print(written(held))
