# Infini-Rally: demo

An open-world, cel-shaded rally game that runs in the browser. This is the free demo. The full game is coming to itch.io.

## In the demo

- The tutorial: drone shots, lessons and a first race
- Free roam over the whole map: 9 km square, about 340 km of roads, a city, fourteen villages, an airfield and a drift park
- Races against AI drivers, time attack, a speedway race, and a stage editor for making your own
- Three cars, with liveries and setups
- Cockpit view with working dials, rewind, replays, day, night and rain
- Seventeen songs on the radio

The full game adds a voiced career in three chapters, multiplayer for up to six, and every other car, barn finds included.

## Play it locally

In the game's folder, start any small web server, for example:

```
python3 -m http.server 8080
```

Then open http://localhost:8080. Opening `index.html` straight from disk won't work, because browsers block modules there.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Throttle, brake and reverse | W S | RT LT |
| Steer | A D | Left stick |
| Handbrake | Space | A |
| Rewind | R | LB |
| Camera | C | Y |
| Look back or around | V | Right stick |
| Map and stage editor | M | View |
| Set or remove a waypoint, on the map | N | RB |
| Garage and setup | G | |
| Back to the road | T | B |
| Gear down, gear up (manual) | Q E | X RB |
| Time of day, rain | L K | |
| Radio on or off, next song, back | P ] [ | D-pad up, right, left |
| Pause | Esc | Menu |

Touch controls appear on phones and tablets.

See [THIRD_PARTY.md](THIRD_PARTY.md) for the libraries and other work used.
