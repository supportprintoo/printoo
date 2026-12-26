export const orderTransitions = {
  new: new Set(['accepted', 'cancelled']),
  accepted: new Set(['printing', 'cancelled']),
  printing: new Set(['ready', 'cancelled']),
  ready: new Set(['completed', 'printing']),
  completed: new Set(),
  cancelled: new Set()
};

export function canTransition(from, to) {
  return Boolean(orderTransitions[from]?.has(to));
}
