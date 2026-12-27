# Choose vacuum rooms on a map

On the **Robot vacuum** card, tap rooms in the order you want to send them to Home Assistant. The numbered highlights and room buttons show the same selection. Tap again to remove a room and renumber the rest. Use **Clean** to send the selection. With no rooms selected, the usual Start or Resume action applies.

## Set up the card

1. For standard Home Assistant room selection, match the vacuum's rooms to areas and check that it supports `vacuum.clean_area`. For REST980 or an existing room-cleaning script, see below. Any integration exposing that feature and the vacuum area mapping can use the overlay. Existing segment-only integrations can still use their room buttons.
2. In Panalume, edit **Robot vacuum**. Keep **Map**, **Rooms** and **Start / pause / dock** visible. The map appears at a card size of at least 240 × 280. Allow extra height for multiple control rows.
3. Choose a camera or image entity under **Map image**, or enter a **Custom map URL** such as `/local/gallery.png`. A custom URL takes precedence. Clear it to return to the entity. Transparent PNG and SVG files work. For a demo, enter `vacuum-demo.svg` without a leading slash.
4. Enable **Select rooms on the map**. Under **Room regions**, choose an area by name and ID. For **Rectangle**, tap opposite corners. For **Polygon**, tap the boundary corners in order, without crossing edges. Use **Undo point** to correct a corner, then **Save region**. Select the same area again to redraw and replace its region.
5. Repeat for the other areas. Optionally enable **Hide room buttons on interactive maps** once you've drawn all the rooms you want to select. Areas without a region are accessible only through buttons. Buttons return if the map cannot load. On narrow cards the buttons wrap and long lists scroll vertically.

![Fictional exhibition spaces for trying the editor](../panalume/app/public/vacuum-demo.svg)

The demo is a fictional gallery, studio and lobby. Try a rectangle over the gallery and a six-corner polygon over the studio. Use your own mapped area IDs. Selecting demo rooms still targets the configured vacuum if you press **Clean**.

## Testing a tap without starting a job

Save at least one region, then press **Test map** in the editor. Tap the picture to check the highlight, number and room name. This preview uses a separate selection and never calls a service. Choose an entry under **Zones** to test a saved zone inside a room. **Back to drawing** returns to the editor.

Exit dashboard edit mode before selecting on the card itself. While editing, dragging the card moves it. If the editor shows zero active regions, check the selected layer and look for **Reassign region** next to old IDs. Use it after switching to a new script or vacuum. The map picture alone does not define tap targets.

## Finding the vacuum sensors

Choose the physical vacuum in **Vacuum**. New cards prefer an available vacuum with related device entities or REST980 map data. Choosing a vacuum again or pressing **Auto-detect entities** refreshes the battery, area, time, error, map, map image and mode fields. Detection uses the device registry, integration, entity suffixes and sensor classes. A renamed battery sensor can still match by its device and battery class. Ambiguous or unrecognized sensors may need manual selection.

The editor keeps custom values and replaces previous automatic assignments. Existing dashboards have no record of which fields were automatic, so their populated fields are preserved. Clear an old binding and press **Auto-detect entities** to replace it. The selected script, room definitions and map URL are never automatically changed. Check that the script controls the intended robot when switching devices.

## Using a Home Assistant script for rooms

This works with a physical vacuum even if it lacks `CLEAN_AREA`. No template entity or virtual vacuum is needed.

1. Choose an existing script under **Room cleaning script (optional)**. Leave **Script variable** blank for `rooms` or enter the field name your script accepts. The script must accept a list.
2. Enter each display name and the ID expected by your script. Mark **Saved zone** for a target that should appear separately from rooms. Press **Add room or zone** for each entry. IDs must be unique across both lists.
3. IDs are sent as strings by default, preserving values like `"01"`. Enable **Send numeric IDs** only if all IDs are nonnegative whole numbers without leading zeros. Use the script's IDs even if the integration uses different internal identifiers.
4. Use the room buttons alone or enable **Select rooms on the map**. Draw each region or use **Reassign region** on unmatched shapes. Selecting a script overrides automatic room discovery until you clear it. Your manual list stays saved.

