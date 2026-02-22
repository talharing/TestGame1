# Phaser 3 Starter (Movable Square)

Basic 2D web game setup using Phaser 3 with a green background and a movable player square controlled by the arrow keys.

## Files

- `index.html` — HTML entry point that loads Phaser from the jsDelivr CDN and your `main.js`.
- `main.js` — Phaser game configuration and scene (green background + square player with arrow-key movement).
- `package.json` — Optional Node.js helpers and a declared Phaser dependency (not required if you only use the CDN).

## Running the game

You have two easy options:

### 1. Open directly in the browser

1. Open the folder in your file explorer: `TestGame1`.
2. Double-click `index.html` to open it in your browser.

> Note: Some browsers restrict file-based JS; if you see issues, use option 2.

### 2. Run a simple local server (recommended)

If you have Node.js installed:

1. Open a terminal in this folder.
2. Run:

   ```bash
   npm install
   npm run start
   ```

3. Open `http://localhost:8080` in your browser.

You should see a green screen with a white square in the center that you can move using the arrow keys.

