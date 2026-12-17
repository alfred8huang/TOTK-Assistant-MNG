import AppKit
import CryptoKit

extension HostControls {
    static let preferences = dir.appendingPathComponent("launch.plist")
    static let resolutions = ["1280x720","2048x1152","2560x1440"]
    static var modes: [String] {
        var list = ["native","metalfx"]
        for size in ["5120x2880","3840x2160"] {
            let file = Paths.resources.appendingPathComponent("totk/extracted/tk2/romfs-patches-out/\(size)/overlay.json")
            if let json = readJSON(file) as? [String:Any], json["version"] as? String == "tk2",
               let extra = json["extra_kib"] as? Int, extra > 0 {
                list += ["native4k","mfx5k"]
                if size == "5120x2880" { list.append("native5k") }
                break
            }
        }
        return list
    }

    static func settings() -> [String:String] {
        var values = GameSettings.defaults
        values["resolution"] = "2048x1152"
        values["mode"] = "native"
        let saved = NSDictionary(contentsOf:preferences) as? [String:String] ?? [:]
        for (k,v) in saved where choices[k]?.contains(v) == true { values[k] = v }
        values["fpslock"] = configured()
        return values
    }
    static var choices: [String:[String]] {
        ["resolution":resolutions,"language":GameSettings.languages,"fps":GameSettings.fpsValues,
         "fpslock":options,"mode":modes]
    }
    static func preferencesResponse(_ graphics: Bool, _ body: [String:Any]? = nil) throws -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        var s = settings()
        if let body {
            guard !body.isEmpty else { return .error("Empty settings") }
            for (key,value) in body {
                guard graphics == (key == "mode"), let v = value as? String, choices[key]?.contains(v) == true
                else { return .error("Unsupported setting") }
                s[key] = v
            }
            if let fps = body["fpslock"] {
                let result = try setFrame(fps)
                if result.status != 200 { return result }
            }
            try FileManager.default.createDirectory(at:dir,withIntermediateDirectories:true)
            try PropertyListEncoder().encode(s).write(to:preferences,options:.atomic)
        }
        if graphics { return .json(["mode":s["mode"]!, "modes":modes] as [String:Any]) }
        s.removeValue(forKey:"mode")
        return .json(s)
    }
    static func environment() -> [String:String] {
        lock.lock(); defer { lock.unlock() }
        let s = settings(), lang = s["language"]!
        return ["HC_RUN_GAME":"1","ZELDA_COMPANION_DIR":Paths.gameSupport.path,"TOTK2_FRAME_DIR":dir.path,
                "TOTK_LANG":lang,"TOTK_UI_LANG":lang.hasPrefix("zh") ? "zh":"en",
                "TOTK_RENDER_RES":s["resolution"]!,"TOTK_UNCAPPED_HZ":s["fps"]!,
                "TOTK_FPS_LOCK":s["fpslock"]!,"TOTK2_GRAPHICS":s["mode"]!,"TOTK_OUTPUT_RES":"auto"]
    }

    static func tail(_ ip:String) -> Bool {
        let clean = normalizeIP(ip)
        var a = in_addr()
        return inet_pton(AF_INET,clean,&a) == 1 && UInt32(bigEndian:a.s_addr) & 0xffc00000 == 0x64400000
    }
    static func remoteGate(_ req:HTTPRequest) -> HTTPResponse? {
        lock.lock(); defer { lock.unlock() }
        let peer = normalizeIP(req.remote)
        guard enabled, !req.isLoopback, let host = req.headers["host"],
              addresses(peer:peer).contains("http://"+host+"/") else { return .error("Local only",403) }
        if req.path == "/api/login", req.method == "POST" {
            guard req.headers["origin"] == "http://"+host else { return .error("Invalid origin",403) }
            let now = Date()
            failures = failures.filter { now.timeIntervalSince($0) < 60 }
            guard failures.count < 10 else { return .error("稍后重试",429) }
            guard let code = req.jsonBody?["code"] as? String, code.replacingOccurrences(of:" ",with:"") == password
            else { failures.append(now); return .error("密码错误",401) }
            let token = UUID().uuidString
            sessions[peer] = token
            var response = HTTPResponse.json(["ok":true])
            response.headers.append(("Set-Cookie","tk2=\(token); Path=/; HttpOnly; SameSite=Strict"))
            return response
        }
        if let token = sessions[peer], req.cookies["tk2"] == token {
            if req.method == "POST", req.headers["origin"] != "http://"+host {
                return .error("Invalid origin",403)
            }
            return nil
        }
        if req.method == "GET", ["/","/index.html"].contains(req.path),
           let html = try? Data(contentsOf:Paths.web.appendingPathComponent("login.html")) {
            return .data(html,type:"text/html; charset=utf-8")
        }
        return .error("Login required",401)
    }

    static let toggle = dir.appendingPathComponent("toggle.plist")
    static let fallbackCheatNames = [
        "无限生命", "无限精力", "无限电池", "马匹无限冲刺精力", "潜行模式",
        "耐高温与耐寒", "免疫瘴气影响", "伙伴技能无冷却", "弓快速蓄力", "快速射箭",
        "伤害倍率 2 倍（与 4 倍二选一）", "伤害倍率 4 倍（与 2 倍二选一）",
        "免费购物", "无限箭矢", "无限左纳乌装置", "左纳乌装置无限持续",
        "无限料理", "料理效果无限时间", "提高跳跃高度", "俯冲加速（效果待验证）",
        "无限生命·备用地址", "无限体力·备用地址", "解除21个左纳乌装置生成上限",
        "去除迷雾", "恢复迷雾（先关去除迷雾）", "触发红月", "装备无限耐久"
    ]
    static let exclusiveCheatPairs: [(Int, Int)] = [(10, 11), (23, 24)]
    static func staticCheatNames() -> [String] {
        let candidates = [
            Paths.resources.appendingPathComponent("totk/cheats_ns2.txt"),
            Paths.web.deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("金手指/cheats_ns2.txt")
        ]
        for url in candidates {
            if let text = try? String(contentsOf: url, encoding: .utf8) {
                var names: [String] = []
                for raw in text.components(separatedBy: .newlines) {
                    let line = raw.trimmingCharacters(in: .whitespacesAndNewlines)
                    if line.hasPrefix("["), line.hasSuffix("]"), line.count > 2 {
                        names.append(String(line.dropFirst().dropLast()).trimmingCharacters(in: .whitespaces))
                    }
                }
                if names.count == 27 { return names }
            }
        }
        return fallbackCheatNames
    }
    static func offlineCheatRows() -> [[String:Any]] {
        let names = staticCheatNames()
        let savedIds = NS2Restore.shared.savedCheatIds()
        return names.enumerated().map { idx, name in
            let on = savedIds.contains(idx)
            return ["id": idx, "name": name, "available": true, "enabled": on, "error": "", "preset": true]
        }
    }
    static func snapshot() -> [String:Any]? {
        guard let d = NSDictionary(contentsOf:dir.appendingPathComponent("cheats.plist")) as? [String:Any],
              let time = d["time"] as? Double, (0..<2).contains(Date().timeIntervalSince1970-time),
              let pid = d["pid"] as? Int32, pid > 0, kill(pid,0)==0,
              d["session"] is String, let rows = d["cheats"] as? [[String:Any]], rows.count == 27 else { return nil }
        return d
    }
    static func enrichCheats(_ rows: [[String:Any]]) -> [[String:Any]] {
        rows.map { row in
            var out = row
            if let id = row["id"] { out["index"] = id }
            if let en = row["enabled"] { out["on"] = en }
            out["mode"] = (row["preset"] as? Bool == true) ? "preset" : "live"
            let avail = row["available"] as? Bool ?? false
            let err = row["error"] as? String ?? ""
            out["problem"] = avail ? err : (err.isEmpty ? "NS2 暂不可用" : err)
            return out
        }
    }
    static func cheat(_ body:[String:Any]? = nil) throws -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        if let d = snapshot(), let rows = d["cheats"] as? [[String:Any]], let session = d["session"] as? String {
            if let body {
                let rawId = body["id"] ?? body["index"]
                let rawFlag = body["enabled"] ?? body["on"]
                guard let id = rawId as? Int, CFGetTypeID(rawId as CFTypeRef) != CFBooleanGetTypeID(),
                      rows.indices.contains(id), rows[id]["available"] as? Bool == true,
                      let flag = rawFlag as? NSNumber, CFGetTypeID(flag)==CFBooleanGetTypeID()
                else { return .error("Invalid cheat") }
                if let old = NSDictionary(contentsOf:toggle), old["session"] as? String == session,
                   old["token"] as? String != d["ack"] as? String { return .error("等待上一条指令",409) }
                let token = UUID().uuidString
                let cmd:[String:Any] = ["session":session,"token":token,"id":id,"enabled":flag]
                try PropertyListSerialization.data(fromPropertyList:cmd,format:.binary,options:0).write(to:toggle,options:.atomic)
                if flag.boolValue {
                    for (a, b) in exclusiveCheatPairs {
                        if id == a, rows.indices.contains(b) {
                            NS2Restore.shared.rememberCheat(rows[b]["name"] as? String ?? "", id: b, on: false)
                        } else if id == b, rows.indices.contains(a) {
                            NS2Restore.shared.rememberCheat(rows[a]["name"] as? String ?? "", id: a, on: false)
                        }
                    }
                }
                NS2Restore.shared.rememberCheat(rows[id]["name"] as? String ?? "", id: id, on: flag.boolValue)
                return .json(["pending":token])
            }
            return .json(["cheats":enrichCheats(rows),"ack":d["ack"] as? String ?? "","offline":false] as [String:Any])
        }
        let names = staticCheatNames()
        if let body {
            let rawId = body["id"] ?? body["index"]
            let rawFlag = body["enabled"] ?? body["on"]
            guard let id = rawId as? Int, CFGetTypeID(rawId as CFTypeRef) != CFBooleanGetTypeID(),
                  names.indices.contains(id),
                  let flag = rawFlag as? NSNumber, CFGetTypeID(flag)==CFBooleanGetTypeID()
            else { return .error("Invalid cheat") }
            if flag.boolValue {
                for (a, b) in exclusiveCheatPairs {
                    if id == a { NS2Restore.shared.rememberCheat(names[b], id: b, on: false) }
                    else if id == b { NS2Restore.shared.rememberCheat(names[a], id: a, on: false) }
                }
            }
            NS2Restore.shared.rememberCheat(names[id], id: id, on: flag.boolValue)
            return .json(["ok":true,"offline":true,"ack":"offline","cheats":enrichCheats(offlineCheatRows())] as [String:Any])
        }
        return .json(["cheats":enrichCheats(offlineCheatRows()),"ack":"offline","offline":true] as [String:Any])
    }
}

