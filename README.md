# Cutaway coupe

An interactive 3D cutaway of a 1950s-style coupe with its whole drive train running, set on a moving-belt road outside a neon garage at dusk.

**[Open it in your browser](https://brooklss.github.io/cutaway-coupe/)**

![The cutaway coupe outside the garage](preview.jpg)

## What you can do

- Drag to orbit, pinch or scroll to zoom.
- Follow the power through 12 stops, from the fuel tank to the wheels and exhaust, or play the tour.
- Change gear, press the throttle, hold the clutch, and slow time down.
- Switch between dusk and night, repaint the car, and turn each lighting effect on or off.

Keyboard: left and right arrows change stop, `0` to `4` pick a gear.

## How it works

Everything is generated in code when the page loads. There are no model or texture files.

| File | What it does |
| --- | --- |
| `js/main.js` | Start-up, simulation, camera and controls |
| `js/drive.js` | Engine, clutch, gearbox, prop shaft, differential, wheels |
| `js/body.js` | Bodywork and the display cutaway |
| `js/world.js` | Garage, trees, wet road, planar mirror, lights |
| `js/kit.js` | Modelling tools: lathes, gears, bevels, clipped panels |
| `js/forge.js` | Textures drawn on the GPU |
| `js/mats.js` | Materials and glowing fluids |
| `js/post.js` | Ambient occlusion, god rays, bloom, colour grade |
| `js/probes.js` | Global illumination, adapted from three.js |
| `js/stages.js` | Text, labels and camera for each stop |

## Run it locally

Browsers don't load modules from a double-clicked file, so serve the folder:

```
python3 -m http.server
```

Then open <http://localhost:8000>. It needs WebGL 2 and an internet connection, because three.js loads from a CDN.

## Credits

Built with [three.js](https://threejs.org) (MIT). `js/probes.js` is a modified three.js file; its licence is in `THIRD-PARTY-three.js-LICENSE.txt`.
