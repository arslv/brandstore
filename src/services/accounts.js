// Удаление аккаунта покупателя менеджером.
// Аккаунт не стирается из базы целиком, а обезличивается: имя, телефон, город и адрес стираются, почта заменяется
// на deleted-<id>@deleted.invalid (её можно снова использовать для регистрации), пароль сбрасывается — войти нельзя,
// открытые сессии перестают действовать (middleware не находит пользователя с deleted_at). Строка остаётся, потому что
// на неё ссылаются операции баланса — это история денег (пополнения, оплаты), её не удаляем.
const db = require('../db');
const balance = require('./balance');
const orders = require('./orders');

function removeAccount(userId, { withOrders = false, adminId = null } = {}) {
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL').get(userId);
  if (!user) return { error: 'Аккаунт не найден или уже удалён.' };
  if (user.role === 'admin') return { error: 'Аккаунт администратора удалить нельзя.' };

  const orderIds = withOrders ? db.prepare('SELECT id FROM orders WHERE user_id = ?').all(user.id).map((r) => r.id) : [];
  // заказы — без возврата на баланс: аккаунт всё равно удаляется
  for (const id of orderIds) orders.remove(id, { refund: false, adminId });

  const res = db.transaction(() => {
    const left = balance.get(user.id);
    if (left !== 0) {
      db.prepare("INSERT INTO balance_ops (user_id, type, amount_rub, note, created_by) VALUES (?, 'adjust', ?, 'Аккаунт удалён', ?)").run(user.id, -left, adminId);
    }
    db.prepare("UPDATE balance_ops SET status = 'failed', note = 'Аккаунт удалён' WHERE user_id = ? AND status = 'pending'").run(user.id);
    const carts = db.prepare('SELECT image_url FROM cart_items WHERE owner = ?').all(`u:${user.id}`).map((r) => r.image_url);
    db.prepare('DELETE FROM cart_items WHERE owner = ?').run(`u:${user.id}`);
    db.prepare('DELETE FROM favorites WHERE user_id = ?').run(user.id);
    db.prepare(`UPDATE users SET email = ?, password_hash = '!', name = 'Удалённый покупатель', phone = '', city = '', address = '',
      deleted_at = datetime('now') WHERE id = ?`).run(`deleted-${user.id}@deleted.invalid`, user.id);
    return { email: user.email, balanceWrittenOff: left, carts };
  })();
  orders.removeUnusedUploads(res.carts);
  return { ok: true, email: res.email, balanceWrittenOff: res.balanceWrittenOff, ordersDeleted: orderIds.length };
}

module.exports = { removeAccount };
