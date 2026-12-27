<script>
  import { tr } from '../lib/messages.js';
  import { badgePoint, regionAt } from '../lib/roomGeometry.js';
  let { src, regions, rooms, activeGroups, chosen, pick, locked, ready = $bindable(false) } = $props();
  let width = $state(0), height = $state(0);
  function locate(event) {
    const box = event.currentTarget.getBoundingClientRect();
    const hit = regionAt(regions, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    if (!locked && hit) pick(hit.id);
  }
  function outline(points) {
    return 'polygon(' + points.map(([x, y]) => x * 100 + '% ' + y * 100 + '%').join(', ') + ')';
  }
  $effect(() => () => { ready = false; });
</script>

<!-- Measure the contained image itself so that the letterbox margins are never selectable. -->
<div class="stage" data-stop>
  <img {src} alt={tr("Vacuum map")} draggable="false" bind:clientWidth={width} bind:clientHeight={height}
    onload={() => ready = true} onerror={() => ready = false} />
  {#if ready && width && height}
    <div class="overlay" role="group" aria-label={tr("Rooms on map")} style:width="{width}px" style:height="{height}px">
      {#each regions as region}
        {@const n = chosen.indexOf(region.id)}
        {@const name = rooms.find(r => r.id === region.id).name}
        {@const group = activeGroups.get(region.id)}
        {@const label = group ? group.name + ' · ' + name : name}
        <button type="button" style:clip-path={outline(region.points)} disabled={locked}
          aria-label={n < 0 ? label : tr("{name}, number {n}", { name: label, n: n + 1 })}
          aria-pressed={n >= 0} title={label} onclick={() => pick(region.id)}></button>
      {/each}
      {#each regions as region}
        {@const n = chosen.indexOf(region.id)}
        {#if n >= 0}
          {@const [x, y] = badgePoint(region.points)}
          <b style:left="{100*x}%" style:top="{100*y}%">{n + 1}</b>
        {/if}
      {/each}
    </div>
    <button class="surface" type="button" aria-hidden="true" tabindex="-1" disabled={locked}
      style:width="{width}px" style:height="{height}px" onclick={locate}></button>
  {/if}
</div>

<style>
  .stage { position: absolute; inset: 0; display: flex; justify-content: center; align-items: center; }
  img { max-width: 100%; max-height: 100%; min-width: 0; }
  .overlay { position: absolute; pointer-events: none; }
  .surface { inset: auto; }
  button {
    position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0;
    appearance: none; outline: none; background: transparent; touch-action: manipulation;
    -webkit-tap-highlight-color: transparent; user-select: none;
  }
  button[aria-pressed=true] { background: rgb(0 190 137 / 32%); }
  button:disabled { cursor: default; }
  .overlay button:focus-visible { background: rgb(255 186 55 / 45%); }
  b { position: absolute; transform: translate(-50%, -50%); pointer-events: none; border-radius: 50%; min-width: 22px; line-height: 22px; font-size: 14px; text-align: center; background: #063e3b; color: white; box-shadow: 0 0 0 1px white; }
</style>
