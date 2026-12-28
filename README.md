# Nullarium · Open 3D Science Lab

Interactive 3D simulations behind the **Nullarium** YouTube channel (`https://nullarium.dev`).

## Structure

- `/` (`index.html`) — Multi-discipline 3D science portal (Biology & Evolution, Game Theory & Society, Physics & Mechanics, Chemistry & Reactions).
- `catalog.js` — Central catalog of live and upcoming simulations across disciplines. Add any new Physics, Chemistry, or Biology simulation by adding a single entry to `EXPERIMENTS`.
- `/ep01/` (`ep01/index.html`) — Episode 01: *The Tragedy of the Commons* (`commons-sim.js`).
- `/ep02/` (`ep02/index.html`) — Episode 02: *Altruistic Punishment & Free-Riders* (`punishment-sim.js`).
- `/ep03/` (`ep03/index.html`) — Episode 03: *Reputation, Gossip & The Witch-Hunt Trap* (`reputation-sim.js`).
- `/ep04/` — [The Fair Coin Experiment](https://nullarium.dev/ep04/) and [video](https://youtu.be/1WLI8bfVn1M). Uses `yardsale-sim.js`, the film's deterministic model. The opening is round 20 of seed 42. Three.js r170 is served locally under its MIT license.

## Local Preview

Because ES modules require HTTP, serve `D:\YoutubeIdea\web` with any static server (e.g. `npx serve .` or `python -m http.server 5181`) and open `http://localhost:5181/`.
