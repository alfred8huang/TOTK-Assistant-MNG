import AppKit
import SwiftUI
import WebKit

// 王国之泪 NS2 · Apple macOS 26 / 触屏 Liquid Glass 双独立浮球（地图 + 金手指/许愿）与多独立可拖动浮窗

private final class NS2OverlayPanel: NSPanel {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { false }
}

enum NS2CheatWishTab: String, CaseIterable, Identifiable {
    case cheats
    case wish
    case blueprints

    var id: String { rawValue }

    var title: String {
        switch self {
        case .cheats: return "金手指"
        case .wish: return "许愿台"
        case .blueprints: return "蓝图"
        }
    }

    var symbol: String {
        switch self {
        case .cheats: return "bolt.shield.fill"
        case .wish: return "sparkles"
        case .blueprints: return "cube.transparent"
        }
    }

    var accentColor: Color {
        switch self {
        case .cheats: return TOTKPalette.zonaiCyan
        case .wish: return TOTKPalette.warmGold
        case .blueprints: return TOTKPalette.purahBlue
        }
    }
}

enum NS2FloatingModule: String, CaseIterable, Identifiable {
    case route
    case cheats
    case wish
    case blueprints
    case graphics
    case qr

    var id: String { rawValue }

    var title: String {
        switch self {
        case .route: return "路书导航"
        case .cheats: return "金手指"
        case .wish: return "许愿台"
        case .blueprints: return "蓝图库"
        case .graphics: return "画质设置"
        case .qr: return "扫码连地图"
        }
    }

    var shortTitle: String {
        switch self {
        case .route: return "路书"
        case .cheats: return "金手指"
        case .wish: return "许愿"
        case .blueprints: return "蓝图"
        case .graphics: return "画质"
        case .qr: return "扫码"
        }
    }

    var symbol: String {
        switch self {
        case .route: return "point.topleft.down.curvedto.point.bottomright.up"
        case .cheats: return "bolt.shield.fill"
        case .wish: return "sparkles"
        case .blueprints: return "cube.transparent"
        case .graphics: return "slider.horizontal.3"
        case .qr: return "qrcode.viewfinder"
        }
    }

    var defaultSize: NSSize {
        switch self {
        case .route: return NSSize(width: 440, height: 600)
        case .cheats: return NSSize(width: 420, height: 580)
        case .wish: return NSSize(width: 440, height: 620)
        case .blueprints: return NSSize(width: 560, height: 680)
        case .graphics: return NSSize(width: 420, height: 520)
        case .qr: return NSSize(width: 360, height: 500)
        }
    }

    var defaultsKey: String { "ns2.overlay.module.\(rawValue).origin" }
}

enum NS2MapDisplayMode: String {
    case pill
    case miniRadar
    case full
}

private final class NS2OverlayState: ObservableObject {
    @Published var mapMode: NS2MapDisplayMode = .pill
    @Published var isWideMap = false
    @Published var mapRailOnRight = true
    @Published var pillHovering = false
    @Published var radarHandleHovering = false
    @Published var activeMapWebPanel: String? = nil
    @Published var openModules: Set<NS2FloatingModule> = []
    @Published var routeInitialRegion: Int? = nil

    // 独立「金手指 · 许愿 · 蓝图」第二浮球与浮窗状态
    @Published var cheatWishExpanded = false
    @Published var cheatWishPillHovering = false
    @Published var cheatWishTab: NS2CheatWishTab = .cheats
    @Published var cheatWishRailOnRight = false
}

// MARK: - 液态玻璃辅助修饰器（macOS 26+ 原生 + ultraThinMaterial 回退）
private extension View {
    @ViewBuilder
    func ns2LiquidPillGlass(hovering: Bool) -> some View {
        let shape = Capsule(style: .continuous)
        let tint = Color(red: 0.04, green: 0.10, blue: 0.14).opacity(hovering ? 0.34 : 0.20)
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            self.glassEffect(.regular.tint(tint).interactive(), in: shape)
        } else {
            self
                .background(.ultraThinMaterial, in: shape)
                .background(shape.fill(tint))
                .overlay(
                    shape.strokeBorder(
                        hovering ? Color(red: 0.94, green: 0.81, blue: 0.48).opacity(0.88) : Color.white.opacity(0.28),
                        lineWidth: hovering ? 1.2 : 0.95
                    )
                )
        }
        #else
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill(tint))
            .overlay(
                shape.strokeBorder(
                    hovering ? Color(red: 0.94, green: 0.81, blue: 0.48).opacity(0.88) : Color.white.opacity(0.28),
                    lineWidth: hovering ? 1.2 : 0.95
                )
            )
        #endif
    }

    @ViewBuilder
    func ns2ConcentricMapBezel() -> some View {
        let shape = RoundedRectangle(cornerRadius: 28, style: .continuous)
        let tint = Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.16)
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            self
                .glassEffect(.regular.tint(tint), in: shape)
                .overlay(
                    shape.strokeBorder(
                        LinearGradient(
                            colors: [Color.white.opacity(0.46), Color.white.opacity(0.08), Color.white.opacity(0.20)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1.0
                    )
                )
                .shadow(color: Color.black.opacity(0.32), radius: 22, x: 0, y: 10)
        } else {
            self
                .background(.ultraThinMaterial, in: shape)
                .background(shape.fill(tint))
                .overlay(
                    shape.strokeBorder(
                        LinearGradient(
                            colors: [Color.white.opacity(0.42), Color.white.opacity(0.08), Color.white.opacity(0.20)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1.0
                    )
                )
                .shadow(color: Color.black.opacity(0.32), radius: 22, x: 0, y: 10)
        }
        #else
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill(tint))
            .overlay(
                shape.strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.42), Color.white.opacity(0.08), Color.white.opacity(0.20)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.0
                )
            )
            .shadow(color: Color.black.opacity(0.32), radius: 22, x: 0, y: 10)
        #endif
    }
}

// MARK: - 原生 AppKit 窗口拖拽句柄（非激活窗口首击即拖 + 同步事件追踪，零抖动 X/Y 自由拖动）
private final class NS2DragHandleNSView: NSView {
    var onDragDelta: ((CGFloat, CGFloat) -> Void)?
    var onDragEnd: (() -> Void)?
    var onDragStateChange: ((Bool) -> Void)?

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        layer?.backgroundColor = NSColor.white.withAlphaComponent(0.001).cgColor
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        wantsLayer = true
        layer?.backgroundColor = NSColor.white.withAlphaComponent(0.001).cgColor
    }

    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .openHand)
    }

    override func mouseDown(with event: NSEvent) {
        guard let win = self.window else { return }
        var lastMouse = NSEvent.mouseLocation
        onDragStateChange?(true)
        NSCursor.closedHand.push()
        var finished = false
        win.trackEvents(
            matching: [.leftMouseDragged, .leftMouseUp],
            timeout: NSEvent.foreverDuration,
            mode: .eventTracking
        ) { [weak self] ev, stop in
            guard let ev else {
                stop.pointee = true
                return
            }
            switch ev.type {
            case .leftMouseDragged:
                let now = NSEvent.mouseLocation
                let dx = now.x - lastMouse.x
                let dy = now.y - lastMouse.y
                lastMouse = now
                if dx != 0 || dy != 0 {
                    self?.onDragDelta?(dx, dy)
                }
            case .leftMouseUp:
                finished = true
                stop.pointee = true
            default:
                break
            }
        }
        NSCursor.pop()
        onDragStateChange?(false)
        if finished {
            onDragEnd?()
        }
    }
}

private struct NS2PanelDragHandle: NSViewRepresentable {
    let onDragDelta: (CGFloat, CGFloat) -> Void
    let onDragEnd: () -> Void
    var onDragStateChange: ((Bool) -> Void)? = nil

    func makeNSView(context: Context) -> NS2DragHandleNSView {
        let v = NS2DragHandleNSView()
        v.onDragDelta = onDragDelta
        v.onDragEnd = onDragEnd
        v.onDragStateChange = onDragStateChange
        return v
    }

    func updateNSView(_ nsView: NS2DragHandleNSView, context: Context) {
        nsView.onDragDelta = onDragDelta
        nsView.onDragEnd = onDragEnd
        nsView.onDragStateChange = onDragStateChange
    }
}

