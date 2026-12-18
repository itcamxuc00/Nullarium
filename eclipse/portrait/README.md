# Nullarium — Planet portrait

Serve the web directory over HTTP and open `/eclipse/` for the main simulator or `/eclipse/portrait/` for the visual comparison. Both pages load the same materials from this folder. Keep the folder alongside the simulator when deploying. The comparison uses a shared camera and light direction without the simulator's bloom pass.

## Material inputs

* `sun.webp` — [Full Map of the Sun's Surface](https://science.nasa.gov/svs/full-map-of-the-suns-surface-3/), NASA STEREO and SDO, 304 Å. A 2012 Carrington mosaic converted to a 2048 × 1024 grayscale WebP. The colors, rotation and prominence loops are illustrative. The simulator loads the solar map alongside Earth and Moon at startup and shares one Sun across all orbital views. Sky uses a separate eclipse corona. Use `/eclipse/#sun` to open the close-up.

* `day.webp` — [Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/), NASA Earth Observatory, Reto Stöckli. August 2004 with topography, resized from 5400 to 4096 pixels wide.
* `night.jpg` — [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), NASA Earth Observatory, VIIRS, grayscale, 3600 × 1800. The shader gives the lights a warm tint.
* `cloud.jpg` — [Blue Marble 2002 cloud composite](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/), Reto Stöckli and Robert Simmon, NASA Earth Observatory. The cloud drift is illustrative.
* `moon.webp` and `height.webp` — [CGI Moon Kit](https://science.nasa.gov/svs/cgi-moon-kit/), NASA Goddard Scientific Visualization Studio, Ernie Wright, LRO LROC (Arizona State University) and LOLA (NASA GSFC). Color and unsigned elevation TIFFs converted to 4096 × 2048 WebP. Height is used for shading only.

## Three.js integration

`surfaces.js` uses the simulator's Three.js r170 import map. Await `makeEarth()` and add its `surface` to the existing tilt group. The new atmosphere is already attached. Each frame, set `uniforms.sun.value.copy(uSE).normalize()` using the Earth-to-Sun world direction. Set `uniforms.drift.value` in UV turns using simulation time. Await `makeMoon()` for a mesh whose local +Z faces Earth. Keep the existing dark Sky material and eclipse visibility rules. The demo's camera, rotation and lighting controls are for visual inspection only.
