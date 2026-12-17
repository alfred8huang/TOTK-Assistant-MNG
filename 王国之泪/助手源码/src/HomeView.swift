import SwiftUI

// 王泪助手 · 原生主页(纯 SwiftUI,不含 AppKit,方便以后 iPad 复用)
// macOS 26 / iOS 26 以上用系统 Liquid Glass;更早的系统退回磨砂材质。

struct HomeActions {
    var open: (String) -> Void
    var start: () -> Void
}

final class HomeModel: ObservableObject {
    @Published var hint = "启动后选择存档，地图会自动连接。"
    @Published var chip = "画质模式读取中"
    @Published var starting = false
    var background: Image?
}

// MARK: - 液态玻璃
extension View {
    @ViewBuilder
    func liquidGlass<S: InsettableShape>(_ shape: S, tint: Color? = nil) -> some View {
        #if compiler(>=6.2)
        if #available(macOS 26.0, iOS 26.0, *) {
            if let tint {
                self.glassEffect(.regular.tint(tint), in: shape)
            } else {
                self.glassEffect(.regular, in: shape)
            }
        } else {
            self.fallbackGlass(shape, tint: tint)
        }
        #else
        self.fallbackGlass(shape, tint: tint)
        #endif
    }

    func fallbackGlass<S: InsettableShape>(_ shape: S, tint: Color?) -> some View {
        self
            .background(.ultraThinMaterial, in: shape)
            .background(shape.fill((tint ?? Color.white).opacity(tint == nil ? 0.06 : 0.22)))
            .overlay(
                shape.strokeBorder(
                    LinearGradient(colors: [Color.white.opacity(0.9), Color.white.opacity(0.12), Color.white.opacity(0.55)],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    lineWidth: 1.2)
            )
            .shadow(color: Color.black.opacity(0.28), radius: 18, x: 0, y: 10)
    }
}

// MARK: - 三角标志
struct Triforce: Shape {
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

// MARK: - 等宽拉伸的小标题(字符之间均匀分布)
struct JustifiedText: View {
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

private struct TitleWidthKey: PreferenceKey {
    static var defaultValue: CGFloat = 0
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}

// MARK: - 金色边框 / 左纳乌风图标
let zGold1 = Color(red: 0.94, green: 0.81, blue: 0.48)
let zGold2 = Color(red: 0.75, green: 0.54, blue: 0.18)
let zGold3 = Color(red: 0.48, green: 0.33, blue: 0.10)
let zIconGold = Color(red: 0.96, green: 0.85, blue: 0.55)

enum ZKind { case map, book, sword, gear, phone, chest, play }
enum ZPart { case line, soft, solid }

struct ZGlyph: Shape {
    let kind: ZKind
    let part: ZPart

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
            for (i, q) in pts.enumerated() { if i == 0 { p.move(to: P(q.0, q.1)) } else { p.addLine(to: P(q.0, q.1)) } }
            if close { p.closeSubpath() }
        }
        func rrect(_ p: inout Path, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ rad: CGFloat) {
            p.addRoundedRect(in: CGRect(x: ox + x * s, y: oy + y * s, width: w * s, height: h * s),
                             cornerSize: CGSize(width: rad * s, height: rad * s))
        }
        var p = Path()
        switch (kind, part) {
        // 实时地图:罗盘
        case (.map, .line):
            circle(&p, 24, 24, 17)
            for (a, b, c, d) in [(24, 2.5, 24, 8), (24, 40, 24, 45.5), (2.5, 24, 8, 24), (40, 24, 45.5, 24)] as [(CGFloat, CGFloat, CGFloat, CGFloat)] {
                p.move(to: P(a, b)); p.addLine(to: P(c, d))
            }
        case (.map, .soft): poly(&p, [(24, 11.5), (29, 24), (24, 36.5), (19, 24)])
        case (.map, .solid): circle(&p, 24, 24, 2.8)
        // 攻略:书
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
        // 金手指:大师剑
        case (.sword, .line):
            poly(&p, [(24, 2.5), (29.5, 11), (29.5, 29.5), (18.5, 29.5), (18.5, 11)])
            rrect(&p, 9, 29.5, 30, 5, 0.6)
            poly(&p, [(21, 34.5), (21, 41), (27, 41), (27, 34.5)], close: false)
        case (.sword, .soft): poly(&p, [(24, 2.5), (29.5, 11), (29.5, 29.5), (18.5, 29.5), (18.5, 11)])
        case (.sword, .solid): circle(&p, 24, 44, 2.4)
        // 启动设置:齿轮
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
                    (24 + r0 * ca + hw * sa, 24 + r0 * sa - hw * ca)]
                poly(&p, pts)
            }
        // 手机连接
        case (.phone, .line):
            rrect(&p, 14.5, 5, 19, 38, 4.5)
            p.move(to: P(21, 37)); p.addLine(to: P(27, 37))
            arc(&p, 32.3, 23, 9, -41.8, 41.8)
            arc(&p, 32.38, 23, 16, -43.4, 43.4)
            arc(&p, 15.7, 23, 9, 138.2, 221.8)
            arc(&p, 15.62, 23, 16, 136.6, 223.4)
        case (.phone, .solid): circle(&p, 24, 12, 1.6)
        // 存档编辑:宝箱
        case (.chest, .line):
            rrect(&p, 6, 24, 36, 16, 2.5)
            p.move(to: P(6, 24))
            p.addQuadCurve(to: P(24, 9), control: P(6, 9))
            p.addQuadCurve(to: P(42, 24), control: P(42, 9))
        case (.chest, .soft): rrect(&p, 20, 20.5, 8, 9.5, 1.8)
        case (.chest, .solid): circle(&p, 24, 25, 1.4)
        // 启动游戏
        case (.play, .line): circle(&p, 24, 24, 18)
        case (.play, .solid): poly(&p, [(20, 15), (34, 24), (20, 33)])
        default: break
        }
        return p
    }
}