// MARK: - 悬浮胶囊 #1：地图与主助手（支持 X/Y 自由拖动）
private struct NS2FloatingPillView: View {
    @ObservedObject var model: NS2ControlModel
    @ObservedObject var state: NS2OverlayState

    var body: some View {
        let hovering = state.pillHovering
        HStack(spacing: 7) {
            Circle()
                .fill(model.positionStatus == "live" ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue)
                .frame(width: 7.5, height: 7.5)
                .shadow(color: (model.positionStatus == "live" ? TOTKPalette.zonaiCyan : TOTKPalette.purahBlue).opacity(0.75), radius: 4)

            Text(model.overlayStatusText)
                .font(.system(size: 12, weight: .semibold, design: .rounded))
                .foregroundColor(TOTKPalette.textPrimary)
                .lineLimit(1)
        }
        .padding(.horizontal, 14)
        .frame(minWidth: 118, minHeight: 44)
        .ns2LiquidPillGlass(hovering: hovering)
        .scaleEffect(hovering ? 1.03 : 1.0)
        .opacity(hovering ? 1.0 : 0.88)
        .shadow(color: Color.black.opacity(0.28), radius: 12, x: 0, y: 4)
        .onHover { state.pillHovering = $0 }
        .animation(.spring(response: 0.24, dampingFraction: 0.78), value: hovering)
    }
}

// MARK: - 悬浮胶囊 #2：独立「金手指 · 许愿 · 蓝图」三合一液态玻璃浮球（独立 X/Y 自由拖动）
private struct NS2CheatWishPillView: View {
    @ObservedObject var model: NS2ControlModel
    @ObservedObject var state: NS2OverlayState

    private var pillText: String {
        if model.enabledCheatCount > 0 {
            return "工具 · 金手指 \(model.enabledCheatCount)"
        }
        return "金手指 · 许愿 · 蓝图"
    }

    var body: some View {
        let hovering = state.cheatWishPillHovering
        let dotColor = model.enabledCheatCount > 0 ? TOTKPalette.warmGold : TOTKPalette.zonaiCyan
        HStack(spacing: 7) {
            Circle()
                .fill(dotColor)
                .frame(width: 7.5, height: 7.5)
                .shadow(color: dotColor.opacity(0.75), radius: 4)

            Text(pillText)
                .font(.system(size: 12, weight: .semibold, design: .rounded))
                .foregroundColor(TOTKPalette.textPrimary)
                .lineLimit(1)
        }
        .padding(.horizontal, 14)
        .frame(minWidth: 144, minHeight: 44)
        .ns2LiquidPillGlass(hovering: hovering)
        .scaleEffect(hovering ? 1.03 : 1.0)
        .opacity(hovering ? 1.0 : 0.90)
        .shadow(color: Color.black.opacity(0.28), radius: 12, x: 0, y: 4)
        .onHover { state.cheatWishPillHovering = $0 }
        .animation(.spring(response: 0.24, dampingFraction: 0.78), value: hovering)
    }
}

// MARK: - 独立「金手指 · 许愿 · 蓝图」三合一浮球与浮窗根视图
private struct NS2CheatWishOverlayRootView: View {
    @ObservedObject var model: NS2ControlModel
    @ObservedObject var state: NS2OverlayState

    let onExpand: () -> Void
    let onCollapse: () -> Void
    let onDragDelta: (CGFloat, CGFloat) -> Void
    let onDragEnd: () -> Void

    var body: some View {
        if state.cheatWishExpanded {
            expandedWindow
        } else {
            NS2CheatWishPillView(model: model, state: state)
                .padding(6)
        }
    }

    private var expandedWindow: some View {
        let shape = RoundedRectangle(cornerRadius: 26, style: .continuous)

        let contentCard = VStack(spacing: 0) {
            // 顶部细长拖拽抓手（与侧边 Duo 栏一样均可自由拖动）
            ZStack {
                NS2PanelDragHandle(onDragDelta: onDragDelta, onDragEnd: onDragEnd)
                Capsule()
                    .fill(Color.white.opacity(0.32))
                    .frame(width: 36, height: 4)
                    .allowsHitTesting(false)
            }
            .frame(height: 18)

            if let notice = model.notice, state.cheatWishTab != .blueprints {
                HStack(spacing: 6) {
                    Circle()
                        .fill(TOTKPalette.zonaiCyan)
                        .frame(width: 6, height: 6)
                    Text(notice)
                        .font(.system(size: 11.5, weight: .medium))
                        .foregroundColor(TOTKPalette.textPrimary)
                        .lineLimit(2)
                    Spacer()
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 6)
                .background(TOTKPalette.purahBlue.opacity(0.16))
            }

            Group {
                switch state.cheatWishTab {
                case .cheats:
                    NS2StandaloneCheatsView(model: model)
                case .wish:
                    NS2WishConsoleView(model: model, isDrawer: true, isWideDrawer: false)
                case .blueprints:
                    NS2StandaloneBlueprintsView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .totkDrawerGlass(
            shape,
            tint: Color(red: 0.03, green: 0.07, blue: 0.11).opacity(0.24)
        )
        .clipShape(shape)
        .shadow(color: Color.black.opacity(0.36), radius: 22, x: 0, y: 10)
        .frame(maxWidth: .infinity, maxHeight: .infinity)

        return HStack(spacing: 8) {
            if !state.cheatWishRailOnRight {
                cheatWishDuoRail
            }
            contentCard
            if state.cheatWishRailOnRight {
                cheatWishDuoRail
            }
        }
        .padding(8)
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: state.cheatWishRailOnRight)
    }

    // Duo 风格 56pt 竖向液态玻璃侧边栏（拖到左半屏自动贴左，拖到右半屏自动贴右）
    private var cheatWishDuoRail: some View {
        ZStack {
            NS2PanelDragHandle(onDragDelta: onDragDelta, onDragEnd: onDragEnd)

            VStack(spacing: 10) {
                // 上段：收起按钮
                VStack(spacing: 6) {
                    Button(action: onCollapse) {
                        Image(systemName: state.cheatWishRailOnRight ? "chevron.right" : "chevron.left")
                            .font(.system(size: 15.5, weight: .semibold))
                            .foregroundColor(TOTKPalette.textPrimary)
                            .frame(width: 44, height: 44)
                            .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .help("收起「金手指 · 许愿 · 蓝图」浮窗 (Esc)")
                }
                .padding(.vertical, 6)
                .padding(.horizontal, 4)
                .totkGlassControl(
                    Capsule(),
                    tint: Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.22),
                    interactive: true
                )

                // 中段：触控/鼠标拖拽抓手
                Spacer(minLength: 6)
                Capsule()
                    .fill(Color.white.opacity(0.32))
                    .frame(width: 4, height: 30)
                    .allowsHitTesting(false)
                Spacer(minLength: 6)

                // 下段（拇指区）：金手指 / 许愿台 / 蓝图 竖向页签切换
                VStack(spacing: 6) {
                    ForEach(NS2CheatWishTab.allCases) { tab in
                        let selected = state.cheatWishTab == tab
                        Button {
                            withAnimation(.spring(response: 0.26, dampingFraction: 0.84)) {
                                state.cheatWishTab = tab
                            }
                            if tab == .wish {
                                model.loadWishCatalogIfNeeded()
                            }
                            model.refresh()
                        } label: {
                            VStack(spacing: 2) {
                                Image(systemName: tab.symbol)
                                    .font(.system(size: 15, weight: .semibold))
                                Text(tab.title)
                                    .font(.system(size: 9.5, weight: selected ? .bold : .medium))
                                    .lineLimit(1)
                                    .minimumScaleFactor(0.8)
                            }
                            .foregroundColor(selected ? Color.white : TOTKPalette.textPrimary.opacity(0.86))
                            .frame(width: 46, height: 48)
                            .background(
                                RoundedRectangle(cornerRadius: 16, style: .continuous).fill(
                                    selected ? tab.accentColor.opacity(0.30) : Color.clear
                                )
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(
                                    selected ? tab.accentColor.opacity(0.72) : Color.clear,
                                    lineWidth: 0.95
                                )
                            )
                            .contentShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                        }
                        .buttonStyle(.plain)
                        .help(tab.title)
                    }
                }
                .padding(.vertical, 6)
                .padding(.horizontal, 4)
                .totkGlassControl(
                    Capsule(),
                    tint: Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.22),
                    interactive: true
                )
            }
            .totkGlassGroup(spacing: 8)
            .padding(.vertical, 4)
        }
        .frame(width: 56)
        .frame(maxHeight: .infinity)
        .shadow(color: Color.black.opacity(0.26), radius: 14, x: 0, y: 6)
    }
}

// MARK: - 圆形迷你雷达伴随触控手柄（圆形地图本体鼠标穿透，仅此角落胶囊响应拖拽/展开/收起，热区 ≥ 40×40pt）
private struct NS2MiniRadarHandleView: View {
    @ObservedObject var state: NS2OverlayState

