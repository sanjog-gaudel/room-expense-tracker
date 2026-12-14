import Dexie, { Table } from 'dexie';

export interface LocalExpense {
  id: string;
  idempotency_key: string;
  room_id: string;
  category_name: string;
  title: string;
  amount: number;
  expense_date: string;
  description?: string;
  image_url?: string;
  added_by: string;
  added_by_name?: string;
  created_at: string;
  sync_status: 'synced' | 'pending';
}

export interface SyncQueueItem {
  id?: number;
  idempotency_key: string;
  operation: 'INSERT_EXPENSE';
  payload: Omit<LocalExpense, 'sync_status' | 'added_by_name'>;
  created_at: string;
  retry_count: number;
}

class RoomLedgerDB extends Dexie {
  expenses!: Table<LocalExpense, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('RoomLedgerSecureDB');
    this.version(1).stores({
      expenses: 'id, idempotency_key, room_id, expense_date, category_name, sync_status',
      syncQueue: '++id, idempotency_key, created_at'
    });
  }
}

export const localDB = new RoomLedgerDB();
