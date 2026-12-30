function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * GPS accuracy rule (server makes the final decision):
 *  pass      -> distance + accuracy <= radius   (certainly inside)
 *  uncertain -> distance <= radius < distance + accuracy (retry / exception)
 *  fail      -> distance - accuracy > radius    (certainly outside)
 */
function geofenceDecision({ distance, accuracy = 0, radius = 500 }) {
  const acc = Math.max(0, Number(accuracy) || 0);
  if (distance + acc <= radius) return 'pass';
  if (distance - acc > radius) return 'fail';
  return 'uncertain';
}

module.exports = { haversineMeters, geofenceDecision };
