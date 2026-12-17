import Foundation
import CoreFoundation

/// 本地地图与控制服务（端口 8772）。本机直接访问；局域网需开启共享并输入访问密码。
final class CompanionServer {
    let port: UInt16
    private let access = Access()
    private var http: HTTPServer?
    var nativeAction: ((String, [String: Any]) -> Void)?

    init(port: UInt16 = 8772) { self.port = port }

    func start(onState: @escaping (String) -> Void) throws {
        let s = HTTPServer(port: port) { [weak self] req in
            guard let self else { return .error("服务已停止", 503) }
            do { return try self.route(req) }
            catch let e as UserError { return .error(e.message, 409) }
            catch { log("route error \(req.path): \(error)"); return .error("内部错误", 500) }
        }
        try s.start(onState: onState)
        http = s
    }

    private func file(_ base: URL, _ rel: String, cache: String = "no-store") -> HTTPResponse {
        let parts = rel.split(separator: "/")
        guard !rel.isEmpty, !rel.hasPrefix("/"), !parts.contains(".."), !parts.contains(where: { $0.hasPrefix(".") }) else { return .notFound }
        let url = base.appendingPathComponent(rel)
        guard url.standardizedFileURL.path.hasPrefix(base.standardizedFileURL.path),
              let d = try? Data(contentsOf: url) else { return .notFound }
        return .data(d, type: mimeType(rel), cache: cache)
    }

