<script>
  import { tr } from '../lib/messages.js';
  import { t, ent } from '../lib/tpl.js';
  import { conn } from '../lib/ha.svelte.js';
  import { mappedRooms, mapSource, robotTargets, isRest980 } from '../lib/vacuum.js';
  import { manualRooms } from '../lib/vacuumScript.js';
  import VacuumMap from './VacuumMap.svelte';
  import { rectangle, validPolygon } from '../lib/roomGeometry.js';

  let { obj, onupdate } = $props();
  const src = $derived(mapSource(obj));
  const regions = $derived(Array.isArray(obj.map_regions) ? obj.map_regions.filter(r => r?.id && validPolygon(r.points)) : []);
  const script = $derived(obj.room_action?.script);
  const robot = $derived(obj.interactive_map ? ent(obj.entity) : null);
  const rest980 = $derived(!script && isRest980(robot) && !(robot.attributes.supported_features & 16384));
  const targets = $derived(script ? manualRooms(obj.room_action) : rest980 ? robotTargets(robot) : []);
  let mapped = $state([]);
  const rooms = $derived(script || rest980 ? targets : mapped);
  let id = $state(''), tool = $state('Rectangle');
  let points = $state([]), cursor = $state([.5, .5]), loaded = $state(false);
  const shape = $derived(tool === 'Rectangle' && points.length === 2 ? rectangle(points) : points);
  $effect(() => {
    const entity = t(obj.entity);
    if (!obj.interactive_map || !entity || !conn.connected || script || rest980) return;
    let live = true;
    mappedRooms(entity).then(list => {
      if (!live) return;
      mapped = list;
    }, () => { if (live) mapped = []; });
    return () => { live = false; };
  });

  $effect(() => {
    if (!rooms.some(room => room.id === id)) id = rooms[0]?.id || '';
  });

  let testing = $state(false), preview = $state([]);
  const layer = $derived(!!rooms.find(r => r.id === id)?.zone);
  const testRegions = $derived(regions.filter(r => rooms.some(room => room.id === r.id && !!room.zone === layer)));
  function testPick(key) {
    preview = preview.includes(key) ? preview.filter(v => v !== key) : [...preview, key];
  }

  const clamp = n => Math.round(Math.max(0, Math.min(1, n)) * 10000) / 10000;
  function place(ev) {
    if (ev.detail) {
      const box = ev.currentTarget.getBoundingClientRect();
      cursor = [clamp((ev.clientX - box.left) / box.width), clamp((ev.clientY - box.top) / box.height)];
    }
    if (tool === 'Rectangle' && points.length === 2) points = [];
    points = [...points, cursor];
  }
  function move(ev) {
    const delta = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }[ev.key];
    if (!delta) return;
    ev.preventDefault();
    ev.stopPropagation();
    cursor = cursor.map((n, i) => clamp(n + delta[i] * (ev.shiftKey ? .1 : .01)));
  }
  function save() {
    const replacement = { id, points: shape };
    onupdate(regions.some(r => r.id === id)
      ? regions.map(r => r.id === id ? { ...r, ...replacement } : r)
      : [...regions, replacement]);
    points = [];
  }
</script>

