# Find this spot

A picture from somewhere in the city, and the way to where it was taken, by bike or as the otter. It starts from the Play window (`modules/play`) or a link.

- `spots.ts` lists our own pictures. After adding one, or changing what a picture shows, run `node tools/spot/pictures.ts`, after `npm run build`. A number in a link stands for one spot forever, so never use one again. No places of worship, war or mourning.
- Within 22 m on the map it is found, however high up (`heat.ts`). Until then there are a word for how warm it is, "warmer" and "colder", and two hints: where it is in words, and then an arrow with the metres.
- Anyone who is 130 to 1100 m away begins where they are. Everyone else is taken to a known place near by (`start.ts`).
- "Hide one for a friend" stops the world and frames what the camera sees (`frame.ts`). The link holds only the view, in 22 letters (`code.ts`), so no server is needed. A corner that no bike can get near is refused.
- With a friend's link the page loads at the corner itself, behind a card (`invite.ts`), takes the picture there, and only then takes the player a few streets away. The view is written into the address for a moment, before the app reads it.
- For memory: pictures of ours are 640 pixels wide, the list is one small sheet, and nothing of it loads before someone asks: `index.ts` holds only the buttons and a friend's card, and `search.ts` brings the rest. A search is noted in the tab (`keep.ts`), so it goes on after a phone has ended the page.
- While `hunt.on` is true (`hunt.ts`), the otter's bags, pups, missions and arrows wait.

Not done: pictures at dusk and at night, and the bike's stories stay as they are while looking.
