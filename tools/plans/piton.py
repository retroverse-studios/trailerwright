"""Plan a run through Piton for its trailer: throw, swing, let go, throw again, chamber after chamber.

    python3 -B tools/plans/piton.py > trailers/piton/steps.txt

It plays on the game's own physics model (deep-six/games/04-piton/tools), which matches the
cartridge frame by frame, and looks for the run that is best to watch: long swings, let go going
forward, the next piton thrown in mid-air, and no walking after the first ledge.
Nothing in the game's folder is changed.
"""
import copy, dataclasses, os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, "../../../deep-six/games/04-piton/tools")]
import piton_model as pm
from written import written

WAITING, SWINGS, BEAM = 330, int(sys.argv[1]) if len(sys.argv) > 1 else 24, 90


class Path:
    def __init__(self, s, room, held, score=0.0, swings=0, log=()):
        self.s, self.room, self.held, self.score, self.swings, self.log = s, room, held, score, swings, log

    def copy(self):
        return Path(dataclasses.replace(self.s), pm.Room(roof=[r[:] for r in self.room.roof], floor=self.room.floor[:]),
                    list(self.held), self.score, self.swings, self.log)

    def go(self, stick="", fire=False):
        """One frame. False when the climber has died or come down."""
        pm.step(self.s, self.room, stick, fire)
        self.held.append(stick + ("F" if fire else ""))
        return self.s.mode != pm.DEAD and self.s.state == pm.PLAY


def swing(p, reel, let_go, back):
    """From the moment the rope holds: swing forward, let go past an angle, throw ahead after a moment
    until the next piton holds. None if it goes wrong."""
    began, low, passes, room = len(p.held), 99, 0, p.s.index
    long = p.s.L
    while True:                                                   # on the rope
        s = p.s
        if s.mode != pm.ROPE:
            return None
        a = s.angle >> 8
        low = min(low, a)
        if s.w > 0 and a >= let_go and (passes >= back or a - low >= 45):
            break
        n = len(p.held) - began
        if n > 200:
            return None
        if not p.go(("R" if s.w >= 0 else "L") + (reel if n < 24 else "")):
            return None
    sweep = (p.s.angle >> 8) - low
    p.go("", True)
    return p, sweep, long


def fly(p, wait):
    """In the air: throw ahead after so many frames, and again if it misses."""
    for _ in range(wait):
        if not p.go() or p.s.mode != pm.AIR:
            return None
    began = len(p.held)
    while p.s.mode == pm.AIR:
        if len(p.held) - began > 55:
            return None
        fire = not p.s.piton and not p.s.last_fire and not p.s.change
        if not p.go("R", fire):
            return None
    return p if p.s.mode == pm.ROPE else None


s, room = pm.new_game()
first = Path(s, room, [])
for _ in range(20):
    first.go()
# The ledge: throw straight up, climb a little, and swing out over the pit.
starts = []
for walk in range(0, 5):
    for climb in (10, 20, 30, 40):
        for angle in (12, 20, 28, 36):
            for wait in (0, 4, 8):
                p = first.copy()
                for _ in range(walk):
                    p.go("R")
                for _ in range(6):
                    p.go()
                p.go("", True)
                for _ in range(40):
                    if p.s.mode == pm.TIED:
                        break
                    p.go()
                if p.s.mode != pm.TIED:
                    continue
                for _ in range(12):
                    p.go()
                for _ in range(climb):
                    p.go("U")
                got = p.s.mode == pm.ROPE and swing(p, "", angle, 0)
                q = got and fly(got[0], wait)
                if q:
                    q.score = got[1] - len(q.held) * 0.15
                    starts.append(q)
print(len(starts), "ways off the ledge", file=sys.stderr)
beam = sorted(starts, key=lambda p: -p.score)[:BEAM]
best = beam[0]
for n in range(SWINGS):
    after, seen = [], set()
    for b in beam:
        for reel in ("", "D", "U"):
            for angle in (8, 16, 24, 32, 40):
                p = b.copy()
                began = len(p.held)
                got = swing(p, reel, angle, 0)
                if not got:
                    continue
                p, sweep, long = got
                for wait in (0, 4, 9):
                    q = fly(p.copy(), wait)
                    if not q or q.s.lives < pm.LIVES:
                        continue
                    took = len(q.held) - began
                    # A big arc on a long rope that anyone can see, and no dawdling.
                    q.score += min(sweep, 80) * 0.5 + min(long, 44) * 0.7 - max(0, took - 75) * 0.5 - (25 if sweep < 40 else 0) - (20 if long < 20 else 0)
                    q.score += 14 * (q.s.relics - b.s.relics) + 6 * ((q.s.index - b.s.index) % 255 == 1)
                    q.swings += 1
                    q.log = (*b.log, (len(b.held), len(q.held), q.s.index, sweep, long))
                    k = (q.s.x >> 10, q.s.y >> 10, q.s.w >> 6, q.s.index, q.s.L >> 2)
                    if k not in seen or True:
                        seen.add(k)
                        after.append((q.score, k, q))
    if not after:
        break
    after.sort(key=lambda t: -t[0])
    beam, used = [], {}
    for _, k, q in after:                                        # not ninety copies of one idea
        if used.get(k, 0) < 2:
            used[k] = used.get(k, 0) + 1
            beam.append(q)
        if len(beam) == BEAM:
            break
    best = beam[0]
for began, ended, index, sweep, long in best.log:
    print(f"swing from frame {began} to {ended} ({ended - began}), chamber {index}, arc {sweep}, rope {long}", file=sys.stderr)
print(f"{best.swings} swings in {len(best.held) / 60:.1f} s, {best.s.index} chambers, {best.s.relics} relics, lives {best.s.lives}", file=sys.stderr)
print(f"ends in chamber {best.s.index} at x {best.s.x >> 8} y {best.s.y >> 8}", file=sys.stderr)
# The title, then fire starts the run.
print(written([""] * WAITING + ["F"] + best.held + [""] * 60))
