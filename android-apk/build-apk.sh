#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
ANDROID_HOME="${ANDROID_HOME:-/opt/android-sdk}"
BUILD_TOOLS="${ANDROID_HOME}/build-tools/35.0.0"
PLATFORM_JAR="${ANDROID_HOME}/platforms/android-35/android.jar"
WORK_DIR="${SCRIPT_DIR}/build"
OUT_APK="${ROOT_DIR}/piyush-ai-agency-v1.0.0.apk"
KEYSTORE="${HOME}/.android/piyush-ai-agency-release.keystore"
KEY_ALIAS="piyushai"
KEY_PASS="piyushai123"

echo "1) Building web production bundle..."
(cd "${ROOT_DIR}" && npm run build)

echo "2) Preparing build workspace & mipmap icons..."
rm -rf "${WORK_DIR}"
mkdir -p "${WORK_DIR}/gen" "${WORK_DIR}/classes" "${WORK_DIR}/dex" "${WORK_DIR}/compiled_res" "${SCRIPT_DIR}/assets/www"
rm -rf "${SCRIPT_DIR}/assets/www/"*
cp -r "${ROOT_DIR}/dist/"* "${SCRIPT_DIR}/assets/www/"
rm -rf "${SCRIPT_DIR}/assets/www/downloads"

python3 - "${ROOT_DIR}/public/icon-512.png" "${SCRIPT_DIR}/res" <<'PY'
import os, sys
from PIL import Image
src, res_dir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert("RGBA")
sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}
for folder, px in sizes.items():
    out_dir = os.path.join(res_dir, folder)
    os.makedirs(out_dir, exist_ok=True)
    im.resize((px, px), Image.LANCZOS).save(os.path.join(out_dir, "ic_launcher.png"), "PNG")
print("Generated launcher mipmaps OK")
PY

echo "3) Compiling Android resources with aapt2..."
"${BUILD_TOOLS}/aapt2" compile --dir "${SCRIPT_DIR}/res" -o "${WORK_DIR}/compiled_res.zip"

"${BUILD_TOOLS}/aapt2" link \
  -o "${WORK_DIR}/unsigned-base.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${SCRIPT_DIR}/AndroidManifest.xml" \
  --java "${WORK_DIR}/gen" \
  -A "${SCRIPT_DIR}/assets" \
  --auto-add-overlay \
  "${WORK_DIR}/compiled_res.zip"

echo "4) Compiling Java sources..."
javac -source 11 -target 11 \
  -cp "${PLATFORM_JAR}" \
  -d "${WORK_DIR}/classes" \
  "${WORK_DIR}/gen/com/piyushaiagency/app/R.java" \
  "${SCRIPT_DIR}/src/com/piyushaiagency/app/MainActivity.java"

echo "5) Dexing classes with d8..."
"${BUILD_TOOLS}/d8" \
  --lib "${PLATFORM_JAR}" \
  --output "${WORK_DIR}/dex" \
  $(find "${WORK_DIR}/classes" -name '*.class')

echo "6) Packaging classes.dex into APK..."
cp "${WORK_DIR}/unsigned-base.apk" "${WORK_DIR}/unsigned.apk"
(cd "${WORK_DIR}/dex" && zip -uj "${WORK_DIR}/unsigned.apk" classes.dex)

echo "7) Aligning APK with zipalign..."
"${BUILD_TOOLS}/zipalign" -f -p 4 "${WORK_DIR}/unsigned.apk" "${WORK_DIR}/aligned.apk"

echo "8) Signing APK with apksigner..."
if [ ! -f "${KEYSTORE}" ]; then
  keytool -genkeypair -v \
    -keystore "${KEYSTORE}" \
    -alias "${KEY_ALIAS}" \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "${KEY_PASS}" -keypass "${KEY_PASS}" \
    -dname "CN=Piyush AI Agency, O=Piyush, C=IN"
fi

"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias "${KEY_ALIAS}" \
  --ks-pass "pass:${KEY_PASS}" \
  --key-pass "pass:${KEY_PASS}" \
  --out "${OUT_APK}" \
  "${WORK_DIR}/aligned.apk"

echo "9) Verifying APK signature..."
"${BUILD_TOOLS}/apksigner" verify --verbose "${OUT_APK}"
ls -lh "${OUT_APK}"
