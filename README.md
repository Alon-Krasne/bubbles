# בועות! (Bubbles!)

[Bubbles!](https://bubbles-by5.pages.dev/) is a cooperative bubble-catching game and a collection of English and Hebrew learning activities for children.

![Original Bubbles mockup](design/draft-v1.png)

In Bubbles!, both players share one score. Player 1 moves with A and D. Player 2 uses the left and right arrow keys.

## Run locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Run `npm run check` for the local checks and production build. Run `npm run bundle` to inline the main HTML assets.

## Production references

- [Forest storybook](docs/STORYBOOK.md)
- [Forest media review](docs/FOREST_PRODUCTION_PLAN.md)
- [Sprite prompts](design/sprite-prompts.json)
- [Vocabulary sources](design/vocabulary-sources.json)
- [Save database migrations](docs/GAME_SAVES.md)
