# Rulebook

Read this, `AGENTS.md`, `CLAUDE.md` if there is one, and every file in `quality/lessons/` before planning a build. The quality gate checks every pull request against it.

## Before building
- Write down the goal, who it is for, what they will do, and the tasks before any code is written.
- Choose the best earlier build as the example to match or beat, and look at it properly first.
- If something only Nicolai can answer is unclear, ask him before building.

## Quality
- Half as many builds at real quality is better than many builds at 7 out of 10.
- It must look made for this one customer or purpose, never like a generic AI template.
- Use real photos, products and facts. If something is missing, say so instead of inventing it.
- The first screen must make clear what this is and what to do next, on a phone, within a few seconds.
- It should feel calm and expensive, with real depth, good light and gentle movement, and a still version for reduced motion.
- Use plain British English, with no emoji and no internal words shown to customers.
- It must load quickly on an ordinary phone and never block the main action while heavy visuals load.

## Honesty and safety
- Never invent reviews, results, prices, qualifications or medical claims.
- Never use a paid service, publish, send a message or delete anything without Nicolai's clear yes.
- Never put private data, contact lists or passwords in the repo.

## Finishing
- Open every main screen on a phone and a computer, and fix what looks wrong before asking for review.
- A fresh chat that did not build it must review it strictly and name its weakest parts.
- A lowest score under 8.5 means improve it or hold it for Nicolai to choose. Only Nicolai may add the label `nicolai-said-yes`.
- Never merge while the quality gate is red, and never weaken the gate to make a build pass.
- Add one lesson in `quality/lessons/` so the next build starts better.

## Play Brand rules
- Products need real depth, with the real packaging unchanged. No flat cards with thin edges.
- Fill the scene with believable things and light the products so they are the clearest part of the screen.
- Keep the calm, dark, premium showroom feeling, with gentle movement.
- Keep every client's name, colours, products and prices in its own settings file, so a new client needs no rebuilding.
- Food, beauty and trade terms keep their safety labels. Never claim nut-free, and never make a health promise.
