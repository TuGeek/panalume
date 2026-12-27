<script>
  import '../src/app.css';
  import Field from '../src/components/Field.svelte';
  import { app } from '../src/lib/config.svelte.js';
  import CardFrame from '../src/components/CardFrame.svelte';
  import { meta } from '../src/cards/Vacuum.svelte';
  import Editor from '../src/components/VacuumMapEditor.svelte';
  const props = $state({ entity: 'vacuum.demo', map_url: '../vacuum-demo.svg', interactive_map: true });
  app.device = 'tablet';
  app.canEdit = false;
  app.config = { theme: { cardScale: 100 } };
  const card = { type: 'vacuum', id: 'demo', props, tap: { action: 'service', service: 'vacuum.start' } };
  let w = $state(300), h = $state(420);
  window.settings = () => $state.snapshot(props);
  window.update = changes => Object.assign(props, changes);
  window.regions = () => $state.snapshot(props.map_regions);
</script>
<div style="position:relative; width: 96vw; height: 72vh; --pad: 10px" bind:clientWidth={w} bind:clientHeight={h}>
  <CardFrame {card} {w} {h} />
</div>
<Editor obj={props} onupdate={value => props.map_regions = value} />

{#each meta.fields.filter(f => f.detectVacuum || f.key === 'room_action') as f}
  <section class={f.key}><Field obj={props} {f} /></section>
{/each}