// Only the newest regular slot in the verified tk2 profile tree. Never use Config.saveFile.
enum NS2Save {
    static let lock = NSLock()
    static var opened: (String,Data)?
    static var ticket = ""
    static func valid(_ d:Data) -> Bool {
        guard d.count == 2307856, d.starts(with:[4,3,2,1,0x46,0xe9,0x49,0,0x38,0xc1,3,0]) else { return false }
        var keys = Data()
        for i in stride(from:40,to:0x3c138,by:8) { keys.append(d[i..<(i+4)]) }
        return SHA256.hash(data:keys).map{String(format:"%02x",$0)}.joined() ==
            "50552506b317a688a9ef9abdf4dd2107cf455f78dee9e0f820cc08d79708312b"
    }

    static func latest() -> URL? {
        let root = Paths.defaultSaves, fm = FileManager.default
        func dirs(_ base:URL,_ pattern:String) -> [URL] {
            guard base.resolvingSymlinksInPath().path == base.path else { return [] }
            return ((try? fm.contentsOfDirectory(at:base,includingPropertiesForKeys:nil)) ?? []).filter {
                $0.lastPathComponent.range(of:pattern,options:.regularExpression) != nil
            }
        }
        var newest:URL?, date = Date.distantPast
        for profile in dirs(root,"^[a-fA-F0-9]{32}$") {
            for slot in dirs(profile,"^slot_[0-9]{2}$") {
                let f = slot.appendingPathComponent("progress.sav")
                guard f.resolvingSymlinksInPath().path == f.path,
                      let a = try? fm.attributesOfItem(atPath:f.path), a[.type] as? FileAttributeType == .typeRegular,
                      a[.referenceCount] as? Int == 1, let t = a[.modificationDate] as? Date, t > date else { continue }
                newest = f; date = t
            }
        }
        return newest
    }

    static func read(_ dir:Int32) throws -> Data {
        let fd = openat(dir,"progress.sav",O_RDONLY|O_NOFOLLOW|O_NONBLOCK)
        guard fd >= 0 else { throw UserError("无法读取存档") }
        let file = FileHandle(fileDescriptor:fd, closeOnDealloc:true)
        defer { try? file.close() }
        var st = stat()
        guard fstat(fd,&st)==0, st.st_nlink==1, st.st_mode & S_IFMT == S_IFREG, st.st_size==2307856,
              let data = try file.readToEnd(), valid(data) else { throw UserError("不兼容的 NS2 存档") }
        return data
    }

    static func handle(_ path:String, _ body:[String:Any]? = nil, cookie:String? = nil) throws -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        guard let f = latest() else {
            return path == "/api/save/info" ? .json(["found":false]) : .error("未找到 NS2 存档",404)
        }
        let dir = open(f.deletingLastPathComponent().path,O_RDONLY|O_DIRECTORY|O_NOFOLLOW_ANY)
        guard dir >= 0 else { return .error("Invalid directory",403) }
        defer { close(dir) }
        let original = try read(dir)
        if path == "/api/save/info" {
            let t = try f.resourceValues(forKeys:[.contentModificationDateKey]).contentModificationDate
            return .json(["found":true,"path":f.path,"name":f.lastPathComponent,"modified":t?.timeIntervalSince1970 ?? 0] as [String:Any])
        }
        if path == "/api/save/file" {
            opened = (f.path,original)
            var res = HTTPResponse.data(original,type:"application/octet-stream")
            ticket = UUID().uuidString
            res.headers.append(("Set-Cookie","tk2save=\(ticket); Path=/api/save; HttpOnly; SameSite=Strict"))
            return res
        }
        // Share the upstream launcher's game-slot lock across the entire backup and commit.
        let slot = Paths.gameSupport.appendingPathComponent("game-slot/lock")
        let fd = open(slot.path,O_RDWR|O_NOFOLLOW_ANY)
        guard fd >= 0 else { return .error("无法核实游戏锁",409) }
        defer { close(fd) }
        guard flock(fd,LOCK_EX|LOCK_NB) == 0, cookie == ticket, let (name,old) = opened, name == f.path, old == original,
              HostControls.position()["status"] as? String == "offline" else { return .error("退出游戏并重新读取存档",409) }
        guard let encoded = body?["data"] as? String, let data = Data(base64Encoded:encoded), valid(data)
        else { return .error("无效的 NS2 存档") }
        let stamp = String(Int(Date().timeIntervalSince1970))+"-"+UUID().uuidString
        let backup = "progress.sav."+stamp+".bak", temp = "."+stamp+".tmp"
        func create(_ name:String,_ data:Data) throws {
            let fd = openat(dir,name,O_WRONLY|O_CREAT|O_EXCL|O_NOFOLLOW,0o600)
            guard fd >= 0 else { throw UserError("存档目录写入失败") }
            let file = FileHandle(fileDescriptor:fd,closeOnDealloc:true)
            try file.write(contentsOf:data)
            try file.synchronize()
            try file.close()
        }
        try create(backup,original)
        try create(temp,data)
        defer { unlinkat(dir,temp,0) }
        guard try read(dir) == original, latest() == f, renameat(dir,temp,dir,"progress.sav")==0
        else { return .error("存档已变化",409) }
        opened = (name,data)
        return .json(["ok":true,"backup":backup,"path":name] as [String:Any])
    }
}

enum NS2Console {
    struct WishItem { let actor: String; let name: String; let spawnable: Bool; let reason: String; let delivery: String }
    static let lock = NSLock()
    static let cmdFile = HostControls.dir.appendingPathComponent("console_cmd.txt")
    static let statusFile = HostControls.dir.appendingPathComponent("console.json")
    private static var seq: UInt64 = 0
    private static var lastWishSent: TimeInterval = 0
    private static var cachedCatalog: (items: [WishItem], hash: String)?
    private static var displayCatalogCache: Data?

