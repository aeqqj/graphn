export function formatDistance(distance: number) {
  if (distance === Infinity) return '∞'
  if (distance === -Infinity) return '−∞'
  return String(distance)
}
