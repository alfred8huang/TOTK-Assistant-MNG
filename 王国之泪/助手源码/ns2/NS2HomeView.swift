import AppKit
import SwiftUI

// 王国之泪 NS2 · 原生液态玻璃主页与控制中心容器

struct NS2HomeActions {
    var open: (String) -> Void
    var openWeb: (String) -> Void
    var start: () -> Void
}

final class NS2HomeModel: ObservableObject {
    @Published var hint = "实时定位与锁帧控制已就绪"
    @Published var graphicsChip = "画质 · 原生"
    @Published var chip = "锁帧 · 自动"
    @Published var cheatChip: String? = nil
    @Published var lanChip: String? = nil
    @Published var statusBadge: String? = nil
    @Published var starting = false
    @Published var activeSection: NS2ControlTab? = nil
    @Published var titleWidth: CGFloat = 0
    @Published var hoveredDock: String? = nil
    var background: Image?
}

// MARK: - 液态玻璃
private extension View {
    @ViewBuilder
    func ns2LiquidGlass<S: InsettableShape>(_ shape: S, tint: Color? = nil, interactive: Bool = false) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            if let tint {
                if interactive {
                    self.glassEffect(.regular.tint(tint).interactive(), in: shape)
                } else {
                    self.glassEffect(.regular.tint(tint), in: shape)
                }
            } else if interactive {
                self.glassEffect(.regular.interactive(), in: shape)
            } else {
                self.glassEffect(.regular, in: shape)
            }
        } else {
            self.ns2FallbackGlass(shape, tint: tint)
        }
        #else
        self.ns2FallbackGlass(shape, tint: tint)
        #endif
    }

    @ViewBuilder
    func ns2GlassContainer(spacing: CGFloat = 16) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) { self }
        } else {
            self
        }
        #else
        self
        #endif
    }

    func ns2FallbackGlass<S: InsettableShape>(_ shape: S, tint: Color?) -> some View {
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill((tint ?? Color.white).opacity(tint == nil ? 0.06 : 0.22)))
            .overlay(
                shape.strokeBorder(
                    LinearGradient(
                        colors: [Color.white.opacity(0.9), Color.white.opacity(0.12), Color.white.opacity(0.55)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1.2
                )
            )
            .shadow(color: Color.black.opacity(0.28), radius: 18, x: 0, y: 10)
    }
}

// MARK: - 三角圣力
private struct NS2Triforce: Shape {
    func path(in r: CGRect) -> Path {
        var p = Path()
        let tw = r.width / 2, th = r.height / 2
        p.move(to: CGPoint(x: r.midX, y: r.minY))
        p.addLine(to: CGPoint(x: r.midX - tw / 2, y: r.minY + th))
        p.addLine(to: CGPoint(x: r.midX + tw / 2, y: r.minY + th))
        p.closeSubpath()
        p.move(to: CGPoint(x: r.minX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.minX + tw, y: r.maxY))
        p.addLine(to: CGPoint(x: r.minX + tw / 2, y: r.minY + th))
        p.closeSubpath()
        p.move(to: CGPoint(x: r.midX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
        p.addLine(to: CGPoint(x: r.midX + tw / 2, y: r.minY + th))
        p.closeSubpath()
        return p
    }
}

// MARK: - 等宽拉伸副标题
private struct NS2JustifiedText: View {
    let text: String
    let size: CGFloat
    let weight: Font.Weight
    let width: CGFloat
    var mono = false
    var color: Color = .white

    var body: some View {
        let chars = Array(text)
        HStack(spacing: 0) {
            ForEach(0..<chars.count, id: \.self) { i in
                Text(String(chars[i]))
                    .font(.system(size: size, weight: weight, design: mono ? .monospaced : .default))
                if i < chars.count - 1 { Spacer(minLength: 0) }
            }
        }
        .frame(width: width > 1 ? width : nil)
        .foregroundColor(color)
        .shadow(color: Color(red: 0.25, green: 0.14, blue: 0.02).opacity(0.9), radius: 0, x: 0, y: 1.5)
        .shadow(color: Color.black.opacity(0.85), radius: 2.5, x: 0, y: 2)
        .shadow(color: Color(red: 0.01, green: 0.05, blue: 0.11).opacity(0.95), radius: 10)
        .shadow(color: Color(red: 0.01, green: 0.05, blue: 0.11).opacity(0.7), radius: 22)
    }
}

private struct NS2TitleWidthKey: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}

// MARK: - 金色边框与左纳乌风图标
private let ns2Gold1 = Color(red: 0.94, green: 0.81, blue: 0.48)
private let ns2Gold2 = Color(red: 0.75, green: 0.54, blue: 0.18)
private let ns2Gold3 = Color(red: 0.48, green: 0.33, blue: 0.10)
private let ns2IconGold = Color(red: 0.96, green: 0.85, blue: 0.55)

private enum NS2ZKind { case map, book, sword, gear, phone, chest, play }
private enum NS2ZPart { case line, soft, solid }

private struct NS2ZGlyph: Shape {
    let kind: NS2ZKind
    let part: NS2ZPart