struct ZIcon: View {
    let kind: ZKind
    var color: Color = zIconGold
    var lineWidth: CGFloat = 2.9   // 以 48 网格为单位
    var body: some View {
        GeometryReader { g in
            let u = min(g.size.width, g.size.height) / 48
            ZStack {
                ZGlyph(kind: kind, part: .soft).fill(color.opacity(0.28))
                ZGlyph(kind: kind, part: .line)
                    .stroke(color, style: StrokeStyle(lineWidth: lineWidth * u, lineCap: .round, lineJoin: .round))
                ZGlyph(kind: kind, part: .solid).fill(color)
            }
            .shadow(color: Color(red: 0.35, green: 0.2, blue: 0.04).opacity(0.55), radius: 0, x: 0, y: u * 1)
            .shadow(color: zGold1.opacity(0.4), radius: u * 3.5)
        }
    }
}

// 金色双线边框 + 左纳乌式四角切口
struct GoldFrame<S: InsettableShape>: View {
    let shape: S
    var corners = true
    var glow = false
    var body: some View {
        ZStack {
            shape.strokeBorder(
                LinearGradient(colors: [zGold1, zGold2, zGold3, zGold1], startPoint: .topLeading, endPoint: .bottomTrailing),
                lineWidth: 1.7)
            shape.inset(by: 5).stroke(zGold2.opacity(0.4), lineWidth: 0.9)
            if corners {
                GeometryReader { g in
                    Path { p in
                        let w = g.size.width, h = g.size.height, a: CGFloat = 12, b: CGFloat = 16, L: CGFloat = 13
                        for (x, y, dx, dy) in [(b, a, 1.0, 1.0), (w - b, a, -1.0, 1.0), (b, h - a, 1.0, -1.0), (w - b, h - a, -1.0, -1.0)] as [(CGFloat, CGFloat, CGFloat, CGFloat)] {
                            p.move(to: CGPoint(x: x, y: y)); p.addLine(to: CGPoint(x: x + dx * L, y: y))
                            p.move(to: CGPoint(x: x - dx * (b - a), y: y + dy * (b - a))); p.addLine(to: CGPoint(x: x - dx * (b - a), y: y + dy * (b - a + L)))
                        }
                    }
                    .stroke(zGold1.opacity(0.85), style: StrokeStyle(lineWidth: 1.8, lineCap: .round))
                }
            }
        }
        .shadow(color: glow ? zGold1.opacity(0.55) : .clear, radius: 14)
        .allowsHitTesting(false)
    }
}

