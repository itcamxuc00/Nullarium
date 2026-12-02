# Nullarium

Interactive 3D science simulations behind the **Nullarium** YouTube channel (`https://nullarium.dev`).

## Structure

- `/` (`index.html`) — Channel landing page & episode directory.
- `/ep01/` (`ep01/index.html`) — Episode 01: *The Tragedy of the Commons* interactive 3D simulation (`commons-sim.js` + Three.js).

## Local Preview

Because ES modules require HTTP, serve this folder with any static server (for example `npx serve .` or `python -m http.server 5179`) and open `http://localhost:5179/`.
