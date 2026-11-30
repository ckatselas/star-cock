# Star Cock

A retro EGA-style lander minigame in React, inspired by the arcade games of the 1980s.
Original pixel art and chiptune sound. It's built for iPhone touch controls and also works with a keyboard.

Flap to slow the rooster's fall, steer him onto the trampoline, and touch down softly.
If you come in too fast, miss the trampoline, or hit space junk, you lose a life.
Later levels add solar wind, drifting satellites and rocks, a moving trampoline that gets smaller, and less feed.

## Controls
| Action | iPhone | Keyboard |
|---|---|---|
| Flap (hold to keep flapping) | **FLAP** button or tap the screen | Space / ↑ / W |
| Steer | ◀ ▶ buttons | ← → / A D |

The **V** meter on the right shows your descent speed. Green means you're slow enough to land safely.
Each flap uses one **FEED**.

## Develop
```bash
npm install
npm run dev
```

## Deploy to GitHub Pages
1. Create a repo, for example `star-cock`, and push this folder to its `main` branch.
2. On GitHub, go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds and publishes the game on every push.
   The game will be at `https://<user>.github.io/star-cock/`.

`base: './'` in `vite.config.js` means the build works under any repo name without changes.

**iPhone tip:** in Safari, tap Share → **Add to Home Screen** to play full-screen like an app.
Sound plays even with the silent switch on in iOS 17 and later. On older iOS versions, turn the ringer on.
