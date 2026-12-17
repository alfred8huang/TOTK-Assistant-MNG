#!/bin/bash
# 王国之泪助手 · 编译（macOS，需要 Xcode 命令行工具）
cd "$(dirname "$0")"
LOG="$PWD/build.log"
APP="$PWD/out/王国之泪助手.app"
{
  echo "== $(date) =="
  xcrun --find swiftc || { echo "NO_SWIFTC: 请先运行 xcode-select --install"; exit 1; }
  rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
  # 加载画面覆盖层（可选：源码存在才编译）
  if [ -f resources/CompanionVisuals.m ]; then
    xcrun clang -fobjc-arc -dynamiclib -O2 -target arm64-apple-macos12 -framework Cocoa -framework QuartzCore resources/CompanionVisuals.m -o resources/CompanionVisuals.dylib || { echo VISUAL_BUILD_FAILED; exit 1; }
    codesign --force -s - resources/CompanionVisuals.dylib || exit 1
  fi
  # 游戏位置/许愿组件（Codex 实现，GPL-2.0-or-later，源码在 component/）
  if [ -f component/position-reader.c ]; then
    xcrun clang -std=c11 -O2 -Wall -Wextra -Werror -dynamiclib -arch arm64 component/position-reader.c -o resources/position-reader.dylib || { echo COMPONENT_BUILD_FAILED; exit 1; }
    codesign --force -s - resources/position-reader.dylib || exit 1
  fi
  # 先编译到简单路径，再拷进 App（避免链接器直接写含中文/空格的深层路径失败）
  mkdir -p "$PWD/.build"; rm -rf "$PWD/.build/module-cache"  # 文件夹被移动/改名后旧缓存路径会不匹配，每次清掉
  BIN="$PWD/.build/companion-bin"; rm -f "$BIN"
  # 先带原生主页(SwiftUI + 液态玻璃)编译;失败就自动退回网页主页,保证应用一定能用
  COMMON=(-module-cache-path "$PWD/.build/module-cache" -O -swift-version 5 -target arm64-apple-macos12.0 -o "$BIN")
  FW=(-framework AppKit -framework WebKit -framework Network -framework CryptoKit -framework CoreImage -framework Security)
  if xcrun swiftc "${COMMON[@]}" src/*.swift "${FW[@]}" -framework SwiftUI; then
    echo NATIVE_HOME_ON
  else
    echo NATIVE_HOME_FAILED_FALLBACK_TO_WEB
    rm -f "$BIN"
    NOHOME=$(ls src/*.swift | grep -v -e HomeView.swift -e NativeHome.swift)
    xcrun swiftc "${COMMON[@]}" -D NO_NATIVE_HOME $NOHOME "${FW[@]}" || { echo BUILD_FAILED; exit 1; }
  fi
  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" || { echo MKDIR_FAILED; exit 1; }
  cp "$BIN" "$APP/Contents/MacOS/王国之泪助手" || { echo COPY_BIN_FAILED; exit 1; }
  chmod +x "$APP/Contents/MacOS/王国之泪助手"
  cp Info.plist "$APP/Contents/"
  cp -R web "$APP/Contents/Resources/web"
  # App 图标：从 AppIcon.png 生成 icns
  if [ -f resources/AppIcon.png ] && [ ! -f resources/AppIcon.icns -o resources/AppIcon.png -nt resources/AppIcon.icns ]; then
    rm -rf .build/AppIcon.iconset; mkdir -p .build/AppIcon.iconset
    for s in 16 32 128 256 512; do
      sips -z $s $s resources/AppIcon.png --out .build/AppIcon.iconset/icon_${s}x${s}.png >/dev/null
      sips -z $((s*2)) $((s*2)) resources/AppIcon.png --out .build/AppIcon.iconset/icon_${s}x${s}@2x.png >/dev/null
    done
    iconutil -c icns .build/AppIcon.iconset -o resources/AppIcon.icns
  fi
  for f in AppIcon.icns CompanionVisuals.dylib LoadingWallpaper.png position-reader.dylib; do
    [ -f "resources/$f" ] && cp "resources/$f" "$APP/Contents/Resources/"
  done
  codesign --force -s - "$APP" && echo SIGN_OK
  du -sh "$APP"
  # 安装包：拖进“应用程序”即可安装
  DMG="$PWD/out/王国之泪助手.dmg"; STAGE="$PWD/.build/dmg"
  rm -rf "$STAGE" "$DMG"; mkdir -p "$STAGE"
  cp -R "$APP" "$STAGE/" && ln -s /Applications "$STAGE/应用程序"
  if hdiutil create -volname "王国之泪助手" -srcfolder "$STAGE" -ov -format UDZO "$DMG" >/dev/null; then echo "DMG_OK $(du -h "$DMG" | cut -f1)"; else echo "DMG_SKIPPED"; fi
  rm -rf "$STAGE"
  echo BUILD_OK
} > "$LOG" 2>&1
tail -5 "$LOG"
