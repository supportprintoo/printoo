import { getShopsForUser } from '../services/shopService.js';

export async function getCurrentUser(req, res) {
  const memberships = await getShopsForUser(req.user.id);
  res.json({ user: req.user, memberships });
}