    let onExpandToFull: () -> Void
    let onCollapseToPill: () -> Void
    let onDragDelta: (CGFloat, CGFloat) -> Void
    let onDragEnd: () -> Void

    var body: some View {
        let hovering = state.radarHandleHovering
        ZStack {
            NS2PanelDragHandle(onDragDelta: onDragDelta, onDragEnd: onDragEnd)

            HStack(spacing: 6) {
                Image(systemName: "line.3.horizontal")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(TOTKPalette.textPrimary.opacity(0.76))
                    .frame(width: 26, height: 42)
                    .allowsHitTesting(false)

                Button(action: onExpandToFull) {
                    Image(systemName: "arrow.up.left.and.arrow.down.right")
                        .font(.system(size: 13.5, weight: .bold))
                        .foregroundColor(TOTKPalette.warmGold)
                        .frame(width: 42, height: 42)
                        .background(Circle().fill(Color.white.opacity(hovering ? 0.16 : 0.10)))
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .help("展开完整地图")

                Button(action: onCollapseToPill) {
                    Image(systemName: "xmark")
                        .font(.system(size: 13, weight: .bold))
                        .foregroundColor(TOTKPalette.textPrimary.opacity(0.92))
                        .frame(width: 42, height: 42)
                        .background(Circle().fill(Color.white.opacity(hovering ? 0.16 : 0.10)))
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .help("收起为悬浮球")
            }
            .padding(.horizontal, 8)
            .frame(height: 50)
        }
        .frame(width: 134, height: 50)
        .ns2LiquidPillGlass(hovering: hovering)
        .opacity(hovering ? 1.0 : 0.90)
        .shadow(color: Color.black.opacity(0.28), radius: 10, x: 0, y: 4)
        .padding(6)
        .onHover { state.radarHandleHovering = $0 }
        .animation(.spring(response: 0.22, dampingFraction: 0.82), value: hovering)
    }
}

// MARK: - 纯净地图三态悬浮液态玻璃视图（悬浮球 ↔ 50% 透明圆形迷你雷达 ↔ iPhone Duo 竖向侧边栏完整地图）
private struct NS2MapOverlayRootView: View {
    @ObservedObject var model: NS2ControlModel
    @ObservedObject var state: NS2OverlayState

    let onExpandToRadar: () -> Void
    let onEnterMiniRadar: () -> Void
    let onCollapse: () -> Void
    let onToggleWide: () -> Void
    let onToggleModule: (NS2FloatingModule) -> Void
    let onDockMapPanel: (String) -> Void
    let onMapBridgeMessage: ([String: Any]) -> Void
    let onMapWebViewReady: (WKWebView) -> Void
    let onMapDragDelta: (CGFloat, CGFloat) -> Void
    let onMapDragEnd: () -> Void

    var body: some View {
        if state.mapMode == .pill {
            NS2FloatingPillView(model: model, state: state)
                .padding(6)
        } else {
            let isRadar = (state.mapMode == .miniRadar)
            mapStage(isRadar: isRadar)
                .padding(isRadar ? 6 : 8)
        }
    }

    // 同一 WKWebView 实例在迷你雷达与完整地图间无缝切换，零重载闪烁；完整态释放 100% 纵向地图面积
    private func mapStage(isRadar: Bool) -> some View {
        let mapCanvas = NS2InlineWebView(
            path: "/",
            queryItems: [URLQueryItem(name: "embed", value: "1")],
            onBridgeMessage: onMapBridgeMessage,
            onWebViewReady: onMapWebViewReady
        )
        .clipShape(RoundedRectangle(cornerRadius: isRadar ? 122 : 22, style: .continuous))
        .overlay(
            Group {
                if isRadar {
                    Circle()
                        .strokeBorder(
                            LinearGradient(
                                colors: [
                                    Color.white.opacity(0.46),
                                    TOTKPalette.warmGold.opacity(0.38),
                                    Color.white.opacity(0.18)
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            ),
                            lineWidth: 1.5
                        )
                }
            }
        )
        .padding(isRadar ? 0 : 6)
        .background(
            Group {
                if !isRadar {
                    Color.clear.ns2ConcentricMapBezel()
                }
            }
        )
        .shadow(color: isRadar ? Color.black.opacity(0.32) : .clear, radius: isRadar ? 10 : 0, x: 0, y: isRadar ? 4 : 0)
        .frame(maxWidth: .infinity, maxHeight: .infinity)

        return HStack(spacing: isRadar ? 0 : 8) {
            if !isRadar && !state.mapRailOnRight {
                verticalEdgeRail
            }
            mapCanvas
            if !isRadar && state.mapRailOnRight {
                verticalEdgeRail
            }
        }
        .animation(.spring(response: 0.28, dampingFraction: 0.86), value: state.mapRailOnRight)
    }

    // iPhone Duo 风格 56pt 竖向液态玻璃侧边控制条（智能贴边 + 常驻触屏直达，无悬停隐身）
    private var verticalEdgeRail: some View {
        ZStack {
            NS2PanelDragHandle(onDragDelta: onMapDragDelta, onDragEnd: onMapDragEnd)

            VStack(spacing: 10) {
                // 上段：视图控制（收起 / 圆形迷你雷达 / 宽屏 / 扫码连地图）
                VStack(spacing: 6) {
                    railIconButton(
                        symbol: state.mapRailOnRight ? "chevron.right" : "chevron.left",
                        tint: nil,
                        foreground: TOTKPalette.textPrimary,
                        help: "收起地图浮窗",
                        action: onCollapse
                    )

                    railIconButton(
                        symbol: "smallcircle.filled.circle",
                        tint: TOTKPalette.zonaiCyan.opacity(0.16),
                        foreground: TOTKPalette.zonaiCyan,
                        help: "切换 50% 透明圆形迷你雷达（鼠标穿透）",
                        action: onEnterMiniRadar
                    )

                    railIconButton(
                        symbol: state.isWideMap ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right",
                        tint: state.isWideMap ? TOTKPalette.warmGold.opacity(0.24) : nil,
                        foreground: state.isWideMap ? TOTKPalette.warmGold : TOTKPalette.textPrimary,
                        help: state.isWideMap ? "恢复侧边小地图" : "居中 78% 大屏看图",
                        action: onToggleWide
                    )

                    let qrOpen = state.openModules.contains(.qr)
                    railIconButton(
                        symbol: "qrcode.viewfinder",
                        tint: qrOpen ? TOTKPalette.zonaiCyan.opacity(0.28) : (model.lanEnabled ? TOTKPalette.warmGold.opacity(0.20) : nil),
                        foreground: qrOpen ? TOTKPalette.zonaiCyan : (model.lanEnabled ? TOTKPalette.warmGold : TOTKPalette.textPrimary),
                        help: "打开/关闭大号扫码独立浮窗",
                        action: { onToggleModule(.qr) }
                    )
                }
                .padding(.vertical, 6)
                .padding(.horizontal, 4)
                .totkGlassControl(
                    Capsule(),
                    tint: Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.22),
                    interactive: true
                )

                // 中段：触屏/鼠标拖拽抓手（空白区与抓手均可自由拖动整个地图浮窗）
                Spacer(minLength: 6)
                Capsule()
                    .fill(Color.white.opacity(0.32))
                    .frame(width: 4, height: 30)
                    .allowsHitTesting(false)
                Spacer(minLength: 6)

                // 下段（拇指区）：地图核心功能（筛选 / 路书 / 攻略 / 历程 + 底部独立圆形搜寻高亮钮）
                VStack(spacing: 6) {
                    railIconButton(
                        symbol: "line.3.horizontal.decrease.circle",
                        active: state.activeMapWebPanel == "filter",
                        help: "筛选地图标记",
                        action: { onDockMapPanel("filter") }
                    )

                    railIconButton(
                        symbol: "point.topleft.down.curvedto.point.bottomright.up",
                        active: state.openModules.contains(.route),
                        accentCyan: true,
                        help: "打开/关闭路书导航浮窗",
                        action: { onToggleModule(.route) }
                    )

                    railIconButton(
                        symbol: "book.closed",
                        active: state.activeMapWebPanel == "guide",
                        help: "攻略与进度指引",
                        action: { onDockMapPanel("guide") }
                    )

                    railIconButton(
                        symbol: "flag.checkered",
                        active: state.activeMapWebPanel == "journey",
                        help: "冒险历程与统计",
                        action: { onDockMapPanel("journey") }
                    )
                }
                .padding(.vertical, 6)
                .padding(.horizontal, 4)
                .totkGlassControl(
                    Capsule(),
                    tint: Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.22),
                    interactive: true
                )

                // 底部独立圆形搜寻高亮钮（46×46pt，≥ 44×44pt 触控热区）
                let searchActive = state.activeMapWebPanel == "search"
                Button {
                    onDockMapPanel("search")
                } label: {
                    Image(systemName: "magnifyingglass")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(searchActive ? TOTKPalette.darkInk : TOTKPalette.warmGold)
                        .frame(width: 46, height: 46)
                        .background(
                            Circle().fill(searchActive ? TOTKPalette.warmGold : TOTKPalette.warmGold.opacity(0.16))
                        )
                        .overlay(
                            Circle().strokeBorder(
                                searchActive ? TOTKPalette.warmGold : TOTKPalette.warmGold.opacity(0.55),
                                lineWidth: 1.0
                            )
                        )
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .totkGlassControl(
                    Circle(),
                    tint: searchActive ? TOTKPalette.warmGold.opacity(0.45) : Color(red: 0.04, green: 0.09, blue: 0.14).opacity(0.24),
                    interactive: true
                )
                .help("搜寻地点或坐标")
            }
            .totkGlassGroup(spacing: 8)
            .padding(.vertical, 4)
        }
        .frame(width: 56)
        .frame(maxHeight: .infinity)
        .shadow(color: Color.black.opacity(0.26), radius: 14, x: 0, y: 6)
    }

    private func railIconButton(
        symbol: String,
        active: Bool = false,
        accentCyan: Bool = false,
        tint: Color? = nil,
        foreground: Color? = nil,
        help: String,
        action: @escaping () -> Void
    ) -> some View {
        let activeColor = accentCyan ? TOTKPalette.zonaiCyan : TOTKPalette.warmGold
        let fg: Color = foreground ?? (active ? (accentCyan ? TOTKPalette.zonaiCyan : Color.white) : TOTKPalette.textPrimary.opacity(0.92))
        let bgFill: Color = active ? activeColor.opacity(accentCyan ? 0.24 : 0.34) : (tint ?? Color.clear)
        let strokeColor: Color = active ? activeColor.opacity(0.65) : Color.clear

        return Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: 15.5, weight: .semibold))
                .foregroundColor(fg)
                .frame(width: 44, height: 44)
                .background(Circle().fill(bgFill))
                .overlay(Circle().strokeBorder(strokeColor, lineWidth: 0.95))
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(help)
    }
}

// MARK: - 独立功能浮窗外壳（26pt continuous 圆角 + 液态玻璃 + 顶部拖拽条 + ≥44pt 关闭圆钮）
private struct NS2ModulePanelRootView: View {
    let module: NS2FloatingModule
    @ObservedObject var model: NS2ControlModel
    @ObservedObject var state: NS2OverlayState

