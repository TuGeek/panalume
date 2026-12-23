<script>
  import { badgePoint } from '../lib/roomGeometry.js';
  let { src, regions, rooms, chosen, pick, locked, ready = $bindable(false) } = $props();
  let width = $state(0), height = $state(0);
  function toggle(ev, id) {
    if (ev.type === 'keydown' && !['Enter', ' '].includes(ev.key)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!locked && !ev.repeat) pick(id);
  }
  $effect(() => () => { ready = false; });
</script>

<!-- Measure the contained image itself so that the letterbox margins are never selectable. -->
<div class="stage" data-stop>
  <img {src} alt="Vacuum map" draggable="false" bind:clientWidth={width} bind:clientHeight={height}
    onload={() => ready = true} onerror={() => ready = false} />
  {#if ready && width && height}
    <div class="overlay" style:width="{width}px" style:height="{height}px">
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="Rooms on map">
        {#each regions as region}
          {@const n = chosen.indexOf(region.id)}
          {@const name = rooms.find(r => r.id === region.id).name}
          <polygon points={region.points.join(' ')} role="button" tabindex={locked ? -1 : 0}
            aria-label={name + (n < 0 ? '' : ', number ' + (n + 1))}
            aria-pressed={n >= 0} aria-disabled={locked} vector-effect="non-scaling-stroke"
            onclick={ev => toggle(ev, region.id)} onkeydown={ev => toggle(ev, region.id)}>
            <title>{name}</title>
          </polygon>
        {/each}
      </svg>
      {#each regions as region}
        {@const n = chosen.indexOf(region.id)}
        {#if n >= 0}
          {@const [x, y] = badgePoint(region.points)}
          <b style:left="{100*x}%" style:top="{100*y}%">{n + 1}</b>
        {/if}
      {/each}
    </div>
  {/if}
</div>

<style>
  .stage { position: absolute; inset: 0; display: flex; justify-content: center; align-items: center; }
  img { max-width: 100%; max-height: 100%; min-width: 0; }
  .overlay { position: absolute; }
  svg { display: block; width: 100%; height: 100%; overflow: visible; }
  polygon { cursor: pointer; touch-action: manipulation; fill: #4fb4ff24; stroke: #409ad8; stroke-width: 1.5; }
  polygon[aria-pressed=true] { fill: #00be8980; stroke: #00e9aa; stroke-width: 2.5; }
  polygon[aria-disabled=true] { cursor: default; opacity: .5; }
  polygon:focus-visible { stroke: #ffba37; stroke-width: 4; outline: none; }
  b { position: absolute; transform: translate(-50%, -50%); pointer-events: none; border-radius: 50%; min-width: 22px; line-height: 22px; font-size: 14px; text-align: center; background: #063e3b; color: white; box-shadow: 0 0 0 1px white; }
</style>
