# Infini-Rally

An open-world, cel-shaded rally game that runs in the browser. No build step and nothing to install to play.

![Driving a mountain pass](docs/pass.jpg)

## What's in it

- A 9 km square map with about 340 km of roads: dirt, tarmac, a 29 km ring highway and switchback mountain passes
- A city with an old financial district, glass towers, a park, winding neighbourhoods and an overpass you can drive, with ramps down into the streets
- Cabins with driveways, sheds and firewood along the country roads
- Fourteen villages, an airfield with a runway and hangars you can drive into, and a drift park
- An abandoned speedway with a figure-8, and hidden cars in barns
- 19 original cars, modelled in Blender, with 6 liveries each, crumple damage and parts that come off
- Pacejka tyre model, suspension and tyre pressure tuning, ready-made setups, arcade handling with a Simulation setup for realistic grip and drifting
- Waypoints: pick any spot on the map and be guided there, turn by turn
- A stage editor on the map, AI drivers, a spoken co-driver, ghosts, and rewind in single player
- Highway traffic in nine civilian models, and other rally cars out on the lanes, in single player
- Lobbies for up to six players, with race invites you can read, join or decline while driving
- Cockpit view with head and neck movement, in 20 modelled interiors: working dials and screens, a wheel that turns more than once round, moving levers and pedals
- Touch controls on phones: left and right buttons, pedals and a handbrake lever, always in landscape
- Day, night and rain

| | |
|---|---|
| ![Overtaking on the highway](docs/highway.jpg) | ![Oncoming traffic after dark](docs/highway-night.jpg) |
| ![Through a fence at the edge of a village](docs/village.jpg) | ![Main street at night](docs/night.jpg) |
| ![Infina City after dark](docs/city.jpg) | ![The airfield at dusk](docs/airfield.jpg) |
| ![On the overpass](docs/overpass.jpg) | ![One of the neighbourhoods](docs/neighbourhood.jpg) |
| ![Following a waypoint](docs/waypoint.jpg) | |

## Play it locally

```
npm start
```

Then open http://localhost:8080. Opening `index.html` straight from disk won't work, because browsers block modules there.

## Radio

Seventeen songs play in the car, always on shuffle. On a controller, D-pad **up** turns the radio on or off, **right** skips and **left** restarts the song (press it twice for the one before). On a keyboard use `P`, `]` and `[`. On a phone it is in the pause menu. Volume is under Options, Sound.

To add a song, put the mp3 in `audio/radio/` and add a line to `js/songs.js`.

## Multiplayer

Up to six players. Choose Multiplayer, then **Host a lobby**, and share the four-character code or the invite link. Friends can also find you under **Browse lobbies**, unless you set the lobby to code only. If the host leaves, someone else takes over.