    func path(in r: CGRect) -> Path {
        let s = min(r.width, r.height) / 48
        let ox = r.midX - 24 * s, oy = r.midY - 24 * s
        func P(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: ox + x * s, y: oy + y * s) }
        func arc(_ p: inout Path, _ cx: CGFloat, _ cy: CGFloat, _ rad: CGFloat, _ a0: CGFloat, _ a1: CGFloat) {
            let n = 14
            for i in 0...n {
                let a = (a0 + (a1 - a0) * CGFloat(i) / CGFloat(n)) * .pi / 180
                let pt = P(cx + rad * cos(a), cy + rad * sin(a))
                if i == 0 { p.move(to: pt) } else { p.addLine(to: pt) }
            }
        }
        func circle(_ p: inout Path, _ cx: CGFloat, _ cy: CGFloat, _ rad: CGFloat) {
            p.addEllipse(in: CGRect(x: ox + (cx - rad) * s, y: oy + (cy - rad) * s, width: rad * 2 * s, height: rad * 2 * s))
        }
        func poly(_ p: inout Path, _ pts: [(CGFloat, CGFloat)], close: Bool = true) {
            for (i, q) in pts.enumerated() {
                if i == 0 { p.move(to: P(q.0, q.1)) } else { p.addLine(to: P(q.0, q.1)) }
            }
            if close { p.closeSubpath() }
        }
        func rrect(_ p: inout Path, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat) {
            p.addRoundedRect(
                in: CGRect(x: ox + x * s, y: oy + y * s, width: w * s, height: h * s),
                cornerSize: CGSize(width: rad * s, height: rad * s)
            )
        }
        var p = Path()
        switch (kind, part) {
        case (.map, .line):
            circle(&p, 24, 24, 17)
            for (a, b, c, d) in [(24, 2.5, 24, 8), (24, 40, 24, 45.5), (2.5, 24, 8, 24), (40, 24, 45.5, 24)] as [(CGFloat, CGFloat, CGFloat, CGFloat)] {
                p.move(to: P(a, b)); p.addLine(to: P(c, d))
            }
        case (.map, .soft): poly(&p, [(24, 11.5), (29, 24), (24, 36.5), (19, 24)])
        case (.map, .solid): circle(&p, 24, 24, 2.8)
        case (.book, .line):
            p.move(to: P(5.5, 11.5))
            p.addQuadCurve(to: P(24, 13), control: P(15, 8.5))
            p.addQuadCurve(to: P(42.5, 11.5), control: P(33, 8.5))
            p.addLine(to: P(42.5, 37.5))
            p.addQuadCurve(to: P(24, 39), control: P(33, 34.5))
            p.addQuadCurve(to: P(5.5, 37.5), control: P(15, 34.5))
            p.closeSubpath()
            p.move(to: P(24, 13)); p.addLine(to: P(24, 39))
        case (.book, .soft): poly(&p, [(33.5, 17.5), (38, 25.5), (29, 25.5)])
        case (.sword, .line):
            poly(&p, [(24, 2.5), (29.5, 11), (29.5, 29.5), (18.5, 29.5), (18.5, 11)])
            rrect(&p, 9, 29.5, 30, 5, 0.6)
            poly(&p, [(21, 34.5), (21, 41), (27, 41), (27, 34.5)], close: false)
        case (.sword, .soft): poly(&p, [(24, 2.5), (29.5, 11), (29.5, 29.5), (18.5, 29.5), (18.5, 11)])
        case (.sword, .solid): circle(&p, 24, 44, 2.4)
        case (.gear, .line):
            circle(&p, 24, 24, 12.4)
        case (.gear, .soft):
            circle(&p, 24, 24, 4.6)
        case (.gear, .solid):
            for i in 0..<8 {
                let a = CGFloat(i) * .pi / 4
                let ca = cos(a), sa = sin(a)
                let r0: CGFloat = 13.5, r1: CGFloat = 20, hw: CGFloat = 2.7
                let pts: [(CGFloat, CGFloat)] = [
                    (24 + r0 * ca - hw * sa, 24 + r0 * sa + hw * ca),
                    (24 + r1 * ca - hw * sa, 24 + r1 * sa + hw * ca),
                    (24 + r1 * ca + hw * sa, 24 + r1 * sa - hw * ca),
                    (24 + r0 * ca + hw * sa, 24 + r0 * sa - hw * ca)
                ]
                poly(&p, pts)
            }
        case (.phone, .line):
            rrect(&p, 14.5, 5, 19, 38, 4.5)
            p.move(to: P(21, 37)); p.addLine(to: P(27, 37))
            arc(&p, 32.3, 23, 9, -41.8, 41.8)
            arc(&p, 32.38, 23, 16, -43.4, 43.4)
            arc(&p, 15.7, 23, 9, 138.2, 221.8)
            arc(&p, 15.62, 23, 16, 136.6, 223.4)
        case (.phone, .solid): circle(&p, 24, 12, 1.6)
        case (.chest, .line):
            rrect(&p, 6, 24, 36, 16, 2.5)
            p.move(to: P(6, 24))
            p.addQuadCurve(to: P(24, 9), control: P(6, 9))
            p.addQuadCurve(to: P(42, 24), control: P(42, 9))
        case (.chest, .soft): rrect(&p, 20, 20.5, 8, 9.5, 1.8)
        case (.chest, .solid): circle(&p, 24, 25, 1.4)
        case (.play, .line): circle(&p, 24, 24, 18)
        case (.play, .solid): poly(&p, [(20, 15), (34, 24), (20, 33)])
        default: break
        }
        return p
    }
}

