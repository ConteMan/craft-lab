Parallel is an original kitchen timer for jobs that overlap. Each row has a task name, a state, a readout, and controls. The capture shows what happens when one row pauses while the next one keeps running.

## Observation boundary {#scope}

The light-theme specimen starts with Pasta at `08:00`, Sauce at `12:00`, and Rest at `05:00`. These are original fixtures. The comparison covers two viewport widths in Chrome at DPR 1 and one transition. It does not establish how quickly cooks find the timer under pressure, or how the pattern behaves with a long list.

## Interaction and measurement {#timer-states}

1. Start Pasta, then start Sauce.
2. Wait for the first tick and pause Pasta while Sauce continues.
3. Check the readout and neighboring row in the running and paused DOM readings.

Pasta’s readout stays at `(463, 145.80)` on desktop and `(254.83, 145.80)` on mobile, in CSS px from the viewport’s top-left. Its box stays `112 × 26.41` on desktop and `76.17 × 26.41` on mobile. The dimensions vary across layouts while each layout stays stable across pause.

[Desktop paused capture](./evidence/timer-paused-desktop/snapshot.json) · [Mobile paused capture](./evidence/timer-paused-mobile/snapshot.json)

### Pause cue {#state-cue}

Pasta changes from “Running” to “Paused” next to the task name, and from “Pause” to “Resume” on the button. Sauce still reads “Running”. At the narrower width, buttons sit below the name and time. [Mobile paused state](./evidence/timer-paused-mobile/snapshot.json)

### Neighbor order {#neighbor-order}

Pasta remains above Sauce through the transition. The source preserves list order by task, and the recorded next row has the same top edge before and after the pause. [Desktop row order](./evidence/timer-paused-desktop/snapshot.json)

## Judgment {#judgment}

This layout gives the timer two consistent identifiers: its row and its task name. Someone alternating between Pasta and Sauce can return to the same row after an interruption, then check its state beside the name. This is a design inference from the observed layout and state changes.

## Adoption and tradeoffs {#adoption}

Preserve a user’s ordering for short lists with stable task names. This costs vertical space when each row needs both state and actions. For long queues that depend on finishing order, test a separate urgency indicator or a user-controlled ordering mode. Avoid inferring screen reader behavior from DOM roles alone.
