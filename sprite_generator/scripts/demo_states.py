#!/usr/bin/env python
"""Play a character through its state machine and save one demo GIF.

The script sends gameplay events, so illegal moves are refused just as in the game.
Run by build_character.py, or directly:

  .venv/bin/python scripts/demo_states.py --sheet path/to/sheet.json
"""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from preview_move import FLOOR, GRID, step_for
from sheet_pack import cell_image
from state_machine import AnimationStateMachine

WIDTH, HEIGHT, BAR = 640, 460, 44
SCALE = 2
TILE = 64
BAR_COLOR = (32, 28, 36)
TEXT = (238, 228, 205)
REFUSED = (240, 120, 96)

DIRECTIONS = ("se", "e", "ne", "n", "nw", "w", "sw", "s")
TERMINAL_HOLD_MS = 1500


def settle(states, state):
    """Follow one-shot animations to the state where the character can act again."""
    chain = [state]
    while not states[state].get("loop", True) and states[state].get("next"):
        state = states[state]["next"]
        chain.append(state)
    return state, chain


def route_to(states, start, wanted):
    """Shortest list of events from start to any wanted state."""
    queue, seen = [(start, [])], {start}
    while queue:
        state, path = queue.pop(0)
        for event, target in states[state].get("on", {}).items():
            end, chain = settle(states, target)
            if wanted & set(chain):
                return path + [event], end, set(chain)
            if end not in seen and not states[end].get("terminal"):
                seen.add(end)
                queue.append((end, path + [event]))
    return None, start, set()


RESTART = "restart"  # not an event: start the machine over to reach another terminal state


def build_script(machine):
    """Visit every state once, leaving terminal states such as death for last. After a
    terminal state, start over from the initial state if another one is still unplayed."""
    states = machine["states"]
    current = machine["initial"]
    script = [(None, DIRECTIONS[0], 0.5, True)]
    events = {e for s in states.values() for e in s.get("on", {})}
    refused = sorted(events - set(states[current].get("on", {})))
    if refused:
        script.append((refused[0], DIRECTIONS[0], 0.5, False))
    seen = {current}
    step = 0
    while seen != set(states):
        if states[current].get("terminal"):
            current = machine["initial"]
            script.append((RESTART, DIRECTIONS[0], 0.5, True))
        normal = {s for s in states if s not in seen and not states[s].get("terminal")}
        path, _, _ = route_to(states, current, normal or (set(states) - seen))
        if path is None:
            break
        for event in path:
            target = states[current]["on"][event]
            current, chain = settle(states, target)
            seen |= set(chain)
            step += 1
            moving = current.startswith(("walk", "run"))
            script.append((event, DIRECTIONS[step % len(DIRECTIONS)], 2 if moving else 1, True))
    return script


def floor(offset_x, offset_y):
    image = Image.new("RGB", (WIDTH, HEIGHT), FLOOR)
    draw = ImageDraw.Draw(image)
    down = (offset_y - offset_x / 2) % TILE
    up = (offset_y + offset_x / 2) % TILE
    for c in range(-WIDTH, HEIGHT + WIDTH, TILE):
        draw.line((0, c + down, WIDTH, c + down + WIDTH / 2), fill=GRID)
        draw.line((0, c + up, WIDTH, c + up - WIDTH / 2), fill=GRID)
    return image


class Demo:
    def __init__(self, sheet, data):
        self.sheet, self.data = sheet, data
        self.size = data["frame_size"][0]
        self.x, self.y = 0.0, 0.0
        self.frames, self.durations = [], []
        self.played = set()
        self.font = ImageFont.load_default(size=17)

    def play(self, state, machine, direction, count, label, color):
        self.played.add(state)
        animation = self.data["animations"][f"{state}_{direction}"]
        moving = state in self.data["move_speed_world_units_per_s"]
        step = step_for(self.data, state, direction) if moving else (0.0, 0.0)
        cells = animation["frames"]
        for index in range(count):
            cell = cells[index % len(cells)]
            canvas = floor(-self.x * SCALE, -self.y * SCALE)
            sprite = cell_image(self.sheet, cell, self.size)
            sprite = sprite.resize((self.size * SCALE,) * 2, Image.NEAREST)
            anchor_x, anchor_y = self.data["anchor"]
            spot = (WIDTH // 2 - anchor_x * SCALE, (HEIGHT + BAR) // 2 + 80 - anchor_y * SCALE)
            canvas.paste(sprite, spot, sprite)
            draw = ImageDraw.Draw(canvas)
            draw.rectangle((0, 0, WIDTH, BAR), fill=BAR_COLOR)
            stance = machine.states[state]["stance"]
            draw.text((12, 12), f"{state}  [{stance}]", fill=TEXT, font=self.font)
            draw.text((WIDTH - 12, 12), label, fill=color, font=self.font, anchor="ra")
            self.frames.append(canvas.quantize(colors=255, dither=Image.Dither.NONE))
            self.durations.append(round(1000 / animation["fps"]))
            self.x += step[0]
            self.y += step[1]

    def hold(self, machine, direction, loops, label, color):
        frames = len(self.data["animations"][f"{machine.state}_{direction}"]["frames"])
        self.play(machine.state, machine, direction, max(1, round(frames * loops)), label, color)


def run(sheet, data):
    machine = AnimationStateMachine(data["state_machine"])
    demo = Demo(sheet, data)
    for event, direction, loops, allowed in build_script(data["state_machine"]):
        label, color = "start" if event is None else f"event: {event}", TEXT
        if event == RESTART:
            machine, label = AnimationStateMachine(data["state_machine"]), "start again"
        elif event is not None:
            accepted = machine.send(event)
            if accepted != allowed:
                raise SystemExit(f"state machine: {event!r} accepted={accepted} in {machine.state}")
            if not accepted:
                label, color = f"{event} refused", REFUSED
        while not machine.current.get("loop", True):
            state = machine.state
            count = len(data["animations"][f"{state}_{direction}"]["frames"])
            demo.play(state, machine, direction, count, label, color)
            if machine.current.get("terminal"):
                demo.durations[-1] = TERMINAL_HOLD_MS
                break
            machine.finish()
        if machine.current.get("loop", True):
            demo.hold(machine, direction, loops, label, color)
        print(f"STATE {label} -> {machine.state}", flush=True)
    return demo


def main():
    ap = argparse.ArgumentParser(description="Create a demo of every animation state")
    ap.add_argument("--sheet", required=True)
    ap.add_argument("--out", help="folder for the demo GIF (default: next to the sheet)")
    args = ap.parse_args()
    meta = Path(args.sheet)
    data = json.loads(meta.read_text())
    sheet = Image.open(meta.with_name(data["image"])).convert("RGBA")
    demo = run(sheet, data)
    path = (Path(args.out) if args.out else meta.parent) / f"{meta.stem}_states_demo.gif"
    demo.frames[0].save(path, save_all=True, append_images=demo.frames[1:],
                        duration=demo.durations, loop=0, optimize=False)
    missing = set(data["state_machine"]["states"]) - demo.played
    if missing:
        raise SystemExit(f"demo did not play: {', '.join(sorted(missing))}")
    print(f"DEMO {path.name}: {len(demo.frames)} frames, {sum(demo.durations) / 1000:.1f}s, "
          f"{len(demo.played)} animations", flush=True)


if __name__ == "__main__":
    main()