private struct NS2ZIcon: View {
    let kind: NS2ZKind
    var color: Color = ns2IconGold
    var lineWidth: CGFloat = 2.9

    var body: some View {
        GeometryReader { g in
            let u = min(g.size.width, g.size.height) / 48
            ZStack {
                NS2ZGlyph(kind: kind, part: .soft).fill(color.opacity(0.28))
                NS2ZGlyph(kind: kind, part: .line)
                    .stroke(color, style: StrokeStyle(lineWidth: lineWidth * u, lineCap: .round, lineJoin: .round))
                NS2ZGlyph(kind: kind, part: .solid).fill(color)
            }
            .shadow(color: Color(red: 0.35, green: 0.2, blue: 0.04).opacity(0.55), radius: 0, x: 0, y: u * 1)
            .shadow(color: ns2Gold1.opacity(0.4), radius: u * 3.5)
        }
    }
}

private struct NS2GoldFrame<S: InsettableShape>: View {
    let shape: S
    var corners = true
    var glow = false

    var body: some View {
        ZStack {
            shape.strokeBorder(
                LinearGradient(colors: [ns2Gold1, ns2Gold2, ns2Gold3, ns2Gold1], startPoint: .topLeading, endPoint: .bottomTrailing),
                lineWidth: 1.7
            )
            shape.inset(by: 5).stroke(ns2Gold2.opacity(0.4), lineWidth: 0.9)
            if corners {
                GeometryReader { g in
                    Path { p in
                        let w = g.size.width, h = g.size.height, a: CGFloat = 12, b: CGFloat = 16, L: CGFloat = 13
                        for (x, y, dx, dy) in [(b, a, 1.0, 1.0), (w - b, a, -1.0, 1.0), (b, h - a, 1.0, -1.0), (w - b, h - a, -1.0, -1.0)] as [(CGFloat, CGFloat, CGFloat, CGFloat)] {
                            p.move(to: CGPoint(x: x, y: y)); p.addLine(to: CGPoint(x: x + dx * L, y: y))
                            p.move(to: CGPoint(x: x - dx * (b - a), y: y + dy * (b - a)))
                            p.addLine(to: CGPoint(x: x - dx * (b - a), y: y + dy * (b - a + L)))
                        }
                    }
                    .stroke(ns2Gold1.opacity(0.85), style: StrokeStyle(lineWidth: 1.8, lineCap: .round))
                }
            }
        }
        .shadow(color: glow ? ns2Gold1.opacity(0.55) : .clear, radius: 14)
        .allowsHitTesting(false)
    }
}

