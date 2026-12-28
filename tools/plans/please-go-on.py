"""Plan a visit to the library of Please Go On for its trailer.

    python3 -B tools/plans/please-go-on.py > trailers/please-go-on/steps.txt

Along the shelf and back, then The Dark Light, with real questions to Abel and Tom: one
remembers a storm, the other only fog. Played on the game's own test console, one word at a
time with the stick, and what was held is the plan. No ending is shown. The
times worth cutting to are printed as it goes. Nothing in the game's folder is changed.
"""
import os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, "../../../please-go-on")
sys.path[:0] = [HERE, os.path.join(GAME, "tests"), os.path.join(GAME, "tools")]
import cartlab
from engine import load_book
from pathlib import Path
from written import written

held = []
book = {b: load_book(Path(GAME) / "books" / b / "book.toml") for b in ("dark-light",)}


class Lab(cartlab.Lab):
    def frame(self, *a, **k):
        stick = k.get("stick", a[0] if a else "")
        held.append("X" if k.get("reset") else stick + ("F" if k.get("fire") else ""))
        return super().frame(*a, **k)


cartlab.Lab = Lab
cart = cartlab.Cart.__new__(cartlab.Cart)
cart.lab = Lab(str(cartlab.ROM), str(cartlab.SYM))
z = cart.z


def rest(n):
    for _ in range(n):
        cart.lab.frame()


def quiet(n=8):
    cart.wait()
    rest(n)


def push(stick="", fire=False, frames=5, after=8):
    for _ in range(frames):
        cart.lab.frame(stick=stick, fire=fire)
    rest(6)
    quiet(after)


def mark(what):
    print(f"{len(held) / 60:6.2f}  {what}", file=sys.stderr)


def shelf(item, pause):
    cart.until(lambda: z("scr") == cartlab.S_SHELF and cart.drawn())
    rest(40)
    while z("lsel") != item:
        push("R")
        cart.until(cart.drawn)
        mark(f"shelf at {z('lsel')}")
        rest(pause)


def open_it(name):
    cart.lab.frame(fire=True); cart.lab.frame(fire=True); cart.lab.frame(fire=True)
    cart.until(lambda: z("scr") == cartlab.S_SPIN)
    mark("the date begins")
    cart.until(lambda: z("scr") == cartlab.S_OPEN)
    mark("the date has landed, the opening")
    quiet(150)
    push(fire=True, after=170)               # the four witnesses, long enough to read
    cart.book = book[name]


def talk(who):
    at = list(cart.book.witnesses).index(who)
    while z("wid") != at:
        push("D", after=20)
    rest(20)
    push(fire=True, frames=8, after=40)


def choose(word):
    b = cart.book
    g = next(i for i, n in enumerate(b.groups) if word in b.groups[n])
    while z("grp") != g:
        push("R" if g > z("grp") else "L", after=6)
    words = [w for w in b.groups[list(b.groups)[g]] if w in cart.held()]
    while z("gcur") != words.index(word):
        push("D" if words.index(word) > z("gcur") else "U", after=6)
    push(fire=True, after=4)


def say(line, after=60):
    for w in line.split():
        choose(w)
    mark(f"holds fire: {line}")
    for _ in range(cartlab.SAY_HOLD + 8):
        cart.lab.frame(fire=True)
    rest(6)
    quiet(after)
    mark("answered: " + " / ".join(r.strip() for r in cart.screen()[1:7] if r.strip()))


cart.until(lambda: z("scr") == cartlab.S_TITLE and cart.drawn())
mark("title")
rest(240 - len(held))
push(fire=True)
shelf(3, 30)
push("R"); cart.until(cart.drawn); rest(20)
push("R"); cart.until(cart.drawn); rest(30)
open_it("dark-light")
talk("abel")
mark("Abel")
say("WHAT ABOUT THE LIGHT")
say("WHAT ABOUT THE STORM", 40)
while z("grp") != len(cart.book.groups):
    push("L")
while z("gcur") != 3:
    push("D")
push(fire=True, frames=8, after=40)
talk("tom")
mark("Tom")
say("WAS THERE A STORM", 240)
if cart.lab.bad_frames:
    sys.exit(f"frames of the wrong length: {cart.lab.bad_frames[:5]}")
print(written(held))
