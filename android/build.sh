#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
root=$PWD
tools=${BUILD_TOOLS:-"${ANDROID_HOME:-}/build-tools/35.0.0"}
platform=${ANDROID_JAR:-"${ANDROID_HOME:-}/platforms/android-35/android.jar"}
out="$root/dist"
mkdir -p "$out"
work=$(mktemp -d "$out/apk.XXXXXXXX")
mkdir -p "$work"/{assets,classes}
npm run build
cp index.html "$work/assets/"
"$tools/aapt2" compile --dir android/res -o "$work/res.zip"
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/app.apk" "$work/res.zip"
if [[ -n "${ECJ:-}" ]]; then
  java -jar "$ECJ" -1.8 -proc:none -bootclasspath "$platform" -d "$work/classes" android/MainActivity.java android/TiltSensor.java
else
  javac -source 8 -target 8 -bootclasspath "$platform" -d "$work/classes" android/MainActivity.java android/TiltSensor.java
fi
"$tools/d8" --min-api 26 --lib "$platform" --output "$work" "$work"/classes/com/dosnap/redlinecoast/*.class
(cd "$work" && zip -q app.apk classes.dex)
"$tools/zipalign" -f 4 "$work/app.apk" "$work/aligned.apk"
# Local test key only. Preserve this ignored file for compatible future updates.
key="$out/test-key.p12"
if [[ ! -f "$key" ]]; then
  (umask 077; keytool -genkeypair -keystore "$key" -storepass android -alias test -keyalg RSA -keysize 3072 -validity 7300 -dname "CN=DOSNAP Local Test")
fi
"$tools/apksigner" sign --ks "$key" --ks-pass pass:android --out "$out/Redline-Coast.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$out/Redline-Coast.apk"
"$tools/aapt" dump badging "$out/Redline-Coast.apk" | sed -n "1,16p"
unzip -p "$out/Redline-Coast.apk" assets/index.html | cmp - index.html