// MARK: - 底部核心入口液态玻璃按钮
private struct NS2DockButton: View {
    @ObservedObject var model: NS2HomeModel
    let title: String
    let kind: NS2ZKind
    let size: CGFloat
    let action: () -> Void

    var body: some View {
        let hovering = (model.hoveredDock == title)
        let shape = RoundedRectangle(cornerRadius: size * 0.26, style: .continuous)
        Button(action: action) {
            ZStack {
                NS2ZIcon(kind: kind)
                    .frame(width: size * 0.46, height: size * 0.46)
                    .offset(y: hovering ? -size * 0.13 : -size * 0.10)
                VStack {
                    Spacer()
                    Text(title)
                        .font(.system(size: 12.5, weight: .semibold))
                        .foregroundColor(ns2IconGold)
                        .opacity(hovering ? 1 : 0.88)
                        .padding(.bottom, size * 0.11)
                }
            }
            .frame(width: size, height: size)
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .ns2LiquidGlass(
            shape,
            tint: hovering ? Color(red: 0.95, green: 0.75, blue: 0.3).opacity(0.22) : Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.32),
            interactive: true
        )
        .overlay(NS2GoldFrame(shape: shape, glow: hovering))
        .scaleEffect(hovering ? 1.06 : 1)
        .animation(.spring(response: 0.3, dampingFraction: 0.7), value: hovering)
        .onHover { isIn in model.hoveredDock = isIn ? title : (model.hoveredDock == title ? nil : model.hoveredDock) }
    }
}

// MARK: - NS2 原生首页
struct NS2HomeView: View {
    @ObservedObject var model: NS2HomeModel
    @ObservedObject var controlModel: NS2ControlModel
    let actions: NS2HomeActions

    private let gold = Color(red: 0.91, green: 0.84, blue: 0.63)
    private func clamp(_ v: CGFloat, _ lo: CGFloat, _ hi: CGFloat) -> CGFloat { min(max(v, lo), hi) }

    var body: some View {
        GeometryReader { g in
            ZStack {
                backdrop(w: g.size.width, h: g.size.height)

                if model.activeSection != nil {
                    NS2ControlCenterView(
                        model: controlModel,
                        isDrawer: false,
                        onBack: {
                            withAnimation(.easeInOut(duration: 0.18)) {
                                model.activeSection = nil
                            }
                        },
                        onLaunch: actions.start,
                        onOpenWeb: actions.openWeb
                    )
                    .padding(.horizontal, 28)
                    .padding(.top, 38)
                    .padding(.bottom, 24)
                    .transition(.opacity)
                } else {
                    mainContent(w: g.size.width, h: g.size.height)
                        .transition(.opacity)
                }
            }
            .frame(width: g.size.width, height: g.size.height)
        }
        .ignoresSafeArea()
    }

