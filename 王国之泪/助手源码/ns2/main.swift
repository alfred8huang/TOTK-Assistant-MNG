import AppKit
import WebKit

if ProcessInfo.processInfo.environment["HC_RUN_GAME"] == "1" {
    unsetenv("HC_RUN_GAME")
    let exe = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/TOTK2").path
    var argv = ([exe] + CommandLine.arguments.dropFirst()).map { strdup($0) }
    argv.append(nil)
    execv(exe, &argv)
    exit(127)
}

import Network

enum HostControls {
    static let lock = NSRecursiveLock()
    static var password = String(format:"%08d",Int.random(in:0..<100000000))
    static var sessions = [String:String]()
    static var failures = [Date]()
    static var enabled = false
    static var peers = [ObjectIdentifier: NWConnection]()
    static let dir = Paths.runtime.appendingPathComponent("frame")
    static let request = dir.appendingPathComponent("request.plist")
    static let status = dir.appendingPathComponent("status.plist")
    static let options = ["auto","0","30","40","60"]

    static func position() -> [String:Any] {
        let offline: [String:Any] = ["status":"offline","message":"等待 NS2 定位组件"]
        guard let data = NSDictionary(contentsOf:dir.appendingPathComponent("position.plist")),
              let time = data["time"] as? Double, (0..<1.5).contains(Date().timeIntervalSince1970-time),
              let pid = data["pid"] as? Int32, pid > 0, kill(pid,0) == 0 else { return offline }
        let waiting: [String:Any] = ["status":"no_player","game_running":true,"pid":Int(pid)]
        guard data["status"] as? String == "live",
              let x = data["x"] as? Double, let y = data["y"] as? Double,
              let z = data["z"] as? Double, let heading = data["heading"] as? Double,
              max(abs(x),abs(y),abs(z)) >= 1, abs(x)<=6000, abs(z)<=6000, abs(y)<=5000, abs(heading)<=180 else { return waiting }
        return ["status":"live","game_running":true,"pid":Int(pid),"x":x,"y":y,"z":z,"heading":heading,
                "layer":y < -300 ? "depths" : y > 1000 ? "sky" : "surface"]
    }

    static func configured() -> String {
        guard let value = NSDictionary(contentsOf: request)?["value"] as? String,
              options.contains(value) else { return "auto" }
        return value
    }

    static func frame() -> [String:Any] {
        var result: [String:Any] = ["configured":configured(), "current":NSNull(), "mfx":false]
        if let data = NSDictionary(contentsOf: status), let time = data["time"] as? Double,
           (0..<3).contains(Date().timeIntervalSince1970 - time), let current = data["current"] as? Int {
            result["current"] = current
            result["mfx"] = data["mfx"] as? Bool ?? false
        }
        return result
    }

