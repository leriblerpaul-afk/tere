import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

import type { Reminder } from '@/domain/tasks';

import { Storage } from './kv';

/**
 * Rappels locaux sur Android : programmés sur le téléphone, ils sonnent sans réseau et app fermée.
 * Repris de Tandem, sans la partie serveur : une échéance à la journée n'en a pas besoin.
 */
const KEY = 'tere.rappels';
const CHANNEL = 'preparatifs';
// Android limite le nombre d'alarmes par app : les plus proches suffisent, la suite est
// programmée à la prochaine ouverture.
const MAX = 50;

export const remindersSupported = true;
export const remindersOn = () => Storage.getItemSync(KEY) === '1';

export async function enableReminders(): Promise<boolean> {
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Préparatifs', importance: AndroidImportance.DEFAULT });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) Storage.setItemSync(KEY, '1');
  return granted;
}

export async function disableReminders(): Promise<void> {
  Storage.removeItemSync(KEY);
  await Notifications.cancelAllScheduledNotificationsAsync();
}

let queue: Promise<void> = Promise.resolve();
/** Remplace tous les rappels programmés. Les appels passent l'un après l'autre : jamais de doublon. */
export function scheduleReminders(list: Reminder[]): Promise<void> {
  queue = queue.then(async () => {
    if (!remindersOn()) return;
    await Notifications.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const next = list.map((r) => ({ r, at: new Date(Number(r.day.slice(0, 4)), Number(r.day.slice(5, 7)) - 1, Number(r.day.slice(8, 10)), 9) })).filter((x) => x.at.getTime() > now);
    for (const { r, at } of next.slice(0, MAX))
      await Notifications.scheduleNotificationAsync({ content: { title: r.title, body: r.body, data: { id: r.id } }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL } });
  }).catch(() => {});
  return queue;
}