For example, selecting room 12 followed by zone 3 with numeric IDs enabled and pressing **Clean** sends one action equivalent to this Home Assistant YAML.

```yaml
action: script.turn_on
target:
  entity_id: script.clean_selected_rooms
data:
  variables:
    rooms: [12, 3]
```

The script handles starting the cleaning job. Panalume sends no additional start command for this selection. Home Assistant acknowledges script launch before the script finishes. Check its trace if the robot does not move. With nothing selected, Start still targets the physical vacuum. Its status, pause and dock controls are unchanged.

## Saved rooms and zones on REST980

Choose the physical REST980 vacuum and enable **Select rooms on the map**. The editor discovers enabled selectors on that device using Home Assistant's template API. It reads `room_data.name` and `room_json.type` from each selector. Rooms use `rid` and saved clean zones use `zid`. A virtual vacuum with HA area mappings continues to use the standard HA path. Other integrations need to expose equivalent data and a supported cleaning action to use saved zones.

Pick an entry under **Rooms** or **Zones** and draw its outline on your image. The robot supplies the names and cleaning targets. The outlines on a custom picture must be drawn manually. When switching from HA area IDs, use **Reassign region** beside each unmatched outline to reuse the shape.

Switch between **Rooms** and **Zones** on the card to select overlapping targets independently. Switching preserves selections, including those on the other layer. Review the combined list before starting. The numbers show selection order. The robot determines the actual route.

Only **Clean** changes the REST980 selectors. It clears other enabled targets with **Don't Clean**, sets selected targets to **One Pass**, checks the resulting states and calls `vacuum.start`. The selectors remain set after the call. If preparation fails, check them in Home Assistant before starting another job. This mode requires the REST980 integration or a robot exposing `pmap0_id`, along with the REST980 pass options. The card does not convert arbitrary drawings into robot coordinates.

## Rooms and Groups

The editor shows all outlines. The dashboard keeps unselected regions transparent. Selected rooms have a tint and an order number. Keyboard focus has its own visible highlight.

For standard HA area mappings, to select several rooms together, enter the same **Group name** beside two or more saved regions, for example "Day" for the gallery and studio. The **Rooms / Groups** selector then appears at the top of the card. Leave the names blank to keep individual selection only.

- **Rooms** toggles one room at a time.
- **Groups** toggles all rooms with the same group name when you tap a member or the group's button. Rooms without a group still work individually. The button shows how many members are selected.

Switching modes preserves the current order. Tapping a partially selected group adds the remaining rooms in the order their regions were saved. Tapping a fully selected group removes its members. Only **Clean** sends the selected Home Assistant area IDs. Groups exist on this card only. They do not create Home Assistant areas or send coordinates to the vacuum.

## Keyboard and layout

Tab to the editor image. Move the cursor with the arrow keys in 1% steps, or hold Shift for 10% steps. Press Space or Enter to place each point. On the dashboard, Tab to a room and press Space or Enter to toggle it. Selection is disabled while cleaning or returning.

Each card stores one set of regions in `map_regions`. Each entry has an HA area `id` and an array of `[x, y]` points from 0 to 1, measured from the image's top left. The overlay follows the displayed image as the card resizes or rotates. Use a stable image with the same crop and orientation. If a camera changes its framing or you switch floor plans, redraw the regions or use separate cards for each layout.

Turn off **Select rooms on the map** to keep the picture and saved regions while using buttons alone. Existing dashboards require no migration.

## Local verification

From `panalume/app`, run the following with Node 24 and Chromium installed. The browser check uses a local Vite fixture and a mocked Home Assistant WebSocket. Set `CHROMIUM` if your binary is outside `/usr/bin/chromium`.

```sh
npm ci
npm run build
node --test tests/*.test.js
npm install --no-save --package-lock=false playwright-core@1.66.1
node tests/vacuum.browser.js
```