    static func snapshot() -> [String: Any]? {
        guard let data = try? Data(contentsOf: statusFile),
              let d = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let time = (d["time"] as? NSNumber)?.doubleValue,
              (0..<2.5).contains(Date().timeIntervalSince1970 - time),
              let pid = (d["pid"] as? NSNumber)?.int32Value, pid > 0, kill(pid, 0) == 0 else { return nil }
        return d
    }

    static func catalog() throws -> (items: [WishItem], hash: String) {
        lock.lock(); defer { lock.unlock() }
        if let cachedCatalog { return cachedCatalog }
        let url = Paths.web.appendingPathComponent("assets/wish-catalog.json")
        guard let data = try? Data(contentsOf: url),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let raw = root["items"] as? [[String: Any]], !raw.isEmpty else { throw UserError("许愿目录读取失败") }
        var items: [WishItem] = []
        var seen = Set<String>()
        for entry in raw {
            guard let actor = entry["actor"] as? String, let name = entry["name"] as? String,
                  actor.range(of: "^[A-Za-z0-9_]{1,64}$", options: .regularExpression) != nil,
                  seen.insert(actor).inserted else { throw UserError("许愿目录格式有误") }
            items.append(WishItem(actor: actor, name: name, spawnable: entry["spawnable"] as? Bool ?? false,
                                  reason: entry["spawn_reason"] as? String ?? "此物品尚不支持生成",
                                  delivery: entry["delivery"] as? String ?? "item"))
        }
        let digest = SHA256.hash(data: Data(items.map { $0.actor }.joined(separator: "\n").utf8))
        let hash = digest.prefix(8).map { String(format: "%02x", $0) }.joined()
        cachedCatalog = (items, hash)
        return (items, hash)
    }

    static func displayCatalog() -> Data {
        lock.lock()
        if let d = displayCatalogCache { lock.unlock(); return d }
        lock.unlock()
        let url = Paths.web.appendingPathComponent("assets/wish-catalog.json")
        guard let data = try? Data(contentsOf: url) else { return Data() }
        guard var root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let raw = root["items"] as? [[String: Any]] else { return data }
        var out: [[String: Any]] = []
        for var entry in raw {
            if let name = entry["name"] as? String {
                let m = NSMutableString(string: name)
                CFStringTransform(m as CFMutableString, nil, "Hant-Hans" as CFString, false)
                entry["name"] = m as String
            }
            out.append(entry)
        }
        root["items"] = out
        guard let result = try? JSONSerialization.data(withJSONObject: root) else { return data }
        lock.lock(); displayCatalogCache = result; lock.unlock()
        return result
    }

    static func wishInfo() -> [String: Any] {
        guard let current = try? catalog() else { return ["available": false] }
        return ["available": true, "count": current.items.count,
                "supported": current.items.filter { $0.spawnable }.count, "catalog": current.hash]
    }

    static func command(_ op: String, _ args: [CustomStringConvertible]) throws -> [String: Any] {
        guard snapshot() != nil else { throw UserError("请先启动 NS2 游戏并等待画面进入") }
        let currentSeq: UInt64 = try {
            lock.lock(); defer { lock.unlock() }
            if seq == 0, let existing = try? String(contentsOf: cmdFile, encoding: .utf8),
               let first = existing.split(whereSeparator: \.isWhitespace).first, let n = UInt64(first) {
                seq = n
            }
            seq += 1
            let line = ([String(seq), op] + args.map { $0.description }).joined(separator: " ") + "\n"
            try FileManager.default.createDirectory(at: HostControls.dir, withIntermediateDirectories: true)
            try Data(line.utf8).write(to: cmdFile, options: .atomic)
            return seq
        }()
        let deadline = Date().addingTimeInterval(3.5)
        while Date() < deadline {
            guard let snap = snapshot() else { throw UserError("游戏已关闭或组件未响应") }
            if let ack = (snap["ack"] as? NSNumber)?.uint64Value, ack == currentSeq {
                if let err = snap["command_error"] as? String, !err.isEmpty { throw UserError(err) }
                return ["ok": true, "state": snap]
            }
            Thread.sleep(forTimeInterval: 0.05)
        }
        throw UserError("游戏帧未响应，请确认已读档并返回游戏画面")
    }

    private static func strictInt(_ body: [String: Any], _ key: String) throws -> Int {
        if let n = body[key] as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() {
            let d = n.doubleValue
            if d.isFinite, d.rounded(.towardZero) == d, d >= Double(Int.min), d < Double(Int.max) { return Int(d) }
        }
        throw UserError("参数无效：\(key)")
    }

    private static func strictBool(_ body: [String: Any], _ key: String) throws -> Bool {
        guard let n = body[key] as? NSNumber, CFGetTypeID(n) == CFBooleanGetTypeID() else {
            throw UserError("参数无效：\(key)")
        }
        return n.boolValue
    }

    static func handleStat(_ body: [String: Any]) throws -> HTTPResponse {
        let fields: [String: (String, UInt32, Double, Double)] = [
            "life": ("set_int", 0x31ab5580, 1, 160),
            "max_life": ("set_int", 0xfbe01da1, 4, 160),
            "rupees": ("set_int", 0xa77921d7, 0, 999999),
            "stamina": ("set_float", 0x6eecea3a, 0, 3000),
            "max_stamina": ("set_float", 0xf9212c74, 1000, 3000),
        ]
        let field = body["field"] as? String ?? ""
        guard let n = body["value"] as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else {
            throw UserError("数值无效")
        }
        let v = n.doubleValue
        guard v.isFinite else { throw UserError("数值无效") }
        guard let spec = fields[field] else { throw UserError("无效的数值类型") }
        let (kind, h, lo, hi) = spec
        guard v >= lo, v <= hi, kind != "set_int" || v == v.rounded() else { throw UserError("数值超出范围") }
        if field == "max_life" && Int(v) % 4 != 0 { throw UserError("心心上限需为完整颗数") }
        let value: CustomStringConvertible = kind == "set_int" ? Int(v) : v
        let result = try command(kind, [h, value])
        let deadline = Date().addingTimeInterval(1.2)
        while Date() < deadline {
            if let snap = snapshot(), let stats = snap["stats"] as? [String: Any],
               let actual = stats[field] as? NSNumber, abs(actual.doubleValue - v) < 0.01 {
                return .json(result)
            }
            Thread.sleep(forTimeInterval: 0.1)
        }
        throw UserError("游戏未读回目标数值，请刷新后重试")
    }

    static func handleLock(_ body: [String: Any]) throws -> HTTPResponse {
        let fields = ["life": 0, "max_life": 1, "stamina": 2, "rupees": 3]
        guard let field = body["field"] as? String, let idx = fields[field] else {
            throw UserError("无效的锁定参数")
        }
        let on = try strictBool(body, "on")
        let result = try command("lock", [idx, on ? 1 : 0])
        if let snap = snapshot(), let locks = snap["locks"] as? [NSNumber],
           locks.indices.contains(idx), locks[idx].boolValue == on {
            NS2Restore.shared.rememberLock(field, on: on)
            return .json(result)
        }
        throw UserError("游戏尚未确认锁定状态，请刷新后重试")
    }

    static func handleWeather(_ body: [String: Any]) throws -> HTTPResponse {
        let w = try strictInt(body, "weather")
        guard (0...10).contains(w) || w == 99 else { throw UserError("无效的天气参数") }
        let locked = try strictBool(body, "locked")
        guard w != 99 || !locked else { throw UserError("自然天气不能锁定") }
        let result = try command("weather", [w, locked ? 1 : 0])
        NS2Restore.shared.rememberWeather(w, locked: locked)
        return .json(result)
    }