    let onClose: () -> Void
    let onDragDelta: (CGFloat, CGFloat) -> Void
    let onDragEnd: () -> Void
    let onRouteBridgeMessage: ([String: Any]) -> Void
    let onRouteWebViewReady: (WKWebView) -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 26, style: .continuous)

        VStack(spacing: 0) {
            // 顶部拖拽标题栏
            ZStack {
                NS2PanelDragHandle(onDragDelta: onDragDelta, onDragEnd: onDragEnd)

                VStack(spacing: 4) {
                    Capsule()
                        .fill(Color.white.opacity(0.34))
                        .frame(width: 36, height: 4)
                        .padding(.top, 7)

                    HStack(spacing: 8) {
                        Image(systemName: module.symbol)
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(module == .route || module == .qr ? TOTKPalette.zonaiCyan : TOTKPalette.warmGold)

                        Text(module.title)
                            .font(.system(size: 14.5, weight: .bold))
                            .foregroundColor(TOTKPalette.textPrimary)
                            .lineLimit(1)

                        Spacer()

                        // 右侧关闭圆钮（≥ 44×44pt 触控热区）
                        Button(action: onClose) {
                            Image(systemName: "xmark")
                                .font(.system(size: 12.5, weight: .bold))
                                .foregroundColor(TOTKPalette.textPrimary.opacity(0.92))
                                .frame(width: 30, height: 30)
                                .totkGlassControl(Circle(), tint: Color.white.opacity(0.08))
                                .frame(width: 44, height: 44)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .help("关闭「\(module.title)」浮窗 (Esc)")
                    }
                    .padding(.leading, 16)
                    .padding(.trailing, 6)
                    .padding(.bottom, 4)
                }
            }
            .frame(height: 56)

            if let notice = model.notice, module != .route && module != .blueprints {
                HStack(spacing: 6) {
                    Circle()
                        .fill(TOTKPalette.zonaiCyan)
                        .frame(width: 6, height: 6)
                    Text(notice)
                        .font(.system(size: 11.5, weight: .medium))
                        .foregroundColor(TOTKPalette.textPrimary)
                        .lineLimit(2)
                    Spacer()
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 6)
                .background(TOTKPalette.purahBlue.opacity(0.16))
            }

            Divider()
                .overlay(Color.white.opacity(0.12))

            moduleContent
                .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .totkDrawerGlass(
            shape,
            tint: Color(red: 0.03, green: 0.07, blue: 0.11).opacity(0.24)
        )
        .clipShape(shape)
        .shadow(color: Color.black.opacity(0.36), radius: 22, x: 0, y: 10)
        .padding(8)
    }

    @ViewBuilder
    private var moduleContent: some View {
        switch module {
        case .route:
            NS2StandaloneRouteView(
                initialRegionId: state.routeInitialRegion,
                onRouteMessage: onRouteBridgeMessage,
                onWebViewReady: onRouteWebViewReady
            )
        case .cheats:
            NS2StandaloneCheatsView(model: model)
        case .wish:
            NS2WishConsoleView(model: model, isDrawer: true, isWideDrawer: false)
        case .blueprints:
            NS2StandaloneBlueprintsView()
        case .graphics:
            NS2StandaloneGraphicsView(model: model)
        case .qr:
            NS2StandaloneQRView(model: model)
        }
    }
}

// MARK: - 悬浮胶囊 X/Y 自由拖动视图（WindowServer 实体命中 + 首击即拖 + 同步事件循环，游戏全屏前台下稳定拖动与点击）
private final class NS2PillDragView: NSView {
    var onClick: (() -> Void)?
    var onDragDelta: ((CGFloat, CGFloat) -> Void)?
    var onDragEnd: (() -> Void)?

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        wantsLayer = true
        layer?.backgroundColor = NSColor.white.withAlphaComponent(0.001).cgColor
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        wantsLayer = true
        layer?.backgroundColor = NSColor.white.withAlphaComponent(0.001).cgColor
    }

    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    override func hitTest(_ point: NSPoint) -> NSView? {
        guard !isHidden, alphaValue > 0 else { return nil }
        let local = convert(point, from: superview)
        return bounds.contains(local) ? self : nil
    }

    override func resetCursorRects() {
        addCursorRect(bounds, cursor: .openHand)
    }

