#!/usr/bin/env bash
set -euo pipefail

if [ ! -f /src/keystore.jks ]; then
  keytool -genkeypair -v -keystore /src/keystore.jks \
    -storepass ridexshare2026 -keypass ridexshare2026 \
    -alias ridexshare -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=RidexShare, OU=Engineering, O=RidexShare, L=Vadodara, ST=Gujarat, C=IN"
fi

if ! command -v gradle >/dev/null 2>&1; then
  curl -sSL https://services.gradle.org/distributions/gradle-8.6-bin.zip -o /tmp/gradle.zip
  unzip -q /tmp/gradle.zip -d /tmp
  export PATH="/tmp/gradle-8.6/bin:$PATH"
fi

rm -rf /tmp/build
cp -r /src /tmp/build
cd /tmp/build
gradle assembleRelease --no-daemon
cp /tmp/build/app/build/outputs/apk/release/app-release.apk /out/RidexShare.apk
ls -lh /out/RidexShare.apk