    private func mainContent(w: CGFloat, h: CGFloat) -> some View {
            let titleSize = clamp(w * 0.060, 50, 92)
            let triW = clamp(w * 0.09, 76, 136)
            let gap = clamp(h * 0.030, 16, 32)
            let dock = clamp(min(w * 0.095, h * 0.15), 92, 128)
            let kern = titleSize * 0.22

            return ZStack {
                Ellipse()
                    .fill(Color(red: 0.01, green: 0.05, blue: 0.11).opacity(0.42))
                    .frame(width: model.titleWidth + 180, height: h * 0.58)
                    .blur(radius: 70)
                    .allowsHitTesting(false)

                VStack(spacing: gap) {
                    NS2Triforce()
                        .fill(LinearGradient(
                            colors: [Color(red: 0.97, green: 0.9, blue: 0.7), Color(red: 0.86, green: 0.73, blue: 0.43)],
                            startPoint: .top, endPoint: .bottom
                        ))
                        .frame(width: triW, height: triW * 0.9)
                        .shadow(color: Color.black.opacity(0.55), radius: 12, x: 0, y: 3)
                        .shadow(color: gold.opacity(0.35), radius: 18)

                    VStack(spacing: 10) {
                        Text("王国之泪")
                            .font(.system(size: titleSize, weight: .semibold))
                            .kerning(kern)
                            .foregroundStyle(LinearGradient(
                                colors: [
                                    Color(red: 1.0, green: 0.96, blue: 0.80),
                                    Color(red: 0.96, green: 0.84, blue: 0.52),
                                    Color(red: 0.80, green: 0.60, blue: 0.24)
                                ],
                                startPoint: .top, endPoint: .bottom
                            ))
                            .shadow(color: Color(red: 0.30, green: 0.17, blue: 0.02).opacity(0.95), radius: 0, x: 0, y: 3)
                            .shadow(color: Color.black.opacity(0.55), radius: 3, x: 0, y: 4)
                            .shadow(color: Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.85), radius: 14, x: 0, y: 6)
                            .shadow(color: Color(red: 1.0, green: 0.82, blue: 0.40).opacity(0.45), radius: 30)
                            .background(GeometryReader { p in
                                Color.clear.preference(key: NS2TitleWidthKey.self, value: p.size.width)
                            })
                            .padding(.leading, kern)

                        Text("NS2 EDITION")
                            .font(.system(size: 11, weight: .semibold, design: .monospaced))
                            .kerning(3.2)
                            .foregroundColor(ns2IconGold)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 4)
                            .background(Capsule().fill(Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.55)))
                            .overlay(Capsule().strokeBorder(ns2Gold1.opacity(0.55), lineWidth: 1))
                            .shadow(color: Color.black.opacity(0.55), radius: 8, x: 0, y: 2)
                    }

                    VStack(spacing: max(12, gap * 0.68)) {
                        NS2JustifiedText(
                            text: "冒险助手",
                            size: titleSize * 0.34,
                            weight: .bold,
                            width: model.titleWidth - kern,
                            color: Color(red: 0.97, green: 0.91, blue: 0.72)
                        )
                        NS2JustifiedText(
                            text: "TEARS OF THE KINGDOM",
                            size: titleSize * 0.19,
                            weight: .semibold,
                            width: model.titleWidth - kern,
                            mono: true,
                            color: Color(red: 0.89, green: 0.77, blue: 0.49)
                        )
                    }

                    startCard

                    HStack(spacing: clamp(w * 0.024, 16, 28)) {
                        NS2DockButton(model: model, title: "画质与渲染", kind: .gear, size: dock) { actions.open("graphics") }
                        NS2DockButton(model: model, title: "金手指预设", kind: .sword, size: dock) { actions.open("cheats") }
                        NS2DockButton(model: model, title: "地图与扫码", kind: .map, size: dock) { actions.open("map") }
                    }
                    .ns2GlassContainer(spacing: 18)