    override func mouseDown(with event: NSEvent) {
        guard let win = self.window else { return }
        let startMouse = NSEvent.mouseLocation
        var lastMouse = startMouse
        var moved = false
        var cursorPushed = false
        win.trackEvents(
            matching: [.leftMouseDragged, .leftMouseUp],
            timeout: NSEvent.foreverDuration,
            mode: .eventTracking
        ) { [weak self] ev, stop in
            guard let ev else {
                stop.pointee = true
                return
            }
            switch ev.type {
            case .leftMouseDragged:
                let now = NSEvent.mouseLocation
                if !moved && hypot(now.x - startMouse.x, now.y - startMouse.y) > 3.5 {
                    moved = true
                    NSCursor.closedHand.push()
                    cursorPushed = true
                }
                if moved {
                    let dx = now.x - lastMouse.x
                    let dy = now.y - lastMouse.y
                    lastMouse = now
                    if dx != 0 || dy != 0 {
                        self?.onDragDelta?(dx, dy)
                    }
                }
            case .leftMouseUp:
                stop.pointee = true
            default:
                break
            }
        }
        if cursorPushed {
            NSCursor.pop()
        }
        if moved {
            onDragEnd?()
        } else {
            onClick?()
        }
    }
}

// MARK: - 多浮窗总控制器（双独立悬浮球：地图三态 + 金手指/许愿 + 独立功能浮窗 + 专注自动隐身 + 前台跟随）
final class NS2FloatingOverlayController {
    let model: NS2ControlModel
    private let overlayState = NS2OverlayState()

    // 浮球 #1：主地图浮窗（三态：NS2 悬浮胶囊 ↔ 50% 透明圆形迷你雷达 ↔ 三段式完整地图）
    private let panel: NS2OverlayPanel
    private let rootHost: NSHostingView<NS2MapOverlayRootView>
    private let pillDrag = NS2PillDragView()
    private weak var mapWebView: WKWebView?

    // 圆形迷你雷达伴随迷你手柄（圆形雷达本体 ignoresMouseEvents = true，仅此角落胶囊响应操作）
    private let radarControlPanel: NS2OverlayPanel
    private let radarControlHost: NSHostingView<NS2MiniRadarHandleView>

    // 浮球 #2：独立「金手指 · 许愿」浮球与独立浮窗
    private let cheatWishPanel: NS2OverlayPanel
    private let cheatWishHost: NSHostingView<NS2CheatWishOverlayRootView>
    private let cheatWishPillDrag = NS2PillDragView()

    // 其它独立可拖动功能浮窗（路书 / 蓝图 / 画质 / 扫码）
    private var modulePanels: [NS2FloatingModule: NS2OverlayPanel] = [:]
    private weak var routeWebView: WKWebView?

    private var keyMonitor: Any?
    private var workspaceObserver: NSObjectProtocol?

    private let onLaunch: () -> Void
    private let onOpenWeb: (String) -> Void

    private(set) var mapMode: NS2MapDisplayMode = .pill
    var isExpanded: Bool { mapMode == .full }
    private(set) var isWideMap = false
    private(set) var isCheatWishExpanded = false
    private(set) var userEnabled = true
    private(set) var isVisible = false

    private let pillPanelSize = NSSize(width: 136, height: 58)
    private let miniRadarSize = NSSize(width: 256, height: 256)
    private let radarHandleSize = NSSize(width: 146, height: 62)
    private let cheatWishPillSize = NSSize(width: 172, height: 58)
    private let cheatWishWindowSize = NSSize(width: 544, height: 660)
    private let compactMapSize = NSSize(width: 520, height: 700)
    private var savedCompactOrigin: NSPoint? = nil

    private let pillOriginKey = "ns2.overlay.pill.origin"
    private let miniRadarOriginKey = "ns2.overlay.miniradar.origin"
    private let mapOriginKey = "ns2.overlay.map.origin"
    private let cheatWishPillOriginKey = "ns2.overlay.cheatwish.pill.origin"
    private let cheatWishWindowOriginKey = "ns2.overlay.cheatwish.window.origin"

    init(
        model: NS2ControlModel,
        onLaunch: @escaping () -> Void,
        onOpenWeb: @escaping (String) -> Void
    ) {
        self.model = model
        self.onLaunch = onLaunch
        self.onOpenWeb = onOpenWeb

        panel = Self.makeFloatingPanel(size: pillPanelSize)
        radarControlPanel = Self.makeFloatingPanel(size: radarHandleSize)
        cheatWishPanel = Self.makeFloatingPanel(size: cheatWishPillSize)

        // 1) 初始化地图浮球与三态地图
        var expandToRadarRef: (() -> Void)?
        var enterRadarRef: (() -> Void)?
        var collapseRef: (() -> Void)?
        var wideRef: (() -> Void)?
        var toggleModuleRef: ((NS2FloatingModule) -> Void)?
        var dockPanelRef: ((String) -> Void)?
        var mapBridgeRef: (([String: Any]) -> Void)?
        var mapWVRef: ((WKWebView) -> Void)?
        var mapDragRef: ((CGFloat, CGFloat) -> Void)?
        var mapDragEndRef: (() -> Void)?

        let rootView = NS2MapOverlayRootView(
            model: model,
            state: overlayState,
            onExpandToRadar: { expandToRadarRef?() },
            onEnterMiniRadar: { enterRadarRef?() },
            onCollapse: { collapseRef?() },
            onToggleWide: { wideRef?() },
            onToggleModule: { toggleModuleRef?($0) },
            onDockMapPanel: { dockPanelRef?($0) },
            onMapBridgeMessage: { mapBridgeRef?($0) },
            onMapWebViewReady: { mapWVRef?($0) },
            onMapDragDelta: { mapDragRef?($0, $1) },
            onMapDragEnd: { mapDragEndRef?() }
        )
        rootHost = NSHostingView(rootView: rootView)
        rootHost.autoresizingMask = [.width, .height]
        pillDrag.autoresizingMask = [.width, .height]

        let container = NSView(frame: NSRect(origin: .zero, size: pillPanelSize))
        container.autoresizingMask = [.width, .height]
        rootHost.frame = container.bounds
        pillDrag.frame = container.bounds
        container.addSubview(rootHost)
        container.addSubview(pillDrag)
        panel.contentView = container

        // 1b) 初始化圆形迷你雷达伴随迷你手柄
        var radarExpandFullRef: (() -> Void)?
        var radarCollapseRef: (() -> Void)?
        var radarDragRef: ((CGFloat, CGFloat) -> Void)?
        var radarDragEndRef: (() -> Void)?

        let radarHandleView = NS2MiniRadarHandleView(
            state: overlayState,
            onExpandToFull: { radarExpandFullRef?() },
            onCollapseToPill: { radarCollapseRef?() },
            onDragDelta: { radarDragRef?($0, $1) },
            onDragEnd: { radarDragEndRef?() }
        )
        radarControlHost = NSHostingView(rootView: radarHandleView)
        radarControlHost.autoresizingMask = [.width, .height]
        radarControlHost.frame = NSRect(origin: .zero, size: radarHandleSize)
        radarControlPanel.contentView = radarControlHost

        // 2) 初始化独立「金手指 · 许愿」第二浮球与浮窗
        var cwExpandRef: (() -> Void)?
        var cwCollapseRef: (() -> Void)?
        var cwDragRef: ((CGFloat, CGFloat) -> Void)?
        var cwDragEndRef: (() -> Void)?

        let cwRootView = NS2CheatWishOverlayRootView(
            model: model,
            state: overlayState,
            onExpand: { cwExpandRef?() },
            onCollapse: { cwCollapseRef?() },
            onDragDelta: { cwDragRef?($0, $1) },
            onDragEnd: { cwDragEndRef?() }
        )
        cheatWishHost = NSHostingView(rootView: cwRootView)
        cheatWishHost.autoresizingMask = [.width, .height]
        cheatWishPillDrag.autoresizingMask = [.width, .height]

        let cwContainer = NSView(frame: NSRect(origin: .zero, size: cheatWishPillSize))
        cwContainer.autoresizingMask = [.width, .height]
        cheatWishHost.frame = cwContainer.bounds
        cheatWishPillDrag.frame = cwContainer.bounds
        cwContainer.addSubview(cheatWishHost)
        cwContainer.addSubview(cheatWishPillDrag)
        cheatWishPanel.contentView = cwContainer

        // 绑定回调
        expandToRadarRef = { [weak self] in self?.enterMiniRadar() }
        enterRadarRef = { [weak self] in self?.enterMiniRadar() }
        collapseRef = { [weak self] in self?.collapse() }
        wideRef = { [weak self] in self?.toggleWideMap() }
        toggleModuleRef = { [weak self] mod in self?.toggleModule(mod) }
        dockPanelRef = { [weak self] name in self?.toggleMapWebPanel(name) }
        mapBridgeRef = { [weak self] msg in self?.handleMapBridgeMessage(msg) }
        mapWVRef = { [weak self] wv in
            self?.mapWebView = wv
            self?.syncWebMiniRadarState()
        }
        mapDragRef = { [weak self] dx, dy in self?.dragMapPanel(dx: dx, dy: dy) }
        mapDragEndRef = { [weak self] in self?.persistMapOrigin() }

        pillDrag.onClick = { [weak self] in self?.enterMiniRadar() }
        pillDrag.onDragDelta = { [weak self] dx, dy in self?.dragPill(dx: dx, dy: dy) }
        pillDrag.onDragEnd = { [weak self] in self?.persistPillOrigin() }

        radarExpandFullRef = { [weak self] in self?.expand() }
        radarCollapseRef = { [weak self] in self?.collapse() }
        radarDragRef = { [weak self] dx, dy in self?.dragMiniRadar(dx: dx, dy: dy) }
        radarDragEndRef = { [weak self] in self?.persistMiniRadarOrigin() }

        cwExpandRef = { [weak self] in self?.expandCheatWish() }
        cwCollapseRef = { [weak self] in self?.collapseCheatWish() }
        cwDragRef = { [weak self] dx, dy in self?.dragCheatWishWindow(dx: dx, dy: dy) }
        cwDragEndRef = { [weak self] in self?.persistCheatWishWindowOrigin() }

        cheatWishPillDrag.onClick = { [weak self] in self?.expandCheatWish() }
        cheatWishPillDrag.onDragDelta = { [weak self] dx, dy in self?.dragCheatWishPill(dx: dx, dy: dy) }
        cheatWishPillDrag.onDragEnd = { [weak self] in self?.persistCheatWishPillOrigin() }

        panel.setFrame(defaultPillFrame(), display: true)
        cheatWishPanel.setFrame(defaultCheatWishPillFrame(), display: true)
        installEscMonitor()
        installAppFollowObserver()

        model.onGameStateChange = { [weak self] in
            DispatchQueue.main.async { self?.syncVisibilityWithFrontApp() }
        }
        model.startPolling()
        syncVisibilityWithFrontApp()
    }

