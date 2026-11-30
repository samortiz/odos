"""Runs a character's animation state machine from its sheet JSON or render config.

Looping animations change state when they receive an event listed in their "on" table.
One-shot animations ignore events until they finish, then move to their "next" state.
"""


class AnimationStateMachine:
    def __init__(self, machine):
        self.states = machine["states"]
        self.state = machine["initial"]

    @property
    def current(self):
        return self.states[self.state]

    def send(self, event):
        """Apply an event. Returns False when the current state does not allow it."""
        target = self.current.get("on", {}).get(event)
        if target is None:
            return False
        self.state = target
        return True

    def finish(self):
        """Call when a one-shot animation ends. Returns the state it moved to."""
        following = self.current.get("next")
        if following:
            self.state = following
        return self.state
