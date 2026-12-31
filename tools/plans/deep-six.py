"""Plan three of the runs in The Deep Six's series trailer, on the games' own models.

    python3 -B tools/plans/deep-six.py downclimb | rail-ghost | cloudbase

Each model is in deep-six/games/*/tools and matches its cartridge frame by frame, so what is
pressed here does the same on the cartridge. Nothing in the games' folders is changed.

  downclimb    the start of the proof's own route: down a ladder, two shafts along, hang a rope,
               and climb down it past three levels
  rail-ghost   two knocks early on, which bring the ghost up close, and then a clean ride that jumps and
               ducks as late as it can
  cloudbase    the proof's flight, from the foot of the gorge to where the cloud begins. It stops
               there, because the trailer does not show what is in the cloud

It prints the steps, and on the error stream the seconds at which things happen.
"""
import os, sys
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
GAMES = os.path.join(HERE, "../../../deep-six/games")
WAITING = 330
which = sys.argv[1]
sys.path[:0] = [HERE, os.path.join(GAMES, {"downclimb": "02-downclimb", "rail-ghost": "05-rail-ghost", "cloudbase": "06-cloudbase"}[which], "tools")]
from written import written

held = [""] * WAITING + ["F"]


def note(what):
    print(f"{len(held) / 60:7.2f} s  {what}", file=sys.stderr)


def downclimb():
    import downclimb_model as m, prove_cave as pc, walk_route as wr
    s = m.new_game(state=m.WAIT)
    for h in held:
        if m.step(s, "", h == "F"):
            s = m.new_game()
    was = None
    for stick, fire in wr.pilot(s, pc.fewest(False)[1]):
        held.append(stick + ("F" if fire else ""))
        m.step(s, stick, fire)
        if (s.level, s.shaft, s.mode, s.ropes) != was:
            was = (s.level, s.shaft, s.mode, s.ropes)
            note(f"level {s.level} shaft {s.shaft} mode {s.mode} ropes {s.ropes}")
        if s.lives < m.LIVES or len(held) > 60 * 45:
            break


def rail_ghost():
    import railghost_model as m
    g = m.Game(0)

    def press(g, what):
        g.frame(g.touch(), what == "U", what == "D", what == "F")

    def rides(g, plan, frames=100):
        """True if the cart loses nothing with these presses, and then none."""
        g, hearts = g.copy(), g.hearts
        for i in range(frames):
            press(g, plan[i] if i < len(plan) else "")
            if g.hearts < hearts:
                return False
        return True

    for h in held:
        press(g, h)
    plan, hearts, was = [], g.hearts, None
    while g.gState in (m.PLAY, m.CRASH) and len(held) < 60 * 50:
        if g.hearts > hearts - 2 or g.gState == m.CRASH:            # two knocks first: each one brings the ghost nearer
            plan = []
        elif not plan and not rides(g, []):                         # then as late as it can, but never caught again
            tries = ([""] * wait + act for wait in range(56, -1, -2) for act in (["U"], ["D"] * 24, ["D"] * 40, ["D"] * 60, ["U"] + [""] * 40 + ["D"] * 30))
            plan = next((t for t in tries if rides(g, t)), [])
        what = plan.pop(0) if plan else ""
        held.append(what)
        press(g, what)
        now = (g.hearts, g.gState, g.ghostD >> 4)
        if now != was:
            was = now
            note(f"hearts {g.hearts}, state {g.gState}, ghost {g.ghostD}, fuel {g.fuel}, segment {g.px >> 5}")
        if what == "U":
            note("jump")


def cloudbase():
    import air_model as m, prove_air as pa
    g = m.Game(0)
    for h in held:
        g.frame(fire=h == "F")
    pilot, crossing, peak, since, layer = pa.Pilot(g), False, 0, 0, None

    class Kept:                                         # the pilot's own frame(), written down as it goes
        def __init__(self, g):
            self.real = g.frame

        def __call__(self, left=False, right=False, up=False, down=False, hard=False):
            held.append("L" * left + "R" * right + "U" * up + "D" * down)
            self.real(left=left, right=right, up=up, down=down)
    g.frame = Kept(g)
    while g.gState == m.PLAY and g.band < m.EAGLES_TOP - 2:     # prove_air.full_flight, stopped at the cloud
        h = g.band * m.BAND_LINES + g.line
        own = g.band // 16 if g.band < m.GORGE_TOP else pa.nearest(g.band, g.x)[1]
        nxt = m.column(own + 1, g.band)
        if crossing:
            if not nxt or abs(pa.wrap_d(g.x, nxt[0])) <= 2:
                crossing, peak, since = False, h, 0
        elif nxt and own >= 2:
            peak, since = (h, 0) if h > peak else (peak, since + 1)
            crossing = g.band % 16 >= 14 or since > 180
        pilot.cross_frame(nxt[0]) if crossing else pilot.climb_frame()
        if (m.layer(g.band), g.band // 8) != layer:
            layer = (m.layer(g.band), g.band // 8)
            note(f"band {g.band}, layer {layer[0]}, x {g.x}, collapsed {g.collapsed}")
    note(f"end, state {g.gState}")


{"downclimb": downclimb, "rail-ghost": rail_ghost, "cloudbase": cloudbase}[which]()
print(written(held))