    static func handleWish(_ body: [String: Any]) throws -> HTTPResponse {
        let index = try strictInt(body, "index")
        let (items, hash) = try catalog()
        guard items.indices.contains(index) else { throw UserError("请从列表里选择物品") }
        guard items[index].spawnable else { throw UserError(items[index].reason) }
        guard HostControls.position()["status"] as? String == "live", let snap = snapshot() else {
            throw UserError("请先在游戏里读取存档")
        }
        guard (snap["capabilities"] as? [String: Any])?["spawn"] as? Bool == true else {
            throw UserError("NS2 许愿组件尚未就绪，请返回游戏画面")
        }
        let before = snap["spawn"] as? [String: Any] ?? [:]
        guard before["catalog"] as? String == hash else {
            throw UserError("助手和游戏组件的物品目录不一致，请同时更新两者")
        }
        let previousSerial = (before["serial"] as? NSNumber)?.intValue ?? 0

        lock.lock()
        let now = Date().timeIntervalSince1970
        if now - lastWishSent < 1 { lock.unlock(); throw UserError("女神还在准备上一份，稍等一秒") }
        lastWishSent = now
        lock.unlock()

        let result = try command("spawn", [index, hash])
        var spawn = (result["state"] as? [String: Any])?["spawn"] as? [String: Any] ?? [:]
        let serial = (spawn["serial"] as? NSNumber)?.intValue ?? -1
        guard spawn["accepted"] as? Bool == true, (spawn["index"] as? NSNumber)?.intValue == index,
              serial > previousSerial else {
            throw UserError("游戏没有受理这次许愿")
        }
        let deadline = Date().addingTimeInterval(3)
        while true {
            if spawn["created"] as? Bool == true, (spawn["index"] as? NSNumber)?.intValue == index {
                return .json(["status": "granted", "item": items[index].name,
                              "delivery": items[index].delivery, "position": spawn["position"] ?? NSNull()])
            }
            if Date() >= deadline { break }
            Thread.sleep(forTimeInterval: 0.15)
            spawn = snapshot()?["spawn"] as? [String: Any] ?? [:]
            if (spawn["serial"] as? NSNumber)?.intValue != serial { break }
        }
        return .json(["status": "unconfirmed", "item": items[index].name])
    }
}

final class NS2Progress {
    static let shared = NS2Progress()
    private let lock = NSLock()
    private var cachedKey = ""
    private var cached: [String: Any] = [:]
    private var markers: [(id: String, type: String)]?

    private static func hash32(_ s: String) -> UInt32 {
        let d = Array(s.utf8), n = d.count
        var h: UInt32 = 0
        let c1: UInt32 = 0xcc9e2d51, c2: UInt32 = 0x1b873593
        var i = 0
        while i + 4 <= n {
            var k = UInt32(d[i]) | (UInt32(d[i + 1]) << 8) | (UInt32(d[i + 2]) << 16) | (UInt32(d[i + 3]) << 24)
            k = k &* c1; k = (k << 15) | (k >> 17); k = k &* c2
            h ^= k; h = (h << 13) | (h >> 19); h = h &* 5 &+ 0xe6546b64
            i += 4
        }
        var k: UInt32 = 0
        let rem = n - i
        if rem >= 3 { k ^= UInt32(d[i + 2]) << 16 }
        if rem >= 2 { k ^= UInt32(d[i + 1]) << 8 }
        if rem >= 1 { k ^= UInt32(d[i]); k = k &* c1; k = (k << 15) | (k >> 17); k = k &* c2; h ^= k }
        h ^= UInt32(truncatingIfNeeded: n)
        h ^= h >> 16; h = h &* 0x85ebca6b; h ^= h >> 13; h = h &* 0xc2b2ae35; h ^= h >> 16
        return h
    }

    private static func table(_ bytes: [UInt8]) -> [UInt32: UInt32]? {
        func u32(_ o: Int) -> UInt32 {
            UInt32(bytes[o]) | (UInt32(bytes[o + 1]) << 8) | (UInt32(bytes[o + 2]) << 16) | (UInt32(bytes[o + 3]) << 24)
        }
        guard bytes.count >= 0x38, u32(0) == 0x01020304 else { return nil }
        var t: [UInt32: UInt32] = [:]
        var i = 0x28
        while i + 8 <= bytes.count {
            let k = u32(i)
            if k == 0xa3db7114 { return t }
            t[k] = u32(i + 4)
            i += 8
        }
        return nil
    }

    private func loadMarkers() -> [(id: String, type: String)] {
        if let markers { return markers }
        var out: [(id: String, type: String)] = []
        let url = Paths.web.appendingPathComponent("assets/markers.json")
        if let d = try? Data(contentsOf: url), let arr = (try? JSONSerialization.jsonObject(with: d)) as? [[String: Any]] {
            for p in arr { if let id = p["id"] as? String, let type = p["type"] as? String { out.append((id, type)) } }
        }
        markers = out
        return out
    }

    func info() -> [String: Any] {
        lock.lock(); defer { lock.unlock() }
        guard let save = NS2Save.latest() else {
            return ["available": false, "message": "尚未找到 NS2 存档。进游戏保存后将自动同步探索进度。", "done": [:], "found": [:]]
        }
        let mtime = ((try? FileManager.default.attributesOfItem(atPath: save.path))?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
        let key = "\(save.path)|\(mtime)"
        if key == cachedKey { return cached }
        var result: [String: Any] = ["available": false, "save": save.path, "modified": mtime, "done": [:], "found": [:]]
        guard let data = try? Data(contentsOf: save) else {
            result["message"] = "找到 NS2 存档但读取失败，请检查文件权限。"
            return result
        }
        let bytes = [UInt8](data)
        guard let t = NS2Progress.table(bytes) else {
            result["message"] = "存档格式无法解析，暂无法自动读取探索进度。"
            cachedKey = key; cached = result
            return result
        }
        func u32(_ o: Int) -> UInt32 {
            UInt32(bytes[o]) | (UInt32(bytes[o + 1]) << 8) | (UInt32(bytes[o + 2]) << 16) | (UInt32(bytes[o + 3]) << 24)
        }
        let list = loadMarkers()
        let clear = NS2Progress.hash32("Clear"), open = NS2Progress.hash32("Open")
        var done: [String: Bool] = [:], found: [String: Bool] = [:]
        for m in list {
            let visit = t[NS2Progress.hash32("IsVisitLocation." + m.id)]
            switch m.type {
            case "shrine":
                guard let s = t[NS2Progress.hash32("DungeonState." + m.id)] else { continue }
                if s == clear { done[m.id] = true }
                if s == clear || visit == 1 { found[m.id] = true }
            case "tower":
                if t[NS2Progress.hash32("IsActivateCannon." + m.id)] == 1 { done[m.id] = true }
                if visit == 1 { found[m.id] = true }
            case "lightroot":
                if t[NS2Progress.hash32("ArrivalPointState." + m.id)] == open { done[m.id] = true }
                if visit == 1 { found[m.id] = true }
            case "tear", "cave", "chasm", "well", "village", "stable", "temple":
                if visit == 1 { done[m.id] = true; found[m.id] = true }
            default: continue
            }
        }
        var player: [String: Any] = [:]
        if let off32 = t[0xc884818d] {
            let off = Int(off32)
            if off > 0, off + 12 <= bytes.count {
                let x = Double(Float(bitPattern: u32(off))), y = Double(Float(bitPattern: u32(off + 4))), z = Double(Float(bitPattern: u32(off + 8)))
                if x.isFinite, y.isFinite, z.isFinite, abs(x) < 20000, abs(z) < 20000, abs(y) < 20000 {
                    let elv = y - 105
                    player = ["x": x, "z": z, "lat": -z, "lng": x, "elv": elv, "layer": elv > 1000 ? "sky" : (elv < -300 ? "depths" : "surface")]
                }
            }
        }
        var stats: [String: Any] = [:]
        if let v = t[0xfbe01da1] { stats["max_life"] = Int(v) }
        if let v = t[0xa77921d7] { stats["rupees"] = Int(v) }
        if let v = t[0xf9212c74] { stats["max_stamina"] = Double(Float(bitPattern: v)) }
        if let v = t[0xe573f564] { stats["playtime"] = Int(v) }
        func count(_ type: String) -> (Int, Int) {
            let all = list.filter { $0.type == type }
            return (all.filter { done[$0.id] == true }.count, all.count)
        }
        let s = count("shrine"), tw = count("tower"), lr = count("lightroot")
        result["player"] = player; result["stats"] = stats
        result["available"] = true; result["done"] = done; result["found"] = found
        result["message"] = "已从 NS2 存档读取：神庙 \(s.0)/\(s.1) · 鸟望台 \(tw.0)/\(tw.1) · 破魔之根 \(lr.0)/\(lr.1)。克洛格需要在详情里手动标记。"
        cachedKey = key; cached = result
        return result
    }
}

final class NS2Restore {
    static let shared = NS2Restore()
    private let lock = NSLock()
    private let queue = DispatchQueue(label: "tk2.restore")
    private var timer: DispatchSourceTimer?
    private var session = ""
    private var attempts = 0
    private var liveSince: TimeInterval = 0
    private var cheatSession = ""
    private var cheatRestoreDone = false
    private var cheatRestoreAttempts = 0
    private static let lockIndex = ["life": 0, "max_life": 1, "stamina": 2, "rupees": 3]

