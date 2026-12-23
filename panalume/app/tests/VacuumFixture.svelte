<script>
  import '../src/app.css';
  import Vacuum from '../src/cards/Vacuum.svelte';
  import Editor from '../src/components/VacuumMapEditor.svelte';
  const props = $state({ entity: 'vacuum.demo', map_url: '../vacuum-demo.svg', interactive_map: true });
  let w = $state(300), h = $state(420);
  window.update = changes => Object.assign(props, changes);
  window.regions = () => $state.snapshot(props.map_regions);
</script>
<div style="width: 96vw; height: 72vh" bind:clientWidth={w} bind:clientHeight={h}>
  <Vacuum {props} {w} {h} />
</div>
<Editor obj={props} onupdate={value => props.map_regions = value} />
