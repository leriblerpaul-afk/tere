#!/usr/bin/env bash
# Installe l'APK, l'ouvre, et vérifie qu'il affiche l'écran de connexion sans planter.
set -euo pipefail
mkdir -p essai
adb install -r android/app/build/outputs/apk/release/app-release.apk
adb logcat -c
adb shell am start -W -n fr.tere.app/.MainActivity | tee essai/demarrage.txt
trouve=non
for _ in $(seq 1 20); do
  adb shell uiautomator dump /sdcard/ecran.xml > /dev/null 2>&1 || true
  adb pull /sdcard/ecran.xml essai/ecran.xml > /dev/null 2>&1 || true
  if grep -q 'Google' essai/ecran.xml 2> /dev/null; then trouve=oui; break; fi
  sleep 2
done
adb exec-out screencap -p > essai/connexion.png
adb shell cmd uimode night yes
sleep 3
adb exec-out screencap -p > essai/connexion-nuit.png
adb logcat -d -s AndroidRuntime:E ReactNativeJS:V > essai/journal.txt || true
cat essai/journal.txt
adb shell pidof fr.tere.app || { echo "::error::L'app s'est fermée toute seule"; exit 1; }
if [ "$trouve" != oui ]; then
  echo "À l'écran :"
  grep -oE '(text|package)="[^"]+"' essai/ecran.xml | sort | uniq -c || echo "(aucune description de l'écran)"
  adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp' || true
  adb logcat -d -b crash,main,system | grep -E 'ANR in|FATAL|fr\.tere\.app' | tail -40 || true
fi
[ "$trouve" = oui ] || { echo "::error::L'écran de connexion n'est pas apparu"; exit 1; }