    static func normalizeCheatName(_ name: String) -> String {
        var cleaned = name.trimmingCharacters(in: .whitespacesAndNewlines)
        for prefix in ["NS2: ", "NS2:", "NS2：", "NS2 - "] {
            if cleaned.hasPrefix(prefix) {
                cleaned = String(cleaned.dropFirst(prefix.count)).trimmingCharacters(in: .whitespaces)
            }
        }
        return cleaned
    }

    private static func cheatId(from key: String) -> Int? {
        guard let colon = key.firstIndex(of: ":") else { return Int(key) }
        return Int(key[..<colon])
    }

    private func update(_ change: (inout [String: Any]) -> Void) {
        lock.lock(); defer { lock.unlock() }
        var all = Config.shared.get("ns2_restore") as? [String: Any] ?? [:]
        change(&all)
        Config.shared.set("ns2_restore", all)
    }

    func savedCheats() -> [String: Bool] {
        lock.lock(); defer { lock.unlock() }
        let all = Config.shared.get("ns2_restore") as? [String: Any] ?? [:]
        let raw = all["cheats"] as? [String: Any] ?? [:]
        var out: [String: Bool] = [:]
        for (k, v) in raw where (v as? Bool) == true { out[k] = true }
        return out
    }

    func savedCheatIds() -> Set<Int> {
        lock.lock(); defer { lock.unlock() }
        let all = Config.shared.get("ns2_restore") as? [String: Any] ?? [:]
        let raw = all["cheats"] as? [String: Any] ?? [:]
        var ids = Set<Int>()
        for (k, v) in raw where (v as? Bool) == true {
            if let id = NS2Restore.cheatId(from: k) { ids.insert(id) }
        }
        return ids
    }

    func rememberCheat(_ name: String, id: Int, on: Bool) {
        let cleaned = NS2Restore.normalizeCheatName(name)
        let fallbackNames = HostControls.staticCheatNames()
        let finalName = !cleaned.isEmpty ? cleaned : (fallbackNames.indices.contains(id) ? fallbackNames[id] : "")
        guard !finalName.isEmpty else { return }
        update { all in
            var c = all["cheats"] as? [String: Any] ?? [:]
            let prefix = "\(id):"
            for k in Array(c.keys) where k.hasPrefix(prefix) { c.removeValue(forKey: k) }
            if on { c["\(id):\(finalName)"] = true }
            all["cheats"] = c
        }
    }

    private func syncCheatsFromLive(_ rows: [[String: Any]]) {
        lock.lock(); defer { lock.unlock() }
        var all = Config.shared.get("ns2_restore") as? [String: Any] ?? [:]
        let existing = all["cheats"] as? [String: Any] ?? [:]
        var next = existing
        var changed = false

        for row in rows {
            guard let id = row["id"] as? Int, row["available"] as? Bool == true else { continue }
            let liveOn = (row["enabled"] as? Bool == true)
            let rawName = row["name"] as? String ?? ""
            let cleanName = NS2Restore.normalizeCheatName(rawName)
            let prefix = "\(id):"
            let matchingKeys = next.keys.filter { $0.hasPrefix(prefix) }
            let wasOn = matchingKeys.contains { (next[$0] as? Bool) == true }

            if liveOn {
                let canonicalKey = "\(id):\(cleanName)"
                if !wasOn || matchingKeys != [canonicalKey] {
                    for k in matchingKeys { next.removeValue(forKey: k) }
                    next[canonicalKey] = true
                    changed = true
                }
            } else if wasOn || !matchingKeys.isEmpty {
                for k in matchingKeys { next.removeValue(forKey: k) }
                changed = true
            }
        }

        if changed {
            all["cheats"] = next
            Config.shared.set("ns2_restore", all)
        }
    }

    private func hasPendingCheatToggle(session: String, ack: String) -> Bool {
        guard let old = NSDictionary(contentsOf: HostControls.toggle),
              old["session"] as? String == session,
              let token = old["token"] as? String else { return false }
        return token != ack
    }

    private func sendCheatAndWaitAck(id: Int, enabled: Bool) -> Bool {
        guard let resp = try? HostControls.cheat(["id": id, "enabled": enabled]), resp.status == 200 else {
            return false
        }
        guard let dict = (try? JSONSerialization.jsonObject(with: resp.body)) as? [String: Any],
              let token = dict["pending"] as? String else {
            return true
        }
        let deadline = Date().addingTimeInterval(1.8)
        while Date() < deadline {
            if let snap = HostControls.snapshot() {
                if snap["ack"] as? String == token { return true }
                if let rows = snap["cheats"] as? [[String: Any]], rows.indices.contains(id),
                   (rows[id]["enabled"] as? Bool == true) == enabled {
                    return true
                }
            }
            Thread.sleep(forTimeInterval: 0.05)
        }
        return false
    }

    func rememberLock(_ field: String, on: Bool) {
        guard NS2Restore.lockIndex[field] != nil else { return }
        update { all in
            var l = all["locks"] as? [String: Any] ?? [:]
            if on { l[field] = true } else { l.removeValue(forKey: field) }
            all["locks"] = l
        }
    }

    func rememberWeather(_ id: Int, locked: Bool) {
        update { all in
            if locked && id != 99 { all["weather"] = ["id": id, "locked": true] as [String: Any] }
            else { all.removeValue(forKey: "weather") }
        }
    }

    func start() {
        let t = DispatchSource.makeTimerSource(queue: queue)
        t.schedule(deadline: .now() + 1.5, repeating: 1.5)
        t.setEventHandler { [weak self] in self?.tick() }
        t.resume()
        timer = t
    }

    private func tick() {
        let pos = HostControls.position()
        let isWorldLive = (pos["status"] as? String == "live")

        // 1) 金手指双向同步：一旦游戏 cheats.plist 在线即刻同步预启动开关，同步完成后持续镜像游戏内改动
        if let cheatSnap = HostControls.snapshot(),
           let cSession = cheatSnap["session"] as? String,
           let rows = cheatSnap["cheats"] as? [[String: Any]] {
            let ack = cheatSnap["ack"] as? String ?? ""
            if cSession != cheatSession {
                cheatSession = cSession
                cheatRestoreDone = false
                cheatRestoreAttempts = 0
            }
            if !cheatRestoreDone {
                let wantedIds = savedCheatIds()
                if wantedIds.isEmpty {
                    cheatRestoreDone = true
                } else if !hasPendingCheatToggle(session: cSession, ack: ack) {
                    var allApplied = true
                    for id in wantedIds.sorted() {
                        guard rows.indices.contains(id) else { continue }
                        let row = rows[id]
                        if row["available"] as? Bool != true {
                            allApplied = false
                            continue
                        }
                        if row["enabled"] as? Bool == true { continue }
                        for (a, b) in HostControls.exclusiveCheatPairs {
                            let partner = id == a ? b : (id == b ? a : -1)
                            if partner >= 0, rows.indices.contains(partner), rows[partner]["enabled"] as? Bool == true {
                                _ = sendCheatAndWaitAck(id: partner, enabled: false)
                            }
                        }
                        if !sendCheatAndWaitAck(id: id, enabled: true) {
                            allApplied = false
                        }
                    }
                    if allApplied {
                        cheatRestoreDone = true
                    } else if isWorldLive {
                        cheatRestoreAttempts += 1
                        if cheatRestoreAttempts >= 5 { cheatRestoreDone = true }
                    }
                }
            } else if !hasPendingCheatToggle(session: cSession, ack: ack) {
                syncCheatsFromLive(rows)
            }
        } else {
            cheatSession = ""
            cheatRestoreDone = false
            cheatRestoreAttempts = 0
        }

        // 2) 属性锁定与天气锁定同步（需进入海拉鲁世界且 console.json 就绪）
        guard isWorldLive, let pid = pos["pid"] as? Int, pid > 0 else {
            session = ""; return
        }
        let console = NS2Console.snapshot()
        let scene = (console?["scene"] as? NSNumber)?.intValue ?? 0
        let key = "\(pid):\(scene)"
        let now = ProcessInfo.processInfo.systemUptime
        if key != session { session = key; liveSince = now; attempts = 0 }
        guard attempts < 3, now - liveSince >= 4 else { return }
        attempts += 1
        guard let saved = Config.shared.get("ns2_restore") as? [String: Any] else { attempts = 3; return }
        var complete = true
        if let console {
            let lockFields = console["lock_fields"] as? [String] ?? []
            let locksNow = console["locks"] as? [NSNumber] ?? []
            let wantedLocks = (saved["locks"] as? [String: Any] ?? [:]).filter { ($0.value as? Bool) == true }.map { $0.key }.sorted()
            for field in wantedLocks {
                guard let idx = NS2Restore.lockIndex[field], lockFields.contains(field),
                      !(locksNow.indices.contains(idx) && locksNow[idx].boolValue) else { continue }
                if (try? NS2Console.command("lock", [idx, 1])) == nil { complete = false }
                Thread.sleep(forTimeInterval: 0.2)
            }
            if let w = saved["weather"] as? [String: Any], let wid = (w["id"] as? NSNumber)?.intValue,
               (w["locked"] as? Bool) == true, (0...10).contains(wid), console["weather_locked"] as? Bool != true {
                if (console["capabilities"] as? [String: Any])?["weather"] as? Bool == true {
                    if (try? NS2Console.command("weather", [wid, 1])) == nil { complete = false }
                } else { complete = false }
            }
        } else if !(saved["locks"] as? [String: Any] ?? [:]).isEmpty || saved["weather"] != nil {
            complete = false
        }
        if complete { attempts = 3 }
    }
}

// MARK: - 游戏运行时全量画质与渲染配置（与游戏内设置面板读写同一 support 目录文件，双向同步）
struct NS2AdvancedGraphicsState: Equatable {
    // 分组 1：基础分辨率与帧率（Display）
    var windowRes: Bool = false                  // graphics-window-res.txt ("on"/"off")
    var aspectRatio: String = "16:9"             // graphics-aspect.txt ("1.7777778" / "1.6" / "2.3333333" / "3.5555556")
    var frameInterp: Int = 0                     // graphics-frame.txt ("off" | "lock-N" | "interp-N", MFX_OFF=0,30=1,40=2,50=3,MAX=4,60=5)
    var overlayMode: Int = 2                     // graphics-overlay.txt (0=关, 4=极简FPS, 2=FPS+时间, 1=全部, 3=调试)
    var fpsGraph: Bool = true                    // ../fps-graph.txt ("on"/"off")
    var gpuKeepalive: Bool = true                // ../gpu-keepalive.txt ("on"/"off")

