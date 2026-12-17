import AppKit
import SwiftUI

/// 原生主页的 AppKit 外壳:把 SwiftUI 的 HomeView 放进窗口,盖在网页上面。
final class NativeHomeController {
    let model: HomeModel
    let host: NSHostingView<HomeView>
    private var timer: Timer?

    init(open: @escaping (String) -> Void, start: @escaping () -> Void) {
        let m = HomeModel()
        if let img = NSImage(contentsOf: Paths.web.appendingPathComponent("assets/totk-bg.jpg")) ?? NSImage(contentsOf: Paths.web.appendingPathComponent("assets/hero.jpg")) {
            m.background = Image(nsImage: img)
        }
        model = m
        host = NSHostingView(rootView: HomeView(model: m, actions: HomeActions(open: open, start: start)))
        host.autoresizingMask = [.width, .height]
        refresh()
        timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { [weak self] _ in self?.refresh() }
    }

    func refresh() {
        let mode = Graphics.shared.mode() ?? "off"
        model.chip = Graphics.labels[mode] ?? "关闭超分"
    }

    private var hintResetWork: DispatchWorkItem?
    func showNotice(_ text: String) {
        model.hint = text
        hintResetWork?.cancel()
        let w = DispatchWorkItem { [weak self] in self?.model.hint = "启动后选择存档，地图会自动连接。" }
        hintResetWork = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 6, execute: w)
    }
}
