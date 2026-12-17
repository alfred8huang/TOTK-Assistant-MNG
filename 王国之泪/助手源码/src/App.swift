import AppKit
import WebKit
import UniformTypeIdentifiers

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    let server = CompanionServer()
    var window: NSWindow!
    var web: WKWebView!
    var editorWindow: NSWindow?
    var editorWeb: WKWebView?
    var status: NSStatusItem!
    var starting = false
#if !NO_NATIVE_HOME
    var home: NativeHomeController?
    var pendingPage: String?
#endif
    var serverReady = false
    private var downloadTargets: [ObjectIdentifier: URL] = [:]

    func applicationDidFinishLaunching(_ n: Notification) {
        try? FileManager.default.createDirectory(at: Paths.runtime, withIntermediateDirectories: true)
        // 清掉网页图片/脚本缓存（保留本地设置与标记），换图标、换图片后立即生效
        WKWebsiteDataStore.default().removeData(ofTypes: [WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache],
                                                modifiedSince: .distantPast) {}
        buildMenu()
        buildStatusItem()
        buildWindow()
        do {
            try server.start { [weak self] st in
                DispatchQueue.main.async {
                    guard let self else { return }
                    if st == "ready" { self.serverReady = true; self.loadLauncher() }
                    else if st.hasPrefix("failed") { self.showServerError(st) }
                }
            }
        } catch { showServerError("\(error)") }
        reapStuckInstances()
        Restore.shared.start()
        log("companion started")
    }

    /// 上次启动游戏卡住时,会留下一个一直没“启动完成”的第二个实例,Dock 里它的图标就一直跳。
    /// 助手启动时清掉这种实例:同一个 app、不是自己、已启动超过 2 分钟、仍没完成启动。
    /// (正在正常载入的游戏不到 2 分钟,不会被动到;游戏已经进入画面的也不会被动到。)
    private func reapStuckInstances() {
        guard let bid = Bundle.main.bundleIdentifier else { return }
        let me = ProcessInfo.processInfo.processIdentifier
        for a in NSRunningApplication.runningApplications(withBundleIdentifier: bid) where a.processIdentifier != me {
            if a.isFinishedLaunching { continue }
            if let t = a.launchDate, Date().timeIntervalSince(t) < 120 { continue }
            log("reap stuck instance pid=\(a.processIdentifier)")
            if !a.terminate() { a.forceTerminate() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { if !a.isTerminated { a.forceTerminate() } }
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows: Bool) -> Bool { showWindow(); return true }

    // MARK: UI
    private func buildMenu() {
        let main = NSMenu()
        let appItem = NSMenuItem(); main.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "隐藏王国之泪助手", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "退出王国之泪助手", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        let editItem = NSMenuItem(); main.addItem(editItem)
        let edit = NSMenu(title: "编辑")
        edit.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "复制", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit
        let winItem = NSMenuItem(); main.addItem(winItem)
        let win = NSMenu(title: "窗口")
        win.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        win.addItem(withTitle: "重新载入", action: #selector(reload), keyEquivalent: "r")
        winItem.submenu = win
        NSApp.mainMenu = main
    }

    private func buildStatusItem() {
        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        status.button?.title = "△"
        let m = NSMenu()
        m.addItem(withTitle: "打开王国之泪助手", action: #selector(showWindowAction), keyEquivalent: "")
        m.addItem(withTitle: "打开实时地图", action: #selector(openMap), keyEquivalent: "")
        m.addItem(withTitle: "启动游戏", action: #selector(launchFromMenu), keyEquivalent: "")
        m.addItem(.separator())
        m.addItem(withTitle: "退出助手（游戏继续运行）", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "")
        for i in m.items { i.target = i.action == #selector(NSApplication.terminate(_:)) ? NSApp : self }
        status.menu = m
    }

    private func buildWindow() {
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(self, name: "companion")
        cfg.websiteDataStore = .default()
        web = WKWebView(frame: .zero, configuration: cfg)
        web.setValue(false, forKey: "drawsBackground")
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1220, height: 800),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        window.title = "王国之泪助手"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.backgroundColor = NSColor(red: 0.035, green: 0.09, blue: 0.082, alpha: 1)
        window.minSize = NSSize(width: 900, height: 600)
#if !NO_NATIVE_HOME
        let container = NSView(frame: NSRect(x: 0, y: 0, width: 1220, height: 800))
        web.frame = container.bounds
        web.autoresizingMask = [.width, .height]
        container.addSubview(web)
        let hc = NativeHomeController(open: { [weak self] p in self?.nativeOpen(p) },
                                      start: { [weak self] in self?.launchGame() })
        hc.host.frame = container.bounds
        container.addSubview(hc.host)
        web.isHidden = true
        home = hc
        window.contentView = container
#else
        window.contentView = web
#endif
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.setFrameAutosaveName("CompanionMain15")
        if !window.setFrameUsingName("CompanionMain15") { window.center() }
        web.loadHTMLString("<body style='background:#091715'></body>", baseURL: nil)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        fixTitlebarInset()
    }

    /// 内容铺满到标题栏下方:抵消 WKWebView 为标题栏预留的顶部安全区,避免出现一条深色空带
    func fixTitlebarInset() {
        guard let w = window, let web = web else { return }
        let t = max(0, w.frame.height - w.contentLayoutRect.height)
        if #available(macOS 11.0, *) {
            web.additionalSafeAreaInsets = NSEdgeInsets(top: -t, left: 0, bottom: 0, right: 0)
        }
    }
    func windowDidResize(_ notification: Notification) {
        if let w = notification.object as? NSWindow, w === window { fixTitlebarInset() }
    }
    func windowDidEnterFullScreen(_ notification: Notification) {
        if let w = notification.object as? NSWindow, w === window { fixTitlebarInset() }
    }
    func windowDidExitFullScreen(_ notification: Notification) {
        if let w = notification.object as? NSWindow, w === window { fixTitlebarInset() }
    }

    private func loadLauncher() { web.load(URLRequest(url: URL(string: "http://127.0.0.1:\(server.port)/launcher")!)) }
    @objc func reload() { (NSApp.keyWindow === editorWindow ? editorWeb : web)?.reload() }
    @objc func showWindowAction() { showWindow() }
    func showWindow() {
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        web.evaluateJavaScript("window.setCompanionVisible?.(true)")
    }
    @objc func openMap() {
        showWindow()
#if !NO_NATIVE_HOME
        showWebView()
#endif
        web.load(URLRequest(url: URL(string: "http://127.0.0.1:\(server.port)/")!))
    }
    @objc func launchFromMenu() { launchGame() }

    private func showServerError(_ s: String) {
        let a = NSAlert()
        a.messageText = "地图服务无法启动"
        a.informativeText = "端口 \(server.port) 可能被另一份助手占用。请先退出其他版本（菜单栏 △ → 退出），再重新打开。\n\n\(s)"
        a.runModal()
    }

    // 关闭窗口 → 菜单栏服务继续运行
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if sender === window {
            web.evaluateJavaScript("window.setCompanionVisible?.(false)")
            sender.orderOut(nil)
            return false
        }
        return true
    }
    func windowDidChangeOcclusionState(_ n: Notification) {
        guard let w = n.object as? NSWindow, w === window else { return }
        web.evaluateJavaScript("window.setCompanionVisible?.(\(w.occlusionState.contains(.visible)))")
    }
    func windowWillClose(_ n: Notification) {
        if let w = n.object as? NSWindow, w === editorWindow { editorWeb = nil; editorWindow = nil }
    }

#if !NO_NATIVE_HOME
    // MARK: native home
    func nativeOpen(_ p: String) {
        switch p {
        case "map": openMap()
        case "guide":
            showWebView()
            web.load(URLRequest(url: URL(string: "http://127.0.0.1:\(server.port)/?panel=guide")!))
        default: openPage(p)
        }
    }
    func showWebView() {
        home?.host.isHidden = true
        web.isHidden = false
        window.makeFirstResponder(web)
    }
    func showHome() {
        web.isHidden = true
        home?.host.isHidden = false
        home?.refresh()
    }
    func openPage(_ p: String) {
        showWebView()
        if web.url?.path == "/launcher" { clickPage(p) } else { pendingPage = p; loadLauncher() }
    }
    private func clickPage(_ p: String) {
        web.evaluateJavaScript("(document.querySelector('[data-page=\"\(p)\"]')||{click(){}}).click()")
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if let p = pendingPage, web.url?.path == "/launcher" {
            pendingPage = nil
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { self.clickPage(p) }
        }
    }
#endif

    // MARK: bridge
    func pushInfo(notice: String? = nil) {
        let c = Config.shared
        let game = Game.shared.gameInfo()
        var info: [String: Any] = [
            "settings": GameSettings.load(), "game_path": c.gamePath.path, "game_found": c.gameFound,
            "game_trusted": game["trusted"] ?? false, "game_hash_locked": game["hash_locked"] ?? false, "component": game["component"] ?? false,
            "save_directory": c.saveDirectory.path, "save_file": c.saveFile?.path ?? "", "cache_path": c.resourcesDirectory.path,
            "resources_path": c.resourcesDirectory.path, "runtime": Paths.runtime.path, "starting": starting,
        ]
        if let notice { info["notice"] = notice }
        let json = String(decoding: jsonData(info), as: UTF8.self)
        web.evaluateJavaScript("window.receiveNative?.(\(json))")
#if !NO_NATIVE_HOME
        home?.model.starting = starting
        if let notice, !notice.isEmpty { home?.showNotice(notice) }
#endif
    }

    func userContentController(_ uc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let action = body["action"] as? String else { return }
        switch action {
        case "info": pushInfo()
#if !NO_NATIVE_HOME
        case "home": DispatchQueue.main.async { self.showHome() }
#endif
        case "game": launchGame()
        case "save-settings":
            do { try GameSettings.save(body["settings"] as? [String: Any] ?? [:]); pushInfo(notice: "设置已保存，下次启动生效。") }
            catch let e as UserError { pushInfo(notice: e.message) } catch { pushInfo(notice: "保存失败") }
        case "choose-game": chooseGame()
        case "trust-game":
            DispatchQueue.global(qos: .userInitiated).async {
                let notice: String
                do { _ = try Game.shared.trustCurrentGame(); notice = "已确认当前游戏。以后只有这个游戏程序能从助手启动。" }
                catch let e as UserError { notice = e.message } catch { notice = "确认失败" }
                DispatchQueue.main.async { self.pushInfo(notice: notice) }
            }
        case "choose-save-folder": chooseFolder(key: "save_directory", title: "选择存档文件夹", start: Config.shared.saveDirectory)
        case "choose-resources": chooseFolder(key: "resources_path", title: "选择离线资源保存位置（可选外置 SSD）", start: Config.shared.resourcesDirectory)
        case "choose-save-file": chooseSaveFile()
        case "save-editor": openEditor()
        case "reveal":
            let t = body["target"] as? String ?? ""
            let u: URL = t == "saves" ? (Config.shared.saveFile ?? Config.shared.saveDirectory)
                : t == "runtime" ? Paths.support : t == "game" ? Config.shared.gamePath : Config.shared.resourcesDirectory
            if t != "game" { try? FileManager.default.createDirectory(at: t == "saves" ? Config.shared.saveDirectory : u, withIntermediateDirectories: true) }
            NSWorkspace.shared.activateFileViewerSelecting([u])
        case "copy":
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(body["text"] as? String ?? "", forType: .string)
        case "open-url":
            if let s = body["url"] as? String, let u = URL(string: s), u.scheme == "https" { NSWorkspace.shared.open(u) }
        default: break
        }
    }

    func launchGame() {
        guard !starting else { return }
        starting = true; pushInfo()
        DispatchQueue.global(qos: .userInitiated).async {
            var notice: String
            do { notice = (try Game.shared.launch())["message"] as? String ?? "" }
            catch let e as UserError { notice = e.message } catch { notice = "启动失败：\(error)" }
            DispatchQueue.main.async { self.starting = false; self.pushInfo(notice: notice) }
        }
    }

    private func chooseGame() {
        pushInfo(notice: "游戏已经内置在这个应用里，不需要再选择位置。")
    }

    private func chooseFolder(key: String, title: String, start: URL) {
        let p = NSOpenPanel()
        p.title = title
        p.canChooseDirectories = true; p.canChooseFiles = false; p.canCreateDirectories = true
        p.directoryURL = start
        guard p.runModal() == .OK, let u = p.url else { return }
        Config.shared.set(key, u.path)
        if key == "save_directory" { Config.shared.set("save_file", nil) }
        pushInfo(notice: "位置已更新。")
    }

    private func chooseSaveFile() {
        let p = NSOpenPanel()
        p.title = "选择存档（progress.sav）"
        p.directoryURL = Config.shared.saveDirectory
        p.allowedContentTypes = [UTType(filenameExtension: "sav") ?? .data]
        guard p.runModal() == .OK, let u = p.url else { return }
        Config.shared.set("save_file", u.path)
        pushInfo(notice: "已选择存档。")
    }

    // MARK: 存档编辑器（Marc Robledo，MIT，离线内置）
    private func openEditor() {
        if let w = editorWindow { w.makeKeyAndOrderFront(nil); return }
        let cfg = WKWebViewConfiguration()
        let v = WKWebView(frame: .zero, configuration: cfg)
        v.uiDelegate = self
        v.navigationDelegate = self
        let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1100, height: 780), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        w.title = "随身神手通 · 存档编辑器"
        w.contentView = v
        w.delegate = self
        w.isReleasedWhenClosed = false
        w.center()
        w.makeKeyAndOrderFront(nil)
        editorWindow = w; editorWeb = v
        v.load(URLRequest(url: URL(string: "http://127.0.0.1:\(server.port)/editor/zelda-totk/index.html")!))
    }

    // 网页里的 <input type=file>
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let p = NSOpenPanel()
        p.allowsMultipleSelection = parameters.allowsMultipleSelection
        p.canChooseDirectories = false
        if webView === editorWeb { p.directoryURL = Config.shared.saveFile?.deletingLastPathComponent() ?? Config.shared.saveDirectory }
        p.begin { r in completionHandler(r == .OK ? p.urls : nil) }
    }

    // 外部链接交给浏览器，下载（存档编辑器保存）走系统存储面板
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.shouldPerformDownload { decisionHandler(.download); return }
#if !NO_NATIVE_HOME
        if action.navigationType == .linkActivated, let u = action.request.url, u.path == "/launcher",
           u.host == "127.0.0.1" || u.host == "localhost", (u.fragment ?? "").isEmpty || u.fragment == "home" {
            showHome(); decisionHandler(.cancel); return
        }
#endif
        if let u = action.request.url, let s = u.scheme, s == "http" || s == "https", u.host != "127.0.0.1" && u.host != "localhost" {
            if s == "https" { NSWorkspace.shared.open(u) }
            decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(response.canShowMIMEType ? .allow : .download)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = action.request.url, u.scheme == "https" { NSWorkspace.shared.open(u) }
        return nil
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let p = NSSavePanel()
        p.nameFieldStringValue = suggestedFilename
        p.directoryURL = suggestedFilename.hasSuffix(".sav") ? (Config.shared.saveFile?.deletingLastPathComponent() ?? Config.shared.saveDirectory)
            : FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
        p.begin { r in
            guard r == .OK, let u = p.url else { completionHandler(nil); return }
            if FileManager.default.fileExists(atPath: u.path) {
                // 覆盖存档前留一份备份(只保留最新一份)
                let bak = u.deletingLastPathComponent().appendingPathComponent("\(u.lastPathComponent).bak")
                try? FileManager.default.removeItem(at: bak)
                try? FileManager.default.copyItem(at: u, to: bak)
                try? FileManager.default.removeItem(at: u)
            }
            self.downloadTargets[ObjectIdentifier(download)] = u
            completionHandler(u)
        }
    }
    func downloadDidFinish(_ download: WKDownload) {
        if let u = downloadTargets.removeValue(forKey: ObjectIdentifier(download)) { log("saved \(u.lastPathComponent)") }
    }
    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloadTargets.removeValue(forKey: ObjectIdentifier(download))
        let a = NSAlert(); a.messageText = "保存失败"; a.informativeText = error.localizedDescription; a.runModal()
    }
}