    static func setFrame(_ raw: Any?) throws -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        guard let raw, options.contains(String(describing: raw)),
              !(raw is NSNumber && CFGetTypeID(raw as CFTypeRef) == CFBooleanGetTypeID())
        else { return .error("Invalid fps",400) }
        if frame()["mfx"] as? Bool == true { return .error("TOTK_MFX",409) }
        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories:true)
        let cmd = ["token":UUID().uuidString,"value":String(describing:raw)]
        try PropertyListEncoder().encode(cmd).write(to:request,options:.atomic)
        return .json(frame())
    }

    static func normalizeIP(_ raw: String) -> String {
        let clean = String(raw.prefix { $0 != "%" })
        return clean.hasPrefix("::ffff:") ? String(clean.dropFirst(7)) : clean
    }

    static func addresses(peer: String? = nil) -> [String] {
        let peerIP = peer.map(normalizeIP)
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0, let first else { return [] }
        defer { freeifaddrs(first) }
        var urls = Set<String>()
        for p in sequence(first:first,next:{$0.pointee.ifa_next}) {
            guard let a = p.pointee.ifa_addr, a.pointee.sa_family == AF_INET,
                  p.pointee.ifa_flags & UInt32(IFF_UP) != 0,
                  let name = p.pointee.ifa_name else { continue }
            let iface = String(cString:name)
            let vpn = iface.hasPrefix("utun") || iface.hasPrefix("tailscale")
            guard vpn || iface.hasPrefix("en") else { continue }
            if let peerIP, !vpn {
                guard let mask = p.pointee.ifa_netmask else { continue }
                let local = UnsafeRawPointer(a).load(as:sockaddr_in.self).sin_addr.s_addr
                let bits = UnsafeRawPointer(mask).load(as:sockaddr_in.self).sin_addr.s_addr
                var remote = in_addr()
                guard bits != 0, inet_pton(AF_INET,peerIP,&remote) == 1,
                      local & bits == remote.s_addr & bits else { continue }
            }
            var buf = [CChar](repeating:0,count:Int(NI_MAXHOST))
            if getnameinfo(a,socklen_t(a.pointee.sa_len),&buf,socklen_t(buf.count),nil,0,NI_NUMERICHOST) == 0 {
                let ip = String(cString:buf)
                if !ip.hasPrefix("169.254.") && (!vpn || (tail(ip) && (peerIP.map(tail) ?? true))) {
                    urls.insert("http://"+ip+":8773/")
                }
            }
        }
        return urls.sorted()
    }

    static func share(_ value: Bool? = nil, rotate:Bool = false) -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        if let value { enabled = value }
        if rotate || value == false {
            password = String(format:"%08d",Int.random(in:0..<100000000))
            failures.removeAll()
            sessions.removeAll()
            for peer in peers.values { peer.forceCancel() }
            peers.removeAll()
        }
        let urls = enabled ? addresses() : []
        return .json(["enabled":enabled,"urls":urls,"code":password,
                      "tailscale":urls.filter { tail(URL(string:$0)?.host ?? "") }] as [String:Any])
    }

    static func allowed() -> Bool {
        lock.lock(); defer { lock.unlock() }
        return enabled
    }

    static func admit(_ c: NWConnection) -> Bool {
        guard case let .hostPort(host,_) = c.endpoint else { return false }
        let ip = normalizeIP("\(host)")
        if HTTPRequest(remote:ip).isLoopback { return true }
        guard allowed(), !addresses(peer:ip).isEmpty else { return false }
        lock.lock(); defer { lock.unlock() }
        guard enabled else { return false }
        let key = ObjectIdentifier(c)
        peers[key] = c
        c.stateUpdateHandler = { state in
            switch state {
            case .failed, .cancelled:
                lock.lock(); peers.removeValue(forKey:key); lock.unlock()
            default: break
            }
        }
        return true
    }
}