It works on GitHub Pages with no game server. Browsers connect straight to each other using [PeerJS](https://peerjs.com), and only PeerJS's free public service is needed to introduce them. A few things to know:

- Everyone has to use the same copy of the game, so send friends your own link.
- Because the connections are direct, players' browsers can see each other's IP addresses. Opening the lobby list also connects you to one other player who has it open. Nothing connects in single player.
- Some school, work and mobile networks block direct connections. Try another network if one person can't join.
- If the public service is ever down or shut, run your own with `npx peer --port 9000` on a host with HTTPS and put its address in `BROKER` at the top of `js/p2p.js`.

Inside a Claude artifact the game uses Claude's live rooms instead.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Throttle, brake and reverse | W S | RT LT |
| Steer | A D | Left stick |
| Handbrake | Space | A |
| Rewind (single player) | R | LB |
| Camera | C | Y |
| Look back or around | V | Right stick |
| Map and stage editor | M | View |
| Set or remove a waypoint, on the map | N | RB |
| Race invite, in a lobby | J | LB |
| Join or decline a race | Enter, Backspace | A, B |
| Garage and setup | G | |
| Back to the road | T | B |
| Gear down, gear up (manual) | Q E | X RB |
| Reverse (manual): stop, then gear down from first | Q | X |
| Time of day | L | |
| Rain | K | |
| Pause | Esc | Menu |

Touch controls appear on phones and tablets.

## Code map

| File | What it does |
|---|---|
| `js/main.js` | Game loop, input, cameras, rewind |
| `js/menu.js`, `index.html` | Menus, HUD, garage |
| `js/world.js` | Terrain, road carving, collisions, route finding |
| `js/roads-city.js` | Road network data: the planner's roads (`js/roads.js`) with the city's streets worked in |
| `js/cityplan.js`, `js/citybuild.js` | The city: its streets and districts, and what stands where |
| `js/cityart.js`, `js/citycat.js`, `js/cityhouse.js`, `js/cityspec.js`, `js/citytex.js` | The building catalogue: walls, towers and shops, houses, landmarks, textures |
| `js/citypick.js` | Chooses a building for each plot, so that no two alike stand near each other |
| `js/deck.js`, `js/viaduct.js` | The overpass: driving on an upper level, and drawing it |
| `js/cabins.js`, `js/roadside.js` | Cabins, and trees, hedges, rails and signs along the roads |
| `js/towns.js`, `js/townart.js` | Village layout, and drawing it |
| `js/places.js`, `js/placeart.js` | The airfield and drift park: where everything stands, and drawing it |
| `js/pack.js` | Keeps the scenery small in memory |
| `js/physics.js`, `js/setups.js` | Tyres, suspension, drivetrain, setups |
| `js/modeldata.js`, `js/models.js` | The modelled cars and their interiors, exported from Blender, and their loader |
| `js/interior.js` | Brings the interiors to life: dials, screens, warning lamps, steering wheel, levers, pedals, the driver's arms |
| `js/shapes.js`, `js/body.js`, `js/cars.js` | Design sheets for the other cars, body surfaces, assembly and damage |
| `js/liveries.js`, `js/specs.js` | Paint schemes, car data |
| `js/gfx.js`, `js/fx.js` | Rendering, dust, sound mixing |
| `js/enginedsp.js` | Engine sound: every cylinder, pipe, turbo and pop. `FEEL` sets the balance of the layers, `CARS` the engines |
| `js/engineaudio.js` | Feeds the engine sound from the physics |
| `js/tyredsp.js`, `js/tyreaudio.js` | Tyre squeal on tarmac, in layers, one voice per wheel, and its link to the physics |
| `js/ground.js` | Surface sounds |
| `js/race.js`, `js/net.js`, `js/invite.js` | Races and AI, multiplayer, race invites |
| `js/waypoint.js` | A place picked on the map, and guiding you there |
| `js/leash.js` | Leaving the road in a race: the warning, the countdown, and the way back |
| `js/radio.js`, `js/songs.js` | The radio and its playlist |
| `js/p2p.js` | Lobbies over direct browser connections, with PeerJS |
| `js/traffic.js`, `js/civcars.js` | Highway traffic, civilian car designs |
| `js/view.js` | Turns the page to landscape on phones |
| `js/roam.js` | Rally cars wandering the lanes |
| `js/secret.js` | The eight barn finds: shapes, paint and special parts |
| `js/tutorial.js`, `js/hostlines.js` | The opening for a new driver: drone shots, lessons, first race, car meet. The words the radio says are in `hostlines.js` |
| `js/replay.js`, `js/fpv.js` | Replays and their cameras, and the planned FPV drone flight |

## Tools and tests

Run `npm install` first. The lobby, race and car-sheet scripts also need Chrome; set `CHROME` to its path if it isn't at `/usr/bin/google-chrome`.

| Command | What it does |
|---|---|
| `npm run test:handling` | Braking, cornering and slide tests for the physics |
| `npm run test:races` | AI drivers on random stages |
| `npm run test:lobby` | Four separate browsers hosting, browsing, joining and racing over real connections |
| `npm run test:radio` | Radio buttons, tips and song changes |
| `npm run test:rooms` | Connection stress test: crashes, hand-overs and split rooms |
| `node tests/lobby.mjs` | The same lobbies on a stand-in for Claude's rooms |
| `node tests/traffic.mjs`, `node tests/roam.mjs`, `node tests/avoid.mjs` | Highway traffic, roaming cars, and how well they avoid you |
| `node tests/places.mjs`, `node tests/trees.mjs` | Every town and venue can be reached and raced; things that break and mend |
| `node tests/city.mjs`, `node tests/deck.mjs` | Races through the city, no dead ends, things on the pavement; driving over, under, up and down the overpass |
| `node tests/tutorial.mjs`, `node tests/calls.mjs` | The whole opening; the co-driver calls every corner once and early |
| `node tests/waypoint.mjs` | Setting, following and reaching a waypoint |
| `node tests/phone.mjs` | Touch controls and phone layout |
| `npm run audit` | Checks grades, corner radii and junctions, and draws a map |
| `npm run plan-roads` | Re-plans the whole road network. Takes an hour or more; `RESUME=1` picks up from the last saved stage |
| `node tests/cars.mjs` | Every car in the garage, on the road and in a crash |
| `node tests/cabins.mjs` | Every interior: the wheel, the dials, the view |
| `node tests/crashcab.mjs` | The hardest crashes never reach the driver |
| `node tools/car-look.mjs out 0 kestrel` | Photographs cars inside the game |
| `python3 tools/pack-cars.py cars interiors` | Packs exported cars and interiors into `js/modeldata.js` |
| `node tools/car-sheet.mjs kestrel,merle 0 f,3f,s cars.png` | Renders cars from set angles |

See [THIRD_PARTY.md](THIRD_PARTY.md) for the libraries and other work used.
