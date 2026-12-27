import { tr } from './messages.js';

// REST980 exposes rooms and saved clean zones as selects on the vacuum's device.
// Scope discovery to that device even if entity names change. Never request map geometry.
export const TARGETS = `{% set ns = namespace(items=[]) %}
{% for id in device_entities(device_id(robot)) if id.startswith('select.') %}
  {% set region = state_attr(id, 'room_json') %}
  {% set data = state_attr(id, 'room_data') %}
  {% if region is mapping and region.type in ['rid','zid'] and data is mapping %}
    {% set ns.items = ns.items + [dict(id=id, name=data.name, zone=region.type == 'zid', state=states(id), options=state_attr(id,'options'))] %}
  {% endif %}
{% endfor %}
{{ ns.items | to_json }}`;

export function parseTargets(value) {
  try {
    const list = typeof value === 'string' ? JSON.parse(value) : value;
    if (!Array.isArray(list) || !list.every(r => /^select\.[a-z0-9_]+$/.test(r?.id)
      && typeof r.name === 'string' && typeof r.zone === 'boolean')) return [];
    return list;
  } catch {
    return [];
  }
}

// callService handles errors internally. Use send here so failed setup cannot start a job.
export async function cleanTargets(robot, ids, read, send) {
  const targets = read();
  const all = targets.map(r => r.id);
  if (!ids.length || !ids.every(id => all.includes(id)) ||
      targets.some(r => !Array.isArray(r.options) || !r.options.includes("Don't Clean") ||
        !r.options.includes('One Pass') || !r.options.includes(r.state))) {
    throw new Error(tr("Check the vacuum room and zone selectors before starting."));
  }
  const select = (entity_id, option) => send({
    type: 'call_service', domain: 'select', service: 'select_option',
    target: { entity_id }, service_data: { option },
  });
  const clear = targets.filter(r => !ids.includes(r.id) && r.state !== "Don't Clean").map(r => r.id);
  if (clear.length) await select(clear, "Don't Clean");
  await select(ids, 'One Pass');
  // Wait for HA to confirm the entire selection, including previously enabled zones.
  for (let attempt = 0; attempt < 30; attempt++) {
    const current = read();
    if (current.length === all.length && current.every(r => all.includes(r.id)
        && r.state === (ids.includes(r.id) ? 'One Pass' : "Don't Clean"))) {
      return send({ type: 'call_service', domain: 'vacuum', service: 'start',
        target: { entity_id: robot }, service_data: {} });
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(tr("Room selection was not confirmed. Check the vacuum selectors."));
}
