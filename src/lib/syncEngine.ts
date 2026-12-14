import { supabase } from './supabase';
import { localDB, LocalExpense } from './db';

export async function queueOrSyncExpense(expense: Omit<LocalExpense, 'sync_status'>) {
  await localDB.expenses.put({ ...expense, sync_status: 'pending' });

  await localDB.syncQueue.add({
    idempotency_key: expense.idempotency_key,
    operation: 'INSERT_EXPENSE',
    payload: {
      id: expense.id,
      idempotency_key: expense.idempotency_key,
      room_id: expense.room_id,
      category_name: expense.category_name,
      title: expense.title,
      amount: expense.amount,
      expense_date: expense.expense_date,
      description: expense.description,
      image_url: expense.image_url,
      added_by: expense.added_by,
      created_at: expense.created_at
    },
    created_at: new Date().toISOString(),
    retry_count: 0
  });

  if (navigator.onLine) {
    await flushSyncQueue();
  }
}

export async function flushSyncQueue(): Promise<{ synced: number; failed: number }> {
  if (!navigator.onLine) return { synced: 0, failed: 0 };

  const pendingItems = await localDB.syncQueue.toArray();
  let synced = 0;
  let failed = 0;

  for (const item of pendingItems) {
    const { error } = await supabase
      .from('expenses')
      .upsert(item.payload, { onConflict: 'idempotency_key', ignoreDuplicates: true });

    if (!error) {
      await localDB.expenses.update(item.payload.id, { sync_status: 'synced' });
      if (item.id) await localDB.syncQueue.delete(item.id);
      synced++;
    } else {
      failed++;
      if (item.id) {
        await localDB.syncQueue.update(item.id, { retry_count: item.retry_count + 1 });
      }
    }
  }
  return { synced, failed };
}

export async function pullRoomExpenses(roomId: string) {
  if (!navigator.onLine) return;

  const { data, error } = await supabase
    .from('expenses')
    .select('*, profiles:added_by(full_name)')
    .eq('room_id', roomId)
    .order('expense_date', { ascending: false });

  if (!error && data) {
    const formatted: LocalExpense[] = data.map((row: any) => ({
      id: row.id,
      idempotency_key: row.idempotency_key,
      room_id: row.room_id,
      category_name: row.category_name,
      title: row.title,
      amount: Number(row.amount),
      expense_date: row.expense_date,
      description: row.description,
      image_url: row.image_url,
      added_by: row.added_by,
      added_by_name: row.profiles?.full_name || 'Member',
      created_at: row.created_at,
      sync_status: 'synced'
    }));

    const pendingKeys = new Set(
      (await localDB.expenses.where('sync_status').equals('pending').toArray()).map(
        (e) => e.idempotency_key
      )
    );
    const toStore = formatted.filter((e) => !pendingKeys.has(e.idempotency_key));
    await localDB.expenses.bulkPut(toStore);
  }
}
