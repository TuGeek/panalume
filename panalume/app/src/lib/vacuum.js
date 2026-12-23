import { send, haImage, renderTemplate } from './ha.svelte.js';
import { ent, t } from './tpl.js';
import { TARGETS, parseTargets } from './vacuumTargets.js';

let areas;
export async function mappedRooms(entity_id) {
  areas ??= send({ type: 'config/area_registry/list' }).catch((err) => { areas = null; throw err; });
  const [entry, list] = await Promise.all([send({ type: 'config/entity_registry/get', entity_id }), areas]);
  const mapping = entry?.options?.vacuum?.area_mapping || {};
  const names = new Map(list.map((a) => [a.area_id, a.name]));
  return Object.keys(mapping).filter((id) => mapping[id]?.length).map((id) => ({
    id, name: names.get(id) || id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()),
  }));
}

export function mapSource(props, tick = 0) {
  if (props.map_url) return haImage(t(props.map_url));
  const map = props.map_image && ent(props.map_image);
  if (!map || ['unavailable', 'unknown'].includes(map.state)) return '';
  const pic = haImage(map.attributes.entity_picture);
  if (map.entity_id.startsWith('image.')) return pic;
  const url = pic || `ha/api/camera_proxy/${map.entity_id}`;
  return `${url}${url.includes('?') ? '&' : '?'}t=${tick}`;
}

export function robotTargets(entity) {
  if (!entity || entity.attributes.pmap0_id == null) return [];
  return parseTargets(renderTemplate(TARGETS, { robot: entity.entity_id }));
}
