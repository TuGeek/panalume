<script>
  import EntityPicker from './EntityPicker.svelte';
  import { manualRooms } from '../lib/vacuumScript.js';

  let { action = {}, onupdate } = $props();
  const rooms = $derived(manualRooms(action));
  let name = $state(''), id = $state(''), zone = $state(false);
  const duplicate = $derived(rooms.some(r => r.id === id.trim()));
  const invalid = $derived(action.numbers && (!/^(0|[1-9]\d*)$/.test(id.trim()) || !Number.isSafeInteger(Number(id))));
  const update = patch => onupdate({ ...action, ...patch });
  function add() {
    update({ rooms: [...rooms, { name: name.trim(), id: id.trim(), zone }] });
    name = '';
    id = '';
  }
</script>

<EntityPicker domain="script" placeholder="Use automatic room cleaning" bind:value={() => action.script || '', script => update({ script })} />
{#if action.script}
  <p>Clean sends the selected IDs to this script. Start, pause and dock still control the vacuum. Clear the script to restore automatic room cleaning.</p>
  <label>Script variable
    <input placeholder="rooms" value={action.variable || ''} onchange={ev => update({ variable: ev.currentTarget.value.trim() })} />
  </label>
  <label><input type="checkbox" checked={!!action.numbers} onchange={ev => update({ numbers: ev.currentTarget.checked })} /> Send numeric IDs</label>
  {#each rooms as room (room.id)}
    <div class="row">
      <span>{room.zone ? 'Zone' : 'Room'} · {room.name} ({room.id})</span>
      <button type="button" aria-label="Remove room {room.id}" onclick={() => update({ rooms: rooms.filter(r => r.id !== room.id) })}>Remove</button>
    </div>
  {/each}
  <div class="row">
    <input placeholder="Room name" aria-label="Room name" bind:value={name} />
    <input placeholder="Room ID" aria-label="Room ID" bind:value={id} />
  </div>
  {#if duplicate}<p role="alert">This ID is already in use.</p>
  {:else if id && invalid}<p role="alert">Enter a whole number without leading zeros.</p>{/if}
  <div class="row">
    <label><input type="checkbox" bind:checked={zone} /> Saved zone</label>
    <button type="button" disabled={!name.trim() || !id.trim() || duplicate || invalid} onclick={add}>Add room or zone</button>
  </div>
{/if}

<style>
  p { margin: 4px 0; font-size: .9em; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .row input { min-width: 0; }
  span { overflow-wrap: anywhere; }
  button { border: 0; padding: 8px 12px; min-height: 40px; border-radius: 8px; color: inherit; background: rgba(128,128,128,.18); }
  button:disabled { opacity: .5; }
</style>