    private func match(_ s: String, _ pattern: String) -> [String]? {
        guard let re = try? NSRegularExpression(pattern: "^" + pattern + "$"),
              let m = re.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) else { return nil }
        return (0..<m.numberOfRanges).map { i in Range(m.range(at: i), in: s).map { String(s[$0]) } ?? "" }
    }

    func route(_ req: HTTPRequest) throws -> HTTPResponse {
        let hosts = access.hosts(port)
        guard let host = req.headers["host"], hosts.contains(host) || req.isLoopback && (host.hasPrefix("127.0.0.1") || host.hasPrefix("localhost")) else {
            return .error("Invalid host", 403)
        }
        guard access.allowed(req.remote) else { return .error("局域网访问已关闭", 403) }
        switch req.method {
        case "GET": return try get(req)
        case "POST":
            let origin = req.headers["origin"] ?? ""
            guard hosts.contains(where: { "http://" + $0 == origin }) else { return .error("Invalid origin", 403) }
            guard req.contentType == "application/json" else { return .error("JSON required", 415) }
            return try post(req)
        default: return .error("Use GET", 405)
        }
    }

    private func get(_ req: HTTPRequest) throws -> HTTPResponse {
        let path = req.path
        if !access.authenticated(req) {
            if path == "/" || path == "/login" { return file(Paths.web, "login.html") }
            if path == "/launcher.css" { return file(Paths.web, "launcher.css") }
            return .error("请先输入启动器中的访问密码", 401)
        }
        switch path {
        case "/", "/index.html": return file(Paths.web, "index.html")
        case "/launcher", "/launcher.html":
            guard req.isLoopback else { return .error("启动器仅在这台 Mac 使用；请打开地图首页。", 403) }
            return file(Paths.web, "launcher.html")
        case "/api/journal": return .json(Journal.shared.summary())
        case "/api/progress": return .json(Progress.shared.info())
        case "/api/offline": return .json(Offline.shared.coverage())
        case "/api/service": return .json(access.info(port, local: req.isLoopback))
        case "/api/wish": return .json(Wish.shared.info())
        case "/api/game":
            guard req.isLoopback else { return .error("仅可在这台 Mac 查看", 403) }
            return .json(Game.shared.gameInfo())
        case "/api/graphics":
            guard req.isLoopback else { return .error("画质设置仅可在这台 Mac 使用", 403) }
            return .json(Graphics.shared.info())
        case "/api/save/info":
            guard req.isLoopback else { return .error("存档只在这台 Mac 上处理", 403) }
            guard let f = Config.shared.saveFile else { return .json(["found": false, "directory": Config.shared.saveDirectory.path]) }
            let mt = ((try? FileManager.default.attributesOfItem(atPath: f.path))?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
            return .json(["found": true, "path": f.path, "name": f.lastPathComponent, "modified": mt, "directory": Config.shared.saveDirectory.path])
        case "/api/save/file":
            guard req.isLoopback else { return .error("存档只在这台 Mac 上处理", 403) }
            guard let f = Config.shared.saveFile, let d = try? Data(contentsOf: f) else { return .error("没有找到存档文件", 404) }
            return .data(d, type: "application/octet-stream")
        case "/api/state":
            let view = req.query["view"] ?? "map"
            if view == "map" || view == "console" { Game.shared.touchViewer(details: view == "console") }
            return .json(Game.shared.readState())
        case "/api/share-qr":
            guard req.isLoopback else { return .error("仅可在这台 Mac 查看", 403) }
            let info = access.info(port, local: true)
            let target = req.query["kind"] == "tailscale" ? info["tailscale_urls"] : info["urls"]
            guard let url = (target as? [String])?.first, let png = QR.png(url) else { return .notFound }
            return .data(png, type: "image/png")
        default: break
        }
        if let m = match(path, "/api/guides/([A-Za-z0-9_.-]{1,80})(/export)?") {
            do {
                if !m[2].isEmpty {
                    var r = HTTPResponse.data(try Journal.shared.export(m[1]), type: "text/html; charset=utf-8")
                    r.headers.append(("Content-Disposition", "attachment; filename=\"\(m[1])-notes.html\""))
                    return r
                }
                return .json(Journal.shared.get(m[1]))
            } catch let e as UserError { return .error(e.message, 404) }
        }
        if let m = match(path, "/tiles/(surface|sky|depths)/([0-6])/([0-9]+)_([0-9]+)\\.jpg") {
            let z = Int(m[2])!, x = Int(m[3]) ?? -1, y = Int(m[4]) ?? -1
            guard x >= 0, y >= 0, x < (1 << z), y < (1 << z) else { return .notFound }
            guard let d = Offline.shared.tile(m[1], z, x, y) else { return HTTPResponse(status: 502, body: Data("Map tile unavailable".utf8)) }
            return .data(d, type: "image/jpeg", cache: "max-age=604800")
        }
        if path.hasPrefix("/editor/") {
            guard req.isLoopback else { return .error("存档只在这台 Mac 上处理", 403) }
            return file(Paths.web.appendingPathComponent("editor"), String(path.dropFirst(8)))
        }
        if ["/style.css", "/app.js", "/launcher.css", "/launcher.js", "/map-guides.js", "/extras.js"].contains(path) {
            return file(Paths.web, String(path.dropFirst()))
        }
        if path == "/assets/wish-catalog.json" { return .data(Wish.shared.displayCatalog(), type: "application/json", cache: "no-cache") }
        if path.hasPrefix("/assets/") { return file(Paths.web, String(path.dropFirst()), cache: "no-cache") }
        return .notFound
    }

    private func post(_ req: HTTPRequest) throws -> HTTPResponse {
        guard let a = req.jsonBody else { return .error("请求格式无效") }
        let p = req.path
        if p == "/api/login" {
            let (token, status) = access.login(req.remote, String(describing: a["code"] ?? ""))
            guard let token else { return .error(status == 429 ? "尝试过多，请一分钟后再试。" : "访问密码不正确", status) }
            var r = HTTPResponse.json(["ok": true])
            r.headers.append(("Set-Cookie", "totk_session=\(token); Path=/; HttpOnly; SameSite=Strict; Max-Age=86400"))
            return r
        }
        guard access.authenticated(req) else { return .error("请先输入访问密码", 401) }
        let localOnly: Set<String> = ["/api/launch", "/api/share", "/api/access/rotate", "/api/graphics", "/api/offline/download",
                                      "/api/offline/cancel", "/api/offline/mode", "/api/game/trust", "/api/save/write"]
        if localOnly.contains(p) && !req.isLoopback { return .error("这个操作只能在这台 Mac 完成", 403) }
        if let m = match(p, "/api/guides/([A-Za-z0-9_.-]{1,80})") { return .json(try Journal.shared.update(m[1], a)) }
        func int(_ k: String) throws -> Int {
            if let n = a[k] as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() {
                let d = n.doubleValue
                if d.isFinite, d.rounded(.towardZero) == d,
                   d >= Double(Int.min), d < Double(Int.max) { return Int(d) }
            }
            throw UserError("参数无效：\(k)")
        }
        func bool(_ k: String) throws -> Bool {
            guard let n = a[k] as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID(), let b = a[k] as? Bool else { throw UserError("参数无效：\(k)") }
            return b
        }
        switch p {
        case "/api/save/write":
            // 覆盖存档:先留一份带时间的备份,再原子写入。只写已设定的那个存档文件。
            guard let target = Config.shared.saveFile else { throw UserError("没有已设定的存档路径") }
            guard let b64 = a["data"] as? String, let data = Data(base64Encoded: b64), data.count > 1024, data.count < (16 << 20) else { throw UserError("存档数据无效") }
            let fm = FileManager.default
            // 只保留一份备份:每次覆盖前把当前存档复制成 xxx.bak(替换上一份)
            let backup = target.deletingLastPathComponent().appendingPathComponent("\(target.lastPathComponent).bak")
            if fm.fileExists(atPath: target.path) {
                try? fm.removeItem(at: backup)
                try fm.copyItem(at: target, to: backup)
            }
            try data.write(to: target, options: .atomic)
            return .json(["ok": true, "path": target.path, "backup": backup.lastPathComponent])
        case "/api/graphics": return .json(try Graphics.shared.setMode(a["mode"] as? String))
        case "/api/share":
            access.setEnabled(try bool("enabled")); return .json(access.info(port, local: true))
        case "/api/access/rotate":
            access.rotate(); return .json(access.info(port, local: true))
        case "/api/launch": return .json(try Game.shared.launch())
        case "/api/game/trust": return .json(try Game.shared.trustCurrentGame())
        case "/api/offline/download":
            if let mode = a["mode"] as? String, ["lite", "full"].contains(mode) { Config.shared.set("offline_mode", mode) }
            try Offline.shared.startTileDownload()
            return .json(Offline.shared.coverage())
        case "/api/offline/mode":
            guard let mode = a["mode"] as? String, ["lite", "full"].contains(mode) else { throw UserError("无效的模式") }
            Config.shared.set("offline_mode", mode)
            return .json(Offline.shared.coverage())
        case "/api/offline/cancel":
            Offline.shared.cancel()
            return .json(["ok": true])
        case "/api/stat":
            let fields: [String: (String, UInt32, Double, Double)] = [
                "life": ("set_int", 0x31ab5580, 1, 160), "max_life": ("set_int", 0xfbe01da1, 4, 160), "rupees": ("set_int", 0xa77921d7, 0, 999999),
                "stamina": ("set_float", 0x6eecea3a, 0, 3000), "max_stamina": ("set_float", 0xf9212c74, 1000, 3000)]
            let field = a["field"] as? String ?? ""
            guard let v = (a["value"] as? NSNumber)?.doubleValue, v.isFinite else { throw UserError("数值无效") }
            if field == "arrows" {
                guard v >= 0, v <= 999, v == v.rounded() else { throw UserError("箭矢数量需为 0–999") }
                guard (Game.shared.readState()["scalar_fields"] as? [String])?.contains("arrows") == true else {
                    throw UserError("当前组件不支持箭矢写入")
                }
                let result = try Game.shared.command("arrows", [Int(v)])
                guard let state = result["state"] as? [String: Any], let stats = state["stats"] as? [String: Any],
                      (stats["arrows"] as? NSNumber)?.doubleValue == v else { throw UserError("未读回箭矢数量") }
                return .json(result)
            }
            guard let spec = fields[field] else { throw UserError("无效的数值类型") }
            let (kind, h, lo, hi) = spec
            guard v >= lo, v <= hi, kind != "set_int" || v == v.rounded() else { throw UserError("数值超出范围") }
            if field == "max_life" && Int(v) % 4 != 0 { throw UserError("心心上限需为完整颗数") }
            let value: CustomStringConvertible = kind == "set_int" ? Int(v) : v
            let result = try Game.shared.command(kind, [h, value])
            let deadline = Date().addingTimeInterval(1.2)
            while Date() < deadline {
                let state = Game.shared.readState()
                if let stats = state["stats"] as? [String: Any], let actual = stats[field] as? NSNumber,
                   abs(actual.doubleValue - v) < 0.01 { return .json(result) }
                Thread.sleep(forTimeInterval: 0.1)
            }
            throw UserError("游戏未读回目标数值，此项尚未确认适配。未将请求确认当作修改成功。")
        case "/api/lock":
            let fields = ["life": 0, "max_life": 1, "stamina": 2, "rupees": 3, "arrows": 4]
            guard let i = fields[a["field"] as? String ?? ""] else { throw UserError("无效的锁定参数") }
            guard let field = a["field"] as? String, (Game.shared.readState()["lock_fields"] as? [String])?.contains(field) == true else {
                throw UserError("当前组件不支持此锁定")
            }
            let on = try bool("on")
            let result = try Game.shared.command("lock", [i, on ? 1 : 0])
            let current = Game.shared.readState()
            guard let locks = current["locks"] as? [NSNumber], locks.indices.contains(i),
                  locks[i].boolValue == on else { throw UserError("游戏尚未确认锁定状态，请刷新后重试。") }
            Restore.shared.rememberLock(a["field"] as? String ?? "", on: on)
            return .json(result)
        case "/api/durability", "/api/repair":
            return .error("1.4.3 尚未验证装备背包接口", 501)
        case "/api/stocks": return .error("物品 99 功能已停用", 501)
        case "/api/weather":
            let w = try int("weather")
            guard (0...10).contains(w) || w == 99 else { throw UserError("无效的天气参数") }
            let locked = try bool("locked")
            guard w != 99 || !locked else { throw UserError("自然天气不能锁定") }
            let result = try Game.shared.command("weather", [w, locked ? 1 : 0])
            Restore.shared.rememberWeather(w, locked: locked)
            return .json(result)
        case "/api/fpslock":
            let fps = try int("fps")
            guard [0, 30, 40, 60].contains(fps) else { throw UserError("锁帧只支持 0、30、40、60") }
            let result = try Game.shared.command("fps_lock", [fps])
            try GameSettings.save(["fpslock": String(fps)])
            return .json(result)
        case "/api/wish": return .json(try Wish.shared.grant(try int("index")))
        case "/api/cheat":
            let idx = try int("index"), on = try bool("on")
            let cs = Game.shared.readState()["cheats"] as? [[String: Any]] ?? []
            guard let entry = cs.first(where: { ($0["index"] as? NSNumber)?.intValue == idx }) else { throw UserError("无效的金手指") }
            let mode = entry["mode"] as? String
            guard mode != "startup" else { throw UserError("固定启动补丁不支持开关") }
            guard !on || ((entry["problem"] as? String) ?? "").isEmpty else { throw UserError("此金手指暂不可用") }
            let result = try Game.shared.command("cheat", [idx, on ? 1 : 0])
            if mode != "restart" { Restore.shared.rememberCheat(entry["name"] as? String ?? "", index: idx, on: on) }
            return .json(result)
        default: return .error("此接口还未完成适配", 501)
        }
    }
}
