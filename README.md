# LLD Lab

Learn low-level design by running it. Ten classic interview problems, each built as a machine you can operate in the browser:

Parking Lot · Vending Machine · ATM · Elevator System · Library System · BookMyShow · Splitwise · Tic Tac Toe · Notification System · Rate Limiter

Every problem page has:

- **A live simulation** of the real thing, with a call trace that names the class and method behind every action
- **Requirements**: what the system must do and what must always hold true
- **A class diagram** you can click, which lights up while the simulation runs
- **The design patterns** in play, and the specific pain each one removes
- **A step-by-step build**: each step has an animation synced to the matching lines of C++ and Python
- **Interview follow-ups** and the full source

## Run it locally

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project layout

```
index.html            page shell: header, problem menu, footer
css/app.css           design system and all page styles
js/app.js             router, pages, call trace, UML and state-machine renderers, step animation engine
js/code.js            generated: the C++ and Python sources split into steps (do not edit by hand)
js/problems/*.js      one file per problem: text, classes, patterns, steps, Q&A and its simulation
js/viz/*.js           one file per problem: the step-by-step animations
src/code/*.cpp|.py    the complete programs, with `// @step key` / `# @step key` markers
build.py              bundles src/code into js/code.js; --verify compiles and runs every program
```

## Editing the code

The programs in `src/code/` are the source of truth. After changing one:

```bash
python3 build.py --verify   # rebuilds js/code.js, compiles each .cpp with
                            # g++ -std=c++17 -Wall -Wextra -pthread, runs each .py
```

A step in the site is everything between one `@step` marker and the next.

## Deploy

It is a static site, so any static host works.

**GitHub Pages:** in the repository, open *Settings → Pages*, choose *Deploy from a branch*, select `main` and `/ (root)`, and save. The site appears at `https://<user>.github.io/<repo>/`.

**Netlify, Vercel or Cloudflare Pages:** import the repository with no build command and the repository root as the publish directory.

Progress ("Mark as learned") and the chosen language are stored in the visitor's browser with `localStorage`. Nothing is sent anywhere.
