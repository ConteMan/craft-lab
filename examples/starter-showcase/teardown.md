Pulse places a single focus session alongside a short checklist. This study follows the countdown from its first running second into pause, using the Today view of the original v1.0 specimen.

## Observation boundary {#scope}

The capture uses the light theme at desktop and mobile widths. Each raw reading records a DOM rectangle relative to the viewport, its text, and selected computed CSS properties. The evidence covers the same interaction in English and Chinese. It does not measure switching tabs, finishing a session, foreground recovery, or reading the app with assistive technology.

## Interaction and measurement {#timer-states}

1. Open Today with a fresh timer at `25:00`.
2. Start focus and wait for the first countdown tick.
3. Pause and compare the readout and action inside the timer card.

The English readout shows `24:59` in both readings. At `760 × 580`, its top-left corner stays at `(53, 227)` and its rectangle stays `138.5 × 48` CSS px. At `360 × 740`, it stays at `(41, 219)` with the same dimensions. Both use `tabular-nums`. The Chinese specimen stretches the paragraph to the card’s content width. Its left edge and height also stay fixed through the transition.

[Desktop paused capture](./evidence/timer-paused-desktop/snapshot.json) · [Mobile paused capture](./evidence/timer-paused-mobile/snapshot.json)

### Pause cue {#state-cue}

The action changes from “Pause” to “Resume” in the same control group. The icon switches from pause bars to play. Pulse has one active timer in this view, so the adjacent checklist introduces no competing countdowns. [Paused action on desktop](./evidence/timer-paused-desktop/snapshot.json)

## Judgment {#judgment}

The display stays where the user was looking while the next available action confirms the state change. That keeps the readout useful during an interruption. The label requires the viewer to infer the current state from the next action. That inference is easy to miss if the button and numbers are encountered separately.

## Adoption and tradeoffs {#adoption}

Keep the display and the primary action in a consistent group when borrowing this pattern for a single countdown. Reserve room for translated control labels and use fixed-width digits where alignment matters. For several concurrent timers, consider an explicit paused state next to each name. Test announcement behavior separately, especially when the countdown ticks every second.