    // 分组 2：抗锯齿与清晰度（Anti-Aliasing & Clarity）
    var edgeSmoothing: String = "off"            // graphics-taa.txt (0/1) + graphics-taa-mode.txt ("fast"/"metalfx")
    var aaMethod: Int = 1                        // graphics-aa-method.txt (0=关, 1=FXAA, 2=SMAA)
    var fxaaQuality: Int = 0                     // graphics-fxaa-quality.txt (0=原版, 1=Quality)
    var smaaQuality: Int = 2                     // graphics-smaa-quality.txt (0=Low, 1=Medium, 2=High, 3=Ultra)
    var sharpen: Int = 0                         // graphics-sharpen.txt (0/25/50/75/100)
    var aniso: Int = 0                           // graphics-aniso.txt (0/2/4/8/16)
    var claritySummary: String = "原版"          // mod-library/tk2/library.json（只读同步状态）

    // 分组 3：画面效果（Effects）
    var ssao: Int = 0                            // ssao.txt ("off" | 150 | 200 | 300)
    var fov: Int = 100                           // graphics-fov.txt (80..150, x100)
    var lod: String = "100"                      // graphics-lod.txt ("100","200","400","1000","2000","5000","10000","max")
    var farScale: Int = 100                      // graphics-far.txt (100..1000, percent)
    var shadow: Int = 100                        // graphics-shadow.txt (100/200/300/400) + graphics-effects.txt ("shadow")
    var dof: Bool = true                         // graphics-dof.txt ("on"/"off")
    var fxAo: Bool = true                        // graphics-effects.txt ("ao")
    var fxGrass: Bool = true                     // graphics-effects.txt ("grass")
    var fxVfog: Bool = true                      // graphics-effects.txt ("vfog")
    var fxFog: Bool = true                       // graphics-effects.txt ("fog")
}

enum NS2RuntimeGraphics {
    static let lock = NSLock()
    static var gameDir: URL { Paths.gameSupport }
    static var sharedDir: URL { Paths.gameSupport.deletingLastPathComponent() }

    private static let aspectMap: [(key: String, ratio: Double, fileVal: String)] = [
        ("16:9", 16.0 / 9.0, "1.7777778"),
        ("16:10", 16.0 / 10.0, "1.6"),
        ("21:9", 21.0 / 9.0, "2.3333333"),
        ("32:9", 32.0 / 9.0, "3.5555556")
    ]

    private static func readWord(_ name: String, shared: Bool = false) -> String? {
        let url = (shared ? sharedDir : gameDir).appendingPathComponent(name)
        guard let text = try? String(contentsOf: url, encoding: .utf8) else { return nil }
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? nil : trimmed
    }

    private static func writeWord(_ name: String, _ value: String, shared: Bool = false) {
        let dir = shared ? sharedDir : gameDir
        let url = dir.appendingPathComponent(name)
        try? writeAtomic(value + "\n", to: url)
    }

    private static func removeFile(_ name: String, shared: Bool = false) {
        let url = (shared ? sharedDir : gameDir).appendingPathComponent(name)
        try? FileManager.default.removeItem(at: url)
    }

    static func read() -> NS2AdvancedGraphicsState {
        lock.lock(); defer { lock.unlock() }
        var st = NS2AdvancedGraphicsState()

        // Display
        if let w = readWord("graphics-window-res.txt") { st.windowRes = w.hasPrefix("on") }
        if let w = readWord("graphics-aspect.txt"), let r = Double(w) {
            if let hit = aspectMap.min(by: { abs($0.ratio - r) < abs($1.ratio - r) }), abs(hit.ratio - r) < 0.06 {
                st.aspectRatio = hit.key
            }
        }
        if let w = readWord("graphics-frame.txt") {
            if w.hasPrefix("interp-"), let n = Int(w.dropFirst(7)), [1, 2, 3, 4, 5].contains(n) {
                st.frameInterp = n
            } else {
                st.frameInterp = 0
            }
        }
        if let w = readWord("graphics-overlay.txt"), let n = Int(w), (0...4).contains(n) { st.overlayMode = n }
        if let w = readWord("fps-graph.txt", shared: true) { st.fpsGraph = !w.hasPrefix("off") }
        if let w = readWord("gpu-keepalive.txt", shared: true) { st.gpuKeepalive = !w.hasPrefix("off") }

        // AA & Clarity
        let taaOn = (readWord("graphics-taa.txt").flatMap(Int.init) ?? 0) == 1
        if taaOn {
            let mode = readWord("graphics-taa-mode.txt") ?? "metalfx"
            st.edgeSmoothing = (mode == "fast") ? "fast" : "metalfx"
        } else {
            st.edgeSmoothing = "off"
        }
        if let w = readWord("graphics-aa-method.txt"), let n = Int(w), (0...2).contains(n) {
            st.aaMethod = n
        } else if let w = readWord("graphics-fxaa.txt"), w.hasPrefix("off") {
            st.aaMethod = 0
        }
        if let w = readWord("graphics-fxaa-quality.txt"), let n = Int(w), (0...1).contains(n) { st.fxaaQuality = n }
        if let w = readWord("graphics-smaa-quality.txt"), let n = Int(w), (0...3).contains(n) { st.smaaQuality = n }
        if let w = readWord("graphics-sharpen.txt"), let d = Double(w) { st.sharpen = max(0, min(100, Int(d.rounded()))) }
        if let w = readWord("graphics-aniso.txt"), let n = Int(w), [0, 1, 2, 4, 8, 16].contains(n) { st.aniso = n <= 1 ? 0 : n }

        // Clarity mod status (read-only from mod-library/tk2/library.json)
        let libUrl = gameDir.appendingPathComponent("mod-library/tk2/library.json")
        if let json = readJSON(libUrl) as? [String: Any],
           let enabled = json["enabled"] as? [String], enabled.contains("builder-clarity"),
           let clarity = json["clarity"] as? [String: Any],
           let preset = clarity["preset"] as? String {
            let names = ["subtle": "轻度 30%", "balanced": "均衡 60%", "crystal": "极清 85%"]
            let caves = (clarity["caves"] as? Bool) ?? true
            st.claritySummary = (names[preset] ?? preset) + (caves ? "（含洞窟/地底）" : "（仅地面）")
        } else {
            st.claritySummary = "原版"
        }

        // Effects
        if let w = readWord("ssao.txt") {
            if w == "off" { st.ssao = 0 }
            else if let n = Int(w), (25...400).contains(n) { st.ssao = n }
        }
        if let w = readWord("graphics-fov.txt"), let d = Double(w), (50...200).contains(d) { st.fov = Int(d.rounded()) }
        if let w = readWord("graphics-lod.txt") {
            if w.hasPrefix("max") { st.lod = "max" }
            else if let d = Double(w), (100...10000).contains(d) { st.lod = String(Int(d.rounded())) }
        }
        if let w = readWord("graphics-far.txt"), let d = Double(w), (10...1000).contains(d) { st.farScale = Int(d.rounded()) }
        if let w = readWord("graphics-dof.txt") { st.dof = !w.hasPrefix("off") }

        var offSet = Set<String>()
        if let w = readWord("graphics-effects.txt"), w != "none" {
            for tok in w.split(whereSeparator: { $0.isWhitespace }) { offSet.insert(String(tok)) }
        }
        st.fxAo = !offSet.contains("ao")
        st.fxGrass = !offSet.contains("grass")
        st.fxVfog = !offSet.contains("vfog")
        st.fxFog = !offSet.contains("fog")
        if offSet.contains("shadow") {
            st.shadow = 0
        } else if let w = readWord("graphics-shadow.txt"), let d = Double(w), (25...800).contains(d) {
            st.shadow = Int(d.rounded())
        }
        return st
    }

