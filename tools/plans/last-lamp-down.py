"""One whole game of Last Lamp Down, played with the joystick alone, as steps for the robot.

    python3 -B tools/plans/last-lamp-down.py [seed] > trailers/last-lamp-down/steps.txt

The player is the "careful" one from the game's own strategy guide (tests/descend.py in that repo). Seed 2 lights
all five furnaces in 31 minutes below, with one fall. Nothing is topped up. What happened, and the frame it
happened in, goes to build/plans/last-lamp-down.json, with the console's memory once a second, to check that
the trailer's emulator plays the same game. If the cartridge changes, look at the film's every part again.
"""
import json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
GAME = ROOT.parent / "lamp-down"
sys.path[:0] = [str(GAME / p) for p in ("tests", "tools", "model")]
import descend, play_descents  # noqa: E402

seed = int(sys.argv[1]) if len(sys.argv) > 1 else 2
held, log, marks = [], [], []
DICE = 142      # the cartridge throws its first dice by the console's timer. This is what the trailer's emulator gets
was = {}


class Lab(descend.fastlab.Lab):
    def frame(self, stick="", fire=False, reset=False, select=False):
        held.append("".join(k for k in "UDLR" if k in stick) + "F" * bool(fire) + "S" * bool(select) + "X" * bool(reset) or "_")
        super().frame(stick, fire, reset, select)
        f = len(held)
        if f == 1:
            self.m.ram[self.sym["rng"] - 128] = DICE
        now = {k: self.z(k) for k in ("room", "strip", "cind", "hearts", "sel")} | {"lit": self.m.e3ram[1][self.sym["ST_LIT"]]}
        if now["room"] != was.get("room") or now["strip"] != was.get("strip") or now["lit"] != was.get("lit") or now["hearts"] != was.get("hearts"):
            log.append([f, now])
        was.update(now)
        if f % 60 == 0:
            marks.append([f, bytes(self.m.ram).hex()])

    def frames(self, n):
        """It fires through a picture of the story after half a second. Here it reads the picture first, and the title."""
        scene = self.z("room") == self.sym["R_SCENE"] and n == 30
        super().frames(330 if scene else 420 if len(held) < 2 else n)


descend.fastlab.Lab = Lab
who = descend.Lamplighter(seed, hours=2.5, **play_descents.EIGHT["careful"])
who.play()
out, last = [], None
for k in held:
    if k == last:
        out[-1][1] += 1
    else:
        out.append([k, 1])
        last = k
print("\n".join(" ".join(f"{k}{n}" for k, n in out[i:i + 24]) for i in range(0, len(out), 24)))
(ROOT / "build/plans/last-lamp-down.json").write_text(json.dumps({"frames": len(held), "told": who.told, "log": log, "marks": marks, "rooms": {k: v for k, v in who.s.items() if k.startswith("R_")}}))
print(who.sums(), len(held), "frames", file=sys.stderr)
