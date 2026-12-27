<script>
  import { tr } from '../lib/messages.js';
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

<EntityPicker domain="script" placeholder={tr("Use automatic room cleaning")} bind:value={() => action.script || '', script => update({ script })} />
{#if action.script}
  <p>{tr("Clean sends the selected IDs to this script. Start, pause and dock still control the vacuum. Clear the script to restore automatic room cleaning.")}</p>
  <label>{tr("Script variable")}
    <input placeholder="rooms" value={action.variable || ''} onchange={ev => update({ variable: ev.currentTarget.value.trim() })} />
  </label>
  <label><input type="checkbox" checked={!!action.numbers} onchange={ev => update({ numbers: ev.currentTarget.checked })} /> {tr("Send numeric IDs")}</label>
  {#each rooms as room (room.id)}
    <div class="row">
      <span>{room.zone ? tr("Zone") : tr("Room")} · {room.name} ({room.id})</span>
      <button type="button" aria-label={tr("Remove room {id}", { id: room.id })} onclick={() => update({ rooms: rooms.filter(r => r.id !== room.id) })}>{tr("Remove")}</button>
    </div>
  {/each}
  <div class="row">
    <input placeholder={tr("Room name")} aria-label={tr("Room name")} bind:value={name} />
    <input placeholder={tr("Room ID")} aria-label={tr("Room ID")} bind:value={id} />
  </div>
  {#if duplicate}<p role="alert">{tr("This ID is already in use.")}</p>
  {:else if id && invalid}<p role="alert">{tr("Enter a whole number without leading zeros.")}</p>{/if}
  <div class="row">
    <label><input type="checkbox" bind:checked={zone} /> {tr("Saved zone")}</label>
    <button type="button" disabled={!name.trim() || !id.trim() || duplicate || invalid} onclick={add}>{tr("Add room or zone")}</button>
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
