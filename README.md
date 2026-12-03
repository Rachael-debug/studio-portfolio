# Rachael Akinfoyewa · Studio portfolio

A portfolio site set inside a 3D designer's studio. Built with Next.js, React Three Fiber and Three.js.
Click the monitor (work, with each project's live site running on the screen), the photos on the string lights (a project each), the cork pinboard (about), the sticky-note board (process) or the calendar (contact), and the camera flies over.

## Run it

You need Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Deep links work: `/#work`, `/#about`, `/#process`, `/#contact`.

## Make it yours

Almost everything you'd change is in **`lib/content.ts`**:

- `OWNER`: name, role, email, the lines on the poster
- `PROJECTS`: title, meta line, description, tags, live link, screenshot and fallback colour for each project. The monitor and the polaroids redraw from these. **The descriptions are drafts; rewrite them in your own words.**
- `POLAROIDS`: which projects hang on the string lights
- `embed`: set `embed: false` on a project whose site refuses to be shown inside another page; the monitor then shows its screenshot
- `ABOUT`: the pinboard reads `skills` (logo stickers: brand marks come from Simple Icons via `lib/stack.ts`; Adobe asked icon libraries to drop its logos, so Photoshop and Illustrator are written out), `note` (sticky note), `photoCaption` and `palette` (colour chips); your photo is `OWNER.photo`
- `ABOUT`, `PROCESS`, `NOTES` (sticky notes), `CALENDAR` (month and the circled / crossed-out days)
- `VIEWS`: camera stops. `p` is where the camera stands, `t` is what it looks at, `s` nudges it sideways on wide screens so the object clears the text panel

The panel text is in `components/Portfolio.tsx`; colours and layout are in `app/globals.css`.

## Project screenshots

Right now `image` points at the screenshots on builtbyiyanu.vercel.app. That works, but those filenames
change every time that site is rebuilt, and the PNGs are large (about 0.7 MB each). Before launch:

1. Copy the screenshots from your old portfolio's `src/assets/` into `public/projects/`.
2. Shrink them to about 1200 px wide WebP (Squoosh.app does it in the browser).
3. Point each `image` at the local file, e.g. `image: '/projects/lafiamoms.webp'`.

If an image can't load, the monitor and polaroid fall back to a coloured card with the project name.

## Opening, atmosphere and "play the day"

- **Opening sequence** (`Portfolio.tsx` + `CameraRig.tsx`): a loader with real progress, then the lights
  flicker on while your name types out on the monitor, and the camera glides back to the studio before the
  interface slides in. Visitors can skip it; it's skipped for deep links (`/#work`) and for people who
  prefer reduced motion. Timings: `INTRO_HOLD` / `INTRO_GLIDE` in `CameraRig.tsx`.
- **Atmosphere** (`components/scene/Ambience.tsx`): a soft shaft of sunlight through the blinds with dust
  drifting in it, steam off the mug, swaying plants, flickering string-light bulbs, and a post-processing
  pass (bloom, vignette, fine grain). On phones the bloom pass is skipped and there's less dust.
- **Play the day**: click the wall clock (or the button by the time slider) and the studio runs through
  24 hours in about nine seconds, then returns to the visitor's own time.

## Looking around the studio

The **Studio** view stands the camera in the middle of the room facing the desk, then hands over to
drag-to-look controls (`CameraRig.tsx`): drag (or swipe) to turn and look anywhere, and click anything
to visit it. Once the visitor has turned, a reset button appears in the header to glide back to the
starting view. Choosing another section flies the camera there from wherever they were facing.
The cursor is an open hand where you can drag, a closed hand while dragging, and a pointing hand over
anything clickable.
The whole room is built and baked for this: the back wall (door, bookshelf, sideboard with a record
player, prints), the reading corner (sofa, arc floor lamp, side table, kilim rug, gallery), the ceiling
with beams and a pendant, and a sky outside the window that follows the time of day. In Blender these
are the `back` group (`build_back()` in `blender/build_studio.py`), baked to `baked_back`.

## Sound

Everything you hear is synthesised in the browser with the Web Audio API (`lib/sound.ts`), so there are
no audio files to host or license: soft room tone, birds by day and crickets at night (following the
lighting), the lights buzzing on in the intro, keyboard taps as the name types, a whoosh on each camera
move, clicks and hover blips, pops as the pinboard fills, and clock ticks plus a chime for "Play the day".

Browsers only allow sound after a click, so the loading screen ends with **Enter with sound** /
**Enter quietly**, and the speaker button in the header turns it on or off. The choice is remembered
in that browser. Volumes and pitches are plain numbers in `lib/sound.ts`.

## Time of day

The room is baked in four lighting moods: morning, afternoon, sunset and night
(`PRESETS` in `blender/build_studio.py`, textures in `public/models/light/`). The site cross-fades
between the two that match the visitor's local time (`lib/lighting.ts` sets which mood holds at
which hour), and the paper, photos, bulbs and plants follow along. The slider at the bottom right
lets anyone scrub through the day; "Live" goes back to their own time. The control stays compact
(just the time and a play button) and opens when hovered or tapped.