final class NS2Assistant: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    static weak var shared: NS2Assistant?
    let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1220, height: 800),
                          styleMask: [.titled, .closable, .resizable, .miniaturizable, .fullSizeContentView], backing: .buffered, defer: false)
    private var webView: WKWebView?
    private weak var containerView: NSView?
    let controlModel = NS2ControlModel()
    var home: NS2HomeController?
    var floatingOverlay: NS2FloatingOverlayController?
    let server = HTTPServer(port: 8773, handler: NS2Assistant.route)

    private static func publicMapFile(_ path: String) -> Bool {
        if ["/","/index.html","/app.js","/map-guides.js","/extras.js","/style.css"].contains(path) { return true }
        if path.hasPrefix("/tiles/") { return true }
        guard path.hasPrefix("/assets/") else { return false }
        let name = String(path.dropFirst(8))
        return ["css","js","json","png","jpg","jpeg","webp","svg","woff","woff2"].contains((name as NSString).pathExtension)
    }

    static func route(_ req: HTTPRequest) -> HTTPResponse {
        let local = req.isLoopback && req.headers["host"] == "127.0.0.1:8773"
        if local, let origin = req.headers["origin"], origin != "http://127.0.0.1:8773", req.path.hasPrefix("/api/") {
            return .error("Invalid origin",403)
        }
        let path = req.path
        let guideTail = path.hasPrefix("/api/guides/") ? String(path.dropFirst("/api/guides/".count)) : ""
        let guideExport = guideTail.hasSuffix("/export")
        let id = guideExport ? String(guideTail.dropLast("/export".count)) : guideTail
        let guide = path.hasPrefix("/api/guides/") && id.range(of: "^[A-Za-z0-9_.-]{1,80}$", options: .regularExpression) != nil
        let remoteGet = publicMapFile(path) || ["/api/state","/api/journal","/api/progress","/api/wish","/api/cheat"].contains(path) || guide
        let remotePost = ["/api/cheat","/api/stat","/api/lock","/api/weather","/api/wish","/api/fpslock","/api/fps-lock"].contains(path) || (guide && !guideExport)
        if !local {
            if path == "/launcher.css", HostControls.allowed(), req.method == "GET",
               let css = try? Data(contentsOf:Paths.web.appendingPathComponent("launcher.css")) { return .data(css,type:"text/css") }
            if path != "/api/login" {
                if req.method == "GET" && !remoteGet { return .error("Local only",403) }
                if req.method == "POST" && !remotePost { return .error("Local only",403) }
                if req.method != "GET" && req.method != "POST" { return .error("Method not allowed",405) }
            }
            if let response = HostControls.remoteGate(req) { return response }
            guard HostControls.allowed() else { return .error("Local only",403) }
        }
        do {
            if req.method == "POST" {
                let expectedOrigin = local ? "http://127.0.0.1:8773" : "http://" + (req.headers["host"] ?? "")
                guard req.headers["origin"] == expectedOrigin, let body = req.jsonBody else { return .error("Invalid origin", 403) }
                switch path {
                case "/api/settings","/api/graphics": return try HostControls.preferencesResponse(path == "/api/graphics",body)
                case "/api/cheat": return try HostControls.cheat(body)
                case "/api/access/rotate": return HostControls.share(rotate:true)
                case "/api/save/write": return try NS2Save.handle(path,body,cookie:req.cookies["tk2save"])
                case "/api/offline/cancel": Offline.shared.cancel(); return .json(Offline.shared.coverage())
                case "/api/offline/mode":
                    guard let mode = body["mode"] as? String, ["lite","full"].contains(mode) else { return .error("Invalid mode") }
                    Offline.shared.cancel()
                    Config.shared.set("offline_mode",mode)
                    return .json(Offline.shared.coverage())
                case "/api/stat": return try NS2Console.handleStat(body)
                case "/api/lock": return try NS2Console.handleLock(body)
                case "/api/weather": return try NS2Console.handleWeather(body)
                case "/api/wish": return try NS2Console.handleWish(body)
                case "/api/fps-lock", "/api/fpslock": return try HostControls.setFrame(body["fps"])
                case "/api/blueprints/live/import": return try NS2LiveBlueprints.importLive(body)
                case "/api/launch":
                    DispatchQueue.main.async { NS2Assistant.shared?.launchGame() }
                    return .json(["ok": true, "message": "正在启动王国之泪 NS2…"] as [String: Any])
                default: break
                }
                if path == "/api/lan-share" {
                    guard let flag = body["enabled"] as? NSNumber, CFGetTypeID(flag) == CFBooleanGetTypeID()
                    else { return .error("Boolean required",400) }
                    return HostControls.share(flag.boolValue)
                }
                if guide && !guideExport { return .json(try Journal.shared.update(id, body)) }
                if path == "/api/offline/download" { try Offline.shared.startTileDownload(); return .json(Offline.shared.coverage()) }
                return .error("NS2 暂不支持此操作", 501)
            }
            guard req.method == "GET" else { return .error("GET required", 405) }
            if guide {
                if guideExport {
                    var r = HTTPResponse.data(try Journal.shared.export(id), type: "text/html; charset=utf-8")
                    r.headers.append(("Content-Disposition", "attachment; filename=\"\(id)-notes.html\""))
                    return r
                }
                return .json(Journal.shared.get(id))
            }
            switch path {
            case "/api/settings","/api/graphics": return try HostControls.preferencesResponse(path == "/api/graphics")
            case "/api/cheat": return try HostControls.cheat()
            case "/api/wish": return .json(NS2Console.wishInfo())
            case "/api/progress": return .json(NS2Progress.shared.info())
            case "/assets/wish-catalog.json": return .data(NS2Console.displayCatalog(), type: "application/json", cache: "no-cache")
            case "/api/save/info","/api/save/file": return try NS2Save.handle(path)
            case "/api/lan-share": return HostControls.share()
            case "/api/qr":
                let raw = req.query["text"]?.removingPercentEncoding ?? req.query["text"] ?? ""
                guard !raw.isEmpty, HostControls.addresses().contains(raw), let png = QR.png(raw) else {
                    return .error("Invalid QR target", 400)
                }
                return .data(png, type: "image/png")
            case "/launcher", "/launcher.html":
                guard let data = try? Data(contentsOf: Paths.web.appendingPathComponent("ns2-launcher.html")) else { return .notFound }
                return .data(data,type:"text/html; charset=utf-8")
            case "/api/state", "/api/game":
                let keys = ["scalars","locks","cheats","position","stat","lock","weather","repair","durability","wish","spawn","cheat","fpslock","stocks","arrows"]
                var state = HostControls.position()
                state["platform"] = "tk2"
                let liveRows = HostControls.snapshot()?["cheats"] as? [[String:Any]]
                let rows = liveRows ?? HostControls.offlineCheatRows()
                state["cheats"] = HostControls.enrichCheats(rows)
                state["cheats_offline"] = (liveRows == nil)
                let ready = rows.contains { $0["available"] as? Bool == true }
                state["fps_lock"] = HostControls.frame()
                let console = NS2Console.snapshot()
                let cCaps = console?["capabilities"] as? [String:Bool] ?? [:]
                let scalarsOn = cCaps["scalars"] == true
                let weatherOn = cCaps["weather"] == true
                let spawnOn = cCaps["spawn"] == true
                if let console {
                    for k in ["scene","ack","command_error","spawn","wish_test","requested_weather","weather_locked","scalar_fields","lock_fields","locks","stats"] {
                        if let v = console[k] { state[k] = v }
                    }
                }
                var caps = Dictionary(uniqueKeysWithValues: keys.map { ($0, false) })
                caps["position"] = true
                caps["fpslock"] = true
                if ready { caps["cheat"] = true; caps["cheats"] = true }
                if scalarsOn { caps["scalars"] = true; caps["stat"] = true; caps["locks"] = true; caps["lock"] = true }
                if weatherOn { caps["weather"] = true }
                if spawnOn { caps["wish"] = true; caps["spawn"] = true }
                state["capabilities"] = caps
                return .json(state)
            case "/api/offline": return .json(Offline.shared.coverage())
            case "/api/journal": return .json(Journal.shared.summary())
            case "/api/blueprints/live/status": return NS2LiveBlueprints.status(refresh: req.query["refresh"] == "1")
            case "/api/blueprints/live/community": return NS2LiveBlueprints.community(before: req.query["before"])
            case "/api/blueprints/live/thumb": return NS2LiveBlueprints.communityThumb(shareId: req.query["id"] ?? "")
            case "/api/blueprints/live/local": return NS2LiveBlueprints.local()
            default: break
            }
            let parts = path.split(separator: "/")
            if parts.count == 4, parts[0] == "tiles", ["surface","sky","depths"].contains(String(parts[1])),
               let z = Int(parts[2]), (0...6).contains(z) {
                let xy = parts[3].split(separator: ".").first?.split(separator: "_") ?? []
                if xy.count == 2, let x = Int(xy[0]), let y = Int(xy[1]), (0..<(1<<z)).contains(x), (0..<(1<<z)).contains(y) {
                    let layer = String(parts[1])
                    let root = Offline.shared.root.resolvingSymlinksInPath()
                    let tile = root.appendingPathComponent("tiles/\(layer)/\(z)/\(x)_\(y).jpg")
                    if FileManager.default.fileExists(atPath:tile.path) {
                        guard tile.resolvingSymlinksInPath().path == tile.path else { return .notFound }
                    }
                    guard let data = Offline.shared.tile(layer,z,x,y) else { return .notFound }
                    return .data(data,type:"image/jpeg",cache:"max-age=604800")
                }
            }
            let rel = path == "/" ? "index.html" : path == "/editor/zelda-totk/" ? "editor/zelda-totk/index.html" : String(path.dropFirst())
            guard !path.contains("//"), !path.contains("\0"), !parts.contains(where: { $0.hasPrefix(".") }), (!path.hasPrefix("/editor/") || (local && (path.hasPrefix("/editor/zelda-totk/") || ["/editor/savegame-editor.js","/editor/savegame-editor.css"].contains(path)))),
                  !rel.hasPrefix("launcher"), !rel.hasPrefix("tiles/"),
                  Paths.web.appendingPathComponent(rel).resolvingSymlinksInPath().path.hasPrefix(Paths.web.resolvingSymlinksInPath().path + "/"),
                  let data = try? Data(contentsOf: Paths.web.appendingPathComponent(rel)) else { return .notFound }
            var response = HTTPResponse.data(data,type:mimeType(rel))
            if rel.hasPrefix("editor/") {
                // The bundled editor references a CDN. No external script may inherit save access.
                response.headers.append(("Content-Security-Policy","default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'none'"))
            }
            return response
        } catch let e as UserError { return .error(e.message, 409) }
        catch { return .error(error.localizedDescription) }
    }

    private var statusItem: NSStatusItem?
    @objc func reopen() {
        if NSApp.activationPolicy() != .regular {
            NSApp.setActivationPolicy(.regular)
        }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }
    private func switchToAccessoryKeepingOverlays() {
        if NSApp.activationPolicy() != .accessory {
            NSApp.setActivationPolicy(.accessory)
        }
        floatingOverlay?.refreshOverlayOrder()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { [weak self] in
            self?.floatingOverlay?.refreshOverlayOrder()
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.40) { [weak self] in
            self?.floatingOverlay?.refreshOverlayOrder()
        }
    }
    func closeLauncherWindow() {
        home?.setStarting(false)
        showHome()
        window.orderOut(nil)
        switchToAccessoryKeepingOverlays()
    }
    func windowWillClose(_ notification: Notification) {
        switchToAccessoryKeepingOverlays()
    }
    func applicationShouldHandleReopen(_ sender:NSApplication, hasVisibleWindows flag:Bool) -> Bool {
        reopen(); return true
    }
    @objc func toggleShare() {
        _ = HostControls.share(!HostControls.allowed())
        home?.refresh()
        controlModel.refresh()
    }
    @objc func toggleOverlay() {
        floatingOverlay?.toggleVisible()
    }
    func installMenu() {
        window.isReleasedWhenClosed = false
        let item = NSStatusBar.system.statusItem(withLength:NSStatusItem.variableLength)
        item.button?.title = "王泪 NS2"
        let menu = NSMenu()
        menu.addItem(withTitle:"打开助手",action:#selector(reopen),keyEquivalent:"").target = self
        menu.addItem(withTitle:"显示/隐藏悬浮入口",action:#selector(toggleOverlay),keyEquivalent:"").target = self
        menu.addItem(withTitle:"启动游戏",action:#selector(launchGame),keyEquivalent:"").target = self
        menu.addItem(withTitle:"开启/关闭局域网共享",action:#selector(toggleShare),keyEquivalent:"").target = self
        menu.addItem(withTitle:"退出",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q").target = NSApp
        item.menu = menu
        statusItem = item
    }
    @objc func launchGame() {
        let config = NSWorkspace.OpenConfiguration()
        config.createsNewApplicationInstance = true
        do { try FileManager.default.createDirectory(at:HostControls.dir,withIntermediateDirectories:true) }
        catch { NSApp.presentError(error); return }
        config.environment = HostControls.environment()
        home?.setStarting(true)
        home?.showNotice("正在启动王国之泪 NS2…", duration: 3)
        closeLauncherWindow()
        NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: config) { [weak self] _, error in
            DispatchQueue.main.async {
                if let error {
                    self?.reopen()
                    self?.home?.setStarting(false)
                    NSApp.presentError(error)
                } else {
                    self?.closeLauncherWindow()
                }
            }
        }
    }

    private func ensureWebView() -> WKWebView {
        if let existing = webView { return existing }
        let wv = WKWebView()
        wv.setValue(false, forKey: "drawsBackground")
        wv.navigationDelegate = self
        wv.configuration.userContentController.add(self, name: "startNS2")
        wv.configuration.userContentController.add(self, name: "companion")
        if let container = containerView {
            wv.frame = container.bounds
            wv.autoresizingMask = [.width, .height]
            container.addSubview(wv, positioned: .below, relativeTo: home?.host)
        }
        webView = wv
        return wv
    }

    func showHome() {
        webView?.isHidden = true
        home?.host.isHidden = false
        home?.refresh()
    }

    func showWebView() {
        let wv = ensureWebView()
        home?.host.isHidden = true
        wv.isHidden = false
        reopen()
        window.makeFirstResponder(wv)
    }

    func nativeOpen(_ page: String) {
        showWebView()
        let wv = ensureWebView()
        let base = "http://127.0.0.1:8773"
        switch page {
        case "map":
            wv.load(URLRequest(url: URL(string: "\(base)/")!))
        case "blueprints":
            wv.load(URLRequest(url: URL(string: "\(base)/blueprints.html")!))
        case "guide":
            wv.load(URLRequest(url: URL(string: "\(base)/?panel=guide")!))
        default:
            let safe = ["settings", "devices", "resources", "save", "capabilities"].contains(page) ? page : "settings"
            if wv.url?.path == "/launcher" {
                wv.evaluateJavaScript("window.ns2OpenPage?.('\(safe)')")
            } else {
                wv.load(URLRequest(url: URL(string: "\(base)/launcher#\(safe)")!))
            }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "companion" {
            guard message.frameInfo.isMainFrame,
                  let host = message.frameInfo.request.url?.host, host == "127.0.0.1" || host == "localhost",
                  let body = message.body as? [String: Any], body["action"] as? String == "home" else { return }
            DispatchQueue.main.async { self.showHome() }
            return
        }
        guard message.body as? String == "launch", message.frameInfo.isMainFrame, message.name == "startNS2",
              let u = message.frameInfo.request.url, u.scheme == "http", u.host == "127.0.0.1", u.port == 8773, u.path == "/launcher" else { return }
        launchGame()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if action.navigationType == .linkActivated, let u = action.request.url, u.path == "/launcher",
           u.host == "127.0.0.1" || u.host == "localhost", (u.fragment ?? "").isEmpty || u.fragment == "home" {
            showHome()
            decisionHandler(.cancel)
            return
        }
        if let u = action.request.url, let s = u.scheme, s == "http" || s == "https",
           u.host != "127.0.0.1" && u.host != "localhost" {
            if s == "https" { NSWorkspace.shared.open(u) }
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NS2Assistant.shared = self
        NS2Restore.shared.start()
        installMenu()
        window.delegate = self
        window.title = "王国之泪 NS2 · 冒险助手"
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.backgroundColor = NSColor(red: 0.035, green: 0.09, blue: 0.082, alpha: 1)
        window.minSize = NSSize(width: 900, height: 600)

        let container = NSView(frame: NSRect(x: 0, y: 0, width: 1220, height: 800))
        containerView = container

        let hc = NS2HomeController(controlModel: controlModel,
                                   openWeb: { [weak self] p in self?.nativeOpen(p) },
                                   start: { [weak self] in self?.launchGame() })
        hc.host.frame = container.bounds
        container.addSubview(hc.host)
        home = hc

        let overlay = NS2FloatingOverlayController(
            model: controlModel,
            onLaunch: { [weak self] in self?.launchGame() },
            onOpenWeb: { [weak self] p in self?.nativeOpen(p) }
        )
        overlay.onGameStarted = { [weak self] in
            self?.closeLauncherWindow()
        }
        floatingOverlay = overlay

        window.contentView = container
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        do {
            try server.start { state in
                DispatchQueue.main.async {
                    if state != "ready" {
                        self.window.title = "地图服务启动失败 · " + state
                    }
                }
            }
        } catch { NSApp.presentError(error) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }
}

if CommandLine.arguments.contains("--check-assistant") {
    func check(_ path: String) -> HTTPResponse {
        NS2Assistant.route(HTTPRequest(method: "GET", path: path, headers: ["host":"127.0.0.1:8773"], remote: "127.0.0.1"))
    }
    let html = String(decoding: check("/launcher").body, as: UTF8.self)
    guard html.contains("start-game"), html.contains("/ns2-launcher.js"), !html.contains("src=\"/assets/cheats.js"),
          check("/").status == 200, check("/map-guides.js").status == 200,
          check("/ns2-launcher.js").status == 200, check("/editor/test").status == 404,
          let state = try? JSONSerialization.jsonObject(with: check("/api/state").body) as? [String:Any],
          let caps = state["capabilities"] as? [String:Bool], !caps.isEmpty, caps["position"] == true, caps["fpslock"] == true, caps.filter({$0.value}).keys.allSatisfy({["position","fpslock","cheat","cheats"].contains($0)})
    else { exit(1) }
    print("NS2 launcher, map, guides and capabilities PASS")
    exit(0)
}

let app = NSApplication.shared
let delegate = NS2Assistant()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