    static func write(_ st: NS2AdvancedGraphicsState) {
        lock.lock(); defer { lock.unlock() }
        // Display
        writeWord("graphics-window-res.txt", st.windowRes ? "on" : "off")
        if let hit = aspectMap.first(where: { $0.key == st.aspectRatio }) {
            writeWord("graphics-aspect.txt", hit.fileVal)
        }
        if st.frameInterp > 0 {
            writeWord("graphics-frame.txt", "interp-\(st.frameInterp)")
        } else {
            let cur = readWord("graphics-frame.txt") ?? "off"
            if cur.hasPrefix("interp-") { writeWord("graphics-frame.txt", "off") }
        }
        writeWord("graphics-overlay.txt", String(st.overlayMode))
        writeWord("fps-graph.txt", st.fpsGraph ? "on" : "off", shared: true)
        writeWord("gpu-keepalive.txt", st.gpuKeepalive ? "on" : "off", shared: true)

        // AA & Clarity
        if st.edgeSmoothing == "off" {
            writeWord("graphics-taa.txt", "0")
        } else {
            writeWord("graphics-taa.txt", "1")
            writeWord("graphics-taa-mode.txt", st.edgeSmoothing == "fast" ? "fast" : "metalfx")
        }
        writeWord("graphics-aa-method.txt", String(st.aaMethod))
        writeWord("graphics-fxaa-quality.txt", String(st.fxaaQuality))
        writeWord("graphics-smaa-quality.txt", String(st.smaaQuality))
        writeWord("graphics-sharpen.txt", String(st.sharpen))
        writeWord("graphics-aniso.txt", String(st.aniso))

        // Effects
        writeWord("ssao.txt", st.ssao > 0 ? String(st.ssao) : "off")
        writeWord("graphics-fov.txt", String(st.fov))
        writeWord("graphics-lod.txt", st.lod == "max" ? "max" : st.lod)
        writeWord("graphics-far.txt", String(st.farScale))
        if st.shadow > 0 {
            writeWord("graphics-shadow.txt", String(st.shadow))
        }
        writeWord("graphics-dof.txt", st.dof ? "on" : "off")

        var offList: [String] = []
        if !st.fxAo { offList.append("ao") }
        if st.shadow == 0 { offList.append("shadow") }
        if !st.fxGrass { offList.append("grass") }
        if !st.fxVfog { offList.append("vfog") }
        if !st.fxFog { offList.append("fog") }
        writeWord("graphics-effects.txt", offList.isEmpty ? "none" : offList.joined(separator: " "))
    }

    static func resetEffects() -> NS2AdvancedGraphicsState {
        lock.lock()
        let files = [
            "graphics-taa.txt", "graphics-taa-mode.txt", "ssao.txt", "graphics-aniso.txt",
            "graphics-fov.txt", "graphics-lod.txt", "graphics-far.txt", "graphics-fxaa.txt",
            "graphics-smaa-quality.txt", "graphics-aa-method.txt", "graphics-fxaa-quality.txt",
            "graphics-sharpen.txt", "graphics-effects.txt", "graphics-shadow.txt", "graphics-dof.txt"
        ]
        for f in files { removeFile(f) }
        lock.unlock()
        return read()
    }
}

// MARK: - 在线蓝图分享与实时热导入（与游戏内 settings_blueprints.h / blueprint_site.h 同源）
enum NS2LiveBlueprints {
    static let lock = NSLock()
    static let cmdFile = HostControls.dir.appendingPathComponent("blueprint_cmd.json")
    static let statusFile = HostControls.dir.appendingPathComponent("blueprint_status.json")
    static var folder: URL { Paths.gameSupport.appendingPathComponent("blueprints", isDirectory: true) }
    private static let thumbCache = NSCache<NSString, NSData>()

    private static var siteBaseURL: URL {
        let shotStr = ProcessInfo.processInfo.environment["TOTK_SHOT_URL"]
            .flatMap { $0.isEmpty ? nil : $0 } ?? "https://mac-native-games.com/v1/shots"
        let shotURL = URL(string: shotStr) ?? URL(string: "https://mac-native-games.com/v1/shots")!
        return shotURL.deletingLastPathComponent().appendingPathComponent("blueprints")
    }

    private static func boardId(create: Bool) -> String? {
        let sharedFile = Paths.gameSupport.deletingLastPathComponent().appendingPathComponent("leaderboard-id.txt")
        let localFile = Paths.gameSupport.appendingPathComponent("leaderboard-id.txt")
        for f in [sharedFile, localFile] {
            if let s = try? String(contentsOf: f, encoding: .utf8) {
                let t = s.trimmingCharacters(in: .whitespacesAndNewlines)
                if t.count == 36 { return t }
            }
        }
        guard create else { return nil }
        let id = UUID().uuidString.lowercased()
        try? writeAtomic(id, to: sharedFile)
        return id
    }

    private static func readLiveSnapshot() -> [String: Any]? {
        guard let data = try? Data(contentsOf: statusFile),
              let d = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let time = (d["time"] as? NSNumber)?.doubleValue,
              (0..<10).contains(Date().timeIntervalSince1970 - time),
              let pid = (d["pid"] as? NSNumber)?.int32Value, pid > 0, kill(pid, 0) == 0 else { return nil }
        return d
    }

    private static func listLocalFiles() -> [[String: Any]] {
        let fm = FileManager.default
        let dir = folder
        guard let items = try? fm.contentsOfDirectory(
            at: dir,
            includingPropertiesForKeys: [.contentModificationDateKey, .fileSizeKey, .isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else { return [] }
        var rows: [(Date, [String: Any])] = []
        for url in items where url.pathExtension.lowercased() == "cai" {
            guard let vals = try? url.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey, .isRegularFileKey]),
                  vals.isRegularFile == true else { continue }
            let size = vals.fileSize ?? 0
            let mod = vals.contentModificationDate ?? Date.distantPast
            rows.append((mod, [
                "name": url.lastPathComponent,
                "path": url.path,
                "size": size,
                "valid": size == 6688,
                "modified": mod.timeIntervalSince1970
            ]))
        }
        rows.sort { $0.0 > $1.0 }
        return rows.map(\.1)
    }

