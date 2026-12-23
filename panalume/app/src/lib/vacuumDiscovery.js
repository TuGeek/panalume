// Prefer registered siblings even if the user renamed them. Without a registry,
// use the conventional entity suffixes supported by older dashboards.
export function detectVacuum(entity, states, siblings, platform) {
  const prefix = entity.slice(7);
  const related = siblings.filter(id => states.has(id));
  const rest = platform === 'roomba_rest980' || states.get(entity)?.attributes?.pmap0_id != null;
  function find(domain, suffixes, fallback) {
    const candidates = related.filter(id => id.startsWith(domain + '.'));
    for (const suffix of suffixes) {
      const exact = domain + '.' + prefix + '_' + suffix;
      if (states.has(exact) && (!siblings.length || candidates.includes(exact))) return exact;
    }
    for (const suffix of suffixes) {
      const matches = candidates.filter(id => id.endsWith('_' + suffix) || id === domain + '.' + suffix);
      if (matches.length === 1) return matches[0];
    }
    if (fallback) {
      const matches = candidates.filter(id => fallback(states.get(id).attributes));
      if (matches.length === 1) return matches[0];
    }
    return '';
  }
  const images = (siblings.length ? related : [...states.keys()]).filter(id =>
    (id.startsWith('image.') || (rest && id.startsWith('camera.'))) &&
    (siblings.length || id.split('.')[1].startsWith(prefix + '_')));
  const picture = find('camera', ['map']) || find('image', ['map']) ||
    (images.length === 1 || platform === 'roborock' || !siblings.length ? images[0] : '');
  return {
    battery: find('sensor', ['battery', 'battery_level'], a => a.device_class === 'battery'),
    area: find('sensor', ['cleaned_area', 'cleaning_area', 'last_clean_area', 'total_cleaned_area'],
      a => a.device_class === 'area' && !a.state_class?.startsWith('total')),
    time: find('sensor', ['cleaning_time', 'cleaning_duration', 'last_clean_duration', 'job_elapsed_time'],
      a => a.device_class === 'duration' && !a.state_class?.startsWith('total')),
    error: find('sensor', ['error', 'vacuum_error', 'error_message']),
    map: find('select', ['selected_map', 'map', 'current_map']),
    map_image: picture || '',
    clean_mode: find('select', ['cleaning_mode', 'clean_mode']),
  };
}

// Remember only automatic assignments so subsequent refreshes respect manual edits.
export function mergeVacuum(props, entity, detected) {
  const result = { entity, vacuum_auto: {} };
  for (const [key, value] of Object.entries(detected)) {
    if (props[key] && props[key] !== props.vacuum_auto?.[key]) continue;
    result[key] = value;
    if (value) result.vacuum_auto[key] = value;
  }
  return result;
}