// MARK: - 侧边图标
struct DockButton: View {
    let title: String
    let kind: ZKind
    let size: CGFloat
    let action: () -> Void
    @State private var hovering = false

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: size * 0.28, style: .continuous)
        Button(action: action) {
            ZStack {
                ZIcon(kind: kind)
                    .frame(width: size * 0.54, height: size * 0.54)
                    .offset(y: hovering ? -size * 0.1 : 0)
                VStack {
                    Spacer()
                    Text(title)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(zIconGold)
                        .opacity(hovering ? 1 : 0)
                        .padding(.bottom, size * 0.1)
                }
            }
            .frame(width: size, height: size)
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .liquidGlass(shape,
                     tint: hovering ? Color(red: 0.95, green: 0.75, blue: 0.3).opacity(0.22) : Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.42))
        .overlay(GoldFrame(shape: shape, glow: hovering))
        .scaleEffect(hovering ? 1.08 : 1)
        .animation(.spring(response: 0.3, dampingFraction: 0.7), value: hovering)
        .onHover { hovering = $0 }
    }
}

// MARK: - 主页
struct HomeView: View {
    @ObservedObject var model: HomeModel
    let actions: HomeActions
    @State private var titleWidth: CGFloat = 0

    private let gold = Color(red: 0.91, green: 0.84, blue: 0.63)
    private func clamp(_ v: CGFloat, _ lo: CGFloat, _ hi: CGFloat) -> CGFloat { min(max(v, lo), hi) }

    /// 背景插画铺满到标题栏下面,不再露出一条深色带
    var body: some View { mainContent.ignoresSafeArea() }

