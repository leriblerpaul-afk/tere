// Point d'entrée. expo-router d'abord : il charge les polyfills d'Expo (URL complète, etc.).
// Sans eux, le client Supabase plante au chargement sur Android.
import 'expo-router/entry';
import 'expo';
