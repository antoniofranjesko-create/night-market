# Night Market

A trading and cooking game for 3 to 8 players. Everyone plays on a phone; a TV, laptop or tablet can show the market.

- Play: open the site on a phone. Big screen: open `/tv`.
- Run it: `npm install`, then `npm start` (port 3000).
- Every number is in `game/config.js`. Foods are in `game/foods.js`.
- After changing a number: `npm test` checks the rules, `npm run sim` plays hundreds of games between computer players.
- Render: `render.yaml` is ready. `/version` shows the live build. The host chooses one of three ways to play: trade in turns then serve in turns, trade all together then serve in turns, or trade and serve on your own turn. Tables are kept in memory, so a restart clears them.

[Put this game online with Render](https://render.com/deploy?repo=https://github.com/antoniofranjesko-create/night-market)
