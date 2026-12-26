# Orbazelet

A dark, anime-style 3D walk through an original walled city that giants look into. It runs in the browser and everything in it (houses, people, giant, sounds) is made in code with three.js.

![The giant finds the walker in Candle Street](previews/street/candle-attack.png)

## Play

**[Play in the browser](https://abishhshh-hub.github.io/orbazelet/)**, with no download and no account.

To play offline, download `orbazelet-street.html` and open it with a double click.

- **Task:** collect a bowstring, an iron bolt and fire from three streets, load the great crossbow at the Gate Street crossing, and fire while the giant leans over the wall.
- **When the giant attacks:** run to a turquoise marker and stay out of the light.
- **Keys:** arrows walk, Shift runs, the mouse looks around, C crouches, E uses.
- **Buttons:** crouch, rain, sound and danger can be switched on the screen. Touch works on phones.

`orbazelet-street-hebrew.html` is an earlier build in Hebrew.

## Source

- `street/street.js` and `street/index.html`: the game
- `serve.mjs`: local server. Run `npm install`, then `node serve.mjs`, and open `http://localhost:4977/street/index.html`
- `pack.mjs`: builds the single file. Run `node pack.mjs <folder that holds node_modules/esbuild>`
- `world.js` and `index.html`: the first look study, not part of the game
