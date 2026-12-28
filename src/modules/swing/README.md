# The otter who swings

An otter swings through the city on a raffia string, with a towel for a cape and a bag of kopi. It works on phones and computers, and starts with its button on the start screen, with the one beside the big map, or with `?swing` in the address:

    npm run dev, then http://localhost:5173/?swing

From the start screen and with `?swing` it begins on Shenton Way. The address also puts a card in front (`welcome.ts`). From the map it begins where the bike is. With `paused` in the address `at` and `heading` count, and there is no card.

Whoever only rides the bike pays for a button:

- `index.ts` is all that a ride loads. It fetches `game.ts`, and with it everything else, when somebody asks for the otter. If that fails, the button says so and the bike goes on.
- Tiles give up their shapes once they are drawn, so `city.ts` reads the ones that were there before the otter again, the nearest first. The otter comes out when the walls around it are there.
- The plants' shader only knows about leaves near the camera while the otter is out (`clearLeaves` in `trees/material.ts`).
- Before the otter comes out, its own shaders and that one get ready in the background (`leaves.ts`, `dressed` in `game.ts`). Going over to them all at once would stop the picture.
- Back on the bike, the walls, the tune and the buttons are gone again. Swinging holds the bike's controls, so the ride card, the passport, the stories and the ride of the day don't count it.

| | Phone | Computer |
| --- | --- | --- |
| Walk and steer, everywhere | left thumb | W, A, S and D |
| Jump | tap the big button | tap Space |
| Swing, climb, leap | hold the big button | hold Space |
| Tricks in the air | the small button and the stick | F and the arrow keys or W, A, S, D |
| Look around | the right half of the screen | drag |
| Bike and back | the bike button | G |

- The stick always means the same: go where it points on the screen. In the air and on the string it turns, the further the tighter (`steer` in `physics.ts`). Without it the otter keeps to the street by itself.
- The button never moves anyone by surprise: walking needs no button, and the otter leaves the ground only when it is pressed, or held where there is something to swing from. Holding does it all: throw, catch, swing, a fling out of the top of it, a glide on the spread towel, and the next string. Letting go drops the string or folds the towel.
- The string is a stiff spring (`STRETCH`), and the otter has weight: it hangs for a moment at the top and falls faster than it rises (`FLOAT`). Falling into a swing gives speed, climbing out of it costs speed.
- Who lets go on the way up, after the lowest point, gets a kick from it, best at about 45 degrees (`KICK`, `timing`). A short tap needs no timing: it gives the whole swing.
- Close to the street the upward kick is bigger (`LIFT`), so nobody ends up down there. Among towers it is about 30 to 50 metres up between two swings.
- Tricks score (`score.ts`): the stick chooses between somersault, backflip and twist. A well-timed let-go, a swing low over the street and three leaps in a row over water count too. Everything in one go without coming down multiplies, up to ten times. The best run is kept in the browser.
- Short missions come in between two bags of kopi (`missions.ts`): bring a kopi c peng somewhere without spilling it, tricks in a row, or a delivery before the ice melts. Bumps, dips and tricks spill, one bump never more than 15%.
- What is too low to swing from, such as a tree or a shophouse, pulls the otter up and over instead (`pullUp`). The string never points down.
- One movement: the arm points and the string flies (`THROW`), only then does it hold, and the left paw takes hold as well (`holdOn` in `otter.ts`).
- Short taps are enough. A swing that has begun goes on past its lowest point, and a tap that comes a little too early still counts (`PATIENT`).
- The stick pulled back turns the otter right round in the air.
- A string that has the otter hanging still, for example over a roof, is let go by itself (`SLACK`).
- A place picked on the map is reached from above, on the spread towel (`drop`), with the place in view and room to swing. The otter waits up there until the cover has gone. Then `arrival.ts` looks for a clear way: at that spot, or else a little higher, further back or turned. Under Jewel's glass it begins much lower.
- With something right behind it the camera looks from higher up, or goes round to the side while the otter stands. With no room at all the otter isn't drawn. Awnings aren't solid, so one can still be in the way.
- Leaves close to the camera are not drawn while the otter is out (`clearLeaves` in `trees/material.ts`).
- The string ties itself to a real wall ahead, on the side one steers to. A ring and dots show where (`aim.ts`). Where walls are missing it takes a tree, a Supertree or the rim of the Flyer (`perches.ts`).
- Once on a wall it climbs to the top by itself, also after a short tap, so nobody stays down in a courtyard. The stick pulled back or to the side leaps off it.
- As soon as it stands still, the view turns to the next kopi (`camera.ts`). From a stand, a jump goes where one looks, and in the air dragging the view steers as well.
- The first minute teaches by doing: walk, jump, swing, steer, glide. Each line waits until it has been done (`lesson.ts`). The question mark starts it again, a go on the bike does not.
- Walls and roofs are the drawn triangles of the building tiles (`solid.ts`), so one can run up them and land on them. Trees, lamps, bridges, boats and vehicles are not solid. The triangles are sorted a little each frame, by place and by height, so that a look for the next wall touches few of them.
- Otters swim. Over open water there is nothing to tie to, so holding leaps from the water, all the way over the bay.
- A bag of kopi waits at every place on the ride's map, and on the roof of Marina Bay Sands. The arrow points to the nearest (`goals.ts`). On a hill it waits above the ground that has loaded there. Flying past is enough.
- `public/swing/music.mp3` is a loop from the track "Skyline" (`tools/music/clip`). It is muffled on the ground and opens up in the air (`sound.ts`). The ride's calm music rests meanwhile.
- `node tools/swing/film.ts` films the shots in `tools/swing/shots.ts`.

Not done: controllers, and speed on a real phone or graphics card. Trees and Supertrees hold the string but aren't solid.
