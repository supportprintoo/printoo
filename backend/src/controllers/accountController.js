import { deleteAccountSchema } from '../validators/account.js';
import { permanentlyDeleteAccount } from '../services/accountService.js';

export async function deleteAccount(req, res) {
  deleteAccountSchema.parse(req.body);
  res.json(await permanentlyDeleteAccount(req.user.id));
}
