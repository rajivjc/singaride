# The otter who swings

An otter swings through the city on a raffia string, with a towel for a cape and a bag of kopi. It works on phones and computers, and starts with Otter on the start screen or at the top while riding, with a game that needs it, or with `?swing` in the address:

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
| Bike and back | the button at the top | G |

- The stick always means the same: go where it points on the screen. In the air and on the string it turns, the further the tighter (`steer` in `physics.ts`). Without it the otter keeps to the street by itself.
- The button never moves anyone by surprise: walking needs no button, and the otter leaves the ground only when it is pressed, or held where there is something to swing from. Holding does it all: throw, catch, swing, a fling out of the top of it, a glide on the spread towel, and the next string. Letting go drops the string or folds the towel.
- The string is a stiff spring (`STRETCH`), and the otter has weight: it hangs for a moment at the top and falls faster than it rises (`FLOAT`). Falling into a swing gives speed, climbing out of it costs speed.
- Who lets go on the way up, after the lowest point, gets a kick from it, best at about 45 degrees (`KICK`, `timing`). A short tap needs no timing: it gives the whole swing.
- Close to the street the upward kick is bigger (`LIFT`), so nobody ends up down there. Among towers it is about 30 to 50 metres up between two swings.
- Tricks score (`score.ts`): the stick chooses between somersault, backflip, twist and barrel roll. Some go together: Roti prata, Teh tarik, Kueh lapis, Rojak and the Whole hawker centre. A well-timed let-go, a swing low over the street and three leaps in a row over water count too. Everything in one go without coming down multiplies, up to ten times, for as long as the bar under the points lasts. The same again and again is worth less.
- The roofs of buses can be landed on, and the otter goes along (`moveDecks` in `physics.ts`, `buses.ts`). It doesn't end a streak. Close past a moving bus counts as well.
- Thirteen missions (`runs.ts`): in time, before the bus, without spilling the drink, for points, or after the mynah. `missions.ts` holds the rules, `board.ts` the list, the bar while one is on, and the card at the end, `boss.ts` what the mynah says. The list opens from the Play window (`modules/play`), also before the otter is out. The world stands still behind it.
- The bus of a race (`bus.ts`) keeps to real lanes, slows down for bends and stops at bus stops. Its ways are in `buses.json`. Its head start has it arrive when the time is up. Vehicles that hold it up for long are taken off the road.
- After a change to lanes, streets or missions, run `node tools/swing/runs.ts`. It plans the ways of the buses again and swings each mission in the simplest way there is, to compare with its medals.
- Medals bring stars, and stars bring capes (`towels.ts`). Best results, capes and the first minute are remembered in the browser (`records.ts`).
- `?swing&run=orchard&beat=101.5` is a dare from a friend: a card says what there is to beat, and the mission begins once one knows how to swing. The card at the end makes such links.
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
- Every mission except the show is written down while it goes, once a second and in whole metres (`trail.ts`). The best round stays in the browser, and next time an otter with a purple cape and a ribbon flies it again (`ghost.ts`). **Challenge a friend** puts the whole way into the link, some 250 letters for the first mission, so the friend races against it and no server is needed. The two longest ways can stay out, as some apps cut long links. A link comes from a stranger: whatever isn't a possible way is left out. That otter is drawn larger from afar and never higher than the player, or nobody would see it, and it fades only close to the camera. Purple is its colour alone: cape, ribbon (`ribbon.ts`), name and dot on the line. Its name is right above its head, and the pin makes room for both.
- In a chase a mynah has the kopi (`thief.ts` for how it flies, `mynah.ts` for its look). It flies a round that an otter has swung before, so there is always room and something to hold on to. Close by it flees, soon runs out of breath, and then the pin says "Now!". Three grabs get the kopi back. It waits for whoever is far behind and gets slower the longer nobody has grabbed it, so everybody can catch it. `node tools/swing/chases.ts` makes the rounds (`chases.json`) and tells how long a chase takes.
- Ten pups hide all over town (`pups.ts`), each with a hint in the window Find the pups. The arrow leads to within 75 metres. From there it is hide and seek: the card says warm or hot, up or down, and the pup squeaks from its side, more often the closer one is. After 25 seconds the arrow comes back. The ones that were found stay in the browser. In the air they glide along on their scarfs, in two lines like geese, down and outwards from the otter so that the way ahead stays free. On the ground and in the water they stay at its sides, clear of the thumbs (`raft.ts`). All ten earn a cape. `node tools/swing/pups.ts` tells whether each one sits on something, which is worth a look after a change to the buildings.
- What only the otter's game shows is in the scene only while that is on (`join` in `game.ts`). Anything in the scene also gets shaders for the other times of day, and a phone on which someone rides has no memory to spare for that.
- The best swing can be saved as a clip, from the result card, right below its first button, or from the menu. Nothing is filmed while one plays, as a phone has enough to do: `reel.ts` remembers the last seconds and keeps the ones around the best moment (points, a grab, a pup, or speed). `film.ts` then plays them again with cameras of its own, slower at the best moment, and records that with the browser's own recorder at 720 x 1280, or 1280 x 720 on a screen that is held sideways. It takes about ten seconds, can be stopped, and the file never leaves the device unless the player sends it (`clip.ts`). A browser that can't record doesn't show the button.
- Two things have to hold at once: nobody ever wonders where to go, and the city stays in view (`hud.ts`, `pin.ts`). The card at the top says in words what to do (`task` in `runs.ts`), how it goes, and the way. The countdown says it large. A pin in the city itself carries the metres, right above the place, and waits at the edge with its tip outwards when that is out of view. The small map shows the place too, at its rim while it is far. In the air nothing else covers the middle. On a phone the ride's round buttons wait behind the menu, and the world stands still while that is open. News comes at the bottom. Buttons look smaller than the area that takes a thumb, which is never under 44 pixels.
- The first minute teaches by doing: walk, jump, swing, steer, glide. Each line waits until it has been done (`lesson.ts`). The question mark starts it again, a go on the bike does not.
- Walls and roofs are the drawn triangles of the building tiles (`solid.ts`), so one can run up them and land on them. Trees, lamps, bridges, boats and vehicles are not solid, except for the roofs of buses. The triangles are sorted a little each frame, by place and by height, so that a look for the next wall touches few of them.
- Otters swim. Over open water there is nothing to tie to, so holding leaps from the water, all the way over the bay.
- Between missions, a bag of kopi waits at every place on the ride's map, and on the roof of Marina Bay Sands. The arrow points to the nearest (`goals.ts`). On a hill it waits above the ground that has loaded there. Flying past is enough.
- `public/swing/music.mp3` is a loop from the track "Skyline" (`tools/music/clip`). It is muffled on the ground and opens up in the air (`sound.ts`). The ride's calm music rests meanwhile.
- `node tools/swing/film.ts` films the shots in `tools/swing/shots.ts`.

Not done: controllers, and speed on a real phone or graphics card. Trees and Supertrees hold the string but aren't solid.
