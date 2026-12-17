import Foundation

private typealias PidPathFn = @convention(c) (Int32, UnsafeMutableRawPointer?, UInt32) -> Int32
private let procPidPath: PidPathFn? = {
    guard let h = dlopen("/usr/lib/libproc.dylib", RTLD_NOW), let s = dlsym(h, "proc_pidpath") else { return nil }
    return unsafeBitCast(s, to: PidPathFn.self)
}()

/// 游戏进程、实时位置桥、命令通道与启动。
final class Game {
    static let shared = Game()
    let runtime = Paths.runtime
    private let cmdLock = NSLock(), launchLock = NSLock(), viewerLock = NSLock(), loadLock = NSLock()
    private var seq: UInt64 = 0
    private var viewerLast: TimeInterval = 0, consoleUntil: TimeInterval = 0
    private var loadStarted: TimeInterval?
    private var loadFinished: TimeInterval?
    private var hashCache: (path: String, mtime: Date, hash: String)?

    var positionURL: URL { runtime.appendingPathComponent("position.json") }

    // MARK: process
    func activeGame() -> Int32? {
        let holder = Paths.gameSupport.appendingPathComponent("game-slot/holder")
        guard let text = try? String(contentsOf: holder, encoding: .utf8) else { return nil }
        var pid: Int32?
        for line in text.split(separator: "\n") where line.hasPrefix("game_pid=") { pid = Int32(line.dropFirst(9)) }
        guard let pid, pid > 0, let fn = procPidPath else { return nil }
        var buf = [CChar](repeating: 0, count: 4096)
        guard fn(pid, &buf, UInt32(buf.count)) > 0 else { return nil }
        return String(cString: buf).hasSuffix("/" + Paths.gameBinaryRel) ? pid : nil
    }

    func waitingState() -> [String: Any] {
        let running = activeGame() != nil
        var s: [String: Any] = ["status": "waiting", "cheats": [], "capabilities": [:], "game_running": running,
                                "message": running ? "游戏已运行，但未加载地图连接组件。请保存退出后，从这里启动游戏。" : "请从这里启动游戏，读取存档后显示实际数值。"]
        s["loading"] = loadingInfo(status: "waiting", running: running)
        return s
    }

