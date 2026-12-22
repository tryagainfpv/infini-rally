# Infini-Rally

An open-world, cel-shaded rally game that runs in the browser. No build step and nothing to install to play.

![Driving a mountain pass](docs/pass.jpg)

## What's in it

- A 3 km square map with about 47 km of roads: dirt, tarmac, a ring highway and six switchback mountain passes
- Six villages, an abandoned speedway with a figure-8, and hidden cars in barns
- 12 original cars with 6 liveries each, crumple damage and parts that come off
- Pacejka tyre model, suspension and tyre pressure tuning, ready-made setups, Arcade and Sim handling
- A stage editor on the map, AI drivers, a spoken co-driver, ghosts, and rewind in single player
- Highway traffic in nine civilian models, and other rally cars out on the lanes, in single player
- Lobbies for up to six players, with race invites you can read, join or decline while driving
- Cockpit view with head and neck movement
- Touch controls on phones: left and right buttons, pedals and a handbrake lever, always in landscape
- Day, night and rain

| | |
|---|---|
| ![Overtaking on the highway](docs/highway.jpg) | ![Oncoming traffic after dark](docs/highway-night.jpg) |
| ![Through a fence at the edge of a village](docs/village.jpg) | ![Main street at night](docs/night.jpg) |

## Play it locally

```
npm start
```

Then open http://localhost:8080. Opening `index.html` straight from disk won't work, because browsers block modules there.

**Multiplayer** uses the live rooms that Claude artifacts provide, so lobbies only work in the version hosted on claude.ai. Everywhere else, including GitHub Pages, the game is single player.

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
| Race invite, in a lobby | J | LB |
| Join or decline a race | Enter, Backspace | A, B |
| Garage and setup | G | |
| Back to the road | T | B |
| Gear down, gear up (manual) | Q E | X RB |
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
| `js/roads.js` | Road network data, written by the planner |
| `js/towns.js`, `js/townart.js` | Village layout, and drawing it |
| `js/physics.js`, `js/setups.js` | Tyres, suspension, drivetrain, setups |
| `js/shapes.js`, `js/body.js`, `js/cars.js` | Car design sheets, body surfaces, assembly and damage |
| `js/liveries.js`, `js/specs.js` | Paint schemes, car data |
| `js/gfx.js`, `js/fx.js` | Rendering, dust, sound mixing |
| `js/engine.js`, `js/ground.js` | Engine and surface sounds |
| `js/race.js`, `js/net.js`, `js/invite.js` | Races and AI, multiplayer, race invites |
| `js/traffic.js`, `js/civcars.js` | Highway traffic, civilian car designs |
| `js/view.js` | Turns the page to landscape on phones |
| `js/roam.js` | Rally cars wandering the lanes |

## Tools and tests

Run `npm install` first. The lobby, race and car-sheet scripts also need Chrome; set `CHROME` to its path if it isn't at `/usr/bin/google-chrome`.

| Command | What it does |
|---|---|
| `npm run test:handling` | Braking, cornering and slide tests for the physics |
| `npm run test:races` | AI drivers on random stages |
| `npm run test:lobby` | Three simulated players hosting, joining and racing |
| `node tests/traffic.mjs`, `node tests/roam.mjs`, `node tests/avoid.mjs` | Highway traffic, roaming cars, and how well they avoid you |
| `node tests/phone.mjs` | Touch controls and phone layout |
| `npm run audit` | Checks grades, corner radii and junctions, and draws a map |
| `npm run plan-roads` | Re-plans the whole road network. Takes about 10 minutes |
| `node tools/car-sheet.mjs kestrel,merle 0 f,3f,s cars.png` | Renders cars from set angles |

See [THIRD_PARTY.md](THIRD_PARTY.md) for the libraries and other work used.