                    Button(action: { actions.open("blueprints") }) {
                        HStack(spacing: 6) {
                            Image(systemName: "cube.transparent")
                                .font(.system(size: 13, weight: .semibold))
                            Text("左纳乌蓝图库 · 离线存档与分享")
                                .font(.system(size: 12.5, weight: .semibold))
                        }
                        .foregroundColor(ns2IconGold.opacity(0.92))
                        .padding(.horizontal, 16)
                        .frame(minHeight: 36)
                        .ns2LiquidGlass(Capsule(), tint: Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.36), interactive: true)
                        .overlay(Capsule().strokeBorder(ns2Gold1.opacity(0.45), lineWidth: 1))
                        .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)
                }
                .onPreferenceChange(NS2TitleWidthKey.self) { model.titleWidth = $0 }
            }
            .frame(width: w, height: h)
    }

    @ViewBuilder
    private func backdrop(w: CGFloat, h: CGFloat) -> some View {
        ZStack {
            Color(red: 0.02, green: 0.05, blue: 0.09)
            if let bg = model.background {
                bg.resizable().scaledToFill().frame(width: w, height: h).scaleEffect(1.14, anchor: .trailing).clipped()
            }
            LinearGradient(
                colors: [Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.40), Color.clear],
                startPoint: .top, endPoint: .init(x: 0.5, y: 0.24)
            )
            LinearGradient(
                colors: [Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.55), Color.clear],
                startPoint: .bottom, endPoint: .init(x: 0.5, y: 0.6)
            )
        }
        .frame(width: w, height: h)
        .clipped()
    }

    private var startCard: some View {
        VStack(spacing: 14) {
            Button(action: actions.start) {
                HStack(spacing: 12) {
                    Text(model.starting ? "正在启动…" : "启动游戏")
                        .font(.system(size: 20, weight: .semibold))
                        .kerning(4)
                    NS2ZIcon(kind: .play, color: .white, lineWidth: 2.6).frame(width: 26, height: 26)
                }
                .foregroundColor(.white)
                .shadow(color: Color.black.opacity(0.35), radius: 4, x: 0, y: 1)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 18)
                .background(
                    Capsule().fill(LinearGradient(
                        colors: [
                            Color(red: 0.35, green: 1.0, blue: 0.9).opacity(0.62),
                            Color(red: 0.12, green: 0.72, blue: 0.68).opacity(0.38)
                        ],
                        startPoint: .top, endPoint: .bottom
                    ))
                )
                .overlay(Capsule().strokeBorder(ns2Gold1.opacity(0.75), lineWidth: 1.2))
                .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .disabled(model.starting)

            VStack(spacing: 8) {
                Text(model.hint)
                    .font(.system(size: 13))
                    .foregroundColor(.white.opacity(0.92))
                    .lineLimit(1)

                HStack(spacing: 8) {
                    Button(action: { actions.open("settings") }) {
                        Text(model.graphicsChip)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(.white)
                            .padding(.horizontal, 12)
                            .frame(minHeight: 36)
                            .background(Capsule().fill(Color.white.opacity(0.14)))
                            .overlay(Capsule().strokeBorder(Color.white.opacity(0.30), lineWidth: 1))
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)

                    Button(action: { actions.open("settings") }) {
                        Text(model.chip)
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(.white)
                            .padding(.horizontal, 12)
                            .frame(minHeight: 36)
                            .background(Capsule().fill(Color.white.opacity(0.16)))
                            .overlay(Capsule().strokeBorder(Color.white.opacity(0.34), lineWidth: 1))
                            .contentShape(Capsule())
                    }
                    .buttonStyle(.plain)

                    if let cheat = model.cheatChip {
                        Button(action: { actions.open("cheats") }) {
                            Text(cheat)
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundColor(ns2IconGold)
                                .padding(.horizontal, 12)
                                .frame(minHeight: 36)
                                .background(Capsule().fill(ns2Gold2.opacity(0.24)))
                                .overlay(Capsule().strokeBorder(ns2Gold1.opacity(0.55), lineWidth: 1))
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }

                    if let lan = model.lanChip {
                        Button(action: { actions.open("devices") }) {
                            HStack(spacing: 5) {
                                Circle()
                                    .fill(Color(red: 0.39, green: 0.96, blue: 0.83))
                                    .frame(width: 6, height: 6)
                                Text(lan)
                                    .font(.system(size: 12, weight: .semibold))
                            }
                            .foregroundColor(Color(red: 0.62, green: 1.0, blue: 0.92))
                            .padding(.horizontal, 12)
                            .frame(minHeight: 36)
                            .background(Capsule().fill(Color(red: 0.08, green: 0.36, blue: 0.34).opacity(0.55)))
                            .overlay(Capsule().strokeBorder(Color(red: 0.39, green: 0.96, blue: 0.83).opacity(0.65), lineWidth: 1))
                            .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    } else {
                        Button(action: { actions.open("devices") }) {
                            Text("手机扫码连接")
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(.white.opacity(0.92))
                                .padding(.horizontal, 12)
                                .frame(minHeight: 36)
                                .background(Capsule().fill(Color.white.opacity(0.14)))
                                .overlay(Capsule().strokeBorder(Color.white.opacity(0.30), lineWidth: 1))
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }

                    if let badge = model.statusBadge {
                        Button(action: { actions.open("map") }) {
                            Text(badge)
                                .font(.system(size: 12, weight: .medium))
                                .foregroundColor(ns2IconGold)
                                .padding(.horizontal, 12)
                                .frame(minHeight: 36)
                                .background(Capsule().fill(ns2Gold2.opacity(0.24)))
                                .overlay(Capsule().strokeBorder(ns2Gold1.opacity(0.55), lineWidth: 1))
                                .contentShape(Capsule())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
        .padding(.horizontal, 14).padding(.top, 12).padding(.bottom, 16)
        .frame(minWidth: 420, maxWidth: 560)
        .ns2LiquidGlass(
            RoundedRectangle(cornerRadius: 40, style: .continuous),
            tint: Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.40)
        )
        .overlay(NS2GoldFrame(shape: RoundedRectangle(cornerRadius: 40, style: .continuous), corners: false))
    }
}

// MARK: - AppKit 外壳控制器
final class NS2HomeController {
    let model: NS2HomeModel
    let controlModel: NS2ControlModel
    var host: NSHostingView<NS2HomeView>!
    private var timer: Timer?
    private var noticeWork: DispatchWorkItem?
    private var noticeActive = false

    private static let graphicsLabels: [String: String] = [
        "native": "画质 · 原生",
        "metalfx": "画质 · MetalFX",
        "native4k": "画质 · 原生 4K",
        "mfx5k": "画质 · 4K→5K",
        "native5k": "画质 · 原生 5K"
    ]

    init(controlModel: NS2ControlModel, openWeb: @escaping (String) -> Void, start: @escaping () -> Void) {
        self.controlModel = controlModel
        let m = NS2HomeModel()
        if let img = NSImage(contentsOf: Paths.web.appendingPathComponent("assets/totk-bg.jpg"))
            ?? NSImage(contentsOf: Paths.web.appendingPathComponent("assets/hero.jpg")) {
            m.background = Image(nsImage: img)
        }
        model = m
        let routeOpen: (String) -> Void = { [weak m, weak controlModel] page in
            switch page {
            case "map":
                controlModel?.showConnectPanel = false
                controlModel?.activeTab = .map
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .map }
            case "cheats":
                controlModel?.showConnectPanel = false
                controlModel?.activeTab = .cheats
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .cheats }
            case "wish":
                controlModel?.showConnectPanel = false
                controlModel?.activeTab = .wish
                controlModel?.loadWishCatalogIfNeeded()
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .wish }
            case "blueprints":
                controlModel?.showConnectPanel = false
                controlModel?.activeTab = .blueprints
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .blueprints }
            case "settings", "graphics":
                controlModel?.showConnectPanel = false
                controlModel?.activeTab = .graphics
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .graphics }
            case "devices":
                controlModel?.showConnectPanel = true
                controlModel?.activeTab = .map
                controlModel?.refresh()
                withAnimation(.easeInOut(duration: 0.18)) { m?.activeSection = .map }
            default:
                openWeb(page)
            }
        }
        host = NSHostingView(rootView: NS2HomeView(
            model: m,
            controlModel: controlModel,
            actions: NS2HomeActions(open: routeOpen, openWeb: openWeb, start: start)
        ))
        host.autoresizingMask = [.width, .height]
        refresh()
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.refresh() }
    }

    deinit {
        timer?.invalidate()
    }

    func refresh() {
        let s = HostControls.settings()
        let modeKey = s["mode"] ?? "native"
        model.graphicsChip = Self.graphicsLabels[modeKey] ?? "画质 · \(modeKey)"

        let f = HostControls.frame()
        let mfx = f["mfx"] as? Bool ?? false
        let configured = s["fpslock"] ?? (f["configured"] as? String ?? "auto")
        let current = f["current"] as? Int
        if mfx {
            model.chip = "MetalFX 控制中"
        } else if let current {
            model.chip = current == 0 ? "锁帧 · 不限" : "锁帧 · \(current) FPS"
        } else {
            let label = configured == "auto" ? "自动" : configured == "0" ? "不限" : "\(configured) FPS"
            model.chip = "锁帧 · \(label)"
        }

        let pos = HostControls.position()
        let status = pos["status"] as? String ?? "offline"
        let lanOn = HostControls.allowed()

        let liveRows = HostControls.snapshot()?["cheats"] as? [[String: Any]]
        let cheatRows = liveRows ?? HostControls.offlineCheatRows()
        let enabledCheats = cheatRows.filter { ($0["enabled"] as? Bool == true) || ($0["on"] as? Bool == true) }.count
        let cheatsOffline = (liveRows == nil)
        if enabledCheats > 0 {
            model.cheatChip = cheatsOffline ? "金手指 · 已预开 \(enabledCheats) 项" : "金手指 · 已开 \(enabledCheats) 项"
        } else {
            model.cheatChip = nil
        }

        model.lanChip = lanOn ? "局域网共享 · 扫码/密码" : nil

        if status == "live" {
            let layerName = ["sky": "天空", "depths": "地底", "surface": "地表"][pos["layer"] as? String ?? ""] ?? "海拉鲁"
            model.statusBadge = "实时定位 · \(layerName)"
        } else {
            model.statusBadge = nil
        }

        if !noticeActive {
            if status == "live" {
                model.hint = "地图已连接，随时查看实时位置"
            } else if lanOn {
                model.hint = "局域网只读共享已开启，点击胶囊查看密码与二维码"
            } else if pos["game_running"] as? Bool == true {
                model.hint = "游戏运行中，读取存档后自动定位"
            } else if enabledCheats > 0 {
                model.hint = "已预开 \(enabledCheats) 项金手指，启动游戏后自动生效"
            } else {
                model.hint = "实时定位、画质与锁帧控制已就绪"
            }
        }
    }

    func showNotice(_ text: String, duration: TimeInterval = 5) {
        noticeActive = true
        model.hint = text
        noticeWork?.cancel()
        let work = DispatchWorkItem { [weak self] in
            self?.noticeActive = false
            self?.refresh()
        }
        noticeWork = work
        DispatchQueue.main.asyncAfter(deadline: .now() + duration, execute: work)
    }

    func showHome() {
        model.activeSection = nil
    }

    func setStarting(_ flag: Bool) {
        model.starting = flag
        controlModel.starting = flag
    }
}
