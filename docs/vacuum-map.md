# Choose vacuum rooms on a map

On the **Robot vacuum** card, tap rooms in the order you want to send them to Home Assistant. The numbered highlights and room buttons show the same selection. Tap again to remove a room and renumber the rest. Use **Clean** to send the selection. With no rooms selected, the usual Start or Resume action applies.

## Set up the card

1. For standard Home Assistant room selection, match the vacuum's rooms to areas and check that it supports `vacuum.clean_area`. For REST980, see below. Any integration exposing that feature and the vacuum area mapping can use the overlay. Existing segment-only integrations can still use their room buttons.
2. In Panalume, edit **Robot vacuum**. Keep **Map**, **Rooms** and **Start / pause / dock** visible. The map appears at a card size of at least 240 × 280. Allow extra height for multiple control rows.
3. Choose a camera or image entity under **Map image**, or enter a **Custom map URL** such as `/local/gallery.png`. A custom URL takes precedence. Clear it to return to the entity. Transparent PNG and SVG files work. For a demo, enter `vacuum-demo.svg` without a leading slash.
4. Enable **Select rooms on the map**. Under **Room regions**, choose an area by name and ID. For **Rectangle**, tap opposite corners. For **Polygon**, tap the boundary corners in order, without crossing edges. Use **Undo point** to correct a corner, then **Save region**. Select the same area again to redraw and replace its region.
5. Repeat for the other areas. Optionally enable **Hide room buttons on interactive maps** once you've drawn all the rooms you want to select. Areas without a region are accessible only through buttons. Buttons return if the map cannot load. On narrow cards the buttons wrap and long lists scroll vertically.

![Fictional exhibition spaces for trying the editor](../panalume/app/public/vacuum-demo.svg)

The demo is a fictional gallery, studio and lobby. Try a rectangle over the gallery and a six-corner polygon over the studio. Use your own mapped area IDs. Selecting demo rooms still targets the configured vacuum if you press **Clean**.

## Saved rooms and zones on REST980

Choose the physical REST980 vacuum and enable **Select rooms on the map**. The editor discovers enabled selectors on that device using Home Assistant's template API. It reads `room_data.name` and `room_json.type` from each selector. Rooms use `rid` and saved clean zones use `zid`. A virtual vacuum with HA area mappings continues to use the standard HA path. Other integrations need to expose equivalent data and a supported cleaning action to use saved zones.

Pick an entry under **Rooms** or **Zones** and draw its outline on your image. The robot supplies the names and cleaning targets. The outlines on a custom picture must be drawn manually. When switching from HA area IDs, use **Reassign region** beside each unmatched outline to reuse the shape.

Switch between **Rooms** and **Zones** on the card to select overlapping targets independently. Switching preserves selections, including those on the other layer. Review the combined list before starting. The numbers show selection order. The robot determines the actual route.

Only **Clean** changes the REST980 selectors. It clears other enabled targets with **Don't Clean**, sets selected targets to **One Pass**, checks the resulting states and calls `vacuum.start`. The selectors remain set after the call. If preparation fails, check them in Home Assistant before starting another job. This mode requires a robot exposing `pmap0_id` and the REST980 pass options. The card does not convert arbitrary drawings into robot coordinates.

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