{#if !obj.interactive_map}
  {tr("Enable map selection to draw rooms.")}
{:else}
  {#if !src}
    {tr("Choose a map image or enter a custom URL.")}
  {:else if !rooms.length}
    {#if script}
      {tr("Add the room names and IDs accepted by your script above.")}
    {:else if rest980}
      {tr("Waiting for room and zone selectors on the vacuum device. Check that they are enabled in Home Assistant.")}
    {:else}
      {tr("Match rooms to areas in Home Assistant’s vacuum settings or select the physical REST980 vacuum.")}
    {/if}
  {:else}
    <div class="row">
      <select id="map_regions" aria-label={script ? tr("Script room or zone") : rest980 ? tr("Robot room or zone") : tr("Mapped area")} bind:value={id} onchange={() => points = []}>
        {#if targets.length}
          {#each [false, true] as zone}
            <optgroup label={zone ? tr("Zones") : tr("Rooms")}>
              {#each targets.filter(r => !!r.zone === zone) as room}<option value={room.id}>{room.name}{script ? ` (${room.id})` : ''}</option>{/each}
            </optgroup>
          {/each}
        {:else}
          {#each rooms as room}<option value={room.id}>{room.name} ({room.id})</option>{/each}
        {/if}
      </select>
      <select aria-label={tr("Shape")} bind:value={tool} onchange={() => points = []}>
        <option value="Rectangle">{tr("Rectangle")}</option><option value="Polygon">{tr("Polygon")}</option>
      </select>
    </div>
    {#if regions.length}
      <div class="row">
        <button type="button" aria-pressed={testing} onclick={() => { testing = !testing; preview = []; }}>
          {testing ? tr("Back to drawing") : tr("Test map")}
        </button>
        <span>{tr("{n} active", { n: testRegions.length })} · {layer ? tr("Zones") : tr("Rooms")}</span>
      </div>
    {/if}
    {#if testing && regions.length}
      <div class="preview">
        <VacuumMap {src} regions={testRegions} {rooms} activeGroups={new Map()} chosen={preview} pick={testPick} locked={false} />
      </div>
      <p aria-live="polite">{preview.map(key => rooms.find(r => r.id === key)?.name).filter(Boolean).join(' → ') || tr("Tap a saved region to test it. No cleaning commands are sent.")}</p>
    {:else}
    <p>{tool === 'Rectangle' ? tr("Tap two opposite corners.") : tr("Tap at least three corners in order.")} {tr("Move with the arrows and press Space to place a point. Hold Shift for larger steps.")}</p>
    <button class="canvas" type="button" disabled={!loaded} onclick={place} onkeydown={move}
      aria-label={tr("Place point at {x}%, {y}%", { x: Math.round(cursor[0]*100), y: Math.round(cursor[1]*100) })}>
      <img {src} alt={tr("Map preview")} draggable="false" onload={() => loaded = true} onerror={() => loaded = false} />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        {#each regions as r}
          <polygon class:active={r.id === id} points={r.points.join(' ')} vector-effect="non-scaling-stroke" />
        {/each}
        <polygon class="draft" points={shape.join(' ')} vector-effect="non-scaling-stroke" />
      </svg>
      {#each points as [x,y]}<i style:left="{100*x}%" style:top="{100*y}%"></i>{/each}
      <i class="cursor" style:left="{100*cursor[0]}%" style:top="{100*cursor[1]}%"></i>
    </button>
    {#if !loaded}<p>{tr("Waiting for map. Check the image source if it does not appear.")}</p>{/if}
    <div class="row">
      <button type="button" disabled={!points.length} onclick={() => points = points.slice(0,-1)}>{tr("Undo point")}</button>
      <button type="button" disabled={!loaded || !id || !validPolygon(shape)} onclick={save}>{regions.some(r => r.id === id) ? tr("Replace region") : tr("Save region")}</button>
    </div>
    {/if}
  {/if}
  {#if regions.length && !script && !rest980}
    <p>{tr("Optional: give rooms the same group name to select them together in Groups mode.")}</p>
  {/if}
  {#each regions as region (region.id)}
    <div class="row">
      <span>{rooms.find(r => r.id === region.id)?.name || region.id}</span>
      {#if rooms.length && !rooms.some(r => r.id === region.id)}
        <select aria-label={tr("Reassign {id}", { id: region.id })} value="" onchange={ev => {
          const next = ev.currentTarget.value;
          if (next) onupdate(regions.map(r => r.id === region.id ? { ...r, id: next } : r));
        }}>
          <option value="">{tr("Reassign region…")}</option>
          {#each rooms.filter(r => !regions.some(saved => saved.id === r.id)) as target}
            <option value={target.id}>{target.zone ? tr("Zone") : tr("Room")} · {target.name}</option>
          {/each}
        </select>
      {:else if !script && !rest980}
      <input type="text" placeholder={tr("Group name")} aria-label={tr("Group for {id}", { id: region.id })} value={region.group || ''}
        onchange={ev => {
          const group = ev.currentTarget.value.trim();
          onupdate(regions.map(r => r.id === region.id ? { ...r, group } : r));
        }} />
      {/if}
      <button type="button" aria-label={tr("Remove {id}", { id: region.id })} onclick={() => onupdate(regions.filter(r => r.id !== region.id))}>{tr("Remove")}</button>
    </div>
  {/each}
{/if}

<style>
  .row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .row > * { min-height: 40px; max-width: 100%; }
  .row input { width: 40%; }
  .row span { flex: 1; overflow-wrap: anywhere; min-height: auto; }
  .row button { padding: 6px 12px; color: inherit; background: rgba(128,128,128,.18); border: 0; border-radius: 8px; }
  .row button:disabled { opacity: .5; cursor: default; }
  .row select:focus-visible { outline: 2px solid #409ad8; }
  .preview { position: relative; height: 240px; }
  .canvas { background: rgba(128,128,128,.1); display: block; position: relative; width: 100%; height: auto; padding: 0; border: 0; cursor: crosshair; touch-action: manipulation; }
  img { display: block; width: 100%; }
  svg, img, i { pointer-events: none; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  polygon { fill: #4fb4ff44; stroke: #409ad8; stroke-width: 2; }
  .active { stroke: #00e9aa; fill: #00be8980; }
  .draft { stroke: orange; fill: #ffb54766; }
  i { position: absolute; transform: translate(-50%, -50%); width: 8px; height: 8px; background: orange; border-radius: 50%; box-shadow: 0 0 0 1px black; }
  .cursor { display: none; background: transparent; border: 2px solid white; width: 16px; height: 16px; }
  .canvas:focus-visible .cursor { display: block; }
</style>
