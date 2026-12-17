# Hewitt Heat

An open-world driving game set in real downtown Everett, WA. It runs in the browser with no build step.

## Run it locally

```bash
npx serve .            # or: python3 -m http.server 8000
```

## What is real

- Streets, alleys and their names: City of Everett street centerlines
- 6,399 building footprints: City of Everett building footprints
- Terrain: City of Everett 2 ft contours
- Water, piers, parks, bus stops, landmarks, historic register: City of Everett GIS layers
- Building heights: measured from shadows in the city's 2022 aerial photo where possible, estimated from the use code otherwise

The aerial imagery itself is not in this repository.

## Google Photorealistic 3D Tiles (optional)

Open MAP, paste a Google Map Tiles API key and press "Use Google 3D". The key stays in your browser's local storage.
Restrict the key to this site's referrer and to the Map Tiles API. Append `?gz=<units>` to the URL to adjust the vertical offset (10 units = 1 m, default 220).

## Credits

- Map data: City of Everett GIS (gismaps.everettwa.gov)
- three.js (MIT), 3DTilesRendererJS by NASA-AMMOS (Apache-2.0), Draco decoder (Apache-2.0)
- Soldier and Michelle characters: three.js example models (Mixamo characters, under Adobe's Mixamo terms)
- Ready Player Me avatar: three.js example model (Ready Player Me terms)
- CesiumMan: Khronos glTF sample asset (CC BY 4.0, Cesium)
- Vehicles and facade textures: the Sketchfab CC BY 4.0 models credited in the Breachpoint README
- Ground textures and sky: CC0 from ambientCG and Poly Haven

## Story

The story is a nine-chapter screenplay (data/story.json) with voiced dialogue scenes, radio chatter during missions, a prologue and an epilogue. It is fiction. Every character, company and radio broadcast in it is invented and none of them depicts a real person. The city issues the story plays with are real topics in Everett: library hours, the $144 million downtown stadium and its borrowing, historic buildings left to decay, license plate cameras, the benches removed from Rucker Avenue in late 2026, and the "no sit, no lie" buffer zones.

Each line in story.json can carry three optional fields that shape the delivery:

- `d`: the acted version of the line for the voice model (direction tags such as `[deadpan]` and `[pause]`)
- `p`: seconds of silence held on the speaker before the line starts (the beat before a punchline)
- `g`: seconds of silence after the line (0.1 for a quick comeback, 0.8 or more to let a line land)

Silence at the start and end of each clip is trimmed when it plays, loudness is evened out between clips, and phone and radio lines go through a small band-pass filter.

## Street detail

`streetDetail()` in js/game.js dresses every street from the road network when the city loads, so nothing is hand-placed:

- Paint: double yellow lines and lane dashes on the arterials, a dashed centre line and parking lines on collector streets, ladder crosswalks at signals and on bigger streets, and stop bars. Quiet residential streets stay unpainted, as they are in real life.
- Signs: stop signs on the minor approaches of unsignalled junctions (all-way where the streets are equal), and a green name sign on one corner of every junction, lettered from the street names.
- About 5,600 street trees along the sidewalks, 3,300 yard trees on open lawns, and shrubs along house walls. All are tinted slightly differently and drawn only near the player.
- Wooden utility poles with sagging wires on the local streets.
- Manholes in the lanes and storm drains at the curbs.
- On the busier streets: parking meters, newspaper boxes, bins, bike racks, planters and benches.

`tools/ground_textures.py` makes the tileable asphalt (aggregate, a patch, sealed cracks), sidewalk concrete with 1.6 m slab joints, and its bump map.

## I-420 (Interstate 5)

Interstate 5 runs along the east side of the map as I-420, an elevated freeway. `tools/freeway.py` traces it from the GIS road mask and the county I-5 line and adds it to `data/world.json` as one chain of class-1 edges, so traffic drives it and the HUD names it. It also marks those map tiles as road and renames the freeway on the county map.

In the game (`initFreeway`, `buildFreeway` in js/game.js) the deck sits about 8.5 m above the highest ground under it, smoothed, and slopes down to street level within 1 km of each map edge, which is where you get on and off. The deck has Jersey barriers on both edges and in the median, piers every 30 m, three lanes each way with paint, and WSDOT-style signs: overhead guide signs over each direction's own lanes (NORTH Bellinghamster, SOUTH Emerald City), NORTH/SOUTH route markers with the wide three-digit Interstate 420 shield on the right-hand barrier, and distance signs (Merryville 4, Mount Verdant 31, Raincouver BC 112; Emerald City 26). Traffic keeps right: southbound on the west roadway, northbound on the east.

Anything that gets onto the deck at a ramp end, or AI traffic driving the freeway, stays on it (`deckY`), and the barriers keep it there. Streets, cars and people underneath stay on the ground.

## Fictional names

The map is real downtown Everett, but the game calls the city Smokestack City and respells every named street (Hewitt Ave is Hewett Ave, Colby is Kolby, Rucker is Rukker, and so on; numbered streets keep their numbers). Places named after the city use the short form, as real ones do: Smokestack Station, Smokestack Public Library, the Port of Smokestack, the Smokestack Ledger. The spellings were chosen to sound the same, so the recorded dialogue still matches.

`tools/rename_city.py` holds the whole list and applies it to the map data, the screenplay, the page and the game code. Run it again after anything that rebuilds `data/world.json` from the GIS layers. Data credits keep the real name, because that is where the map data comes from.

## Sketchfab models (CC BY 4.0)

Each model was simplified and had its textures reduced for the web.

- "Illinois '90 Police cruiser - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/illinois-90-police-cruiser-low-poly-model-dc81625478a744649b210c7f248b0b6a
- "Illinois '90 Taxi #1 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/illinois-90-taxi-1-low-poly-model-72d91f4bce814818b3cd1f2de60f8ef2
- "Shvan '92 Ambulance - Low Poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/shvan-92-ambulance-low-poly-model-2856dd3c61f940909dced9a5c0379484
- "LCT 3000 '95 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/lct-3000-95-low-poly-model-663a0953c038434a918cb85725c88ffa
- "Phoenix 455 '71 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/phoenix-455-71-low-poly-model-955edc733c6d44fabc0ad7c246a15896
- "Fairheaven LT '80 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/fairheaven-lt-80-low-poly-model-e2678da920cc4be68dbc193727919ffb
- "Kiri '86 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/kiri-86-low-poly-model-5c17c582ef9549798f694b660feea42a
- "Fairheaven SW '84 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/fairheaven-sw-84-low-poly-model-aa0becb6e854422596cac6b21bf79787
- "Riverside '88 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/riverside-88-low-poly-model-8509a7f82665442592627940b7a1cfab
- "Illinois '90 - Low poly model" by Daniel Zhabotinsky (CC Attribution), https://sketchfab.com/3d-models/illinois-90-low-poly-model-d604871eee5b4181bb298163b0b675b7
- "Low-Poly G17" by TastyTony (CC Attribution), https://sketchfab.com/3d-models/low-poly-g17-60efc54ac59e47d18bdff94b2f5144ff
- "Low-Poly HK MP5" by TastyTony (CC Attribution), https://sketchfab.com/3d-models/low-poly-hk-mp5-80980f757c2c463ebc73460a31611652
- "Low-Poly Remington 870" by TastyTony (CC Attribution), https://sketchfab.com/3d-models/low-poly-remington-870-8766498ce778479aa03c3b6078937510
- "Low-Poly AK-47 Type 2" by TastyTony (CC Attribution), https://sketchfab.com/3d-models/low-poly-ak-47-type-2-a7260926fb0a40f8bba5f651b03d23f1

## Audio

Voice lines and sound effects were generated with ElevenLabs: voices designed for this game from text descriptions, plus one stock library voice for the radio news.

## Beyond downtown

With Google 3D Tiles on, ground height comes from the Google mesh, so ramps, bridge decks and underpasses are driveable and the world continues past the edge of the downtown map. The MAP screen has a travel menu for Snohomish County towns. County boundary, highways and place names: U.S. Census Bureau TIGER/Line (public domain).

## Built city model

Downtown no longer depends on Google 3D Tiles or aerial photos. Google tiles are off unless the player presses "Use Google 3D" in the MAP screen.

- `data/city.glb`: all 6,399 City of Everett footprints as one textured model (walls snapped to whole window bays and floors, storefront ground floors, parapets, rooftop units, hip roofs on houses, the port dome, the county parking garage).
- `tex/b/`: 21 materials (brick, glass, concrete, panel, siding, storefronts, roofs). Each one is modelled as geometry and rendered in Blender Cycles. None is a photograph.
- Materials and colours per building follow reference notes taken from flyover video of downtown. No imagery from Google or Apple is used in any asset.
- If `data/city.glb` fails to load, the game falls back to its generated buildings.

Rebuild:

```bash
pip install bpy pillow
python3 tools/textures.py tex/b                 # render the material set in Blender
python3 tools/citygen.py . data/city.glb quant  # build the game model
python3 tools/citygen.py . /tmp/stage/data/city_full.glb   # full-precision copy for Blender (textures in /tmp/stage/tex/b)
python3 tools/render_city.py /tmp/stage/data/city_full.glb . renders   # Blender stills
```

## Street props and people

The box placeholders for street lamps, signals, bus stops and trees are replaced with instanced models, and hydrants, picnic tables and trash barrels are added along streets and at bus stops. The placeholder figure is no longer used for pedestrians. If a model fails to load the game falls back to the old shapes.

All from Sketchfab under CC BY 4.0, modified for the game (re-based, scaled, textures reduced):

| Model | Author |
|---|---|
| Street lamp (low poly) | pinokio21 |
| Traffic Light | Pieter Ferreira |
| Bus Stop Shelter | R3indeer |
| Lowpoly Tree | dionne |
| Stylized Pine Tree Tree | Batuhan13 |
| Fire Hydrant [Low Poly] | Islide |
| Low-Poly Wooden Bench | Memorie |
| Photorealistic Trash Can (LOW POLY) | Derfmode |
| Low Poly Male, Low Poly Female (no longer shown; kept as spare models, re-dressed by `tools/people_prep.py`) | Loves_Art |

`tools/sketchfab_dl.py` and `tools/sketchfab_prep.py` rebuild them; the Sketchfab token is read from the `SKF` environment variable and is not stored in this repository.

Shadows use a 4096 map on desktop, and window glass on the building materials picks up sun glints.

## Story: act one

The story now opens with LAST CALL, replacing the two earlier opening chapters. It starts with a bar scene (Danny, Sam and Olsen) inside a new interior set, `models/set_bar.glb` (`tools/build_bar.py`), moves to Pruitt's office mid-mission (a `scene` step can now name a `set`), and ends on a phone call. The later chapters are unchanged for now.

Lines in `data/story.json` can carry `d`, an acted version of the line with delivery tags and emphasis. `tools/voices_synth.py` sends `d` to ElevenLabs' `eleven_v4` model and keeps `t` for the subtitle. Every new recording was transcribed back and compared with the script.

## Earlier opening chapters and voices

Two chapters now open the story: WELCOME BACK (the booted car and the walk to Pruitt's office) and 90 MINUTES (towing cars the moment their meters expire). Chapter data is in `data/story.json`; their lines are in `data/vo_w1.json` and `data/vo_w2.json`.

Danny, Marge, Pruitt and the lot attendant use custom ElevenLabs voices designed from written briefs (saved on the account as "HH Danny" and so on), and every existing line by those characters was re-recorded with them. The other characters still use their earlier voices. `tools/voices_design.py` and `tools/voices_synth.py` rebuild the audio; the key is read from the `ELEVEN` environment variable.

Mouths follow the voice audio (see Characters below).

## Interior sets

`models/set_office.glb` is Pruitt's office, modelled in Blender (`tools/build_office.py`). A chapter with `"set":"office"` in `data/story.json` plays its briefing inside the set: the two actors are moved into the building, the city shell is hidden for the scene, and everything is restored when it ends. If the player arrives in a car the scene plays outside as before.

`models/set_chamber.glb` is the council chamber (`tools/build_chamber.py`). A chapter can also stage its ending in a set (`"oset"`) and its MEANWHILE scene in one (`"pset"` with `"pat"` naming the landmark). Sets carry their own lights and the sun is dimmed while one is showing.

All nine story voices are now custom designs ("HH" voices on the ElevenLabs account); all 133 story lines use them.

## Characters

The player, the nine story characters, the police officer and four pedestrians are realistic textured people generated with Meshy (text to 3D, then Meshy's rigging and its walk and run clips). Files are `models/hh_<name>.b64.txt`, about 12,000 triangles and one 1024 px texture each.

`tools/people_meshy.py MESHY_OUT_DIR` packs them: it merges the walk and run clips into the rigged model, recomputes smooth normals, and builds a `mouthOpen` shape for each face by lowering the front of the head below that face's lip line (the per-face lip positions are in `MOUTH` in the script). The standing pose is the walk clip averaged over its length. The Meshy key is read from the `MESHY` environment variable when generating and is not stored in this repository.

Mouths are driven by the voice audio: each line's loudness is measured 30 times a second and sets how far the speaker's mouth opens, so it opens on words and closes in pauses and when the line ends. A line with no audio falls back to a generic talking motion.

Only the player, the officer and the four pedestrians load at start. A story character's model loads when its chapter becomes current or when the character is first on screen; a pedestrian stands in for the moment until it arrives.

## Block by block

Downtown is being matched to the owner's flyover recording one block at a time. The recording is reference only (which building stands where, storeys, colours, roofs, trees, cleared lots); nothing is copied from it. `tools/blocks.py` holds the per-building looks, keyed by footprint index, and `tools/blockmap.py` draws an indexed footprint map of any area to work from. `tools/citygen.py` applies them and also writes `data/extras.json` (street trees, site machines, lots that scattered trees keep out of), which the game reads.

Done so far:

| Blocks | What was set |
|---|---|
| Pacific Ave, north side, Grand to Rucker | Four-storey apartment row with alternating blue and white fronts, street trees |
| Pacific Ave, south side, Grand to Rucker | Fenced, graded dirt lot with two excavators |
| Rucker Ave, west side, Pacific to Wall | One footprint split into the blue-doored garage, the brick shop and the building under construction (sheathed walls, open framing); two-storey white and charcoal buildings north of it; street trees both sides |
| Rucker and Pacific, north-east corner | Tan two-storey building |
| Grand Ave, California to Hewitt | Brick market building, white and orange six-storey apartments at Hewitt, grey and teal five-storey block, long white single-storey building opposite, street trees |
| County campus | Administration tower changed to near-black glass |
| Broadway, west side, 33rd to 34th | White five-storey apartments, tan brick building and the white-roofed one behind it added (missing from the footprint data); the corner building the recording shows as a grass lot removed; cream and white buildings toward Lombard |
| Broadway, east side, 32nd to 33rd | Orange-tan and teal single-storey buildings, pale blue warehouse, brick two-storey |
| Rockefeller and Wall | Brick church with a green spire, small white buildings in the lot east of it, dark glass city offices behind |
| Hewitt Ave, Wetmore to Oakes | Street trees both sides, brick building with the pale blue metal roof at Oakes, arena roof pale blue |

`GONE` and `ADD` in `tools/blocks.py` remove or add whole buildings where the recording and the footprint data disagree; citygen then also rewrites the collision map (`data/map.png`, original kept as `data/map_base.png`) so the game's walls match what is drawn.

The excavator is a Meshy-generated model packed by `tools/prop_meshy.py`. The recording is 220 px wide, so signs and window detail cannot be read from it; storeys, colours and massing can.

## Day and night

The clock in the corner now drives the light. One game minute passes per second, so a full day takes 24 minutes; the game starts at 09:00. The sun rises in the east at 06:00, crosses the southern sky and sets in the west at 20:00, so shadows swing and lengthen through the day. After dark a dim blue moonlight takes over, the sky and haze darken, about four in ten windows light up, street lamp heads glow and the lamps nearest the player cast real light on the pavement (five on desktop, two on phones). Interiors keep their own lighting.

Add `?hour=22` (any hour, decimals allowed) to the address to start at that time.

Building walls are also shaded darker toward the ground so they sit on the street instead of floating on it (`bot` in `tools/citygen.py`).

## Rendering

- **Sky:** drawn by a shader instead of a photo: colour follows the sun, with a sun disc, sunset and sunrise tones, drifting clouds, a moon and stars.
- **Ambient occlusion:** the film pass reads scene depth and darkens corners, the foot of walls, under cars and inside foliage (desktop only; add `?aodbg` to see that layer alone).
- **Buildings:** every facade texture has a relief map (`tools/normals.py` writes `tex/b/*_n.jpg`), and each window shows a room behind the glass, worked out per pixel from the viewing angle. Rooms light up at night.
- **Ground:** asphalt, concrete and grass get relief from their own texture, and streets have wet patches that reflect the sky and lamps.

The film pass switches itself off on devices that cannot hold 25 frames a second, which also removes ambient occlusion and glow.

## Opening, checkpoints and sound

- **Opening:** a new story starts at night in the rain outside the county lockup. Danny's bike is at the kerb; a few blocks west two men under a street light flag him down (a focus shot plays when he comes into range, then the street exchange when he pulls up), and the bar scene follows. `pre` in a chapter holds the street exchange.
- **Motorcycle:** `models/v_moto.b64.txt` (Meshy-generated). The rider is posed on it bone by bone; the same method raises an arm to wave.
- **Rain:** streaks around the camera, wet ground everywhere, thunder with a lightning flash.
- **Checkpoints:** each mission step is saved in the browser (`everett_cp`). Reloading, or failing and returning to the contact, resumes at that step; steps that need a vehicle resume at the point of taking it.
- **Cutscenes:** fades only at the start, the end and location changes; shots push in slowly; a tap skips a line and a double tap skips the scene.
- **Sound and music:** `data/amb.json`, generated with ElevenLabs by `tools/audio_gen.py`: rain, city and bar ambience, engine loop, thunder, a jail door, a stinger, and three music tracks (menu, cutscene underscore, night ride).

## Streets, sidewalks and trees

`tools/citygen.py` now builds, for every street in the network: raised sidewalks with kerbs on both sides (narrowed or skipped where a building stands), ladder crosswalks and stop lines on each approach to the 23 signals, and street trees in the planting strip (close together downtown, sparser outside it). Trees are grouped into cells and only the cells near the player are drawn.

## Building browser

`buildings.html` (on the site at `/buildings.html`) lists every building in the game on a map: tap one to see its number, nearest landmark, kind, storeys, footprint size and the wall and roof it currently has, with a link to street view at its approximate real position. A form sets the wall, colours, storeys, storefront, awning and state and takes a note. Changes are kept in the browser; Export or Copy produces `overrides.json`. Put that file in `data/` and run `tools/citygen.py` to rebuild the city with those changes (`data/buildings.json` is the list the browser reads, written by the same tool).


## Light and traffic

The sun follows its real path over Everett (47.98° N) for today's date, with the game clock read as Pacific time. In December it rises around 7:55 and sets around 16:17, staying under 19° at noon, so shadows are long all day. In June it climbs to about 65° and sets after 21:00. Sunlight dims and warms with the amount of air it passes through, the exposure adapts like an eye, there's a little warm bounce light from the ground in shade, and the haze starts further out. Add `?date=2026-06-21` (any date) to the URL to see another season.

Traffic follows a weekday pattern: rush hours around 8:00 and 16:30, quieter middays, a thin trickle after midnight. Up to 64 AI vehicles at peak (30 on phones), placed by road type, so the freeway and arterials are busy and residential streets are quiet. Pedestrians follow the same curve.

## Opening: the jail release

A new story start plays before the prologue (`jailOpen` in js/game.js): Danny in an orange jumpsuit on his bunk in C-Block at 10:41 PM, Deputy Kowalski unlocks the sliding cell door, the walk down the cell block (an inmate watches from his bars), the sally port, the property window (wallet, stopped watch, forty dollars, the release form), a cut to black while he changes, and out the exit door into the light, straight into Danny's prologue voice-over and his bike at the kerb.

- The set is built in code out past the map edge: painted cinderblock with tally marks in Danny's cell, a polished concrete floor, cell bars and a sliding barred door, steel bunks and toilets, fluorescent fixtures (one flickers), signage, a wall clock, the counter with a plexiglass window, the property tray and the exit door. It's lit by its own lights: a spotlight throws the bars' shadows across Danny, and a generated interior environment handles reflections.
- Actors are posed on top of their walk and idle clips (`jPose`): sitting with elbows on knees, standing up, keys at the lock, beckoning, hands on the belt, signing, carrying the property bag, holding up the parking ticket, a clerk typing, an inmate gripping his bars, and heads that turn to look at whoever is talking. A small director (`jx`, `walkTo`, `tw`) moves them along paths with eased starts and stops and footsteps.
- The jumpsuits are recoloured copies of the character textures (`tex/danny_jumpsuit.jpg`, `tex/inmate_jumpsuit.jpg`), made by `tools/jumpsuit.py` from each model's skin weights so only the torso, arms and legs change.
- 19 new voiced lines (Danny, Deputy Kowalski, the property clerk) are in `data/vo_c0.json` as `v_jl_*`.

At the end, Danny is placed right beside his motorcycle with a YOUR BIKE marker over it, and E / ENTER picks it from about 9 m away.

## Camera look

Cutscenes get a shallow depth of field focused on whoever the camera is looking at (stronger for close shots). Outdoors, a faint lens flare follows the sun when it's in view and not blocked. Bright lights throw a soft horizontal streak. The grade is a little warmer in the highlights and cooler in the shadows, with more saturation and stronger bloom. Phones skip the flare and streaks.

## Characters, faces and the FBX viewer engine

The cast is rigged with the FBX Animation Viewer's auto-rig: its 70-bone skeleton, its motion-capture idle, walk and run, and extra gestures (look around, nod, shake head, shrug, wave, laugh, angry, sad) for cutscenes. `js/vrig.js` carries the viewer's face rig into the game: soft pads that move the brows, cheeks, lips and jaw, drawn eyes with blinks and lids, and dual-quaternion skinning. Faces blink and glance on their own, look at whoever they are talking to, part their lips with the loudness of the voice line, and take a mood from the line's direction (amused, angry, sad, tired, worried, smug, surprised). The fitted face points for each character are in `data/vrig.json`.

## Dev portal

The editors (cutscene timeline, audio repair, face points and the rig studio) are kept private and are not part of this repository. They live in a `dev/` folder on your own computer, which git ignores. The game only reads what they save: `data/cuts.json`, `data/vrig.json`, the voice packs and the models.
