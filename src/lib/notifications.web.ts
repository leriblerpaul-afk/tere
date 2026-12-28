import type { Reminder } from '@/domain/tasks';

/** Sur le web (iPhone), rien n'est annoncé : une page ne peut pas programmer un rappel à l'avance. */
export const remindersSupported = false;
export const remindersOn = () => false;
export async function enableReminders(): Promise<boolean> {
  return false;
}
export async function disableReminders(): Promise<void> {}
export async function scheduleReminders(_list: Reminder[]): Promise<void> {}