To change a mood, edit its entry in `PRESETS`, then re-bake (all four, or one with `--preset night`).

## Live sites on the monitor

In the Work view the monitor plays a browser-style loading animation while the current project's
site loads in an iframe laid over it
(`LiveSite` in `Overlays.tsx`), scaled to the screen every frame, so visitors can scroll and click it.
The current project's site starts loading in the background as soon as the studio is ready, so it's
already there when someone opens Work. Outside Work it's hidden and the monitor shows a calm
"screensaver" for the project. All nine sites allowed
embedding when this was built; if one later adds `X-Frame-Options` or a `frame-ancestors` policy,
set `embed: false` for it.

## The studio atmosphere

In the Blender room (default), the window, blinds, lamp, rug, chair and plants are built in
`blender/build_studio.py`, and their light is baked. The code-built fallback room has the same
pieces in `components/scene/Atmosphere.tsx` and `Plants.tsx`, lit live.
Colours: the UI accent is your brand yellow (`--accent` in `globals.css`); headings use Tektur, like your current site.

## How it's put together

```
app/
  layout.tsx           fonts, page title
  page.tsx             renders <Portfolio />
  globals.css
components/
  Portfolio.tsx        header, nav, text panel, tooltip; loads the 3D scene in the browser only
  scene/
    Studio.tsx         the <Canvas>; switches between the Blender room and the code-built room
    Room.tsx           walls, desk, monitor, laptop, poster, shelves, calendar, board, lights
    Plants.tsx         ivy leaves and grass, as instanced meshes (thousands of leaves, 2 draw calls)
    CameraRig.tsx      camera moves between VIEWS, with a small arc and mouse parallax
    helpers.tsx        <Box>, <Cyl>, useCanvasTexture(), <Hotspot> (hover label + click to fly)
    StudioContext.tsx  shares the current view / project with the scene
    Atmosphere.tsx     window-blind light, string lights + polaroids, desk lamp, rug, chair, desk clutter
    StudioModel.tsx    loads the baked Blender room (public/models/studio.glb)
    Overlays.tsx       your content drawn on top of the Blender room
lib/
  content.ts           your content
  draw.ts              2D canvas drawings used as textures (screen, polaroids, poster, calendar, notes, rug, floor)
```

Objects are built from simple boxes and cylinders so the whole thing works with no 3D files.
Text on the poster, monitor, calendar and notes is drawn on a 2D canvas and used as a texture,
so it updates from `content.ts`.

## The Blender model

The room is built and lit in Blender by **`blender/build_studio.py`**, which exports
`public/models/studio.glb`. Lighting (window sun through the blinds, desk lamp, string lights,
soft bounce light) is baked into the textures, so the browser shows it with no lighting
work at all; it stays fast on phones.

```bash
# needs Blender 4.2+ (or: pip install bpy)
blender -b -P blender/build_studio.py -- --preview            # quick render to blender/out/preview.png
blender -b -P blender/build_studio.py -- --bake --save        # bake + export the .glb (+ studio.blend to open)
blender -b -P blender/build_studio.py -- --bake --samples 256 --res 4096   # higher quality, slower
```

- Change furniture, colours or lights in the script, re-run `--bake`, commit the new `.glb`.
- `--save` writes `blender/out/studio.blend` so you can open the scene in Blender and look around.
- Your content (monitor, laptop screen, poster print, calendar, sticky notes, photos, sketchbook page)
  is **not** in the model. It's drawn on top by `components/scene/Overlays.tsx` from `lib/content.ts`,
  so editing content never needs Blender.
- `USE_BAKED_MODEL` in `components/scene/Studio.tsx` switches between the Blender room and the
  code-built room. If the model ever fails to load, the code-built room appears automatically.
- The room uses the same coordinates as the site (metres; left wall z = 0, right wall x = 1.6,
  desk top y = 0.75), so the camera stops in `VIEWS` line up with both.

blender/
  build_studio.py      builds, bakes and exports the room
public/models/
  studio.glb           the exported room

## Deploy

On vercel.com: **Add New → Project → import this repo → Deploy**. No settings needed;
Vercel detects Next.js. Every push to `main` redeploys.