    private var mainContent: some View {
        GeometryReader { g in
            let w = g.size.width, h = g.size.height
            let titleSize = clamp(w * 0.064, 54, 100)
            let triW = clamp(w * 0.10, 84, 150)
            let gap = clamp(h * 0.042, 22, 44)
            let dock = clamp(min(w * 0.105, h * 0.19), 104, 172)
            let kern = titleSize * 0.22

            ZStack {
                backdrop(w: w, h: h)

                HStack {
                    VStack(spacing: 18) {
                        DockButton(title: "实时地图", kind: .map, size: dock) { actions.open("map") }
                        DockButton(title: "攻略", kind: .book, size: dock) { actions.open("guide") }
                        DockButton(title: "金手指", kind: .sword, size: dock) { actions.open("cheats") }
                    }
                    Spacer()
                    VStack(spacing: 18) {
                        DockButton(title: "启动设置", kind: .gear, size: dock) { actions.open("settings") }
                        DockButton(title: "手机连接", kind: .phone, size: dock) { actions.open("devices") }
                        DockButton(title: "存档编辑", kind: .chest, size: dock) { actions.open("save") }
                    }
                }
                .padding(.horizontal, clamp(w * 0.04, 28, 56))

                Ellipse()
                    .fill(Color(red: 0.01, green: 0.05, blue: 0.11).opacity(0.42))
                    .frame(width: titleWidth + 180, height: h * 0.58)
                    .blur(radius: 70)
                    .allowsHitTesting(false)

                VStack(spacing: gap) {
                    Triforce()
                        .fill(LinearGradient(colors: [Color(red: 0.97, green: 0.9, blue: 0.7), Color(red: 0.86, green: 0.73, blue: 0.43)],
                                             startPoint: .top, endPoint: .bottom))
                        .frame(width: triW, height: triW * 0.9)
                        .shadow(color: Color.black.opacity(0.55), radius: 12, x: 0, y: 3)
                        .shadow(color: gold.opacity(0.35), radius: 18)

                    Text("王国之泪")
                        .font(.system(size: titleSize, weight: .semibold))
                        .kerning(kern)
                        .foregroundStyle(LinearGradient(colors: [Color(red: 1.0, green: 0.96, blue: 0.80), Color(red: 0.96, green: 0.84, blue: 0.52), Color(red: 0.80, green: 0.60, blue: 0.24)], startPoint: .top, endPoint: .bottom))
                        .shadow(color: Color(red: 0.30, green: 0.17, blue: 0.02).opacity(0.95), radius: 0, x: 0, y: 3)
                        .shadow(color: Color.black.opacity(0.55), radius: 3, x: 0, y: 4)
                        .shadow(color: Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.85), radius: 14, x: 0, y: 6)
                        .shadow(color: Color(red: 1.0, green: 0.82, blue: 0.40).opacity(0.45), radius: 30)
                        .background(GeometryReader { p in
                            Color.clear.preference(key: TitleWidthKey.self, value: p.size.width)
                        })
                        .padding(.leading, kern)

                    VStack(spacing: gap) {
                        JustifiedText(text: "冒险助手", size: titleSize * 0.36, weight: .bold, width: titleWidth - kern, color: Color(red: 0.97, green: 0.91, blue: 0.72))
                        JustifiedText(text: "TEARS OF THE KINGDOM", size: titleSize * 0.2, weight: .semibold, width: titleWidth - kern, mono: true, color: Color(red: 0.89, green: 0.77, blue: 0.49))
                    }

                    startCard
                }
                .onPreferenceChange(TitleWidthKey.self) { titleWidth = $0 }
            }
            .frame(width: w, height: h)
        }
    }

    @ViewBuilder
    private func backdrop(w: CGFloat, h: CGFloat) -> some View {
        ZStack {
            Color(red: 0.02, green: 0.05, blue: 0.09)
            if let bg = model.background {
                bg.resizable().scaledToFill().frame(width: w, height: h).scaleEffect(1.14, anchor: .trailing).clipped()
            }
            LinearGradient(colors: [Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.40), Color.clear], startPoint: .top, endPoint: .init(x: 0.5, y: 0.24))
            LinearGradient(colors: [Color(red: 0.02, green: 0.08, blue: 0.16).opacity(0.55), Color.clear], startPoint: .bottom, endPoint: .init(x: 0.5, y: 0.6))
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
                    ZIcon(kind: .play, color: .white, lineWidth: 2.6).frame(width: 26, height: 26)
                }
                .foregroundColor(.white)
                .shadow(color: Color.black.opacity(0.35), radius: 4, x: 0, y: 1)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 18)
                .background(
                    Capsule().fill(LinearGradient(
                        colors: [Color(red: 0.35, green: 1.0, blue: 0.9).opacity(0.62), Color(red: 0.12, green: 0.72, blue: 0.68).opacity(0.38)],
                        startPoint: .top, endPoint: .bottom))
                )
                .overlay(Capsule().strokeBorder(zGold1.opacity(0.75), lineWidth: 1.2))
                .contentShape(Capsule())
            }
            .buttonStyle(.plain)
            .disabled(model.starting)

            HStack(spacing: 12) {
                Text(model.hint)
                    .font(.system(size: 13))
                    .foregroundColor(.white.opacity(0.92))
                Text(model.chip)
                    .font(.system(size: 12))
                    .foregroundColor(.white)
                    .padding(.horizontal, 12).padding(.vertical, 3)
                    .background(Capsule().fill(Color.white.opacity(0.16)))
                    .overlay(Capsule().strokeBorder(Color.white.opacity(0.34), lineWidth: 1))
            }
        }
        .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 18)
        .frame(width: 400)
        .liquidGlass(RoundedRectangle(cornerRadius: 40, style: .continuous), tint: Color(red: 0.03, green: 0.10, blue: 0.17).opacity(0.40))
        .overlay(GoldFrame(shape: RoundedRectangle(cornerRadius: 40, style: .continuous), corners: false))
    }
}
