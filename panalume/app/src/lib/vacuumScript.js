import { tr } from './messages.js';

export function manualRooms(action) {
  if (!Array.isArray(action?.rooms)) return [];
  const seen = new Set();
  return action.rooms.filter(room => {
    if (typeof room?.id !== 'string' || !room.id.trim() || seen.has(room.id) ||
        typeof room.name !== 'string' || !room.name.trim()) return false;
    seen.add(room.id);
    return true;
  });
}

export function scriptRequest(action, chosen) {
  const field = action.variable?.trim() || 'rooms';
  if (!/^script\.[a-z0-9_]+$/.test(action.script) || !/^[a-zA-Z][a-zA-Z0-9_]*$/.test(field))
    throw new Error(tr("Check the cleaning script and variable name."));
  const rooms = manualRooms(action);
  if (!chosen.length || !chosen.every(id => rooms.some(r => r.id === id)))
    throw new Error(tr("Check the selected room IDs."));
  if (action.numbers && chosen.some(id => !/^(0|[1-9]\d*)$/.test(id) || !Number.isSafeInteger(Number(id))))
    throw new Error(tr("Use whole number room IDs or turn off numeric IDs."));
  return {
    type: 'call_service', domain: 'script', service: 'turn_on',
    target: { entity_id: action.script },
    service_data: { variables: { [field]: action.numbers ? chosen.map(Number) : [...chosen] } },
  };
}
