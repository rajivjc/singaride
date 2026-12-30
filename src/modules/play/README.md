# Games, and bike or otter

One way to choose and to change, the same on the bike and as the otter:

- **Play** opens the list of all games. **Otter** or **Bike** changes to the other one. On a phone everything that isn't a game waits behind the **menu**, with its name.
- There is one game at a time (`hub.now`). Its card is always at the same spot, below that row, and its cross ends it. A new game ends the one before.
- A game says whom it needs. Whoever that is comes out by itself. Changing asks first only if it would end the game: a search goes on with either.

To add a game, push it to `hub.games` in the `init` of its module, call `hub.begin` when it begins and `hub.end` when it is over. `index.ts` is all that a ride loads. The window comes when somebody opens it.