    deinit {
        if let keyMonitor {
            NSEvent.removeMonitor(keyMonitor)
        }
        if let workspaceObserver {
            NSWorkspace.shared.notificationCenter.removeObserver(workspaceObserver)
        }
        radarControlPanel.orderOut(nil)
        cheatWishPanel.orderOut(nil)
        for p in modulePanels.values {
            p.orderOut(nil)
        }
    }

    var onGameStarted: (() -> Void)?
    private var lastGameRunning = false

    private static func makeFloatingPanel(size: NSSize) -> NS2OverlayPanel {
        let p = NS2OverlayPanel(
            contentRect: NSRect(origin: .zero, size: size),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        p.level = .floating
        p.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        p.isOpaque = false
        p.backgroundColor = .clear
        p.hasShadow = false
        p.isReleasedWhenClosed = false
        p.hidesOnDeactivate = false
        p.isMovable = false
        p.isMovableByWindowBackground = false
        return p
    }

    // MARK: - 前台跟随（TOTK2 前台或任意助手浮窗为 keyWindow 时显示，切走自动统一隐藏，切回自动恢复）
    func syncVisibilityWithFrontApp() {
        if model.gameRunning && !lastGameRunning {
            lastGameRunning = true
            onGameStarted?()
        } else if !model.gameRunning && lastGameRunning {
            lastGameRunning = false
        }
        guard userEnabled, model.gameRunning else {
            hideAllPanels()
            return
        }
        let front = NSWorkspace.shared.frontmostApplication
        let frontPid = front?.processIdentifier ?? -1

        let isGameFront: Bool = {
            if let gpid = model.gamePid, frontPid == gpid { return true }
            if let execName = front?.executableURL?.lastPathComponent, execName == "TOTK2" { return true }
            return false
        }()

        let isAnyOverlayKey: Bool = {
            if panel.isKeyWindow || radarControlPanel.isKeyWindow || cheatWishPanel.isKeyWindow { return true }
            return modulePanels.values.contains { $0.isKeyWindow }
        }()

        if isGameFront || isAnyOverlayKey {
            showAllActivePanels()
        } else {
            hideAllPanels()
        }
    }

    private func showAllActivePanels(forceReorder: Bool = false) {
        guard !isVisible || forceReorder || !panel.isVisible || !cheatWishPanel.isVisible else { return }
        isVisible = true
        panel.orderFrontRegardless()
        if mapMode == .miniRadar {
            radarControlPanel.orderFrontRegardless()
        }
        cheatWishPanel.orderFrontRegardless()
        for mod in overlayState.openModules {
            modulePanels[mod]?.orderFrontRegardless()
        }
    }

    func refreshOverlayOrder() {
        guard userEnabled, model.gameRunning else { return }
        showAllActivePanels(forceReorder: true)
    }

    private func hideAllPanels() {
        guard isVisible else { return }
        isVisible = false
        panel.orderOut(nil)
        radarControlPanel.orderOut(nil)
        cheatWishPanel.orderOut(nil)
        for p in modulePanels.values {
            p.orderOut(nil)
        }
    }

    func toggleVisible() {
        userEnabled.toggle()
        if userEnabled {
            syncVisibilityWithFrontApp()
            if !isVisible && !model.gameRunning {
                model.showNotice("悬浮入口已开启，启动游戏后自动跟随游戏窗口显示")
            }
        } else {
            hideAllPanels()
        }
    }

    // MARK: - 独立「金手指 · 许愿」浮球展开 / 收起
    func expandCheatWish() {
        guard !isCheatWishExpanded else { return }
        isCheatWishExpanded = true
        model.refresh()
        if overlayState.cheatWishTab == .wish {
            model.loadWishCatalogIfNeeded()
        }
        cheatWishPillDrag.isHidden = true
        cheatWishPanel.setFrame(restoredCheatWishWindowFrame(), display: true)
        syncCheatWishRailEdge()
        overlayState.cheatWishExpanded = true
        if isVisible {
            cheatWishPanel.makeKeyAndOrderFront(nil)
        }
    }

    private func syncCheatWishRailEdge() {
        guard isCheatWishExpanded else { return }
        let vf = activeVisibleFrame(for: cheatWishPanel)
        let onRight = cheatWishPanel.frame.midX >= vf.midX
        if overlayState.cheatWishRailOnRight != onRight {
            overlayState.cheatWishRailOnRight = onRight
        }
    }

    func collapseCheatWish() {
        guard isCheatWishExpanded else { return }
        persistCheatWishWindowOrigin()
        isCheatWishExpanded = false
        overlayState.cheatWishExpanded = false
        cheatWishPillDrag.isHidden = false
        cheatWishPanel.setFrame(defaultCheatWishPillFrame(), display: true)
    }

    // MARK: - 地图三态切换（悬浮球 ↔ 50% 透明圆形迷你雷达 ↔ iPhone Duo 竖向侧边栏完整地图）
    func enterMiniRadar() {
        guard mapMode != .miniRadar else { return }
        if mapMode == .full && !isWideMap {
            persistMapOrigin()
        }
        mapMode = .miniRadar
        isWideMap = false
        overlayState.isWideMap = false
        overlayState.activeMapWebPanel = nil
        overlayState.mapMode = .miniRadar
        model.refresh()

        let radarFrame = restoredMiniRadarFrame()
        pillDrag.isHidden = true
        panel.ignoresMouseEvents = true
        panel.setFrame(radarFrame, display: true)
        positionRadarHandle(for: radarFrame)
        syncWebMiniRadarState()

        if isVisible {
            panel.orderFrontRegardless()
            radarControlPanel.orderFrontRegardless()
        }
    }

    func expand() {
        guard mapMode != .full else { return }
        if mapMode == .miniRadar {
            persistMiniRadarOrigin()
            radarControlPanel.orderOut(nil)
        }
        mapMode = .full
        isWideMap = false
        overlayState.isWideMap = false
        overlayState.mapMode = .full
        model.refresh()

        let frame = restoredCompactMapFrame()
        pillDrag.isHidden = true
        panel.ignoresMouseEvents = false
        panel.setFrame(frame, display: true)
        syncMapRailEdge()
        syncWebMiniRadarState()
        panel.makeKeyAndOrderFront(nil)
    }

    func collapse(animated: Bool = true) {
        guard mapMode != .pill else { return }
        if mapMode == .full && !isWideMap {
            persistMapOrigin()
        } else if mapMode == .miniRadar {
            persistMiniRadarOrigin()
        }
        radarControlPanel.orderOut(nil)
        panel.ignoresMouseEvents = false
        mapMode = .pill
        isWideMap = false
        overlayState.isWideMap = false
        overlayState.mapMode = .pill
        pillDrag.isHidden = false

        // 1+2 联动：收起地图后悬浮胶囊保留在原位，已打开的独立功能浮窗与工具箱继续独立存在
        panel.setFrame(defaultPillFrame(), display: true)
    }

    private func syncWebMiniRadarState() {
        guard mapMode != .pill else { return }
        let flag = (mapMode == .miniRadar) ? "true" : "false"
        let js = "window.NS2Bridge && window.NS2Bridge.setMiniRadar(\(flag))"
        mapWebView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func syncMapRailEdge() {
        guard mapMode == .full else { return }
        let vf = activeVisibleFrame()
        let onRight = panel.frame.midX >= vf.midX
        if overlayState.mapRailOnRight != onRight {
            overlayState.mapRailOnRight = onRight
        }
    }

    private func toggleWideMap() {
        guard mapMode == .full else { return }
        isWideMap.toggle()
        overlayState.isWideMap = isWideMap

        let vf = activeVisibleFrame()
        if isWideMap {
            savedCompactOrigin = panel.frame.origin
            let w = min(max(vf.width * 0.78, 760), vf.width - 28)
            let h = min(max(vf.height * 0.84, 560), vf.height - 24)
            let x = vf.midX - w / 2
            let y = vf.midY - h / 2
            panel.setFrame(NSRect(x: x, y: y, width: w, height: h), display: true, animate: true)
        } else {
            let size = compactMapSizeFor(vf)
            let origin = savedCompactOrigin ?? restoredCompactMapFrame().origin
            let clamped = clampOrigin(origin, size: size, in: vf)
            panel.setFrame(NSRect(origin: clamped, size: size), display: true, animate: true)
        }
        syncMapRailEdge()
    }

    // MARK: - 独立可拖动液态玻璃浮窗管理
    func toggleModule(_ module: NS2FloatingModule) {
        if overlayState.openModules.contains(module) {
            closeModule(module)
        } else {
            openModule(module)
        }
    }

    func openModule(_ module: NS2FloatingModule, routeRegion: Int? = nil) {
        if let routeRegion, module == .route {
            overlayState.routeInitialRegion = routeRegion
            if let wv = routeWebView {
                wv.evaluateJavaScript("window.StepGuide && window.StepGuide.openRegion(\(routeRegion))", completionHandler: nil)
            }
        }
        if module == .wish {
            model.loadWishCatalogIfNeeded()
        }
        model.refresh()

        let modPanel: NS2OverlayPanel
        if let existing = modulePanels[module] {
            modPanel = existing
        } else {
            let size = NSSize(width: module.defaultSize.width + 16, height: module.defaultSize.height + 16)
            modPanel = Self.makeFloatingPanel(size: size)
            let root = NS2ModulePanelRootView(
                module: module,
                model: model,
                state: overlayState,
                onClose: { [weak self] in self?.closeModule(module) },
                onDragDelta: { [weak self] dx, dy in self?.dragModulePanel(module, dx: dx, dy: dy) },
                onDragEnd: { [weak self] in self?.persistModuleOrigin(module) },
                onRouteBridgeMessage: { [weak self] msg in self?.handleRouteBridgeMessage(msg) },
                onRouteWebViewReady: { [weak self] wv in self?.routeWebView = wv }
            )
            let host = NSHostingView(rootView: root)
            host.autoresizingMask = [.width, .height]
            host.frame = NSRect(origin: .zero, size: size)
            modPanel.contentView = host
            modulePanels[module] = modPanel

            let frame = initialFrameForModule(module, size: size)
            modPanel.setFrame(frame, display: true)
        }

        overlayState.openModules.insert(module)
        if isVisible {
            modPanel.makeKeyAndOrderFront(nil)
        }
    }

    func closeModule(_ module: NS2FloatingModule) {
        overlayState.openModules.remove(module)
        modulePanels[module]?.orderOut(nil)
    }

    // MARK: - 原生侧边栏 ↔ 纯净地图 WKWebView 双向桥接 + 路书独立浮窗联动
    private func toggleMapWebPanel(_ name: String) {
        let js = "window.NS2Bridge && window.NS2Bridge.togglePanel('\(name)')"
        mapWebView?.evaluateJavaScript(js, completionHandler: nil)
    }

    private func handleMapBridgeMessage(_ msg: [String: Any]) {
        guard let type = msg["type"] as? String else { return }
        switch type {
        case "mapReady":
            syncWebMiniRadarState()
        case "panelChanged":
            let panelName = (msg["panel"] as? String) ?? ""
            overlayState.activeMapWebPanel = panelName.isEmpty ? nil : panelName
        case "openRoutePanel":
            let rid = msg["regionId"] as? Int
            openModule(.route, routeRegion: rid)
        default:
            break
        }
    }

    private func handleRouteBridgeMessage(_ msg: [String: Any]) {
        guard let type = msg["type"] as? String, type == "routeStepChanged" else { return }
        guard let data = try? JSONSerialization.data(withJSONObject: msg, options: []),
              let jsonStr = String(data: data, encoding: .utf8) else { return }
        let js = "window.NS2Bridge && window.NS2Bridge.focusRouteStep(\(jsonStr))"
        mapWebView?.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - X/Y 自由拖动、屏幕钳制、UserDefaults 持久化与智能对侧避让
    private func dragPill(dx: CGFloat, dy: CGFloat) {
        guard mapMode == .pill else { return }
        let vf = activeVisibleFrame(for: panel)
        let next = clampOrigin(NSPoint(x: panel.frame.origin.x + dx, y: panel.frame.origin.y + dy), size: panel.frame.size, in: vf)
        panel.setFrameOrigin(next)
    }

    private func dragMiniRadar(dx: CGFloat, dy: CGFloat) {
        guard mapMode == .miniRadar else { return }
        let vf = activeVisibleFrame(for: panel)
        let next = clampOrigin(NSPoint(x: panel.frame.origin.x + dx, y: panel.frame.origin.y + dy), size: panel.frame.size, in: vf)
        panel.setFrameOrigin(next)
        positionRadarHandle(for: panel.frame)
    }

    private func positionRadarHandle(for radarFrame: NSRect) {
        let vf = activeVisibleFrame(for: panel)
        let rawOrigin = NSPoint(
            x: radarFrame.maxX - radarHandleSize.width + 8,
            y: radarFrame.maxY - radarHandleSize.height + 10
        )
        let clamped = clampOrigin(rawOrigin, size: radarHandleSize, in: vf)
        radarControlPanel.setFrame(NSRect(origin: clamped, size: radarHandleSize), display: true)
    }

    private func dragMapPanel(dx: CGFloat, dy: CGFloat) {
        guard mapMode == .full else { return }
        let vf = activeVisibleFrame(for: panel)
        let next = clampOrigin(NSPoint(x: panel.frame.origin.x + dx, y: panel.frame.origin.y + dy), size: panel.frame.size, in: vf)
        panel.setFrameOrigin(next)
        syncMapRailEdge()
    }

    private func dragCheatWishPill(dx: CGFloat, dy: CGFloat) {
        guard !isCheatWishExpanded else { return }
        let vf = activeVisibleFrame(for: cheatWishPanel)
        let next = clampOrigin(NSPoint(x: cheatWishPanel.frame.origin.x + dx, y: cheatWishPanel.frame.origin.y + dy), size: cheatWishPanel.frame.size, in: vf)
        cheatWishPanel.setFrameOrigin(next)
    }

    private func dragCheatWishWindow(dx: CGFloat, dy: CGFloat) {
        guard isCheatWishExpanded else { return }
        let vf = activeVisibleFrame(for: cheatWishPanel)
        let next = clampOrigin(NSPoint(x: cheatWishPanel.frame.origin.x + dx, y: cheatWishPanel.frame.origin.y + dy), size: cheatWishPanel.frame.size, in: vf)
        cheatWishPanel.setFrameOrigin(next)
        syncCheatWishRailEdge()
    }

    private func dragModulePanel(_ module: NS2FloatingModule, dx: CGFloat, dy: CGFloat) {
        guard let modPanel = modulePanels[module] else { return }
        let vf = activeVisibleFrame(for: modPanel)
        let next = clampOrigin(NSPoint(x: modPanel.frame.origin.x + dx, y: modPanel.frame.origin.y + dy), size: modPanel.frame.size, in: vf)
        modPanel.setFrameOrigin(next)
    }

    private func persistPillOrigin() {
        guard mapMode == .pill else { return }
        saveOrigin(panel.frame.origin, forKey: pillOriginKey)
    }

    private func persistMiniRadarOrigin() {
        guard mapMode == .miniRadar else { return }
        saveOrigin(panel.frame.origin, forKey: miniRadarOriginKey)
    }

    private func persistMapOrigin() {
        guard mapMode == .full, !isWideMap else { return }
        saveOrigin(panel.frame.origin, forKey: mapOriginKey)
    }

    private func persistCheatWishPillOrigin() {
        guard !isCheatWishExpanded else { return }
        saveOrigin(cheatWishPanel.frame.origin, forKey: cheatWishPillOriginKey)
    }

    private func persistCheatWishWindowOrigin() {
        guard isCheatWishExpanded else { return }
        saveOrigin(cheatWishPanel.frame.origin, forKey: cheatWishWindowOriginKey)
    }

    private func persistModuleOrigin(_ module: NS2FloatingModule) {
        guard let modPanel = modulePanels[module] else { return }
        saveOrigin(modPanel.frame.origin, forKey: module.defaultsKey)
    }

    private func saveOrigin(_ pt: NSPoint, forKey key: String) {
        UserDefaults.standard.set([Double(pt.x), Double(pt.y)], forKey: key)
    }

    private func loadOrigin(forKey key: String) -> NSPoint? {
        guard let arr = UserDefaults.standard.array(forKey: key) as? [Double], arr.count == 2 else {
            return nil
        }
        return NSPoint(x: arr[0], y: arr[1])
    }

    private func defaultPillFrame() -> NSRect {
        let vf = activeVisibleFrame()
        if let saved = loadOrigin(forKey: pillOriginKey) {
            return NSRect(origin: clampOrigin(saved, size: pillPanelSize, in: vf), size: pillPanelSize)
        }
        let x = vf.maxX - pillPanelSize.width - 12
        let y = vf.minY + (vf.height - pillPanelSize.height) * 0.58
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: pillPanelSize, in: vf), size: pillPanelSize)
    }

    private func restoredMiniRadarFrame() -> NSRect {
        let vf = activeVisibleFrame()
        if let saved = loadOrigin(forKey: miniRadarOriginKey) {
            return NSRect(origin: clampOrigin(saved, size: miniRadarSize, in: vf), size: miniRadarSize)
        }
        // 默认锚定在右下角，与王国之泪原生小地图区域一致
        let x = vf.maxX - miniRadarSize.width - 20
        let y = vf.minY + 24
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: miniRadarSize, in: vf), size: miniRadarSize)
    }

    private func defaultCheatWishPillFrame() -> NSRect {
        let vf = activeVisibleFrame()
        if let saved = loadOrigin(forKey: cheatWishPillOriginKey) {
            return NSRect(origin: clampOrigin(saved, size: cheatWishPillSize, in: vf), size: cheatWishPillSize)
        }
        let mainPill = defaultPillFrame()
        let x = vf.maxX - cheatWishPillSize.width - 12
        let y = mainPill.minY - cheatWishPillSize.height - 10
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: cheatWishPillSize, in: vf), size: cheatWishPillSize)
    }

    private func restoredCheatWishWindowFrame() -> NSRect {
        let vf = activeVisibleFrame()
        let size = NSSize(
            width: min(cheatWishWindowSize.width, vf.width - 28),
            height: min(cheatWishWindowSize.height, vf.height - 28)
        )
        if let saved = loadOrigin(forKey: cheatWishWindowOriginKey) {
            return NSRect(origin: clampOrigin(saved, size: size, in: vf), size: size)
        }
        let mapIsOnRight = panel.frame.midX >= vf.midX
        let x = mapIsOnRight ? (vf.minX + 18) : (vf.maxX - size.width - 18)
        let y = vf.midY - size.height / 2
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: size, in: vf), size: size)
    }

    private func compactMapSizeFor(_ vf: NSRect) -> NSSize {
        let w = min(compactMapSize.width, vf.width - 32)
        let h = max(min(vf.height * 0.84, vf.height - 28), 520)
        return NSSize(width: w, height: h)
    }

    private func restoredCompactMapFrame() -> NSRect {
        let vf = activeVisibleFrame()
        let size = compactMapSizeFor(vf)
        if let saved = loadOrigin(forKey: mapOriginKey) {
            return NSRect(origin: clampOrigin(saved, size: size, in: vf), size: size)
        }
        let x = vf.maxX - size.width - 10
        let y = vf.midY - size.height / 2
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: size, in: vf), size: size)
    }

    private func initialFrameForModule(_ module: NS2FloatingModule, size: NSSize) -> NSRect {
        let vf = activeVisibleFrame()
        let clampedSize = NSSize(width: min(size.width, vf.width - 28), height: min(size.height, vf.height - 28))
        if let saved = loadOrigin(forKey: module.defaultsKey) {
            return NSRect(origin: clampOrigin(saved, size: clampedSize, in: vf), size: clampedSize)
        }

        // 智能对侧避让：地图在右半屏则开在左侧，地图在左半屏则开在右侧，多窗微偏移避免完全重合
        let mapMidX = panel.frame.midX
        let mapIsOnRight = mapMidX >= vf.midX
        let cascade = CGFloat(overlayState.openModules.count % 4) * 24
        let x = mapIsOnRight
            ? (vf.minX + 18 + cascade)
            : (vf.maxX - clampedSize.width - 18 - cascade)
        let y = vf.midY - clampedSize.height / 2 - cascade * 0.5
        return NSRect(origin: clampOrigin(NSPoint(x: x, y: y), size: clampedSize, in: vf), size: clampedSize)
    }

    private func clampOrigin(_ pt: NSPoint, size: NSSize, in vf: NSRect) -> NSPoint {
        let margin: CGFloat = 6
        let minX = vf.minX + margin
        let maxX = max(minX, vf.maxX - size.width - margin)
        let minY = vf.minY + margin
        let maxY = max(minY, vf.maxY - size.height - margin)
        return NSPoint(
            x: min(max(pt.x, minX), maxX),
            y: min(max(pt.y, minY), maxY)
        )
    }

    private func activeVisibleFrame(for target: NSWindow? = nil) -> NSRect {
        target?.screen?.visibleFrame
            ?? NSScreen.main?.visibleFrame
            ?? NSScreen.screens.first?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    }

    private func installAppFollowObserver() {
        workspaceObserver = NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.syncVisibilityWithFrontApp()
        }
    }

    private func installEscMonitor() {
        keyMonitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
            guard let self, event.keyCode == 53 else { return event }
            if let win = event.window {
                if win == self.cheatWishPanel && self.isCheatWishExpanded {
                    self.collapseCheatWish()
                    return nil
                }
                if win == self.radarControlPanel && self.mapMode == .miniRadar {
                    self.collapse()
                    return nil
                }
                // Esc 仅关闭当前获得焦点的那个独立浮窗
                for (mod, modPanel) in self.modulePanels where modPanel == win && self.overlayState.openModules.contains(mod) {
                    self.closeModule(mod)
                    return nil
                }
                if win == self.panel && self.mapMode == .full {
                    self.collapse()
                    return nil
                }
            }
            return event
        }
    }
}