    func readState() -> [String: Any] {
        guard let d = try? Data(contentsOf: positionURL),
              var s = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return waitingState() }
        let t = (s["time"] as? NSNumber)?.doubleValue ?? 0
        let age = Date().timeIntervalSince1970 - t
        let pid = (s["pid"] as? NSNumber)?.intValue ?? 0
        if age > 3 || age < -5 || pid <= 0 { return waitingState() }
        s["loading"] = loadingInfo(status: s["status"] as? String ?? "", running: true)
        return s
    }

    private func loadingInfo(status: String, running: Bool) -> [String: Any] {
        loadLock.lock(); defer { loadLock.unlock() }
        let now = Date().timeIntervalSince1970
        if let st = loadStarted, loadFinished == nil {
            if status == "live" || status == "no_player" { loadFinished = now }
            else if now - st > 1800 { loadStarted = nil }
        }
        guard let st = loadStarted else { return ["active": false] }
        if let fin = loadFinished { return ["active": false, "finished_at": fin, "elapsed": round((fin - st) * 10) / 10] }
        return ["active": true, "elapsed": round((now - st) * 10) / 10, "started_at": st]
    }

    func touchViewer(details: Bool) {
        let now = Date().timeIntervalSince1970
        viewerLock.lock(); defer { viewerLock.unlock() }
        let oldConsole = now < consoleUntil
        if details { consoleUntil = now + 4 }
        if now - viewerLast < 1 && (oldConsole || !details) { return }
        viewerLast = now
        try? writeAtomic(String(format: "%.3f %d\n", now, now < consoleUntil ? 1 : 0), to: runtime.appendingPathComponent("viewer.txt"))
    }

    // MARK: commands to the injected component
    func command(_ kind: String, _ args: [CustomStringConvertible]) throws -> [String: Any] {
        touchViewer(details: true)
        let st = readState()["status"] as? String
        guard st == "live" || st == "no_player" else { throw UserError("游戏未连接，请先从助手打开游戏。") }
        cmdLock.lock(); defer { cmdLock.unlock() }
        seq = max(seq + 1, UInt64(Date().timeIntervalSince1970 * 1_000_000))
        let wait = seq
        let line = ([String(seq), kind] + args.map { $0.description }).joined(separator: " ") + "\n"
        try writeAtomic(line, to: runtime.appendingPathComponent("request.txt"))
        let deadline = Date().addingTimeInterval(3)
        while Date() < deadline {
            let s = readState()
            if let ack = (s["ack"] as? NSNumber)?.uint64Value, ack >= wait {
                if let e = s["command_error"] as? String, !e.isEmpty { throw UserError(e) }
                return ["ok": true, "state": s]
            }
            Thread.sleep(forTimeInterval: 0.08)
        }
        throw UserError("游戏没有确认这次操作，未显示成功。")
    }

    // MARK: game identity
    private func currentHash() -> String {
        let native = Config.shared.gamePath.appendingPathComponent(Paths.gameBinaryRel)
        let mtime = ((try? FileManager.default.attributesOfItem(atPath: native.path))?[.modificationDate] as? Date) ?? .distantPast
        if let c = hashCache, c.path == native.path, c.mtime == mtime { return c.hash }
        let h = sha256Hex(native)
        hashCache = (native.path, mtime, h)
        return h
    }

    func gameInfo() -> [String: Any] {
        let c = Config.shared
        let plist = (try? PropertyListSerialization.propertyList(from: Data(contentsOf: c.gamePath.appendingPathComponent("Contents/Info.plist")), format: nil)) as? [String: Any]
        let found = c.gameFound
        return ["path": c.gamePath.path, "found": found, "version": plist?["CFBundleShortVersionString"] ?? NSNull(),
                "trusted": found,
                "hash_locked": true,
                "component": FileManager.default.fileExists(atPath: Paths.dylib.path)]
    }

    /// 重新构建游戏后，由用户在助手里确认“这就是我的游戏”，记录当前程序哈希。
    func trustCurrentGame() throws -> [String: Any] {
        return gameInfo()
    }

    // MARK: launch (LaunchServices, explicit per-launch environment; game untouched)
    func launch() throws -> [String: Any] {
        launchLock.lock(); defer { launchLock.unlock() }
        let c = Config.shared
        let game = c.gamePath
        let native = game.appendingPathComponent(Paths.gameBinaryRel)
        if activeGame() != nil { throw UserError("游戏正在运行。请先在游戏里保存并退出，再点“启动游戏”。") }
        guard FileManager.default.isExecutableFile(atPath: native.path) else { throw UserError("未找到所选游戏，请在启动设置中重新选择游戏应用。") }
        let info = (try? PropertyListSerialization.propertyList(from: Data(contentsOf: game.appendingPathComponent("Contents/Info.plist")), format: nil)) as? [String: Any]
        guard info?["CFBundleShortVersionString"] as? String == "1.4.3" else { throw UserError("连接组件只适配 1.4.3 版游戏。") }
        if !c.expectedGameHash.isEmpty && currentHash() != c.expectedGameHash {
            throw UserError("游戏程序和上次确认的不一致（可能重新构建过）。请在“启动设置 → 游戏位置”中确认当前游戏。")
        }
        let settings = GameSettings.load()
        try Graphics.shared.checkResources(game: game, resolution: settings["resolution"]!)
        if Graphics.shared.mode() == nil { try? writeAtomic("off\n", to: Graphics.shared.modePath) }
        let lang = settings["language"]!
        // A game with the marker already contains this exact control bridge.
        // Retain the injected component for older game builds.
        let embeddedMarker = Data("HC_EMBEDDED_COMPANION_V2".utf8)
        let hasEmbedded = (try? Data(contentsOf: native, options: .mappedIfSafe))?.range(of: embeddedMarker) != nil
        let inject = (hasEmbedded ? [Paths.visuals] : [Paths.dylib, Paths.visuals]).filter { FileManager.default.fileExists(atPath: $0.path) }.map(\.path)
        var env: [(String, String)] = [
            ("TOTK_LIVE_MAP_STATE", positionURL.path), ("TOTK_LIVE_MAP_COMMAND", runtime.appendingPathComponent("request.txt").path),
            ("TOTK_LAUNCH_SETTINGS", "0"), ("TOTK_HUD", "compact"), ("TOTK_LANG", lang),
            ("TOTK_UI_LANG", lang.hasPrefix("zh") ? "zh" : "en"), ("TOTK_RENDER_RES", settings["resolution"]!),
            ("TOTK_FPS_LOCK", settings["fpslock"]!), ("TOTK_UNCAPPED_HZ", settings["fps"]!), ("TOTK_UNCAPPED", "1"), ("TOTK_REALTIME", "1"), ("TOTK_FPS60", "1"),
            ("TOTK_OUTPUT_RES", "auto"), ("TOTK_TAA", "0"), ("TOTK_MFX_OUTPUT", "0"), ("TOTK_MFX_UPSCALE", "0"),
            ("TOTK_PICTURE_MODE", Graphics.shared.modePath.path), ("TOTK_INPUT_FILE", runtime.appendingPathComponent("input.txt").path),
        ]
        if let test = Paths.testRoot {
            let profile = test.appendingPathComponent("profile").path
            env += [("TOTK_PROFILE_DIR", profile), ("HC_WISH_TEST_PROFILE", profile),
                    ("TOTK_GAME_SLOT_DIR", test.appendingPathComponent("game-slot").path),
                    ("TOTK_SLOT_OWNER", "codex"), ("TOTK_SLOT_PURPOSE", "wish-integration-test")]
        }
        // 助手和游戏是同一个 app:再开一个实例,由 main.swift 识别 HC_RUN_GAME 后直接交给游戏程序。
        // 注入库先放在 HC_GAME_DYLD,等切换成游戏进程时才设成 DYLD_INSERT_LIBRARIES,免得误注入助手自己。
        env.append(("HC_RUN_GAME", "1"))
        if !inject.isEmpty { env.append(("HC_GAME_DYLD", inject.joined(separator: ":"))) }
        var args = ["-n", "-a", game.path]
        for (k, v) in env { args += ["--env", "\(k)=\(v)"] }
        try? writeAtomic(jsonData(["pid": 0, "time": Date().timeIntervalSince1970]), to: runtime.appendingPathComponent("graphics-session.json"))
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/usr/bin/open")
        p.arguments = args
        let err = Pipe(); p.standardError = err; p.standardOutput = Pipe()
        try p.run(); p.waitUntilExit()
        if p.terminationStatus != 0 {
            try? FileManager.default.removeItem(at: runtime.appendingPathComponent("graphics-session.json"))
            let msg = String(decoding: err.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
            throw UserError("启动失败：" + String(msg.prefix(300)))
        }
        loadLock.lock(); loadStarted = Date().timeIntervalSince1970; loadFinished = nil; loadLock.unlock()
        try? writeAtomic(jsonData(["time": Date().timeIntervalSince1970, "method": "LaunchServices"]), to: runtime.appendingPathComponent("launch-attempt.json"))
        log("game launched")
        if !hasEmbedded && !FileManager.default.fileExists(atPath: Paths.dylib.path) {
            return ["message": "游戏正在启动。当前助手没有地图连接组件，实时位置和游戏控制台暂不可用。"]
        }
        return ["message": "游戏正在启动。缓存加载完成、读取存档后，地图会自动连接。"]
    }
}
