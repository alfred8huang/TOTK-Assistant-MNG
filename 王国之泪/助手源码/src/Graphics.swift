import Foundation

/// Picture modes using the game's own key-3 command and confirmation file (port of graphics.py).
final class Graphics {
    static let shared = Graphics()
    static let modes = ["off", "metalfx", "native-2k"]
    static let labels = ["off": "关闭超分", "metalfx": "MetalFX 2K", "native-2k": "原生 2K"]
    private let lock = NSLock()
    private let runtime = Paths.runtime
    var modePath: URL { runtime.appendingPathComponent("picture-mode.txt") }
    private let verificationLock = NSLock()
    private var verified: [String: Bool] = [:]

    func mode() -> String? {
        guard let v = try? String(contentsOf: modePath, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines) else { return nil }
        return Graphics.modes.contains(v) ? v : nil
    }

    func checkResources(game: URL, resolution: String) throws {
        verificationLock.lock()
        defer { verificationLock.unlock() }
        let root = game.appendingPathComponent("Contents/Resources/totk/extracted/v143/romfs-patches-out")
        let dims = resolution.split(separator: "x").compactMap { Int($0) }
        guard dims.count == 2 else { throw UserError("分辨率无效") }
        let scene = dims[0] * dims[1] > 1600 * 900 ? "-scene-\(resolution)" : ""
        var folders = ["2560x1440"]
        if !scene.isEmpty { folders.append("2560x1440" + scene) }
        for folder in folders {
            let key = game.path + "|" + folder
            if verified[key] == true { continue }
            let manifest = root.appendingPathComponent(folder).appendingPathComponent("manifest.tsv")
            guard let text = try? String(contentsOf: manifest, encoding: .utf8) else { throw UserError("所选游戏的 2K 画质资源不完整，请先使用匹配的完整游戏应用。") }
            let rows = text.split(separator: "\n").filter { !$0.isEmpty && !$0.hasPrefix("#") }
            guard !rows.isEmpty else { throw UserError("所选游戏的 2K 画质资源不完整，请先使用匹配的完整游戏应用。") }
            for row in rows {
                let f = row.split(separator: "\t", omittingEmptySubsequences: false).map(String.init)
                guard f.count >= 3, !f[0].hasPrefix("/"), !f[0].split(separator: "/").contains(".."),
                      let data = try? Data(contentsOf: root.appendingPathComponent(folder).appendingPathComponent(f[0])),
                      data.count == Int(f[1]), sha256Hex(data) == f[2] else {
                    throw UserError("所选游戏的 2K 画质资源不完整，请先使用匹配的完整游戏应用。")
                }
            }
            verified[key] = true
        }
    }

    private func sessionReady(_ state: [String: Any]) -> Bool {
        guard let d = readJSON(runtime.appendingPathComponent("graphics-session.json")) as? [String: Any] else { return false }
        let pid = (state["pid"] as? NSNumber)?.intValue ?? 0
        let expected = (d["pid"] as? NSNumber)?.intValue ?? 0
        let input = runtime.appendingPathComponent("input.txt")
        let st = state["status"] as? String
        guard st == "live" || st == "no_player", pid > 0, FileManager.default.fileExists(atPath: input.path) else { return false }
        if expected > 0 { return expected == pid }
        let t = (d["time"] as? NSNumber)?.doubleValue ?? 0
        let mtime = ((try? FileManager.default.attributesOfItem(atPath: input.path))?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
        return ((state["time"] as? NSNumber)?.doubleValue ?? 0) >= t && mtime >= t - 0.5
    }

    func info() -> [String: Any] {
        let state = Game.shared.readState()
        let ready = sessionReady(state)
        let st = state["status"] as? String
        let running = ready || st == "live" || st == "no_player" || (state["game_running"] as? Bool ?? false) || Game.shared.activeGame() != nil
        let m = mode()
        let modeValue: Any = running ? (m.map { $0 as Any } ?? NSNull()) : (m ?? "off")
        return ["mode": modeValue,
                "label": m.map { Graphics.labels[$0]! } ?? (running ? "读取画质中" : Graphics.labels["off"]!),
                "connected": ready, "game_running": running, "can_switch": ready && m != nil, "next_start": !running, "shortcut": "3"]
    }

    func setMode(_ newMode: String?) throws -> [String: Any] {
        guard let newMode, Graphics.modes.contains(newMode) else { throw UserError("无效的画质模式") }
        lock.lock(); defer { lock.unlock() }
        let inf = info()
        let label = Graphics.labels[newMode]!
        if !(inf["game_running"] as? Bool ?? false) {
            try writeAtomic(newMode + "\n", to: modePath)
            return ["mode": newMode, "label": label, "applied": false, "message": "已保存，下次从启动器启动游戏时生效。"]
        }
        guard inf["can_switch"] as? Bool == true else { throw UserError("这一局尚未连接画质控制。请先保存并退出，再从启动器启动；助手不会自动退出游戏。") }
        for _ in 0..<3 {
            let before = mode()
            if before == newMode { return ["mode": newMode, "label": label, "applied": true, "message": "游戏已确认：" + label] }
            let input = runtime.appendingPathComponent("input.txt")
            if let h = try? FileHandle(forWritingTo: input) { h.seekToEndOfFile(); h.write(Data("key 20 40\n".utf8)); try? h.close() }
            let deadline = Date().addingTimeInterval(2)
            var changed = false
            while Date() < deadline {
                if !sessionReady(Game.shared.readState()) { throw UserError("游戏连接已断开，未确认画质变更。") }
                if let now = mode(), now != before { changed = true; break }
                Thread.sleep(forTimeInterval: 0.05)
            }
            if !changed { throw UserError("游戏未确认画质切换，请进入游戏世界后再试。") }
        }
        if mode() == newMode { return ["mode": newMode, "label": label, "applied": true, "message": "游戏已确认：" + label] }
        throw UserError("画质切换未确认，可能同时使用了游戏内快捷键；请刷新后重试。")
    }
}