    static func status(refresh: Bool = false) -> HTTPResponse {
        let pos = HostControls.position()
        let gameRunning = (pos["game_running"] as? Bool == true) || (readLiveSnapshot() != nil)
        var snap = readLiveSnapshot()
        if refresh, snap != nil {
            let token = UUID().uuidString
            let cmd: [String: Any] = ["token": token, "action": "refresh"]
            try? writeAtomic(jsonData(cmd), to: cmdFile)
            let deadline = Date().addingTimeInterval(2.5)
            while Date() < deadline {
                if let latest = readLiveSnapshot(), latest["ack"] as? String == token {
                    snap = latest
                    break
                }
                Thread.sleep(forTimeInterval: 0.12)
            }
        }
        let local = listLocalFiles()
        var out: [String: Any] = [
            "game_running": gameRunning,
            "bridge_online": snap != nil,
            "live_ready": (snap?["live_ready"] as? Bool) ?? false,
            "importing": (snap?["importing"] as? Bool) ?? false,
            "said": (snap?["said"] as? String) ?? "",
            "history": (snap?["history"] as? [[String: Any]]) ?? [],
            "free": (snap?["free"] as? Int) ?? 0,
            "folder": folder.path,
            "local_count": local.count
        ]
        if let ackOk = snap?["ack_ok"] as? Bool { out["ack_ok"] = ackOk }
        if let ackMsg = snap?["ack_message"] as? String { out["ack_message"] = ackMsg }
        return .json(out)
    }

    static func local() -> HTTPResponse {
        let files = listLocalFiles()
        return .json(["folder": folder.path, "files": files] as [String: Any])
    }

    private static func syncFetch(_ url: URL, timeout: TimeInterval = 15) -> (Data?, Int, String?) {
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: timeout)
        req.httpMethod = "GET"
        let sem = DispatchSemaphore(value: 0)
        var outData: Data?
        var outStatus = 0
        var outErr: String?
        URLSession.shared.dataTask(with: req) { data, resp, err in
            outData = data
            outStatus = (resp as? HTTPURLResponse)?.statusCode ?? 0
            outErr = err?.localizedDescription
            sem.signal()
        }.resume()
        if sem.wait(timeout: .now() + timeout + 1) == .timedOut {
            return (nil, 0, "请求超时")
        }
        return (outData, outStatus, outErr)
    }

    static func community(before: String? = nil) -> HTTPResponse {
        var comps = URLComponents(url: siteBaseURL, resolvingAgainstBaseURL: false)
        var q = [URLQueryItem(name: "game", value: "totk")]
        if let me = boardId(create: false) { q.append(URLQueryItem(name: "me", value: me)) }
        if let before, !before.isEmpty { q.append(URLQueryItem(name: "before", value: before)) }
        comps?.queryItems = q
        guard let url = comps?.url else { return .error("无效的社区蓝图地址", 500) }
        let (data, status, err) = syncFetch(url)
        guard err == nil, status == 200, let data,
              let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
              let body = json["data"] as? [String: Any],
              let list = body["blueprints"] as? [[String: Any]] else {
            return .json([
                "ok": false,
                "error": err ?? "社区蓝图读取失败（HTTP \(status)）",
                "blueprints": [],
                "next": NSNull()
            ] as [String: Any])
        }
        let enriched: [[String: Any]] = list.compactMap { item in
            guard let id = item["id"] as? String else { return nil }
            var row = item
            row["thumb_url"] = "/api/blueprints/live/thumb?id=\(id)"
            return row
        }
        return .json([
            "ok": true,
            "blueprints": enriched,
            "next": body["next"] ?? NSNull()
        ] as [String: Any])
    }

    static func communityThumb(shareId: String) -> HTTPResponse {
        guard !shareId.isEmpty, shareId.count <= 18,
              shareId.unicodeScalars.allSatisfy({ CharacterSet.decimalDigits.contains($0) }) else {
            return .error("无效的蓝图 ID", 400)
        }
        let key = shareId as NSString
        if let cached = thumbCache.object(forKey: key) {
            return .data(cached as Data, type: "image/jpeg", cache: "max-age=3600")
        }
        var comps = URLComponents(url: siteBaseURL.appendingPathComponent(shareId), resolvingAgainstBaseURL: false)
        comps?.queryItems = [URLQueryItem(name: "what", value: "thumb")]
        guard let url = comps?.url else { return .notFound }
        let (data, status, err) = syncFetch(url, timeout: 12)
        guard err == nil, status == 200, let data, !data.isEmpty else { return .notFound }
        thumbCache.setObject(data as NSData, forKey: key)
        return .data(data, type: "image/jpeg", cache: "max-age=3600")
    }

    static func importLive(_ body: [String: Any]) throws -> HTTPResponse {
        lock.lock(); defer { lock.unlock() }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

        var caiPath: String?
        var caiData: Data?

        if let shareId = body["share_id"] as? String, !shareId.isEmpty {
            guard shareId.count <= 18,
                  shareId.unicodeScalars.allSatisfy({ CharacterSet.decimalDigits.contains($0) }) else {
                return .error("无效的社区蓝图 ID", 400)
            }
            guard let me = boardId(create: true) else { return .error("无法生成匿名 ID", 500) }
            var comps = URLComponents(url: siteBaseURL.appendingPathComponent(shareId), resolvingAgainstBaseURL: false)
            comps?.queryItems = [URLQueryItem(name: "what", value: "cai"), URLQueryItem(name: "me", value: me)]
            guard let url = comps?.url else { return .error("无效的蓝图下载地址", 400) }
            let (data, status, err) = syncFetch(url, timeout: 25)
            guard err == nil, status == 200, let data, data.count == 6688,
                  data.starts(with: Array("CmbAct".utf8)) else {
                return .error(err ?? "下载社区蓝图失败（HTTP \(status)）", 502)
            }
            let target = folder.appendingPathComponent("shared-\(shareId).cai")
            try writeAtomic(data, to: target)
            caiPath = target.path
            caiData = data
        } else if let b64 = body["cai_base64"] as? String, !b64.isEmpty {
            guard let data = Data(base64Encoded: b64), data.count == 6688,
                  data.starts(with: Array("CmbAct".utf8)) else {
                return .error("无效的 .cai 蓝图数据（需为 6688 字节 CmbAct）", 400)
            }
            let rawName = (body["name"] as? String ?? "blueprint").replacingOccurrences(of: "[^A-Za-z0-9_\\-\\u4e00-\\u9fff]", with: "_", options: .regularExpression)
            let safeName = String(rawName.prefix(32))
            let target = folder.appendingPathComponent("live-\(safeName)-\(Int(Date().timeIntervalSince1970)).cai")
            try writeAtomic(data, to: target)
            caiPath = target.path
            caiData = data
        } else if let rawPath = body["file"] as? String, !rawPath.isEmpty {
            let url = URL(fileURLWithPath: rawPath).resolvingSymlinksInPath()
            guard url.pathExtension.lowercased() == "cai",
                  let data = try? Data(contentsOf: url), data.count == 6688,
                  data.starts(with: Array("CmbAct".utf8)) else {
                return .error("本地蓝图文件无效或不存在", 400)
            }
            caiPath = url.path
            caiData = data
        } else {
            return .error("请指定要导入的蓝图（share_id / file / cai_base64）", 400)
        }

        guard let finalPath = caiPath else { return .error("无法定位蓝图文件", 400) }
        let replace = (body["replace"] as? NSNumber)?.intValue ?? -1

        guard let snap = readLiveSnapshot(), (snap["live_ready"] as? Bool) == true else {
            return .json([
                "ok": false,
                "offline": true,
                "file": finalPath,
                "cai_base64": caiData?.base64EncodedString() ?? "",
                "error": "游戏未运行或尚未读档，已保存到蓝图目录，可切换离线写入 progress.sav"
            ] as [String: Any])
        }

        let token = UUID().uuidString
        let cmd: [String: Any] = [
            "token": token,
            "action": "import",
            "file": finalPath,
            "replace": replace
        ]
        try writeAtomic(jsonData(cmd), to: cmdFile)

        let deadline = Date().addingTimeInterval(12.0)
        while Date() < deadline {
            if let latest = readLiveSnapshot(), latest["ack"] as? String == token {
                let ok = (latest["ack_ok"] as? Bool) ?? false
                let msg = (latest["ack_message"] as? String) ?? (ok ? "导入成功，请在游戏内究极建造历史查看" : "导入失败")
                return .json([
                    "ok": ok,
                    "live": true,
                    "message": msg,
                    "file": finalPath,
                    "history": (latest["history"] as? [[String: Any]]) ?? [],
                    "free": (latest["free"] as? Int) ?? 0
                ] as [String: Any])
            }
            Thread.sleep(forTimeInterval: 0.15)
        }
        return .json([
            "ok": false,
            "live": true,
            "message": "已发送导入请求，请稍后刷新查看游戏内究极建造历史"
        ] as [String: Any])
    }
}
