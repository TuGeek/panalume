<script>
  import { t } from '../lib/tpl.js';
  import { conn } from '../lib/ha.svelte.js';
  import { mappedRooms, mapSource } from '../lib/vacuum.js';
  import { rectangle, validPolygon } from '../lib/roomGeometry.js';

  let { obj, onupdate } = $props();
  const src = $derived(mapSource(obj));
  const regions = $derived(Array.isArray(obj.map_regions) ? obj.map_regions.filter(r => r?.id && validPolygon(r.points)) : []);
  let rooms = $state([]), id = $state(''), tool = $state('Rectangle');
  let points = $state([]), cursor = $state([.5, .5]), loaded = $state(false);
  const shape = $derived(tool === 'Rectangle' && points.length === 2 ? rectangle(points) : points);
  $effect(() => {
    const entity = t(obj.entity);
    if (!obj.interactive_map || !entity || !conn.connected) return;
    let live = true;
    mappedRooms(entity).then(list => {
      if (!live) return;
      rooms = list;
      id = list[0]?.id || '';
    }, () => { if (live) rooms = []; });
    return () => { live = false; };
  });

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
  Enable map selection to draw rooms.
{:else}
  {#if !src}
    Choose a map image or enter a custom URL.
  {:else if !rooms.length}
    Match rooms to areas in Home Assistant’s vacuum settings to draw regions.
  {:else}
    <div class="row">
      <select id="map_regions" aria-label="Mapped area" bind:value={id} onchange={() => points = []}>
        {#each rooms as room}<option value={room.id}>{room.name} ({room.id})</option>{/each}
      </select>
      <select aria-label="Shape" bind:value={tool} onchange={() => points = []}>
        <option>Rectangle</option><option>Polygon</option>
      </select>
    </div>
    <p>Tap {tool === 'Rectangle' ? 'two opposite corners' : 'at least three corners in order'}. Or move with arrows (Shift for larger steps) and press Space to place a point.</p>
    <button class="canvas" type="button" disabled={!loaded} onclick={place} onkeydown={move}
      aria-label="Place point at {Math.round(cursor[0]*100)}%, {Math.round(cursor[1]*100)}%">
      <img {src} alt="Map preview" draggable="false" onload={() => loaded = true} onerror={() => loaded = false} />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
        {#each regions as r}
          <polygon class:active={r.id === id} points={r.points.join(' ')} vector-effect="non-scaling-stroke" />
        {/each}
        <polygon class="draft" points={shape.join(' ')} vector-effect="non-scaling-stroke" />
      </svg>
      {#each points as [x,y]}<i style:left="{100*x}%" style:top="{100*y}%"></i>{/each}
      <i class="cursor" style:left="{100*cursor[0]}%" style:top="{100*cursor[1]}%"></i>
    </button>
    {#if !loaded}<p>Waiting for map. Check the image source if it does not appear.</p>{/if}
    <div class="row">
      <button type="button" disabled={!points.length} onclick={() => points = points.slice(0,-1)}>Undo point</button>
      <button type="button" disabled={!loaded || !id || !validPolygon(shape)} onclick={save}>{regions.some(r => r.id === id) ? 'Replace' : 'Save'} region</button>
    </div>
  {/if}
  {#if regions.length}
    <p>Optional: give rooms the same group name to select them together in Areas mode.</p>
  {/if}
  {#each regions as region (region.id)}
    <div class="row">
      <span>{rooms.find(r => r.id === region.id)?.name || region.id}</span>
      <input type="text" placeholder="Group name" aria-label="Group for {region.id}" value={region.group || ''}
        onchange={ev => {
          const group = ev.currentTarget.value.trim();
          onupdate(regions.map(r => r.id === region.id ? { ...r, group } : r));
        }} />
      <button type="button" aria-label="Remove {region.id}" onclick={() => onupdate(regions.filter(r => r.id !== region.id))}>Remove</button>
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
  .canvas { background: rgba(128,128,128,.1); display: block; position: relative; width: 100%; height: auto; padding: 0; border: 0; cursor: crosshair; touch-action: manipulation; }
  img { display: block; width: 100%; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  polygon { fill: #4fb4ff44; stroke: #409ad8; stroke-width: 2; }
  .active { stroke: #00e9aa; fill: #00be8980; }
  .draft { stroke: orange; fill: #ffb54766; }
  i { position: absolute; transform: translate(-50%, -50%); width: 8px; height: 8px; background: orange; border-radius: 50%; box-shadow: 0 0 0 1px black; }
  .cursor { display: none; background: transparent; border: 2px solid white; width: 16px; height: 16px; }
  .canvas:focus-visible .cursor { display: block; }
</style>
